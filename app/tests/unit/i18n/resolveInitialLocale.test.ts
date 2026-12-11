import { describe, expect, test } from "vitest";
import { resolveInitialLocale } from "@/i18n/resolveInitialLocale";

const baseOptions = {
  pathname: "/",
  isPrerendering: false,
  preferredLocale: null,
  browserLanguage: "en-US",
  supportedLocales: ["de", "en"],
  defaultLocale: "de",
};

describe("resolveInitialLocale", () => {
  test("uses a supported locale prefix from the URL", () => {
    expect(
      resolveInitialLocale({
        ...baseOptions,
        pathname: "/en/pricing/",
        preferredLocale: "de",
      })
    ).toBe("en");
  });

  test("uses the default locale while prerendering an unprefixed route", () => {
    expect(
      resolveInitialLocale({
        ...baseOptions,
        isPrerendering: true,
        preferredLocale: "en",
      })
    ).toBe("de");
  });

  test("uses a supported saved preference on a runtime unprefixed route", () => {
    expect(
      resolveInitialLocale({ ...baseOptions, preferredLocale: "de" })
    ).toBe("de");
  });

  test("falls back to a supported browser language", () => {
    expect(
      resolveInitialLocale({
        ...baseOptions,
        preferredLocale: "fr",
        browserLanguage: "en-GB",
      })
    ).toBe("en");
  });

  test("falls back to the default when preferences are unsupported", () => {
    expect(
      resolveInitialLocale({
        ...baseOptions,
        preferredLocale: "fr",
        browserLanguage: "es-ES",
      })
    ).toBe("de");
  });

  test("requires a configured default locale", () => {
    expect(() =>
      resolveInitialLocale({ ...baseOptions, defaultLocale: undefined })
    ).toThrow("A default locale must be configured");
  });
});
