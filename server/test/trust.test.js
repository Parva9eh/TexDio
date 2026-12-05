import assert from "node:assert/strict";
import http from "node:http";
import { after, describe, test } from "node:test";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import express from "express";
import cookieParser from "cookie-parser";
import { installFetchStub, restoreFetch } from "./helpers/fetchStub.js";

const storageRoot = await fs.mkdtemp(path.join(os.tmpdir(), "texdio-trust-"));
process.env.STORAGE_ROOT = storageRoot;

after(async () => {
  await fs.rm(storageRoot, { recursive: true, force: true });
});

function allowHeaders(res) {
  return Object.keys(res.headers).filter((name) =>
    name.startsWith("access-control-allow")
  );
}

function request(port, { method = "GET", path: urlPath = "/api/health", origin, headers = {}, body }) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: urlPath,
        method,
        headers: {
          ...(origin === undefined ? {} : { Origin: origin }),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      }
    );
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function listen(app) {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  return {
    port: server.address().port,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

describe("who the API trusts", { concurrency: false }, () => {
  test("demo mode allows the two real sites and rejects every other origin", async () => {
    const previousDemo = process.env.DEMO_MODE;
    const previousClient = process.env.CLIENT_URL;
    process.env.DEMO_MODE = "true";
    process.env.CLIENT_URL = "http://localhost:5173,https://*.vercel.app";
    const { createApp } = await import("../src/app.js");
    const server = await listen(createApp());
    try {
      const allowed = await request(server.port, {
        origin: "https://texligent.vercel.app",
      });
      assert.equal(allowed.headers["access-control-allow-origin"], "https://texligent.vercel.app");
      assert.equal(allowed.headers["access-control-allow-credentials"], "true");

      const texdio = await request(server.port, {
        origin: "https://texdio.vercel.app",
      });
      assert.equal(texdio.headers["access-control-allow-origin"], "https://texdio.vercel.app");
      assert.equal(texdio.headers["access-control-allow-credentials"], "true");

      for (const origin of ["https://attacker-app.vercel.app", "https://evil.example", "null"]) {
        const blocked = await request(server.port, { origin });
        assert.equal(blocked.headers["access-control-allow-origin"], undefined);
      }

      const preflight = await request(server.port, {
        method: "OPTIONS",
        origin: "https://evil.example",
        headers: { "Access-Control-Request-Method": "POST" },
      });
      assert.deepEqual(allowHeaders(preflight), []);
    } finally {
      if (previousDemo == null) delete process.env.DEMO_MODE;
      else process.env.DEMO_MODE = previousDemo;
      if (previousClient == null) delete process.env.CLIENT_URL;
      else process.env.CLIENT_URL = previousClient;
      await server.close();
    }
  });

  test("a cookie alone cannot change job text", async () => {
    const [{ createJob, updateJob, JobStatus }, { default: textRouter }, { errorHandler }, { ownerCookieName }] =
      await Promise.all([
        import("../src/store/jobStore.js"),
        import("../src/routes/jobs/text.js"),
        import("../src/middleware/errorHandler.js"),
        import("../src/utils/ownerCookie.js"),
      ]);
    const job = await createJob({ sourceType: "text", sourceValue: "pasted" });
    await updateJob(job.id, { status: JobStatus.READY, text: "Hello" });

    const app = express();
    app.use(cookieParser());
    app.use(express.json());
    app.use("/api/jobs/:id", textRouter);
    app.use(errorHandler);
    const server = await listen(app);
    try {
      const cookieOnly = await request(server.port, {
        method: "PATCH",
        path: `/api/jobs/${job.id}/text`,
        headers: {
          "Content-Type": "application/json",
          Cookie: `${ownerCookieName(job.id)}=${job.ownerToken}`,
        },
        body: JSON.stringify({ text: "Changed" }),
      });
      assert.equal(cookieOnly.status, 403);

      const withHeader = await request(server.port, {
        method: "PATCH",
        path: `/api/jobs/${job.id}/text`,
        headers: {
          "Content-Type": "application/json",
          "X-Job-Owner-Token": job.ownerToken,
        },
        body: JSON.stringify({ text: "Changed" }),
      });
      assert.equal(withHeader.status, 200);
    } finally {
      await server.close();
    }
  });

  test("JOBS_ENABLED=false hides jobs and share and leaves clarify working", async () => {
    const previous = process.env.JOBS_ENABLED;
    process.env.JOBS_ENABLED = "false";
    const { createApp } = await import("../src/app.js");
    const server = await listen(createApp());
    try {
      assert.equal((await request(server.port, { path: "/api/jobs/abc" })).status, 404);
      assert.equal(
        (await request(server.port, { method: "POST", path: "/api/jobs/text" })).status,
        404
      );
      assert.equal((await request(server.port, { path: "/api/share/abc" })).status, 404);
      assert.equal((await request(server.port, { path: "/api/health" })).status, 200);
      const before = await fs.readdir(storageRoot).catch(() => []);
      const clarify = await request(server.port, {
        method: "POST",
        path: "/api/clarify",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      assert.equal(clarify.status, 400);
      const after = await fs.readdir(storageRoot).catch(() => []);
      assert.deepEqual(after, before);
    } finally {
      if (previous == null) delete process.env.JOBS_ENABLED;
      else process.env.JOBS_ENABLED = previous;
      await server.close();
    }
  });
});

describe("letter text stays out of logs", { concurrency: false }, () => {
  test("a truncated JSON body is not written to the error log", async () => {
    const { errorHandler } = await import("../src/middleware/errorHandler.js");
    const app = express();
    app.use(express.json());
    app.post("/api/clarify", (_req, res) => res.json({ ok: true }));
    app.use(errorHandler);
    const server = await listen(app);
    const secret = "MY SECRET LETTER ACCT 12345 oops";
    const logs = [];
    const original = console.error;
    console.error = (...args) => {
      logs.push(args.map((part) => String(part)).join(" "));
    };
    try {
      const response = await request(server.port, {
        method: "POST",
        path: "/api/clarify",
        headers: { "Content-Type": "application/json" },
        body: `{"text":"${secret}`,
      });
      assert.equal(response.status, 400);
      const logged = logs.join("\n");
      assert.equal(logged.includes(secret), false);
      assert.equal(logged.includes("ACCT 12345"), false);
    } finally {
      console.error = original;
      await server.close();
    }
  });

  test("an xAI error that quotes the letter is not logged or returned", async () => {
    const phrase = "SECRET MIDDLE PHRASE";
    const letter = `${"Opening words. ".repeat(12)}${phrase} stays later in the letter.`;
    assert.ok(letter.indexOf(phrase) > 80);
    process.env.XAI_API_KEY = "test-key-should-not-log";
    installFetchStub({
      "api.x.ai": async () =>
        new Response(
          JSON.stringify({
            error: { message: `provider quoted ${phrase} from the middle`, code: "invalid" },
          }),
          { status: 400, headers: { "content-type": "application/json" } }
        ),
    });
    const logs = [];
    const original = console.error;
    console.error = (...args) => {
      logs.push(args.map((part) => String(part)).join(" "));
    };
    try {
      const { clarifyText } = await import("../src/services/clarifyService.js");
      const error = await clarifyText({ text: letter, language: "en-CA" }).then(
        () => null,
        (err) => err
      );
      assert.equal(error.status, 502);
      assert.equal(error.detail, undefined);
      const logged = logs.join("\n");
      assert.equal(logged.includes(phrase), false);
      assert.equal(logged.includes("test-key-should-not-log"), false);
      assert.equal(String(error.message).includes(phrase), false);
    } finally {
      console.error = original;
      restoreFetch();
      delete process.env.XAI_API_KEY;
    }
  });
});
