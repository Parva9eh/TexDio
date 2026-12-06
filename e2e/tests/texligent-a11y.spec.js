import { expect, test } from "@playwright/test";
import { CHECK_MESSAGE, liveText, mockApi, pasteAndCheck } from "../helpers/texligent.js";

test("the page has one heading and the main regions", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?texligent");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.locator("header")).toBeVisible();
  await expect(page.locator("main")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
  await expect(page.getByRole("button", { name: "3 Understand" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "1 Add" })).toHaveAttribute("aria-current", "step");
});

test("the paste flow can be done from the keyboard and focus stays in the page", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?texligent");
  await page.getByRole("button", { name: "Paste text" }).focus();
  await page.keyboard.press("Enter");
  await page.locator("#clarify-text").fill("Hello from the keyboard.");
  await page.getByRole("button", { name: "Continue" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("checkbox", { name: /covered personal info/ })).toBeFocused();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Clarify" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "What this is" })).toBeFocused();
  await expect(liveText(page, "status", "Explanation ready")).toBeVisible();
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
});

test("an error is an alert and focus moves to it", async ({ page }) => {
  await mockApi(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await pasteAndCheck(page);
  await page.getByRole("button", { name: "Clarify" }).click();
  await expect(liveText(page, "alert", CHECK_MESSAGE)).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /covered personal info/ })).toBeFocused();
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
  );
  expect(overflow).toBe(true);
});
