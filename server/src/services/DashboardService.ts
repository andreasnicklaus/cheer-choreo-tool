import Choreo from "../db/models/choreo";
import Feedback from "../db/models/feedback";
import LoginHistory from "../db/models/loginHistory";
import Member from "../db/models/member";
import Team from "../db/models/team";
import User from "../db/models/user";
import logger from "../plugins/winston";

const { Op } = require("sequelize");
const roundToDecimals = require("../utils/numbers");

const DAY_MS = 1000 * 60 * 60 * 24;

/**
 * Dashboard time range selection.
 * - `7d`, `30d`, `1y` are finite ranges starting at `since`
 * - `all` covers the complete history (`since` is null)
 */
type RangeKey = "7d" | "30d" | "1y" | "all";
type Bucket = "day" | "week" | "month";

type Range = {
  key: RangeKey;
  since: Date | null;
  until: Date;
  bucket: Bucket;
};

type SeriesPoint = {
  label: string;
  start: Date;
  value: number | null;
};

type Series = {
  count: number;
  points: SeriesPoint[];
};

type DashboardKpis = {
  range: RangeKey;
  choreo: Series;
  member: Series;
  team: Series;
  users: Series;
  active: Series;
  feedback: {
    count: number;
    average: number | null;
    delta: number | null;
    points: SeriesPoint[];
  };
};

const RANGE_OPTIONS: Record<RangeKey, { days: number | null; bucket: Bucket }> =
  {
    "7d": { days: 7, bucket: "day" },
    "30d": { days: 30, bucket: "day" },
    "1y": { days: 365, bucket: "week" },
    all: { days: null, bucket: "month" },
  };

function pad(number: number): string {
  return String(number).padStart(2, "0");
}

/**
 * Bucket key for a timestamp, in local time.
 * Day and week labels are dates, month labels are `YYYY-MM`.
 * Labels are used as map keys so daylight-saving shifts cannot drop points.
 */
