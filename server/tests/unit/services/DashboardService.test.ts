import { describe, test, expect, beforeAll, afterEach } from "@jest/globals";
import DashboardService, { Range } from "@/services/DashboardService";
import Choreo from "@/db/models/choreo";
import Feedback from "@/db/models/feedback";
import LoginHistory from "@/db/models/loginHistory";
import Member from "@/db/models/member";
import Team from "@/db/models/team";
import User from "@/db/models/user";

jest.mock("@/plugins/winston", () => ({
  logger: {
    debug: jest.fn(),
    error: jest.fn(),
  },
  debug: jest.fn(),
  info: jest.fn(),
}));

jest.mock("@/db/db", () => {
  const { Sequelize } = require("sequelize");
  return new Sequelize({
    dialect: "sqlite",
    storage: ":memory:",
    logging: false,
  });
});

jest.mock("@/plugins/nodemailer", () => ({
  sendMail: jest.fn(),
  verify: jest.fn().mockResolvedValue(true),
}));

jest.mock("@/services/FeatureFlagService", () => ({
  __esModule: true,
  default: {
    isEnabled: jest.fn().mockResolvedValue(true),
  },
  FeatureFlagKey: {
    ACCESS_SHARING: "access-sharing",
  },
}));

const DAY_MS = 1000 * 60 * 60 * 24;

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY_MS);
}

