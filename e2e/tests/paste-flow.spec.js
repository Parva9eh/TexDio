import { test, expect } from "@playwright/test";

/**
 * E2E with API mocked so CI does not need Azure keys.
 * Covers: load app → paste text path → export UI after generate mock.
 */
test.describe("TexDio paste flow (mocked API)", () => {
  test.beforeEach(async ({ page }) => {
    const jobId = "e2e-job-0001";
    const ownerToken = "e2e-owner-token-0123456789abcdef01234567";

    await page.route("**/api/health", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          version: "2.0.0",
          demoMode: false,
          audioFormat: "mp3",
        }),
      });
    });

    await page.route("**/api/regions", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            locale: "en-US",
            lang: "English (US)",
            gender: "Female",
            voice: "en-US-JennyNeural",
          },
          {
            locale: "en-US",
            lang: "English (US)",
            gender: "Male",
            voice: "en-US-GuyNeural",
          },
        ]),
      });
    });

    await page.route("**/api/jobs/text", async (route) => {
      if (route.request().method() !== "POST") {
        return route.fallback();
      }
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: jobId,
          ownerToken,
          status: "ready",
          sourceType: "paste",
          text: "Hello from Playwright E2E.",
          detectedLanguage: "en",
          detectedLanguageName: "English",
          ocrWords: [],
          hasImage: false,
          imageUrl: null,
          translatedText: null,
          targetLanguage: null,
          voice: null,
          audioReady: false,
          error: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }),
      });
    });

    await page.route(`**/api/jobs/${jobId}/speech`, async (route) => {
      if (route.request().method() !== "POST") {
        return route.fallback();
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: jobId,
          status: "ready",
          sourceType: "paste",
          text: "Hello from Playwright E2E.",
          detectedLanguage: "en",
          detectedLanguageName: "English",
          ocrWords: [],
          hasImage: false,
          audioReady: true,
          voice: "en-US-JennyNeural",
          targetLanguage: "en-US",
          reusedCache: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }),
      });
    });

    // Signed media GETs — return tiny fake payloads
    await page.route(`**/api/jobs/${jobId}/**`, async (route) => {
      const url = route.request().url();
      if (route.request().method() !== "GET") {
        return route.fallback();
      }
      if (url.includes("/audio")) {
        await route.fulfill({
          status: 200,
          contentType: "audio/mpeg",
          body: Buffer.from([0xff, 0xfb, 0x90, 0x00]),
        });
        return;
      }
      if (url.includes("/text/download")) {
        await route.fulfill({
          status: 200,
          contentType: "text/plain",
          body: "Hello from Playwright E2E.",
        });
        return;
      }
      await route.fulfill({ status: 200, body: "" });
    });

    await page.goto("/");
  });

  test("loads home and creates a paste job then generates audio UI", async ({
    page,
  }) => {
    await expect(page.getByText("TexDio").first()).toBeVisible();

    // Stepper: switch to Text & Audio (paste path when no job)
    await page.getByRole("button", { name: /Text & Audio/i }).click();

    const textArea = page.locator("#pasted-text");
    await expect(textArea).toBeVisible({ timeout: 10_000 });
    await textArea.fill("Hello from Playwright E2E.");
    await page.getByRole("button", { name: /^Continue$/i }).click();

    // After job create, workspace shows generate controls
    await expect(
      page.getByRole("button", { name: /Generate audio file/i })
    ).toBeVisible({ timeout: 15_000 });

    await page.getByRole("button", { name: /Generate audio file/i }).click();

    await expect(
      page.getByRole("link", { name: /Download all/i })
    ).toBeVisible({ timeout: 15_000 });
  });
});

test.describe("TexDio first paint", () => {
  test("shows the homepage without waiting for the API", async ({ page }) => {
    const delayThenAbort = async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 15_000));
      await route.abort();
    };

    await page.route("**/api/health", delayThenAbort);
    await page.route("**/api/regions", delayThenAbort);
    await page.route("**/api/jobs/**", delayThenAbort);

    await page.goto("/");

    await expect(
      page.getByText("Turn images into text and audio")
    ).toBeVisible({ timeout: 5_000 });
    await expect(
      page.getByRole("button", { name: /Try with sample image/i })
    ).toBeVisible();
    await expect(page.locator("main.main--centered")).toHaveCount(0);
  });
});

