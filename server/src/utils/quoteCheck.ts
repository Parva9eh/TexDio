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

/**
 * Keep an item only when its quote appears in the extracted text.
 * The date and amount labels are not required to appear inside the quote.
 * A `confirmed` flag from the model is ignored.
 */
export function applyQuoteChecks(
  model: unknown,
  sourceText: string
): CheckedClarify {
  const body = isRecord(model) ? model : {};
  const unconfirmed: UnconfirmedItem[] = [];

  const actions = asList(body.actions).flatMap((item) => {
    const step = asText(item.step, FIELD_MAX);
    const sourceQuote = asText(item.sourceQuote, FIELD_MAX);
    if (!anyText([step, sourceQuote])) return [];
    if (!quoteAppearsInText(sourceQuote, sourceText)) {
      unconfirmed.push({ kind: "action", sourceQuote });
      return [];
    }
    return [{ step, sourceQuote, confirmed: true as const }];
  });

  const deadlines = asList(body.deadlines).flatMap((item) => {
    const date = asText(item.date, FIELD_MAX);
    const whatHappens = asText(item.whatHappens, FIELD_MAX);
    const sourceQuote = asText(item.sourceQuote, FIELD_MAX);
    if (!anyText([date, whatHappens, sourceQuote])) return [];
    if (!quoteAppearsInText(sourceQuote, sourceText)) {
      unconfirmed.push({ kind: "deadline", sourceQuote });
      return [];
    }
    return [{ date, whatHappens, sourceQuote, confirmed: true as const }];
  });

  const amounts = asList(body.amounts).flatMap((item) => {
    const amount = asText(item.amount, FIELD_MAX);
    const whatFor = asText(item.whatFor, FIELD_MAX);
    const sourceQuote = asText(item.sourceQuote, FIELD_MAX);
    if (!anyText([amount, whatFor, sourceQuote])) return [];
    if (!quoteAppearsInText(sourceQuote, sourceText)) {
      unconfirmed.push({ kind: "amount", sourceQuote });
      return [];
    }
    return [{ amount, whatFor, sourceQuote, confirmed: true as const }];
  });

  const contacts = asList(body.contacts).flatMap((item) => {
    const name = asText(item.name, FIELD_MAX);
    const how = asText(item.how, FIELD_MAX);
    const sourceQuote = asText(item.sourceQuote, FIELD_MAX);
    if (!anyText([name, how, sourceQuote])) return [];
    if (!quoteAppearsInText(sourceQuote, sourceText)) {
      unconfirmed.push({ kind: "contact", sourceQuote });
      return [];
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
