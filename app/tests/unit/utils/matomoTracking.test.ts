import { afterEach, describe, expect, test, vi } from "vitest";
import { track, trackGoal } from "@/utils/matomoTracking";

describe("Matomo tracking", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("pushes event category, action, name, and value", () => {
    const queue: (string | number | boolean)[][] = [];
    vi.stubGlobal("window", { _paq: queue });

    track("import", "MembersImported", undefined, 3);

    expect(queue).toEqual([["trackEvent", "import", "MembersImported", "", 3]]);
  });

  test("does nothing when Matomo is unavailable", () => {
    vi.stubGlobal("window", {});

    expect(() => track("editor", "EditorOpened")).not.toThrow();
    expect(() => trackGoal(2)).not.toThrow();
  });

  test("does nothing during prerendering", () => {
    const queue: (string | number | boolean)[][] = [];
    vi.stubGlobal("window", { __PRERENDER__: true, _paq: queue });

    track("editor", "EditorOpened");
    trackGoal(2);

    expect(queue).toEqual([]);
  });

  test("pushes conversion goals without changing their IDs", () => {
    const queue: (string | number | boolean)[][] = [];
    vi.stubGlobal("window", { _paq: queue });

    trackGoal(3);

    expect(queue).toEqual([["trackGoal", 3]]);
  });
});
