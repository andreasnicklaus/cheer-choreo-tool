import ColorService from "@/services/ColorService";
import { test, expect, vi, beforeEach, afterEach, describe } from "vitest";

describe("ColorService", () => {
  describe("getRandom", () => {
    beforeEach(() => {
      vi.spyOn(global.Math, "random").mockReturnValue(0);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test("should return a random color", () => {
      const result = ColorService.getRandom();

      expect(result).toBe("#FF8888");
    });

    test("should return a random color not already used", () => {
      const result = ColorService.getRandom(["#FF8888"]);

      expect(result).toBe("#FF0000");
    });

    test("should fall back to the full palette when every color is used", () => {
      const allColors = [
        "#FF8888",
        "#FF0000",
        "#5555FF",
        "#00FF00",
        "#00AAFF",
        "#FF00AA",
        "#FF99FF",
        "#FFBDF6",
        "#A2FBA2",
        "#96DBFD",
        "#FF1493",
        "#C71585",
        "#4B0082",
        "#9400D3",
        "#6A5ACD",
        "#8B0000",
        "#FF4500",
        "#FF8C00",
        "#006400",
        "#228B22",
        "#00008B",
        "#0000FF",
        "#1E90FF",
        "#A52A2A",
        "#008080",
        "#48D1CC",
        "#00FFFF",
        "#2F4F4F",
        "#FFFF00",
      ];

      const result = ColorService.getRandom(allColors);

      expect(allColors).toContain(result);
    });
  });
});
