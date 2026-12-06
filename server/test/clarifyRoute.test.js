import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { installFetchStub, restoreFetch } from "./helpers/fetchStub.js";
import { startClarifyApp } from "./helpers/clarifyApp.js";

const MODEL = {
  documentType: "notice",
  from: "Northshore Power",
  summary: "The notice states an amount.",
  actions: [
    { step: "The text says this amount is due.", sourceQuote: "Amount due today.", confirmed: true },
    { step: "Pay now", sourceQuote: "Amount due today.", confirmed: true },
    { step: "Send money today", sourceQuote: "made up line", confirmed: true },
  ],
  deadlines: [],
  amounts: [],
  contacts: [],
  unclear: [],
};

function modelResponse(status = 200) {
  return new Response(
    JSON.stringify({
      choices: [{ finish_reason: "stop", message: { content: JSON.stringify(MODEL) } }],
    }),
    { status, headers: { "content-type": "application/json" } }
  );
}

describe("clarify route", { concurrency: false }, () => {
  let app;
  let calls;

  beforeEach(async () => {
    calls = 0;
    process.env.XAI_API_KEY = "test-key-should-not-leak";
    installFetchStub({
      "api.x.ai": async () => {
        calls += 1;
        return modelResponse();
      },
    });
    app = await startClarifyApp({ maxPerHour: 1000 });
  });

  afterEach(async () => {
    restoreFetch();
    delete process.env.XAI_API_KEY;
    await app?.close();
  });

  function post(body, headers = {}) {
    return fetch(`${app.base}/api/clarify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
  }

  test("empty and whitespace text are rejected before the model is called", async () => {
    const empty = await post({});
    assert.equal(empty.status, 400);
    assert.match((await empty.json()).error, /Add a photo of the text, or paste it/);

    const blank = await post({ text: "   " });
    assert.equal(blank.status, 400);
    assert.equal(calls, 0);
  });

  test("text over 12,000 characters is rejected", async () => {
    const response = await post({ text: "a".repeat(12_001) });
    assert.equal(response.status, 413);
    assert.match((await response.json()).error, /12,?000/);
    assert.equal(calls, 0);
  });

  test("a bad language tag is rejected", async () => {
    for (const language of ["not a lang", "123", "a".repeat(17)]) {
      const response = await post({ text: "Amount due today.", language });
      assert.equal(response.status, 400);
      assert.match((await response.json()).error, /Choose a language like en-CA/);
    }
    assert.equal(calls, 0);
  });

  test("a successful explanation names the language and checks quotes", async () => {
    let requestBody;
    installFetchStub({
      "api.x.ai": async (_input, init) => {
        requestBody = JSON.parse(init.body);
        return modelResponse();
      },
    });
    const response = await post({ text: "Amount due today.", language: "fa-IR" });
    assert.equal(response.status, 200);
    const result = await response.json();
    for (const key of [
      "documentType",
      "from",
      "summary",
      "actions",
      "deadlines",
      "amounts",
      "contacts",
      "unclear",
      "unconfirmed",
    ]) {
      assert.ok(key in result);
    }
    assert.match(requestBody.messages[1].content, /Persian \(fa-IR\)/);
    assert.deepEqual(
      result.actions.map((item) => item.step),
      ["The text says this amount is due."]
    );
    assert.equal(result.actions[0].confirmed, true);
    assert.deepEqual(result.unconfirmed, [{ kind: "action", sourceQuote: "made up line" }]);
    assert.ok(result.unclear.includes("Pay now"));
  });

  test("a stream announces writing, and a model failure stays on that stream", async () => {
    const ok = await post(
      { text: "Amount due today.", language: "en-CA" },
      { Accept: "application/x-ndjson" }
    );
    assert.equal(ok.status, 200);
    const lines = (await ok.text()).trim().split("\n").map((line) => JSON.parse(line));
    assert.equal(lines[0].stage, "writing");
    assert.ok(lines[1].result.summary);

    installFetchStub({
      "api.x.ai": async () => modelResponse(500),
    });
    const failed = await post(
      { text: "Amount due today.", language: "en-CA" },
      { Accept: "application/x-ndjson" }
    );
    assert.equal(failed.status, 200);
    const failedLines = (await failed.text()).trim().split("\n").map((line) => JSON.parse(line));
    assert.equal(
      failedLines.at(-1).error,
      "We couldn't clarify that text. Please try again."
    );
    assert.equal(failedLines.at(-1).error.includes("test-key"), false);

    const plain = await post({ text: "Amount due today.", language: "en-CA" });
    assert.equal(plain.status, 502);
    const body = await plain.json();
    assert.equal(body.error, "We couldn't clarify that text. Please try again.");
    assert.equal(JSON.stringify(body).includes("test-key"), false);
  });
});
