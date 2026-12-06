import { expect, test } from "@playwright/test";
import { LIMIT_UNKNOWN, RESULT, SERVICE_DOWN, liveText, mockApi, pasteAndCheck } from "../helpers/texligent.js";

function successBody() {
  return `${JSON.stringify({ stage: "writing" })}\n${JSON.stringify({ result: RESULT })}\n`;
}

async function failWith(page, fulfill) {
  await mockApi(page, { clarify: async (route) => fulfill(route) });
  await pasteAndCheck(page);
  await page.getByRole("checkbox", { name: /covered personal info/ }).check();
  await page.getByRole("button", { name: "Clarify" }).click();
}

test("each failure stays readable and Clarify can be used again", async ({ page }) => {
  const rows = [
    {
      name: LIMIT_UNKNOWN,
      fulfill: (route) =>
        route.fulfill({
          status: 429,
          contentType: "application/json",
          body: JSON.stringify({ error: "Clarify limit reached for this hour. Please try again later." }),
        }),
    },
    {
      name: "You've used all your tries for this hour. You can try again in about 2 minutes.",
      fulfill: (route) =>
        route.fulfill({
          status: 429,
          headers: { "Retry-After": "120" },
          contentType: "application/json",
          body: JSON.stringify({ error: "Too many requests. Please wait a moment and try again." }),
        }),
    },
    {
      name: "Clarify is temporarily unavailable. Please try again later.",
      fulfill: (route) =>
        route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "Clarify is temporarily unavailable. Please try again later." }),
        }),
    },
    {
      name: "We couldn't clarify that text. Please try again.",
      fulfill: (route) =>
        route.fulfill({
          status: 502,
          contentType: "application/json",
          body: JSON.stringify({ error: "We couldn't clarify that text. Please try again." }),
        }),
    },
    {
      name: "Clarifying the text took too long. Please try again.",
      fulfill: (route) =>
        route.fulfill({
          status: 504,
          contentType: "application/json",
          body: JSON.stringify({ error: "Clarifying the text took too long. Please try again." }),
        }),
    },
    {
      name: "That text is too long. Paste at most 12,000 characters.",
      fulfill: (route) =>
        route.fulfill({
          status: 413,
          contentType: "application/json",
          body: JSON.stringify({ error: "That text is too long. Paste at most 12,000 characters." }),
        }),
    },
    {
      name: SERVICE_DOWN,
      fulfill: (route) => route.abort(),
    },
    {
      name: SERVICE_DOWN,
      fulfill: (route) => route.fulfill({ status: 500, contentType: "text/plain", body: "boom" }),
    },
    {
      name: "Something went wrong. Please try again.",
      fulfill: (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/x-ndjson",
          body: `${JSON.stringify({ stage: "writing" })}\n`,
        }),
    },
    {
      name: "Something went wrong. Please try again.",
      fulfill: (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/x-ndjson",
          body: "not-json\n",
        }),
    },
  ];

  for (const row of rows) {
    await failWith(page, row.fulfill);
    await expect(liveText(page, "alert", row.name)).toBeVisible();
    await expect(page.getByRole("button", { name: "Clarify" })).toBeEnabled();
  }
});

test("a failed try can be followed by a result", async ({ page }) => {
  let attempt = 0;
  await mockApi(page, {
    clarify: async (route) => {
      attempt += 1;
      if (attempt === 1) {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "Clarify is temporarily unavailable. Please try again later." }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/x-ndjson",
        body: successBody(),
      });
    },
  });
  await pasteAndCheck(page);
  await page.getByRole("checkbox", { name: /covered personal info/ }).check();
  await page.getByRole("button", { name: "Clarify" }).click();
  await expect(liveText(page, "alert", /temporarily unavailable/)).toBeVisible();
  await page.getByRole("button", { name: "Clarify" }).click();
  await expect(page.getByRole("heading", { name: "What this is" })).toBeVisible();
});

test("health and the language list can fail without hiding Texligent", async ({ page }) => {
  await mockApi(page, { health: "demo" });
  await page.goto("/?texligent");
  await expect(page.getByRole("heading", { name: "Understand any text" })).toBeVisible();
  await expect(page.getByText("Demo mode")).toHaveCount(0);

  await mockApi(page, { health: "abort", regions: "fail" });
  await pasteAndCheck(page, "Hello from the menu.");
  await expect(page.locator("#clarify-language option")).toHaveCount(12);
});

test("a second click while a request is open does not send another one", async ({ page }) => {
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  const calls = await mockApi(page, {
    clarify: async (route) => {
      await held;
      await route.fulfill({
        status: 200,
        contentType: "application/x-ndjson",
        body: successBody(),
      });
    },
  });
  await pasteAndCheck(page);
  await page.getByRole("checkbox", { name: /covered personal info/ }).check();
  await page.getByRole("button", { name: "Clarify" }).click();
  await expect(liveText(page, "status", "Writing it in plain language…")).toBeVisible();
  // aria-disabled keeps the button focusable. Force the click the way a pointer still can.
  await page.getByRole("button", { name: "Clarify" }).click({ force: true });
  release();
  await expect(page.getByRole("heading", { name: "What this is" })).toBeVisible();
  expect(calls.clarify).toHaveLength(1);
});
