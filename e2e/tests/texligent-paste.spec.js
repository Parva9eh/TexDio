import { expect, test } from "@playwright/test";
import {
  CHECK_MESSAGE,
  EMPTY_RESULT,
  liveText,
  mockApi,
  pasteAndCheck,
  clarify,
} from "../helpers/texligent.js";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

test("pasted text is explained and the quotes stay exact", async ({ page }) => {
  const calls = await mockApi(page);
  await pasteAndCheck(page, "Pay the amount by Friday.");
  await clarify(page);

  await expect(page.getByRole("heading", { name: "What this is" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What to do" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Deadlines and amounts" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Couldn't confirm" })).toBeVisible();
  await expect(page.locator(".clarify-fact__value")).toContainText(["March 15, 2026", "$86.40"]);
  await expect(page.locator("q")).toContainText([
    "Total amount due: $86.40",
    "Pay by March 15, 2026",
    "Total amount due: $86.40",
  ]);
  await expect(page.getByText("Not legal advice. If it's important, confirm with the sender.")).toBeVisible();

  const request = calls.clarify[0];
  expect(request.body).toEqual({ text: "Pay the amount by Friday.", language: "en-CA" });
  expect(request.headers.accept).toContain("application/x-ndjson");

  const deadline = page.getByRole("button", { name: /March 15, 2026/ });
  await deadline.click();
  await expect(deadline).toHaveAttribute("aria-pressed", "true");
  await expect(deadline).toHaveClass(/is-lit/);
  await deadline.click();
  await expect(deadline).toHaveAttribute("aria-pressed", "false");
});

test("an empty explanation shows only what the text is", async ({ page }) => {
  await mockApi(page, { result: EMPTY_RESULT });
  await pasteAndCheck(page);
  await clarify(page);
  await expect(page.getByRole("heading", { name: "What this is" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What to do" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Couldn't confirm" })).toHaveCount(0);
});

test("the example, copy, and start over stay on the page", async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto("/?texligent");
  await page.getByRole("button", { name: "No letter handy? Try an example" }).click();
  await expect(page.getByText("This is a sample, not your text.")).toBeVisible();
  expect(calls.clarify).toHaveLength(0);

  await page.getByRole("button", { name: "Copy" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();

  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.getByRole("button", { name: "1 Add" })).toHaveAttribute("aria-current", "step");
});

test("missing text and an unticked box are named, and nothing is sent", async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto("/?texligent");
  await page.getByRole("button", { name: "2 Check" }).click();
  await expect(liveText(page, "alert", "Upload a file or paste the text first.")).toBeVisible();

  await pasteAndCheck(page);
  await page.getByRole("button", { name: "Clarify" }).click();
  // The checkbox message names the box. The older "Tick the box above first." line is gone.
  await expect(liveText(page, "alert", CHECK_MESSAGE)).toBeVisible();
  expect(calls.clarify).toHaveLength(0);
});
