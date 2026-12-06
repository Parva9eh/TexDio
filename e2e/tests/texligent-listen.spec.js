import { expect, test } from "@playwright/test";
import { LIMIT_UNKNOWN, SERVICE_DOWN, mockApi, silentWav } from "../helpers/texligent.js";

async function openSample(page) {
  await page.goto("/?texligent");
  await page.getByRole("button", { name: "No letter handy? Try an example" }).click();
  await expect(page.getByRole("button", { name: "Listen" })).toBeVisible();
}

test("Listen speaks the sample once and can be played again from memory", async ({ page }) => {
  const calls = await mockApi(page, { speakSeconds: 0.4 });
  await openSample(page);
  await page.getByRole("button", { name: "Listen" }).click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Listen" })).toBeVisible();
  await page.getByRole("button", { name: "Listen" }).click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();

  expect(calls.speak).toHaveLength(1);
  // The summary already says this is a sample, so that sentence is not spoken again.
  expect(calls.speak[0].body.text.startsWith("This is a sample power bill.")).toBe(true);
  expect(calls.speak[0].body.text.includes("Not legal advice")).toBe(false);
  expect(calls.speak[0].body.language).toBe("en-CA");
});

test("Listen errors stay in the speech note", async ({ page }) => {
  const cases = [
    {
      status: 429,
      body: { error: "Clarify limit reached for this hour. Please try again later." },
      note: LIMIT_UNKNOWN,
    },
    { status: 404, body: { error: "missing" }, note: "Listen isn't available on the server yet. Please try again later." },
    {
      status: 503,
      body: { error: "Clarify is temporarily unavailable. Please try again later." },
      note: "Clarify is temporarily unavailable. Please try again later.",
    },
  ];

  for (const item of cases) {
    await mockApi(page, {
      speak: async (route) => {
        await route.fulfill({
          status: item.status,
          contentType: "application/json",
          body: JSON.stringify(item.body),
        });
      },
    });
    await openSample(page);
    await page.getByRole("button", { name: "Listen" }).click();
    await expect(page.locator(".clarify-speech-note")).toHaveText(item.note);
  }

  await mockApi(page, {
    speak: async (route) => route.abort(),
  });
  await openSample(page);
  await page.getByRole("button", { name: "Listen" }).click();
  await expect(page.locator(".clarify-speech-note")).toHaveText(SERVICE_DOWN);
});

test("a blocked voice tells the reader to tap Listen again", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new Error("blocked"));
  });
  await mockApi(page);
  await openSample(page);
  await page.getByRole("button", { name: "Listen" }).click();
  await expect(page.locator(".clarify-speech-note")).toHaveText("Tap Listen again to start the voice.");
});

test("Persian Listen sends that language tag", async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto("/?texligent");
  await page.getByRole("button", { name: "Paste text" }).click();
  await page.locator("#clarify-text").fill("A short note.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#clarify-language").selectOption("fa-IR");
  await page.getByRole("button", { name: "1 Add" }).click();
  await page.getByRole("button", { name: "No letter handy? Try an example" }).click();
  await page.getByRole("button", { name: "Listen" }).click();
  await expect.poll(() => calls.speak.length).toBe(1);
  expect(calls.speak[0].body.language).toBe("fa-IR");
});