describe("DashboardService", () => {
  beforeAll(async () => {
    const { syncPromise } = require("@/db");
    await syncPromise;
  });

  afterEach(async () => {
    await LoginHistory.destroy({ where: {} });
    await Feedback.destroy({ where: {} });
    await Choreo.destroy({ where: {} });
    await Member.destroy({ where: {} });
    await Team.destroy({ where: {} });
    await User.destroy({ where: {} });
  });

  describe("parseRange", () => {
    test("defaults to the 30d daily range", () => {
      const range: Range = DashboardService.parseRange(undefined);
      expect(range.key).toBe("30d");
      expect(range.bucket).toBe("day");
      expect(range.since).not.toBeNull();
      expect(range.until.valueOf() - range.since!.valueOf()).toBe(
        30 * DAY_MS,
      );
    });

    test("falls back to 30d for an unknown range key", () => {
      expect(DashboardService.parseRange("bogus").key).toBe("30d");
    });

    test("maps every supported range to its bucket size", () => {
      expect(DashboardService.parseRange("7d").bucket).toBe("day");
      expect(DashboardService.parseRange("1y").bucket).toBe("week");
      const all = DashboardService.parseRange("all");
      expect(all.bucket).toBe("month");
      expect(all.since).toBeNull();
    });
  });

  describe("getKpis", () => {
    test("returns zero counts and null averages on an empty database", async () => {
      const kpi = await DashboardService.getKpis(
        DashboardService.parseRange("30d"),
      );
      expect(kpi.choreo.count).toBe(0);
      expect(kpi.users.count).toBe(0);
      expect(kpi.active.count).toBe(0);
      expect(kpi.member.count).toBe(0);
      expect(kpi.team.count).toBe(0);
      expect(kpi.feedback.average).toBeNull();
      expect(kpi.feedback.delta).toBeNull();
      expect(kpi.choreo.points.length).toBeGreaterThanOrEqual(30);
    });

    test("counts choreos, new users and active users inside the range", async () => {
      const user = await User.create({
        username: "kpi-user",
        password: "test-password",
        email: "kpi@choreo-planer.de",
      });
      const oldUser = await User.create({
        username: "kpi-old-user",
        password: "test-password",
        email: "kpi-old@choreo-planer.de",
        createdAt: daysAgo(40),
      });
      await Choreo.create({
        name: "Recent choreo",
        counts: 8,
        matType: "cheer",
        UserId: user.id,
        createdAt: daysAgo(2),
      });
      await Choreo.create({
        name: "Older choreo",
        counts: 6,
        matType: "cheer",
        UserId: user.id,
        createdAt: daysAgo(10),
      });
      await Choreo.create({
        name: "Out of range choreo",
        counts: 4,
        matType: "cheer",
        UserId: oldUser.id,
        createdAt: daysAgo(100),
      });
      await LoginHistory.create({ UserId: user.id, createdAt: daysAgo(0) });
      await LoginHistory.create({ UserId: user.id, createdAt: daysAgo(1) });
      await LoginHistory.create({ UserId: oldUser.id, createdAt: daysAgo(5) });
      await Member.create({
        name: "Recent member",
        abbreviation: "RM",
        createdAt: daysAgo(3),
      });
      await Member.create({
        name: "Out of range member",
        abbreviation: "OM",
        createdAt: daysAgo(40),
      });
      await Team.create({
        name: "Recent team",
        UserId: user.id,
        createdAt: daysAgo(6),
      });
      await Team.create({
        name: "Out of range team",
        UserId: oldUser.id,
        createdAt: daysAgo(40),
      });

      const kpi = await DashboardService.getKpis(
        DashboardService.parseRange("30d"),
      );
      expect(kpi.choreo.count).toBe(2);
      expect(
        kpi.choreo.points.reduce((sum, point) => sum + (point.value ?? 0), 0),
      ).toBe(2);
      expect(kpi.users.count).toBe(1);
      expect(kpi.active.count).toBe(2);
      expect(kpi.member.count).toBe(1);
      expect(kpi.team.count).toBe(1);

      const allTime = await DashboardService.getKpis(
        DashboardService.parseRange("all"),
      );
      expect(allTime.choreo.count).toBe(3);
      expect(allTime.users.count).toBe(2);
      expect(allTime.member.count).toBe(2);
      expect(allTime.team.count).toBe(2);

      // The multi-series chart plots these arrays together: they must align.
      const lengths = [
        allTime.choreo.points.length,
        allTime.users.points.length,
        allTime.member.points.length,
        allTime.team.points.length,
        allTime.active.points.length,
      ];
      expect(new Set(lengths).size).toBe(1);
      expect(
        allTime.choreo.points.map((point) => point.label),
      ).toEqual(allTime.active.points.map((point) => point.label));
    });

    test("buckets login activity per period", async () => {
      const user = await User.create({
        username: "bucket-user",
        password: "test-password",
        email: "bucket@choreo-planer.de",
      });
      await LoginHistory.create({ UserId: user.id, createdAt: daysAgo(0) });
      await LoginHistory.create({ UserId: user.id, createdAt: daysAgo(0) });
      await LoginHistory.create({ UserId: user.id, createdAt: daysAgo(2) });

      const kpi = await DashboardService.getKpis(
        DashboardService.parseRange("7d"),
      );
      expect(kpi.active.count).toBe(1);
      const values = kpi.active.points.map((point) => point.value);
      expect(values).toContain(2);
      expect(values).toContain(1);
      expect(
        kpi.active.points.reduce((sum, point) => sum + (point.value ?? 0), 0),
      ).toBe(3);
    });

    test("averages feedback in range and compares against the previous period", async () => {
      const user = await User.create({
        username: "feedback-user",
        password: "test-password",
        email: "feedback@choreo-planer.de",
      });
      await Feedback.create({
        stars: 5,
        text: "Great",
        UserId: user.id,
        createdAt: daysAgo(2),
      });
      await Feedback.create({
        stars: 4,
        text: "Good",
        UserId: user.id,
        createdAt: daysAgo(4),
      });
      await Feedback.create({
        stars: 3,
        text: "Okay",
        UserId: user.id,
        createdAt: daysAgo(40),
      });

      const kpi = await DashboardService.getKpis(
        DashboardService.parseRange("30d"),
      );
      expect(kpi.feedback.count).toBe(2);
      expect(kpi.feedback.average).toBe(4.5);
      expect(kpi.feedback.delta).toBe(1.5);
      const bucketValues = kpi.feedback.points.map((point) => point.value);
      expect(bucketValues).toContain(5);
      expect(bucketValues).toContain(4);
      expect(bucketValues).toContain(null);
    });

    test("labels points with bucket keys and a start date", async () => {
      const kpi = await DashboardService.getKpis(
        DashboardService.parseRange("30d"),
      );
      for (const point of kpi.choreo.points) {
        expect(point.label).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(point.start).toBeInstanceOf(Date);
      }
    });
  });
});
