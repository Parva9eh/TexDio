import path from "node:path";
import { expect, test } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { SERVICE_DOWN, liveText, mockApi, RESULT } from "../helpers/texligent.js";

const letter = path.join(path.dirname(fileURLToPath(import.meta.url)), "../fixtures/letter.png");

test("a photo is sent as a jpeg and the button waits", async ({ page }) => {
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
        body: `${JSON.stringify({ stage: "reading" })}\n${JSON.stringify({ stage: "writing" })}\n${JSON.stringify({ result: RESULT })}\n`,
      });
    },
  });

  await page.goto("/?texligent");
  await page.locator('input[type="file"]').setInputFiles(letter);
  await expect(page.getByText("letter.png")).toBeVisible();
  await expect(page.locator('img[alt="Selected text"]')).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox", { name: /covered personal info/ }).check();
  await page.getByRole("button", { name: "Clarify" }).click();
  await expect(liveText(page, "status", "Reading the photo…")).toBeVisible();
  await expect(page.getByRole("button", { name: "Clarify" })).toHaveAttribute("aria-disabled", "true");
  release();
  await expect(page.getByRole("heading", { name: "What this is" })).toBeVisible();

  const body = calls.clarify[0].body;
  expect(calls.clarify[0].contentType).toContain("multipart/form-data");
  expect(body).toContain('filename="letter.jpg"');
  expect(body).toContain("en-CA");
});

test("unsupported files stay on the page", async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto("/?texligent");
  const input = page.locator('input[type="file"]');
  for (const name of ["notes.pdf", "scan.bmp", "page.tif"]) {
    await input.setInputFiles({
      name,
      mimeType: "application/octet-stream",
      buffer: Buffer.from("nope"),
    });
    await expect(liveText(page, "alert", "That format is in development. Paste the text for now.")).toBeVisible();
  }
  expect(calls.clarify).toHaveLength(0);
});

test("a stream error and a plain 413 use the current messages", async ({ page }) => {
  await mockApi(page, {
    clarify: async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/x-ndjson",
        body: `${JSON.stringify({ error: "We couldn't read that image. Please try a clear JPEG, PNG, or HEIC photo." })}\n`,
      });
    },
  });
  await page.goto("/?texligent");
  await page.locator('input[type="file"]').setInputFiles(letter);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox", { name: /covered personal info/ }).check();
  await page.getByRole("button", { name: "Clarify" }).click();
  await expect(
    liveText(page, "alert", "We couldn't read that image. Please try a clear JPEG, PNG, or HEIC photo.")
  ).toBeVisible();

  await page.unroute("**/api/clarify");
  await page.route("**/api/clarify", async (route) => {
    await route.fulfill({ status: 413, contentType: "text/plain", body: "too long" });
  });
  await page.getByRole("button", { name: "Clarify" }).click();
  await expect(liveText(page, "alert", "Something went wrong. Please try again.")).toBeVisible();
  expect(SERVICE_DOWN).not.toContain("API");
});

test("a HEIC file keeps its name, and pasted text does not replace the file", async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto("/?texligent");
  await page.locator('input[type="file"]').setInputFiles({
    name: "scan.heic",
    mimeType: "image/heic",
    buffer: Buffer.from("heic"),
  });
  await expect(page.getByText("scan.heic")).toBeVisible();
  await expect(page.locator('img[alt="Selected text"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Paste text" }).click();
  await page.locator("#clarify-text").fill("Spare pasted words.");
  await expect(page.getByText("The file will be used.")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox", { name: /covered personal info/ }).check();
  await page.getByRole("button", { name: "Clarify" }).click();
  await expect(page.getByRole("heading", { name: "What this is" })).toBeVisible();
  expect(calls.clarify[0].contentType).toContain("multipart/form-data");
  expect(calls.clarify[0].body).toContain('filename="scan.heic"');
});
