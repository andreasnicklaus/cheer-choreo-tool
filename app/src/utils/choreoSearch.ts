/**
 * Fuzzy search and season grouping helpers for the start page
 * @module Util:ChoreoSearch
 */

import Fuse from "fuse.js";

/**
 * Minimal shape a choreo needs for search and grouping
 * @typedef {Object} SearchableChoreo
 * @property {string} id - Choreo ID
 * @property {string} name - Choreo name
 * @property {string} teamName - Name of the team the choreo belongs to
 * @property {string} seasonName - Name of the season the choreo belongs to
 * @property {number} seasonYear - Year of the season the choreo belongs to
 * @property {string} seasonId - Season ID (used as the grouping key)
 * @property {string} [createdAt] - Creation timestamp, used for ordering within a season
 */
export interface SearchableChoreo {
  id: string;
  name: string;
  teamName: string;
  seasonName: string;
  seasonYear: number;
  seasonId: string;
  createdAt?: string;
}

/**
 * A season section of the start page: one season with its choreos
 * @typedef {Object} SeasonSection
 * @property {string} seasonId - Season ID
 * @property {string} seasonName - Display name of the season
 * @property {number} seasonYear - Year of the season
 * @property {Array} choreos - Choreos of this season, newest created first
 */
export interface SeasonSection<T> {
  seasonId: string;
  seasonName: string;
  seasonYear: number;
  choreos: T[];
}

// 0.2 tolerates a single-character typo in a word ("nasionals" -> "nationals")
// but keeps short strings apart ("2024" must not match "2025", "seniors" not
// "juniors"), which a looser threshold like 0.35 fails to do.
const FUSE_OPTIONS = {
  keys: ["name", "teamName", "seasonName", "seasonYear"],
  threshold: 0.2,
  ignoreLocation: true,
};

/**
 * Filter choreos with a fuzzy search term.
 *
 * Every whitespace-separated word of the term must match the choreo somewhere
 * (team name, choreo name, season name or season year), so "juniors 2025"
 * finds "Juniors 2025" but "juniors xyz" finds nothing. A blank term returns
 * all choreos unchanged.
 *
 * @param {SearchableChoreo[]} choreos - Choreos to filter
 * @param {string|null|undefined} term - Raw search term
 * @returns {SearchableChoreo[]} Matching choreos, in their original order
 */
export function searchChoreos<T extends SearchableChoreo>(
  choreos: T[],
  term: string | null | undefined
): T[] {
  const words = (term ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length == 0) return choreos;

  // Search over a flattened copy so numeric fields match as strings too
  const haystack: {
    index: number;
    name: string;
    teamName: string;
    seasonName: string;
    seasonYear: string;
  }[] = choreos.map((choreo, index) => ({
    index,
    name: choreo.name,
    teamName: choreo.teamName,
    seasonName: choreo.seasonName,
    seasonYear: String(choreo.seasonYear),
  }));
  const fuse = new Fuse(haystack, FUSE_OPTIONS);

  let matches: Set<number> | null = null;
  for (const word of words) {
    const wordMatches = new Set<number>(
      fuse.search(word).map((result) => result.item.index)
    );
    if (matches == null) matches = wordMatches;
    else {
      const intersection = new Set<number>();
      for (const index of matches) {
        if (wordMatches.has(index)) intersection.add(index);
      }
      matches = intersection;
    }
    if (matches.size == 0) return [];
  }

  return choreos.filter((_, index) => matches!.has(index));
}

/**
 * Group choreos into one section per season.
 *
 * Sections are ordered by season year descending (newest first, ties broken by
 * season name), choreos within a section by creation date descending, so the
 * order stays stable no matter how often a choreo is edited. Seasons without
 * choreos never produce a section.
 *
 * @param {SearchableChoreo[]} choreos - Choreos to group (typically already filtered)
 * @returns {SeasonSection[]} Season sections, newest first
 */
export function groupChoreosBySeason<T extends SearchableChoreo>(
  choreos: T[]
): SeasonSection<T>[] {
  const sections = new Map<string, SeasonSection<T>>();
  for (const choreo of choreos) {
    let section = sections.get(choreo.seasonId);
    if (!section) {
      section = {
        seasonId: choreo.seasonId,
        seasonName: choreo.seasonName,
        seasonYear: choreo.seasonYear,
        choreos: [],
      };
      sections.set(choreo.seasonId, section);
    }
    section.choreos.push(choreo);
  }

  for (const section of sections.values()) {
    section.choreos.sort(
      (a, b) =>
        new Date(b.createdAt ?? 0).getTime() -
        new Date(a.createdAt ?? 0).getTime()
    );
  }

  return [...sections.values()].sort(
    (a, b) =>
      b.seasonYear - a.seasonYear || a.seasonName.localeCompare(b.seasonName)
  );
}