function bucketLabel(date: Date, bucket: Bucket): string {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  if (bucket === "month") {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  }
  if (bucket === "week") {
    const day = d.getDay();
    d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function bucketStart(label: string): Date {
  return new Date(`${label.length === 7 ? `${label}-01` : label}T00:00:00`);
}

function nextBucket(label: string, bucket: Bucket): string {
  const d = bucketStart(label);
  if (bucket === "month") {
    d.setMonth(d.getMonth() + 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  }
  d.setDate(d.getDate() + (bucket === "week" ? 7 : 1));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function minDate(dates: Date[]): Date | null {
  if (dates.length === 0) return null;
  return new Date(Math.min(...dates.map((date) => date.valueOf())));
}

/**
 * Service providing the aggregated KPI and history data for the admin dashboard.
 *
 * @class DashboardService
 */
class DashboardService {
  /**
   * Parse a range query parameter into a validated range.
   *
   * @param key - The requested range key (`7d`, `30d`, `1y` or `all`).
   * @returns The validated range, falling back to `30d`.
   */
  parseRange(key?: string): Range {
    const rangeKey = (key && key in RANGE_OPTIONS ? key : "30d") as RangeKey;
    const { days, bucket } = RANGE_OPTIONS[rangeKey];
    const until = new Date();
    return {
      key: rangeKey,
      since: days === null ? null : new Date(until.valueOf() - days * DAY_MS),
      until,
      bucket,
    };
  }

  /**
   * Build the ordered bucket labels for a series.
   * For finite ranges every series shares the same buckets; for `all`
   * the series starts at its own first data point.
   */
  private buildBuckets(range: Range, firstData: Date | null): string[] {
    const start = range.since ?? firstData ?? range.until;
    const last = bucketLabel(range.until, range.bucket);
    let current = bucketLabel(start, range.bucket);
    const labels: string[] = [];
    while (current <= last && labels.length < 1000) {
      labels.push(current);
      if (current === last) break;
      current = nextBucket(current, range.bucket);
    }
    return labels;
  }

  private countByLabel(dates: Date[], labels: string[], bucket: Bucket) {
    const counts = new Map<string, number>(labels.map((label) => [label, 0]));
    for (const date of dates) {
      const label = bucketLabel(date, bucket);
      if (counts.has(label)) counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return counts;
  }

  private toPoints(
    labels: string[],
    counts: Map<string, number>,
  ): SeriesPoint[] {
    return labels.map((label) => ({
      label,
      start: bucketStart(label),
      value: counts.get(label) ?? 0,
    }));
  }

  private async fetchDates(
    model: { findAll: (options: Record<string, unknown>) => Promise<unknown> },
    since: Date | null,
  ): Promise<Date[]> {
    const rows = (await model.findAll({
      attributes: ["createdAt"],
      where: since ? { createdAt: { [Op.gte]: since } } : undefined,
      raw: true,
    })) as { createdAt: Date | string }[];
    return rows.map((row) => new Date(row.createdAt));
  }

  private average(stars: number[]): number | null {
    if (stars.length === 0) return null;
    return roundToDecimals(
      stars.reduce((sum, value) => sum + value, 0) / stars.length,
      1,
    );
  }

  /**
   * Aggregate all dashboard KPIs for the selected range.
   *
   * @param range - The validated range from `parseRange`.
   * @returns KPI counts and history series for the dashboard.
   */
  async getKpis(range: Range): Promise<DashboardKpis> {
    logger.debug(`DashboardService getKpis range=${range.key}`);
    const where = range.since
      ? { createdAt: { [Op.gte]: range.since } }
      : undefined;
    const [choreoDates, userDates, memberDates, teamDates, logins, feedbackRows] =
      await Promise.all([
        this.fetchDates(Choreo, range.since),
        this.fetchDates(User, range.since),
        this.fetchDates(Member, range.since),
        this.fetchDates(Team, range.since),
        LoginHistory.findAll({
          attributes: ["UserId", "createdAt"],
          where,
          raw: true,
        }) as unknown as Promise<
          { UserId: string; createdAt: Date | string }[]
        >,
        Feedback.findAll({
          attributes: ["stars", "createdAt"],
          where,
          raw: true,
        }) as unknown as Promise<{ stars: number; createdAt: Date | string }[]>,
      ]);

    const loginDates = logins.map((row) => new Date(row.createdAt));
    const feedbackDates = feedbackRows.map((row) => new Date(row.createdAt));
    const feedbackStars = feedbackRows.map((row) => row.stars);

    // Count series share one bucket list so the multi-series chart stays aligned.
    const countStart = minDate([
      ...choreoDates,
      ...userDates,
      ...memberDates,
      ...teamDates,
      ...loginDates,
    ]);
    const countLabels = this.buildBuckets(range, countStart);
    const feedbackLabels = this.buildBuckets(range, minDate(feedbackDates));

    const feedbackCounts = this.countByLabel(
      feedbackDates,
      feedbackLabels,
      range.bucket,
    );
    const feedbackSums = new Map<string, number>(
      feedbackLabels.map((label) => [label, 0]),
    );
    feedbackRows.forEach((row, index) => {
      const label = bucketLabel(feedbackDates[index], range.bucket);
      if (feedbackSums.has(label)) {
        feedbackSums.set(label, (feedbackSums.get(label) ?? 0) + row.stars);
      }
    });
    const feedbackPoints: SeriesPoint[] = feedbackLabels.map((label) => {
      const count = feedbackCounts.get(label) ?? 0;
      return {
        label,
        start: bucketStart(label),
        value:
          count === 0
            ? null
            : roundToDecimals((feedbackSums.get(label) ?? 0) / count, 1),
      };
    });

    let delta: number | null = null;
    if (range.since) {
      const lengthMs = range.until.valueOf() - range.since.valueOf();
      const previousRows = (await Feedback.findAll({
        attributes: ["stars"],
        where: {
          createdAt: {
            [Op.gte]: new Date(range.since.valueOf() - lengthMs),
            [Op.lt]: range.since,
          },
        },
        raw: true,
      })) as unknown as { stars: number }[];
      const previousAverage = this.average(
        previousRows.map((row) => row.stars),
      );
      const currentAverage = this.average(feedbackStars);
      if (previousAverage !== null && currentAverage !== null) {
        delta = roundToDecimals(currentAverage - previousAverage, 1);
      }
    }

    return {
      range: range.key,
      choreo: {
        count: choreoDates.length,
        points: this.toPoints(
          countLabels,
          this.countByLabel(choreoDates, countLabels, range.bucket),
        ),
      },
      users: {
        count: userDates.length,
        points: this.toPoints(
          countLabels,
          this.countByLabel(userDates, countLabels, range.bucket),
        ),
      },
      member: {
        count: memberDates.length,
        points: this.toPoints(
          countLabels,
          this.countByLabel(memberDates, countLabels, range.bucket),
        ),
      },
      team: {
        count: teamDates.length,
        points: this.toPoints(
          countLabels,
          this.countByLabel(teamDates, countLabels, range.bucket),
        ),
      },
      active: {
        count: new Set(logins.map((row) => row.UserId)).size,
        points: this.toPoints(
          countLabels,
          this.countByLabel(loginDates, countLabels, range.bucket),
        ),
      },
      feedback: {
        count: feedbackRows.length,
        average: this.average(feedbackStars),
        delta,
        points: feedbackPoints,
      },
    };
  }
}

export type { DashboardKpis, Range, RangeKey, Series, SeriesPoint };
export default new DashboardService();
