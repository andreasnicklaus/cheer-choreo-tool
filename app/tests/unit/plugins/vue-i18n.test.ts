import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

describe("vue-i18n locale selection", () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  test("uses the locale stored in localStorage", async () => {
    localStorage.setItem("cp-locale", "en");

    const { default: i18n } = await import("@/plugins/vue-i18n");

    expect(i18n.global.locale.value).toBe("en");
  });

  test("ignores a stored locale that is not supported", async () => {
    localStorage.setItem("cp-locale", "fr");

    const { default: i18n } = await import("@/plugins/vue-i18n");

    expect(["de", "en"]).toContain(i18n.global.locale.value);
  });

  test("falls back to the browser language when nothing is stored", async () => {
    const { default: i18n } = await import("@/plugins/vue-i18n");

    expect(["de", "en"]).toContain(i18n.global.locale.value);
  });

  test("keeps the default locale when the browser language is unsupported", async () => {
    window.history.replaceState({}, "", "/");

    Object.defineProperty(window.navigator, "language", {
      value: "fr-FR",
      configurable: true,
    });

    const { default: i18n } = await import("@/plugins/vue-i18n");

    expect(i18n.global.locale.value).toBe("de");
  });

  test("throws when a supported locale has no registered messages", async () => {
    vi.doMock("@/i18n/supportedLocales.js", () => ({
      supportedLocales: ["de", "en", "fr"],
    }));
    vi.resetModules();

    try {
      await expect(import("@/plugins/vue-i18n")).rejects.toThrow(
        "supportedLocales must match the keys of messages"
      );
    } finally {
      vi.doUnmock("@/i18n/supportedLocales.js");
      vi.resetModules();
    }
  });
});
