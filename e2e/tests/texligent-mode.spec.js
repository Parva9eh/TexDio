import { expect, test } from "@playwright/test";
import { mockApi } from "../helpers/texligent.js";

test("texligent mode is chosen by the query or the host", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?texligent");
  await expect(page).toHaveTitle("Texligent: understand any text");
  await expect(page.getByRole("heading", { level: 1, name: "Understand any text" })).toBeVisible();

  await page.goto("/");
  await expect(page).toHaveTitle(/TexDio/);

  await page.goto("http://texligent.localhost:5173/");
  await expect(page).toHaveTitle("Texligent: understand any text");
});
