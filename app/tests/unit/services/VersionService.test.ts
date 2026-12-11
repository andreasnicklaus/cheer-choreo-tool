import {
  describe,
  test,
  expect,
  vi,
  beforeEach,
  beforeAll,
  afterAll,
} from "vitest";
import ax from "@/services/RequestService";
import VersionService from "@/services/VersionService";
import { isPrerender } from "@/utils/isPrerender";
import { version as packageVersion } from "../../../package.json";

vi.mock("@/services/RequestService", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/utils/isPrerender", () => ({
  isPrerender: vi.fn(() => false),
}));

describe("VersionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    VersionService.resetCache();
  });

  describe("getServerVersion", () => {
    test("should retrieve the server version", async () => {
      const mockResponse = { data: packageVersion };
      ax.get.mockResolvedValue(mockResponse);

      const result = await VersionService.getServerVersion();

      expect(ax.get).toHaveBeenCalledWith("/version");
      expect(result).toEqual(mockResponse.data);
    });

    test("should return null if request fails", async () => {
      const mockError = new Error("Network Error");
      ax.get.mockRejectedValue(mockError);

      await expect(VersionService.getServerVersion()).resolves.toBeNull();

      expect(ax.get).toHaveBeenCalledWith("/version");
    });

    test("should return cached value on second request", async () => {
      ax.get.mockResolvedValueOnce({ data: packageVersion });
      const firstResult = await VersionService.getServerVersion();
      expect(firstResult).toEqual(packageVersion);

      ax.get.mockResolvedValueOnce({ data: "1.0.1" });
      const secondResult = await VersionService.getServerVersion();
      expect(secondResult).toEqual(packageVersion);
    });

    test("should skip the request while prerendering", async () => {
      vi.mocked(isPrerender).mockReturnValueOnce(true);

      await expect(VersionService.getServerVersion()).resolves.toBeNull();

      expect(ax.get).not.toHaveBeenCalled();
    });
  });

  describe("getAppVersion", () => {
    beforeEach(() => {
      vi.resetModules(); // Most important - it clears the cache
      vi.unstubAllEnvs();
    });

    afterAll(() => {
      vi.unstubAllEnvs();
    });

    test("should retrieve the app version from environment variable", () => {
      vi.stubEnv("VITE_VERSION", packageVersion);

      const result = VersionService.getAppVersion();

      expect(result).toBe(packageVersion);
    });
  });

  describe("isVersionNew", () => {
    beforeAll(() => {
      vi.useFakeTimers("modern");
    });
    afterAll(() => {
      vi.useRealTimers();
    });
    test("should return true if app version is within tag time range", () => {
      vi.setSystemTime(new Date(2025, 6, 15));
      const result = VersionService.isVersionNew("0.10.3");
      expect(result).toBeTruthy();
    });

    test("should return false if app version is outside of tag time range", () => {
      vi.setSystemTime(new Date(2025, 6, 16));
      const result = VersionService.isVersionNew("0.10.3");
      expect(result).toBeFalsy();
    });

    test("should return false if version tag is unknown", () => {
      const result = VersionService.isVersionNew("unknown-tag");
      expect(result).toBeFalsy();
    });
  });

  describe("hasMajorMinorMismatch", () => {
    test.each([
      ["1.0", "1.0", false],
      ["1.0", "2.0", true],
      ["1.0", "1.0.5", false],
      ["1.0.0", "1.1", true],
      ["2.0.1", "2.0.9", false],
      [" 1.0 ", "1.0", false],
    ])("compares %s and %s to %s", (a, b, expected) => {
      expect(VersionService.hasMajorMinorMismatch(a, b)).toBe(expected);
    });

    test.each([
      [null, "1.0"],
      ["1.0", null],
      [undefined, "1.0"],
      ["", "1.0"],
      [null, null],
    ])("returns false when a version is missing (%s, %s)", (a, b) => {
      expect(VersionService.hasMajorMinorMismatch(a, b)).toBe(false);
    });

    test("isVersionMismatch and hasVersionMismatch delegate to the comparison", () => {
      expect(VersionService.isVersionMismatch("1.0", "2.0")).toBe(true);
      expect(VersionService.hasVersionMismatch("1.0", "1.0")).toBe(false);
    });
  });
});
