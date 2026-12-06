import { expect, test } from "@playwright/test";
import { mockApi, pasteAndCheck, clarify } from "../helpers/texligent.js";

test("privacy, the source link, and the format list stay honest", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?texligent");
  await expect(
    page.getByText("Nothing is saved. Photos are read by Microsoft Azure, and the words are explained by xAI Grok.")
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Built on TexDio" })).toHaveAttribute(
    "href",
    "https://texdio.vercel.app"
  );
  const github = page.getByRole("link", { name: "GitHub" });
  await expect(github).toHaveAttribute("href", "https://github.com/Parva9eh/TexDio/tree/clarify");
  await expect(github).toHaveAttribute("target", "_blank");
  await expect(page.locator("header").getByRole("button", { name: "Privacy" })).toHaveCount(0);

  await page.getByRole("button", { name: "Privacy" }).click();
  const dialog = page.getByRole("dialog", { name: "How we handle your data" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("do not create an account");
  await expect(dialog).toContainText("share link");
  await expect(dialog).toContainText("Microsoft Azure");
  await expect(dialog).toContainText("xAI Grok");
  // Listen is described by provider, not by a single voice name.
  await expect(dialog).toContainText("depending on the language");
  await expect(dialog).toContainText("not legal, medical, or financial advice");
  await expect(page.getByRole("button", { name: "Close privacy information" })).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.locator(".modal").locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Privacy" })).toBeFocused();

  await page.getByRole("button", { name: "Privacy" }).click();
  await page.locator(".modal-overlay").click({ position: { x: 8, y: 8 } });
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "Which formats work" }).click();
  const formats = page.getByRole("dialog", { name: "Which formats work" });
  await expect(formats).toContainText("Photo: JPEG, PNG, WebP, GIF, or HEIC");
  await expect(formats).toContainText("Pasted text");
  await expect(formats).toContainText("PDF and Word");
});

test("a paste is not written into browser storage", async ({ page }) => {
  const secret = "UNIQUE-PASTE-9f3c";
  await mockApi(page);
  await pasteAndCheck(page, secret);
  await clarify(page);
  await expect(page.getByRole("heading", { name: "What this is" })).toBeVisible();
  const stored = await page.evaluate(() => ({
    local: JSON.stringify(localStorage),
    session: JSON.stringify(sessionStorage),
  }));
  expect(stored.local.includes(secret)).toBe(false);
  expect(stored.session.includes(secret)).toBe(false);
});
