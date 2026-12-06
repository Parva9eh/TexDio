import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, test } from "node:test";
import sharp from "sharp";
import { PublicMessages } from "../src/utils/userErrors.js";
import { installFetchStub, restoreFetch } from "./helpers/fetchStub.js";
import { startClarifyApp } from "./helpers/clarifyApp.js";

const OCR_TEXT = "Amount due today from the photo.";
const STORAGE = path.resolve("storage");

function storageNames() {
  if (!fs.existsSync(STORAGE)) return [];
  return fs.readdirSync(STORAGE);
}

async function jpeg() {
  return sharp({
    create: { width: 2, height: 2, channels: 3, background: { r: 255, g: 255, b: 255 } },
  })
    .jpeg()
    .toBuffer();
}

function upload(base, { name, type, bytes, accept }) {
  const form = new FormData();
  form.append("language", "en-CA");
  form.append("file", new File([bytes], name, { type }), name);
  return fetch(`${base}/api/clarify`, {
    method: "POST",
    headers: accept ? { Accept: accept } : {},
    body: form,
  });
}

describe("clarify photo path", { concurrency: false }, () => {
  let app;
  const previous = {};

  afterEach(async () => {
    restoreFetch();
    for (const name of ["XAI_API_KEY", "AZURE_VISION_KEY", "AZURE_VISION_ENDPOINT"]) {
      if (previous[name] == null) delete process.env[name];
      else process.env[name] = previous[name];
    }
    await app?.close();
    app = undefined;
  });

  test("a photo is read, then explained, and nothing is stored", async () => {
    previous.XAI_API_KEY = process.env.XAI_API_KEY;
    previous.AZURE_VISION_KEY = process.env.AZURE_VISION_KEY;
    previous.AZURE_VISION_ENDPOINT = process.env.AZURE_VISION_ENDPOINT;
    process.env.XAI_API_KEY = "test-key";
    process.env.AZURE_VISION_KEY = "vision-key";
    process.env.AZURE_VISION_ENDPOINT = "https://example.cognitiveservices.azure.com";
    const before = storageNames();
    let xai = 0;
    installFetchStub({
      "example.cognitiveservices.azure.com": async () =>
        new Response(JSON.stringify({ readResult: { content: OCR_TEXT } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      "api.x.ai": async () => {
        xai += 1;
        return new Response(
          JSON.stringify({
            choices: [
              {
                finish_reason: "stop",
                message: {
                  content: JSON.stringify({
                    documentType: "bill",
                    from: null,
                    summary: "The photo states an amount.",
                    actions: [
                      {
                        step: "The text says this amount is due.",
                        sourceQuote: OCR_TEXT,
                      },
                    ],
                    deadlines: [],
                    amounts: [],
                    contacts: [],
                    unclear: [],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      },
    });
    app = await startClarifyApp({ maxPerHour: 20 });
    const response = await upload(app.base, {
      name: "letter.jpg",
      type: "image/jpeg",
      bytes: await jpeg(),
      accept: "application/x-ndjson",
    });
    assert.equal(response.status, 200);
    const lines = (await response.text()).trim().split("\n").map((line) => JSON.parse(line));
    assert.deepEqual(
      lines.map((line) => line.stage).filter(Boolean),
      ["reading", "writing"]
    );
    assert.equal(lines.at(-1).result.summary, "The photo states an amount.");
    assert.equal(xai, 1);
    assert.deepEqual(storageNames(), before);
  });

  test("missing vision configuration does not call the model", async () => {
    previous.XAI_API_KEY = process.env.XAI_API_KEY;
    previous.AZURE_VISION_KEY = process.env.AZURE_VISION_KEY;
    previous.AZURE_VISION_ENDPOINT = process.env.AZURE_VISION_ENDPOINT;
    process.env.XAI_API_KEY = "test-key";
    delete process.env.AZURE_VISION_KEY;
    delete process.env.AZURE_VISION_ENDPOINT;
    let xai = 0;
    installFetchStub({
      "api.x.ai": async () => {
        xai += 1;
        return new Response("no", { status: 500 });
      },
    });
    app = await startClarifyApp({ maxPerHour: 20 });
    const response = await upload(app.base, {
      name: "letter.jpg",
      type: "image/jpeg",
      bytes: await jpeg(),
    });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, PublicMessages.OCR_UNAVAILABLE);
    assert.equal(xai, 0);
  });

  test("a non-image and a corrupt image are rejected", async () => {
    previous.XAI_API_KEY = process.env.XAI_API_KEY;
    process.env.XAI_API_KEY = "test-key";
    app = await startClarifyApp({ maxPerHour: 20 });
    const pdf = await upload(app.base, {
      name: "letter.pdf",
      type: "application/pdf",
      bytes: Buffer.from("%PDF-1.4"),
    });
    assert.equal(pdf.status, 400);
    assert.match((await pdf.json()).error, /JPEG, PNG/);

    const corrupt = await upload(app.base, {
      name: "letter.jpg",
      type: "image/jpeg",
      bytes: Buffer.from("this is not a jpeg"),
    });
    assert.equal(corrupt.status, 400);
    assert.match((await corrupt.json()).error, /couldn't read that image/);
  });
});
