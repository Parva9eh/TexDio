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
});
