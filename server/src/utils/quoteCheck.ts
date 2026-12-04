const ZERO_WIDTH = /[\u200B-\u200D\uFEFF]/g;
const FIELD_MAX = 500;
const SUMMARY_MAX = 2000;
const UNCLEAR_MAX = 300;
const LIST_MAX = 12;

export type ActionItem = { step: string; sourceQuote: string };
export type DeadlineItem = {
  date: string;
  whatHappens: string;
  sourceQuote: string;
};
export type AmountItem = {
  amount: string;
  whatFor: string;
  sourceQuote: string;
};
export type ContactItem = {
  name: string;
  how: string;
  sourceQuote: string;
};

export type UnconfirmedKind = "action" | "deadline" | "amount" | "contact";

export type UnconfirmedItem = {
  kind: UnconfirmedKind;
  sourceQuote: string;
};

export type CheckedClarify = {
  documentType: string;
  from: string | null;
  summary: string;
  actions: Array<ActionItem & { confirmed: true }>;
  deadlines: Array<DeadlineItem & { confirmed: true }>;
  amounts: Array<AmountItem & { confirmed: true }>;
  contacts: Array<ContactItem & { confirmed: true }>;
  unclear: string[];
  unconfirmed: UnconfirmedItem[];
};

export function normalizeForQuoteMatch(value: string): string {
  return value
    .normalize("NFKC")
    .replace(ZERO_WIDTH, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** True when the quote is a non-empty substring of the extracted letter text. */
export function quoteAppearsInText(quote: string, sourceText: string): boolean {
  const normalizedQuote = normalizeForQuoteMatch(quote ?? "");
  if (!normalizedQuote) return false;
  return normalizeForQuoteMatch(sourceText ?? "").includes(normalizedQuote);
}

const SCRIPT_LETTER =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]/g;

/** A quote must be long enough that "$" or "due" cannot confirm an item. */
export function quoteIsSubstantial(quote: string): boolean {
  const normalized = normalizeForQuoteMatch(quote ?? "");
  if (!normalized) return false;
  const scriptLetters = normalized.match(SCRIPT_LETTER);
  if (scriptLetters && scriptLetters.length >= 2) return true;
  const words = normalized.split(" ").filter((word) => word.length > 0);
  return normalized.length >= 8 && words.length >= 2;
}

function mapIndicDigits(value: string): string {
  return value.normalize("NFKC").replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (char) => {
    const code = char.charCodeAt(0);
    const zero = code >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(code - zero);
  });
}

/**
 * Drop a thousands or decimal separator that sits directly between digits.
 * A space counts only when a 3-digit group follows it, as in "1 200".
 * "March 15 2026" stays two runs, and so does "March 15, 2026".
 */
function stripDigitSeparators(value: string): string {
  return mapIndicDigits(value)
    .replace(/(\d)[\s\u00A0\u202F]+(?=\d{3}(?!\d))/g, "$1")
    .replace(/(\d)[,.'\u066B\u066C\u060C]+(?=\d)/g, "$1");
}

function digitRuns(value: string): string[] {
  return stripDigitSeparators(value).match(/\d+/g) ?? [];
}

/**
 * Each digit run in the label must appear in the quote.
 * An ISO date requires the year and the day with no leading zero.
 * The month number is not required, so the quote may name the month in words.
 */
export function digitsAppearInQuote(label: string, quote: string): boolean {
  const quoteDigits = stripDigitSeparators(quote);
  const trimmed = label.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, , day] = trimmed.split("-");
    const quoteRuns: string[] = quoteDigits.match(/\d+/g) ?? [];
    return quoteRuns.includes(year) && quoteRuns.includes(String(Number(day)));
  }
  return digitRuns(label).every((run) => quoteDigits.includes(run));
}

