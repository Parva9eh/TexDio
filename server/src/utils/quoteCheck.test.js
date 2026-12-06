import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  applyQuoteChecks,
  quoteAppearsInText,
} from "./quoteCheck.js";

const LETTER = [
  "Northshore Power",
  "Totall amount due: $86.40",
  "Due date: March 15, 2026",
  "Call 604-555-0148",
].join("\n");

describe("quoteAppearsInText", () => {
  it("matches the quote exactly", () => {
    assert.equal(quoteAppearsInText("Due date: March 15, 2026", LETTER), true);
  });

  it("ignores case, extra spaces, and invisible characters", () => {
    assert.equal(
      quoteAppearsInText("due   date: march\u200b 15, 2026", LETTER),
      true
    );
  });

  it("rejects a quote that is not in the letter", () => {
    assert.equal(quoteAppearsInText("Due date: April 2, 2026", LETTER), false);
  });

  it("rejects a translated quote", () => {
    assert.equal(quoteAppearsInText("Montant dû : 86,40 $", LETTER), false);
  });

  it("rejects an empty quote", () => {
    assert.equal(quoteAppearsInText("   ", LETTER), false);
  });
});

// Pins the current quote rules: near-miss amounts, date mismatches, NFKC,
// list caps, empty items, and junk input. A one-character quote stays rejected.
describe("applyQuoteChecks", () => {
  it("keeps a deadline when the quote matches, even if the date label is normalized", () => {
    const checked = applyQuoteChecks(
      {
        documentType: "Utility bill",
        from: "Northshore Power",
        summary: "This bill asks for $86.40 by March 15, 2026.",
        actions: [],
        deadlines: [
          {
            date: "2026-03-15",
            whatHappens: "Payment is due",
            sourceQuote: "Due date: March 15, 2026",
            confirmed: false,
          },
        ],
        amounts: [
          {
            amount: "$86.40",
            whatFor: "Amount due",
            sourceQuote: "Totall amount due: $86.40",
          },
        ],
        contacts: [],
        unclear: ["The account number is not on this page."],
      },
      LETTER
    );

    assert.equal(checked.deadlines.length, 1);
    assert.equal(checked.deadlines[0].date, "2026-03-15");
    assert.equal(checked.deadlines[0].confirmed, true);
    assert.equal(checked.amounts[0].sourceQuote, "Totall amount due: $86.40");
    assert.deepEqual(checked.unclear, [
      "The account number is not on this page.",
    ]);
    assert.deepEqual(checked.unconfirmed, []);
  });

  it("does not trust a confirmed flag when the quote is missing from the letter", () => {
    const checked = applyQuoteChecks(
      {
        summary: "A short summary.",
        deadlines: [
          {
            date: "2026-04-02",
            whatHappens: "A fee applies",
            sourceQuote: "A late fee of $25 applies on April 2, 2026",
            confirmed: true,
          },
        ],
      },
      LETTER
    );

    assert.deepEqual(checked.deadlines, []);
    assert.deepEqual(checked.unconfirmed, [
      {
        kind: "deadline",
        sourceQuote: "A late fee of $25 applies on April 2, 2026",
      },
    ]);
  });

  it("does not confirm an amount whose digits are missing from a one-character quote", () => {
    const letter = "$1,200 is due on 1 March";
    const checked = applyQuoteChecks(
      {
        amounts: [
          {
            amount: "$9,999",
            whatFor: "A made-up total",
            sourceQuote: "$",
            confirmed: true,
          },
        ],
      },
      letter
    );

    assert.deepEqual(checked.amounts, []);
    assert.deepEqual(checked.unconfirmed, [{ kind: "amount", sourceQuote: "$" }]);
  });

  it("confirms $1,200 when the quote contains those digits", () => {
    const letter = "Rent of $1,200 is due";
    const checked = applyQuoteChecks(
      {
        amounts: [
          {
            amount: "$1,200",
            whatFor: "Rent",
            sourceQuote: "Rent of $1,200",
          },
        ],
      },
      letter
    );

    assert.equal(checked.amounts.length, 1);
    assert.equal(checked.amounts[0].confirmed, true);
    assert.deepEqual(checked.unconfirmed, []);
  });

  it("matches Persian digits in the quote to an ASCII date label", () => {
    const letter = "سررسید ۱۵ مارس ۲۰۲۶";
    const checked = applyQuoteChecks(
      {
        deadlines: [
          {
            date: "March 15, 2026",
            whatHappens: "Payment date",
            sourceQuote: "سررسید ۱۵ مارس ۲۰۲۶",
          },
        ],
      },
      letter
    );

    assert.equal(checked.deadlines.length, 1);
    assert.equal(checked.deadlines[0].confirmed, true);
  });

  it("matches an ASCII quote to a Persian-digit date label", () => {
    const letter = "Due date: March 15, 2026";
    const checked = applyQuoteChecks(
      {
        deadlines: [
          {
            date: "۱۵ مارس ۲۰۲۶",
            whatHappens: "Payment date",
            sourceQuote: "Due date: March 15, 2026",
          },
        ],
      },
      letter
    );

    assert.equal(checked.deadlines.length, 1);
    assert.equal(checked.deadlines[0].confirmed, true);
  });

  it("rejects a one-word quote", () => {
    const letter = "$1,200 is due on 1 March";
    const checked = applyQuoteChecks(
      {
        deadlines: [
          {
            date: "15 March",
            whatHappens: "Payment date",
            sourceQuote: "due",
          },
        ],
      },
      letter
    );

    assert.deepEqual(checked.deadlines, []);
    assert.deepEqual(checked.unconfirmed, [{ kind: "deadline", sourceQuote: "due" }]);
  });

  it("rejects a one-word action quote", () => {
    const letter = "Pay the rent when it is due";
    const checked = applyQuoteChecks(
      {
        actions: [{ step: "The text says the rent is due", sourceQuote: "the" }],
      },
      letter
    );

    assert.deepEqual(checked.actions, []);
    assert.deepEqual(checked.unconfirmed, [{ kind: "action", sourceQuote: "the" }]);
  });

  it("rejects a phone number that is not in the quote", () => {
    const checked = applyQuoteChecks(
      {
        contacts: [
          {
            name: "Billing",
            how: "Call 999-555-0100",
            sourceQuote: "Call 604-555-0148",
          },
        ],
      },
      LETTER
    );

    assert.deepEqual(checked.contacts, []);
    assert.deepEqual(checked.unconfirmed, [
      { kind: "contact", sourceQuote: "Call 604-555-0148" },
    ]);
  });

  it("rejects an email that is not in the same quote", () => {
    const letter = "Write to billing@northshore.example or call 604-555-0148";
    const checked = applyQuoteChecks(
      {
        contacts: [
          {
            name: "Billing",
            how: "other@example.com",
            sourceQuote: "call 604-555-0148",
          },
        ],
      },
      letter
    );

    assert.deepEqual(checked.contacts, []);
    assert.equal(checked.unconfirmed[0].kind, "contact");
  });

  it("does not confirm a near-miss amount", () => {
    const checked = applyQuoteChecks(
      {
        amounts: [
          {
            amount: "$86.04",
            whatFor: "Wrong cents",
            sourceQuote: "Totall amount due: $86.40",
          },
        ],
      },
      LETTER
    );

    assert.deepEqual(checked.amounts, []);
    assert.deepEqual(checked.unconfirmed, [
      { kind: "amount", sourceQuote: "Totall amount due: $86.40" },
    ]);
  });

  it("does not confirm an ISO date when the quote has only the year", () => {
    const letter = "This notice is for 2026";
    const checked = applyQuoteChecks(
      {
        deadlines: [
          {
            date: "2026-03-05",
            whatHappens: "Payment date",
            sourceQuote: "This notice is for 2026",
          },
        ],
      },
      letter
    );

    assert.deepEqual(checked.deadlines, []);
    assert.deepEqual(checked.unconfirmed, [
      { kind: "deadline", sourceQuote: "This notice is for 2026" },
    ]);
  });

  it("confirms an ISO date from the year and the day, without the month number", () => {
    const letter = "Due date: October 15, 2026";
    const checked = applyQuoteChecks(
      {
        deadlines: [
          {
            date: "2026-10-15",
            whatHappens: "Payment date",
            sourceQuote: "Due date: October 15, 2026",
          },
        ],
      },
      letter
    );

    assert.equal(checked.deadlines.length, 1);
    assert.equal(checked.deadlines[0].confirmed, true);
    assert.deepEqual(checked.unconfirmed, []);
  });

  it("confirms an ISO day after dropping its leading zero", () => {
    const letter = "Due date: March 5, 2026";
    const checked = applyQuoteChecks(
      {
        deadlines: [
          {
            date: "2026-03-05",
            whatHappens: "Payment date",
            sourceQuote: "Due date: March 5, 2026",
          },
        ],
      },
      letter
    );

    assert.equal(checked.deadlines.length, 1);
    assert.equal(checked.deadlines[0].confirmed, true);
  });

  it("keeps the day and year apart when a space separates them", () => {
    const letter = "Due date: March 15, 2026";
    const checked = applyQuoteChecks(
      {
        deadlines: [
          {
            date: "March 15 2026",
            whatHappens: "Payment date",
            sourceQuote: "Due date: March 15, 2026",
          },
        ],
      },
      letter
    );

    assert.equal(checked.deadlines.length, 1);
    assert.equal(checked.deadlines[0].confirmed, true);
    assert.deepEqual(checked.unconfirmed, []);
  });

  it("does not confirm a numeric date when the quote spells the month", () => {
    const checked = applyQuoteChecks(
      {
        deadlines: [
          {
            date: "15/03/2026",
            whatHappens: "Payment date",
            sourceQuote: "Due date: March 15, 2026",
          },
        ],
      },
      LETTER
    );

    assert.deepEqual(checked.deadlines, []);
    assert.equal(checked.unconfirmed[0].kind, "deadline");
  });

  it("keeps a date label that repeats the quote", () => {
    const checked = applyQuoteChecks(
      {
        deadlines: [
          {
            date: "March 15, 2026",
            whatHappens: "Payment date",
            sourceQuote: "Due date: March 15, 2026",
          },
        ],
      },
      LETTER
    );

    assert.equal(checked.deadlines[0].confirmed, true);
    assert.deepEqual(checked.unconfirmed, []);
  });

  it("matches a fullwidth quote through NFKC", () => {
    const letter = "PLEASE PAY 86 TODAY";
    const checked = applyQuoteChecks(
      {
        actions: [
          {
            step: "The text says to pay",
            sourceQuote: "ＰＬＥＡＳＥ　ＰＡＹ　８６　ＴＯＤＡＹ",
          },
        ],
      },
      letter
    );

    assert.equal(checked.actions.length, 1);
    assert.equal(checked.actions[0].confirmed, true);
  });

  it("drops an item whose fields are all empty", () => {
    const checked = applyQuoteChecks(
      {
        actions: [{ step: "  ", sourceQuote: "" }],
        deadlines: [{ date: "", whatHappens: "", sourceQuote: "" }],
        amounts: [{ amount: "", whatFor: "", sourceQuote: "" }],
        contacts: [{ name: "", how: "", sourceQuote: "" }],
      },
      LETTER
    );

    assert.deepEqual(checked.actions, []);
    assert.deepEqual(checked.deadlines, []);
    assert.deepEqual(checked.amounts, []);
    assert.deepEqual(checked.contacts, []);
    assert.deepEqual(checked.unconfirmed, []);
  });

  it("sends a step with an empty quote to unconfirmed", () => {
    const checked = applyQuoteChecks(
      {
        actions: [{ step: "The text says this amount is due", sourceQuote: "" }],
      },
      LETTER
    );

    assert.deepEqual(checked.actions, []);
    assert.deepEqual(checked.unconfirmed, [{ kind: "action", sourceQuote: "" }]);
  });

  it("returns the empty shape for junk input", () => {
    for (const model of [null, "hello", [], { actions: "x" }]) {
      const checked = applyQuoteChecks(model, LETTER);
      assert.equal(checked.documentType, "");
      assert.equal(checked.from, null);
      assert.equal(checked.summary, "");
      assert.deepEqual(checked.actions, []);
      assert.deepEqual(checked.deadlines, []);
      assert.deepEqual(checked.amounts, []);
      assert.deepEqual(checked.contacts, []);
      assert.deepEqual(checked.unclear, []);
      assert.deepEqual(checked.unconfirmed, []);
    }
  });

  it("caps lists and truncates long notes", () => {
    const actions = Array.from({ length: 13 }, (_, index) => ({
      step: `Step number ${index} stays here`,
      sourceQuote: "Northshore Power",
    }));
    const note = "n".repeat(400);
    const checked = applyQuoteChecks(
      { actions, unclear: [note, note] },
      LETTER
    );

    assert.equal(checked.actions.length, 12);
    assert.equal(checked.unclear.length, 1);
    assert.equal(checked.unclear[0].length, 300);
  });

  it("does not treat a curly apostrophe as a straight one", () => {
    assert.equal(
      quoteAppearsInText("it’s due today please", "it's due today please"),
      false
    );
  });

  it("strips ZWNJ before matching, which is the current quirk", () => {
    // U+200C sits between the lam and alef. The checker removes it.
    assert.equal(
      quoteAppearsInText(
        "\u0633\u0644\u200C\u0627\u0645 today",
        "\u0633\u0644\u0627\u0645 today"
      ),
      true
    );
  });
});
