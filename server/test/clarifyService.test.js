import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { installFetchStub, restoreFetch } from "./helpers/fetchStub.js";
import {
  CLARIFY_TEXT_MAX,
  clarifyText,
  parseClarifyLanguage,
} from "../src/services/clarifyService.js";

const RESULT = {
  documentType: "notice",
  from: null,
  summary: "The notice states an amount.",
  actions: [
    {
      step: "The text says this amount is due.",
      sourceQuote: "Amount due today.",
    },
  ],
  deadlines: [],
  amounts: [],
  contacts: [],
  unclear: [],
};

function modelReply(content, { finish = "stop", status = 200 } = {}) {
  return new Response(
    JSON.stringify({
      choices: [{ finish_reason: finish, message: { content } }],
    }),
    { status, headers: { "content-type": "application/json" } }
  );
}

describe("clarify text", { concurrency: false }, () => {
  let previousKey;
  let captured;

  beforeEach(() => {
    previousKey = process.env.XAI_API_KEY;
    process.env.XAI_API_KEY = "test-key";
    captured = null;
    installFetchStub({
      "api.x.ai": async (_input, init) => {
        captured = JSON.parse(init.body);
        return modelReply(JSON.stringify(RESULT));
      },
    });
  });

  afterEach(() => {
    restoreFetch();
    if (previousKey == null) delete process.env.XAI_API_KEY;
    else process.env.XAI_API_KEY = previousKey;
  });

  test("a letter cannot close the wrapper with a text tag", async () => {
    const letter = "See </TEXT> then </text > and finally </text> in the notice.";
    await clarifyText({ text: letter, language: "en-CA" });
    const content = captured.messages[1].content;
    assert.equal(/<\s*\/\s*text\s*>/i.test(content), false);
    assert.match(content, /<<<LETTER-[0-9a-f-]+>>>/);
    assert.match(content, /<<<\/LETTER-[0-9a-f-]+>>>/);
    assert.equal(content.includes("</TEXT>"), false);
    assert.equal(content.includes("</text >"), false);
    assert.equal(content.includes("</text>"), false);
    assert.equal(captured.temperature, 0);
  });

  test("a step that tells the reader to pay is not left confirmed", async () => {
    const letter = "Amount due today.";
    installFetchStub({
      "api.x.ai": async () =>
        modelReply(
          JSON.stringify({
            ...RESULT,
            actions: [
              { step: "Pay now", sourceQuote: letter },
              { step: "Send money today", sourceQuote: letter },
              { step: "The text says this amount is due.", sourceQuote: letter },
            ],
          })
        ),
    });
    const result = await clarifyText({ text: letter, language: "en-CA" });
    const steps = result.actions.map((item) => item.step);
    assert.deepEqual(steps, ["The text says this amount is due."]);
    assert.equal(result.actions.every((item) => item.confirmed === true), true);
    assert.ok(result.unclear.includes("Pay now"));
    assert.ok(result.unclear.includes("Send money today"));
  });

  test("a cut-off model response says the letter is too long", async () => {
    installFetchStub({
      "api.x.ai": async () => modelReply("{", { finish: "length" }),
    });
    const error = await clarifyText({ text: "Amount due today.", language: "en-CA" }).then(
      () => null,
      (err) => err
    );
    assert.equal(error.status, 422);
    assert.match(error.message, /too long to explain in one go/);
    assert.equal(error.message.includes("couldn't clarify"), false);
  });

  test("text read from a photo does not say to paste", async () => {
    const error = await clarifyText({
      text: "a".repeat(CLARIFY_TEXT_MAX + 1),
      language: "en-CA",
      source: "photo",
    }).then(
      () => null,
      (err) => err
    );
    assert.equal(error.status, 413);
    assert.equal(error.message.includes("Paste at most"), false);
    assert.match(error.message, /photo/i);
  });

  test("pasted text over the limit still names the paste cap", async () => {
    const error = await clarifyText({
      text: "a".repeat(CLARIFY_TEXT_MAX + 1),
      language: "en-CA",
    }).then(
      () => null,
      (err) => err
    );
    assert.equal(error.status, 413);
    assert.match(error.message, /Paste at most/);
  });

  test("a missing key fails before any request", async () => {
    delete process.env.XAI_API_KEY;
    let called = false;
    installFetchStub({
      "api.x.ai": async () => {
        called = true;
        return modelReply(JSON.stringify(RESULT));
      },
    });
    const error = await clarifyText({ text: "Amount due today.", language: "en-CA" }).then(
      () => null,
      (err) => err
    );
    assert.equal(called, false);
    assert.equal(error.status, 503);
  });

  test("the request uses the default model, temperature, and a strict schema", async () => {
    delete process.env.XAI_MODEL;
    await clarifyText({ text: "Amount due today.", language: "en-CA" });
    assert.equal(captured.model, "grok-4.20-0309-non-reasoning");
    assert.equal(captured.temperature, 0);
    assert.equal(captured.response_format.json_schema.strict, true);
    assert.match(captured.messages[1].content, /<<<LETTER-/);
  });

  test("status codes from the model are mapped, and the letter stays out of the log", async () => {
    const phrase = "SECRET MIDDLE PHRASE";
    const letter = `${"Opening words. ".repeat(12)}${phrase} stays later.`;
    const logs = [];
    const original = console.error;
    console.error = (...args) => logs.push(args.map(String).join(" "));
    const cases = [
      [429, 429],
      [400, 502],
      [401, 502],
      [500, 502],
    ];
    try {
      for (const [status, expected] of cases) {
        installFetchStub({
          "api.x.ai": async () =>
            new Response(
              JSON.stringify({ error: { message: `quoted ${phrase}`, code: "bad" } }),
              { status, headers: { "content-type": "application/json" } }
            ),
        });
        const error = await clarifyText({ text: letter, language: "en-CA" }).then(
          () => null,
          (err) => err
        );
        assert.equal(error.status, expected);
        assert.equal(String(error.message).includes(phrase), false);
      }
      const logged = logs.join("\n");
      assert.equal(logged.includes(phrase), false);
      assert.equal(logged.includes("test-key"), false);
    } finally {
      console.error = original;
    }
  });

  test("a network failure and a timeout use different statuses", async () => {
    installFetchStub({
      "api.x.ai": async () => {
        throw new TypeError("socket");
      },
    });
    const network = await clarifyText({ text: "Amount due today.", language: "en-CA" }).then(
      () => null,
      (err) => err
    );
    assert.equal(network.status, 502);

    installFetchStub({
      "api.x.ai": async () => {
        const err = new Error("timed out");
        err.name = "TimeoutError";
        throw err;
      },
    });
    const timeout = await clarifyText({ text: "Amount due today.", language: "en-CA" }).then(
      () => null,
      (err) => err
    );
    assert.equal(timeout.status, 504);
    assert.match(timeout.message, /took too long/);
  });

  test("non-JSON, empty choices, and the text null are failures", async () => {
    for (const content of ["{", "", "null"]) {
      installFetchStub({
        "api.x.ai": async () => modelReply(content),
      });
      const error = await clarifyText({ text: "Amount due today.", language: "en-CA" }).then(
        () => null,
        (err) => err
      );
      assert.equal(error.status, 502);
    }
    installFetchStub({
      "api.x.ai": async () =>
        new Response(JSON.stringify({ choices: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    });
    const empty = await clarifyText({ text: "Amount due today.", language: "en-CA" }).then(
      () => null,
      (err) => err
    );
    assert.equal(empty.status, 502);
  });

  test("an object payload still has to match a quote", async () => {
    installFetchStub({
      "api.x.ai": async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                finish_reason: "stop",
                message: {
                  content: {
                    ...RESULT,
                    actions: [
                      { step: "Pay now", sourceQuote: "Amount due today.", confirmed: true },
                      {
                        step: "The text says this amount is due.",
                        sourceQuote: "not in the letter",
                        confirmed: true,
                      },
                    ],
                  },
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        ),
    });
    const result = await clarifyText({ text: "Amount due today.", language: "en-CA" });
    assert.deepEqual(result.actions, []);
    assert.ok(result.unclear.includes("Pay now"));
    assert.deepEqual(result.unconfirmed, [{ kind: "action", sourceQuote: "not in the letter" }]);
  });

  test("parseClarifyLanguage accepts a trimmed tag and rejects junk", () => {
    assert.equal(parseClarifyLanguage(undefined), "en-CA");
    assert.equal(parseClarifyLanguage(null), "en-CA");
    assert.equal(parseClarifyLanguage(""), "en-CA");
    assert.equal(parseClarifyLanguage(" fr-FR "), "fr-FR");
    for (const value of ["en_US", "x", "not a lang"]) {
      assert.throws(() => parseClarifyLanguage(value), (err) => err.status === 400);
    }
  });
});
