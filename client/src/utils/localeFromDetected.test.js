import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  localeFromDetected,
  outputLocaleForJob,
} from "./localeFromDetected.js";

const LOCALES = [
  "en-US",
  "en-CA",
  "es-ES",
  "fr-FR",
  "de-DE",
  "it-IT",
  "pt-BR",
  "zh-CN",
  "ja-JP",
  "ko-KR",
  "ar-SA",
  "fa-IR",
];

describe("localeFromDetected", () => {
  it("maps primary tags to preferred regional locales", () => {
    assert.equal(localeFromDetected("es", LOCALES), "es-ES");
    assert.equal(localeFromDetected("fa", LOCALES), "fa-IR");
    assert.equal(localeFromDetected("en", LOCALES), "en-US");
    assert.equal(localeFromDetected("zh", LOCALES), "zh-CN");
  });

  it("accepts full locales and script variants", () => {
    assert.equal(localeFromDetected("fa-IR", LOCALES), "fa-IR");
    assert.equal(localeFromDetected("zh-Hans", LOCALES), "zh-CN");
    assert.equal(localeFromDetected("EN-us", LOCALES), "en-US");
  });

  it("falls back when unknown or empty", () => {
    assert.equal(localeFromDetected("xx", LOCALES), "en-US");
    assert.equal(localeFromDetected(null, LOCALES), "en-US");
    assert.equal(localeFromDetected("", LOCALES), "en-US");
  });
});

describe("outputLocaleForJob", () => {
  it("prefers targetLanguage over detected", () => {
    assert.equal(
      outputLocaleForJob(
        { detectedLanguage: "es", targetLanguage: "fr-FR" },
        LOCALES
      ),
      "fr-FR"
    );
  });

  it("uses detected when no target", () => {
    assert.equal(
      outputLocaleForJob({ detectedLanguage: "ja" }, LOCALES),
      "ja-JP"
    );
  });
});
