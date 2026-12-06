import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { clearSpeechTokenCache } from "../src/services/ttsService.js";
import { speakExplanation } from "../src/services/clarifySpeech.js";
import { PublicMessages } from "../src/utils/userErrors.js";
import { installFetchStub, restoreFetch } from "./helpers/fetchStub.js";

describe("azure read aloud", { concurrency: false }, () => {
  afterEach(() => {
    restoreFetch();
    clearSpeechTokenCache();
    delete process.env.XAI_API_KEY;
    delete process.env.AZURE_SPEECH_KEY;
    delete process.env.AZURE_SPEECH_REGION;
  });

  test("a full fa-IR tag uses Azure and escapes the text", async () => {
    process.env.XAI_API_KEY = "test-key-should-not-be-used";
    process.env.AZURE_SPEECH_KEY = "azure-key";
    process.env.AZURE_SPEECH_REGION = "westus";
    clearSpeechTokenCache();

    let tokenCalls = 0;
    let xaiCalls = 0;
    const ssml = [];
    installFetchStub({
      "api.x.ai": async () => {
        xaiCalls += 1;
        return new Response("no", { status: 500 });
      },
      "westus.api.cognitive.microsoft.com": async () => {
        tokenCalls += 1;
        return new Response("azure-token", { status: 200 });
      },
      "westus.tts.speech.microsoft.com": async (_input, init) => {
        ssml.push(String(init.body));
        return new Response(Buffer.from("audio"), {
          status: 200,
          headers: { "content-type": "audio/mpeg" },
        });
      },
    });

    const first = await speakExplanation({
      text: "Pay <now> & soon",
      language: "fa-IR",
    });
    const second = await speakExplanation({
      text: "Pay <now> & soon",
      language: "fa-IR",
    });

    assert.equal(xaiCalls, 0);
    assert.equal(tokenCalls, 1);
    assert.equal(first.mime, "audio/mpeg");
    assert.equal(second.audio.length, first.audio.length);
    assert.match(ssml[0], /xml:lang="fa-IR"/);
    assert.match(ssml[0], /name="fa-IR-FaridNeural"/);
    assert.match(ssml[0], /Pay &lt;now&gt; &amp; soon/);
  });

  test("missing speech configuration uses the public unavailable message", async () => {
    delete process.env.AZURE_SPEECH_KEY;
    delete process.env.AZURE_SPEECH_REGION;
    const error = await speakExplanation({ text: "Hello there.", language: "fa-IR" }).then(
      () => null,
      (err) => err
    );
    assert.equal(error.status, 503);
    assert.equal(error.message, PublicMessages.SPEECH_UNAVAILABLE);
  });
});
