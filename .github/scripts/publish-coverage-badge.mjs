#!/usr/bin/env node
/**
 * Publishes a coverage summary as JSON on a dedicated data branch so that a
 * Shields.io dynamic badge can render the current coverage percentage in the
 * README. Each project owns its own branch (coverage-data-<project>), so the
 * server and app workflows can publish independently without racing each other.
 *
 * Usage:
 *   node .github/scripts/publish-coverage-badge.mjs <project> <summary.json>
 *
 * Requires GITHUB_TOKEN and GITHUB_REPOSITORY in the environment.
 */
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [project, summaryPath] = process.argv.slice(2);
if (!project || !summaryPath) {
  console.error(
    "Usage: publish-coverage-badge.mjs <project> <summary.json>",
  );
  process.exit(1);
}

const token = process.env.GITHUB_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
if (!token || !repository) {
  console.error("GITHUB_TOKEN and GITHUB_REPOSITORY are required.");
  process.exit(1);
}

const summary = JSON.parse(readFileSync(summaryPath, "utf8"));
const badge = {
  branches: summary.total.branches.pct,
  functions: summary.total.functions.pct,
  lines: summary.total.lines.pct,
  statements: summary.total.statements.pct,
};

const branch = `coverage-data-${project}`;
const directory = mkdtempSync(join(tmpdir(), "coverage-data-"));
const remote = `https://x-access-token:${token}@github.com/${repository}.git`;

/** Runs git in the scratch clone, masking the token in any error output. */
function git(args) {
  try {
    return execFileSync("git", args, {
      cwd: directory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    for (const key of ["message", "stdout", "stderr"]) {
      if (typeof error[key] === "string") {
        error[key] = error[key].replaceAll(token, "***");
      }
    }
    throw error;
  }
}

try {
  git(["init", "--quiet", `--initial-branch=${branch}`]);
  git(["remote", "add", "origin", remote]);

  // Reuse the existing data branch when it is already published.
  let publishedBefore = true;
  try {
    git(["fetch", "--quiet", "origin", `refs/heads/${branch}`]);
    git(["checkout", "--quiet", "-B", branch, "FETCH_HEAD"]);
  } catch {
    publishedBefore = false;
  }

  writeFileSync(
    join(directory, "coverage.json"),
    `${JSON.stringify(badge, null, 2)}\n`,
  );
  git(["add", "coverage.json"]);

  let changed = false;
  try {
    git(["diff", "--cached", "--quiet"]);
  } catch {
    changed = true;
  }

  if (!changed) {
    console.log(`Coverage badge data for ${project} is already up to date.`);
  } else {
    git([
      "-c",
      "user.name=github-actions[bot]",
      "-c",
      "user.email=41898282+github-actions[bot]@users.noreply.github.com",
      "commit",
      "--quiet",
      "--message",
      `Update ${project} coverage badge`,
    ]);

    // Retry if another workflow run advanced the branch in the meantime.
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        git(["push", "--quiet", "origin", branch]);
        console.log(`Published coverage badge data to ${branch}.`);
        break;
      } catch (error) {
        if (attempt === 3) throw error;
        git(["fetch", "--quiet", "origin", `refs/heads/${branch}`]);
        git(["rebase", "--quiet", "FETCH_HEAD"]);
      }
    }
    if (!publishedBefore) {
      console.log(`Created data branch ${branch} on first publish.`);
    }
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}
