// sloplint-disable-file TEST-001 -- feature-flag client calls are the service's observable boundary effects
import { describe, test, expect, vi, beforeEach } from "vitest";

// sloplint-disable-next-line COPY-001 -- Unleash is the proper name of the feature-flag client library
vi.mock("unleash-proxy-client", () => {
  return {
    UnleashClient: class {
      start = vi.fn().mockResolvedValue();
      isEnabled = vi.fn().mockReturnValue(true);
    },
  };
});

import FeatureFlagService, {
  FeatureFlagKeys,
} from "@/services/FeatureFlagService";

describe("LineupService", () => {
  describe("isEnabled", () => {
    test("should return true for enabled flags", async () => {
      const result = await FeatureFlagService.isEnabled(
        FeatureFlagKeys.MOBILE_EDITING
      );
      expect(result).toBe(true);
    });

    test("should log a warning for unknown flags", async () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      await FeatureFlagService.isEnabled("unknown-flag");
      expect(warnSpy).toHaveBeenCalledWith(
        expect.any(String),
        "WARN",
        "Unknown feature flag: unknown-flag"
      );
      warnSpy.mockRestore();
    });

    test("should return false for disabled flags", async () => {
      const isEnabled = vi.mocked(FeatureFlagService.unleash.isEnabled);
      isEnabled.mockReturnValue(false);

      try {
        const result = await FeatureFlagService.isEnabled(
          FeatureFlagKeys.MOBILE_EDITING
        );
        expect(result).toBe(false);
      } finally {
        isEnabled.mockReturnValue(true);
      }
    });
  });
});
