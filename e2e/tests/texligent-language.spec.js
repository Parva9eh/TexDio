import { expect, test } from "@playwright/test";
import { mockApi, pasteAndCheck } from "../helpers/texligent.js";

const RTL = new Set(["ar-SA", "fa-IR"]);

test("every language in the menu is sent, and only right-to-left results flip", async ({ page }) => {
  const calls = await mockApi(page);
  await pasteAndCheck(page, "Pay the amount by Friday.");
  await expect(page.locator("#clarify-language")).toHaveValue("en-CA");
  const values = await page.locator("#clarify-language option").evaluateAll((options) =>
    options.map((option) => option.value)
  );
  expect(values).toContain("en-CA");
  expect(values.length).toBeGreaterThan(1);

  for (const language of values) {
    await pasteAndCheck(page, "Pay the amount by Friday.");
    await page.locator("#clarify-language").selectOption(language);
    await page.getByRole("checkbox", { name: /covered personal info/ }).check();
    await page.getByRole("button", { name: "Clarify" }).click();
    await expect(page.locator(".clarify-result")).toBeVisible();
    const sent = calls.clarify.at(-1).body.language;
    expect(sent).toBe(language);
    await expect(page.locator(".clarify-result")).toHaveAttribute(
      "dir",
      RTL.has(language) ? "rtl" : "ltr"
    );
    await expect(page.locator(".clarify-result")).toHaveAttribute("lang", language);
  }
});