function contactDetailsInQuote(how: string, quote: string): boolean {
  if (!digitsAppearInQuote(how, quote)) return false;
  const tokens = [
    ...(how.match(/https?:\/\/[^\s]+|www\.[^\s]+/gi) ?? []),
    ...(how.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? []),
  ];
  const quoteNorm = normalizeForQuoteMatch(quote);
  return tokens.every((token) =>
    quoteNorm.includes(normalizeForQuoteMatch(token.replace(/[),.;]+$/g, "")))
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return trimmed.slice(0, max);
}

function asList(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).slice(0, LIST_MAX);
}

function asStringList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    const text = asText(item, max);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
    if (out.length >= LIST_MAX) break;
  }
  return out;
}

function anyText(values: string[]): boolean {
  return values.some((value) => value.length > 0);
}

function quoteCanConfirm(quote: string, sourceText: string): boolean {
  return quoteAppearsInText(quote, sourceText) && quoteIsSubstantial(quote);
}

/**
 * Keep an item only when its quote appears in the extracted text and is
 * long enough to identify the line. Digit runs in a date, amount, or phone
 * must appear in that quote. Words around them may be translated.
 * A `confirmed` flag from the model is ignored.
 */
export function applyQuoteChecks(
  model: unknown,
  sourceText: string
): CheckedClarify {
  const body = isRecord(model) ? model : {};
  const unconfirmed: UnconfirmedItem[] = [];

  const reject = (kind: UnconfirmedKind, sourceQuote: string) => {
    unconfirmed.push({ kind, sourceQuote });
    return [];
  };

  const actions = asList(body.actions).flatMap((item) => {
    const step = asText(item.step, FIELD_MAX);
    const sourceQuote = asText(item.sourceQuote, FIELD_MAX);
    if (!anyText([step, sourceQuote])) return [];
    if (!quoteCanConfirm(sourceQuote, sourceText)) {
      return reject("action", sourceQuote);
    }
    return [{ step, sourceQuote, confirmed: true as const }];
  });

  const deadlines = asList(body.deadlines).flatMap((item) => {
    const date = asText(item.date, FIELD_MAX);
    const whatHappens = asText(item.whatHappens, FIELD_MAX);
    const sourceQuote = asText(item.sourceQuote, FIELD_MAX);
    if (!anyText([date, whatHappens, sourceQuote])) return [];
    if (
      !quoteCanConfirm(sourceQuote, sourceText) ||
      !digitsAppearInQuote(date, sourceQuote)
    ) {
      return reject("deadline", sourceQuote);
    }
    return [{ date, whatHappens, sourceQuote, confirmed: true as const }];
  });

  const amounts = asList(body.amounts).flatMap((item) => {
    const amount = asText(item.amount, FIELD_MAX);
    const whatFor = asText(item.whatFor, FIELD_MAX);
    const sourceQuote = asText(item.sourceQuote, FIELD_MAX);
    if (!anyText([amount, whatFor, sourceQuote])) return [];
    if (
      !quoteCanConfirm(sourceQuote, sourceText) ||
      !digitsAppearInQuote(amount, sourceQuote)
    ) {
      return reject("amount", sourceQuote);
    }
    return [{ amount, whatFor, sourceQuote, confirmed: true as const }];
  });

  const contacts = asList(body.contacts).flatMap((item) => {
    const name = asText(item.name, FIELD_MAX);
    const how = asText(item.how, FIELD_MAX);
    const sourceQuote = asText(item.sourceQuote, FIELD_MAX);
    if (!anyText([name, how, sourceQuote])) return [];
    if (
      !quoteCanConfirm(sourceQuote, sourceText) ||
      !contactDetailsInQuote(how, sourceQuote)
    ) {
      return reject("contact", sourceQuote);
    }
    return [{ name, how, sourceQuote, confirmed: true as const }];
  });

  const from = asText(body.from, FIELD_MAX);

  return {
    documentType: asText(body.documentType, FIELD_MAX),
    from: from || null,
    summary: asText(body.summary, SUMMARY_MAX),
    actions,
    deadlines,
    amounts,
    contacts,
    unclear: asStringList(body.unclear, UNCLEAR_MAX),
    unconfirmed,
  };
}
