import { afterEach, describe, expect, test } from "vitest";
import {
  allSlugs,
  canonicalSlug,
  defaultLocale,
  localizedRoute,
  routeSlugs,
} from "@/router/routeSlugs";

describe("routeSlugs", () => {
  test("canonicalSlug returns null for an unknown route key", () => {
    expect(canonicalSlug("DoesNotExist", "de")).toBeNull();
  });

  test("canonicalSlug returns the slug of the requested locale", () => {
    expect(canonicalSlug("About", "en")).toBe("about");
  });

  test("canonicalSlug falls back to the default locale for an unknown locale", () => {
    expect(defaultLocale).toBe("de");
    expect(canonicalSlug("Pricing", "fr")).toBe("preise");
  });

  test("allSlugs returns an empty list for an unknown route key", () => {
    expect(allSlugs("DoesNotExist")).toEqual([]);
  });

  test("allSlugs returns the distinct slugs of a route key", () => {
    expect(allSlugs("Pricing")).toEqual(["preise", "pricing"]);
    expect(allSlugs("Home")).toEqual([""]);
  });

  test("localizedRoute keeps the locale root for routes without a slug", () => {
    expect(localizedRoute("Home", "de")).toEqual({ path: "/de" });
  });

  test("localizedRoute builds the path from the localized slug", () => {
    expect(localizedRoute("Contact", "en")).toEqual({ path: "/en/contact" });
  });

  describe("fallbacks for incomplete slug maps", () => {
    afterEach(() => {
      delete routeSlugs.LocaleOnly;
      delete routeSlugs.Empty;
    });

    test("falls back to the first defined slug when the default locale is missing", () => {
      routeSlugs.LocaleOnly = { en: "locale-only" };

      expect(canonicalSlug("LocaleOnly", "de")).toBe("locale-only");
    });

    test("returns null when a route key has no slugs at all", () => {
      routeSlugs.Empty = {};

      expect(canonicalSlug("Empty", "de")).toBeNull();
    });
  });
});
