import { describe, test, expect } from "vitest";
import {
  searchChoreos,
  groupChoreosBySeason,
  type SearchableChoreo,
} from "@/utils/choreoSearch";

const choreo = (
  id: string,
  overrides: Partial<SearchableChoreo> = {}
): SearchableChoreo => ({
  id,
  name: `Choreo ${id}`,
  teamName: "Team",
  seasonName: "Season",
  seasonYear: 2025,
  seasonId: "season-1",
  createdAt: "2025-01-01T00:00:00.000Z",
  ...overrides,
});

describe("searchChoreos", () => {
  const choreos = [
    choreo("1", {
      name: "Cup 2025",
      teamName: "Juniors",
      seasonName: "Summer Season",
      seasonYear: 2025,
    }),
    choreo("2", {
      name: "Regionals",
      teamName: "Seniors",
      seasonName: "Winter Season",
      seasonYear: 2024,
    }),
    choreo("3", {
      name: "Nationals",
      teamName: "Juniors",
      seasonName: "Summer Season",
      seasonYear: 2025,
    }),
  ];

  test("returns all choreos for a blank term", () => {
    expect(searchChoreos(choreos, "")).toEqual(choreos);
    expect(searchChoreos(choreos, "   ")).toEqual(choreos);
    expect(searchChoreos(choreos, null)).toEqual(choreos);
    expect(searchChoreos(choreos, undefined)).toEqual(choreos);
  });

  test("matches on choreo name", () => {
    expect(searchChoreos(choreos, "nationals").map((c) => c.id)).toEqual(["3"]);
  });

  test("matches on team name", () => {
    expect(searchChoreos(choreos, "seniors").map((c) => c.id)).toEqual(["2"]);
  });

  test("matches on season name", () => {
    expect(searchChoreos(choreos, "winter").map((c) => c.id)).toEqual(["2"]);
  });

  test("matches on season year", () => {
    expect(searchChoreos(choreos, "2024").map((c) => c.id)).toEqual(["2"]);
  });

  test("is case insensitive", () => {
    expect(searchChoreos(choreos, "JUNIORS").map((c) => c.id)).toEqual([
      "1",
      "3",
    ]);
  });

  test("tolerates typos", () => {
    expect(searchChoreos(choreos, "nasionals").map((c) => c.id)).toEqual(["3"]);
    expect(searchChoreos(choreos, "juniur").map((c) => c.id)).toEqual([
      "1",
      "3",
    ]);
  });

  test("requires every word to match (AND semantics)", () => {
    expect(searchChoreos(choreos, "juniors 2025").map((c) => c.id)).toEqual([
      "1",
      "3",
    ]);
    expect(searchChoreos(choreos, "juniors 2010").map((c) => c.id)).toEqual([]);
  });

  test("returns an empty list when nothing matches", () => {
    expect(searchChoreos(choreos, "xyzzy")).toEqual([]);
  });

  test("does not mutate the input list", () => {
    const before = [...choreos];
    searchChoreos(choreos, "juniors");
    expect(choreos).toEqual(before);
  });
});

describe("groupChoreosBySeason", () => {
  test("groups choreos of the same season into one section", () => {
    const sections = groupChoreosBySeason([
      choreo("1", { seasonId: "s1", seasonName: "Summer", seasonYear: 2025 }),
      choreo("2", { seasonId: "s1", seasonName: "Summer", seasonYear: 2025 }),
    ]);
    expect(sections).toHaveLength(1);
    expect(sections[0].choreos.map((c) => c.id)).toEqual(["1", "2"]);
    expect(sections[0].seasonName).toBe("Summer");
    expect(sections[0].seasonYear).toBe(2025);
  });

  test("orders sections by season year descending", () => {
    const sections = groupChoreosBySeason([
      choreo("1", { seasonId: "s2023", seasonYear: 2023 }),
      choreo("2", { seasonId: "s2025", seasonYear: 2025 }),
      choreo("3", { seasonId: "s2024", seasonYear: 2024 }),
    ]);
    expect(sections.map((s) => s.seasonYear)).toEqual([2025, 2024, 2023]);
  });

  test("breaks year ties by season name", () => {
    const sections = groupChoreosBySeason([
      choreo("1", { seasonId: "sB", seasonYear: 2025, seasonName: "Winter" }),
      choreo("2", { seasonId: "sA", seasonYear: 2025, seasonName: "Summer" }),
    ]);
    expect(sections.map((s) => s.seasonId)).toEqual(["sA", "sB"]);
  });

  test("orders choreos within a section by createdAt descending", () => {
    const sections = groupChoreosBySeason([
      choreo("old", {
        seasonId: "s1",
        createdAt: "2025-01-01T00:00:00.000Z",
      }),
      choreo("new", {
        seasonId: "s1",
        createdAt: "2026-01-01T00:00:00.000Z",
      }),
      choreo("middle", {
        seasonId: "s1",
        createdAt: "2025-06-01T00:00:00.000Z",
      }),
    ]);
    expect(sections[0].choreos.map((c) => c.id)).toEqual([
      "new",
      "middle",
      "old",
    ]);
  });

  test("keeps creation order stable regardless of updatedAt", () => {
    const first = groupChoreosBySeason([
      choreo("a", {
        seasonId: "s1",
        createdAt: "2025-01-01T00:00:00.000Z",
      }),
      choreo("b", {
        seasonId: "s1",
        createdAt: "2025-02-01T00:00:00.000Z",
      }),
    ]);
    expect(first[0].choreos.map((c) => c.id)).toEqual(["b", "a"]);
  });

  test("sorts choreos without createdAt last", () => {
    const sections = groupChoreosBySeason([
      choreo("no-date", { seasonId: "s1", createdAt: undefined }),
      choreo("dated", {
        seasonId: "s1",
        createdAt: "2025-01-01T00:00:00.000Z",
      }),
    ]);
    expect(sections[0].choreos.map((c) => c.id)).toEqual(["dated", "no-date"]);
  });

  test("returns no section for seasons without choreos", () => {
    expect(groupChoreosBySeason([])).toEqual([]);
  });

  test("search plus grouping hides sections without matches", () => {
    const choreos = [
      choreo("1", { seasonId: "s1", seasonName: "Summer", seasonYear: 2025 }),
      choreo("2", {
        seasonId: "s2",
        seasonName: "Winter",
        seasonYear: 2024,
        name: "Regionals",
      }),
    ];
    const sections = groupChoreosBySeason(searchChoreos(choreos, "summer"));
    expect(sections.map((s) => s.seasonId)).toEqual(["s1"]);
  });
});
