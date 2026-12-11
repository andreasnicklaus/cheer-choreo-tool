import { describe, test, expect } from "@jest/globals";
import MemberService from "@/services/MemberService";
import Member from "@/db/models/member";
import User from "@/db/models/user";
import Team from "@/db/models/team";
import SeasonTeam from "@/db/models/seasonTeam";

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

let user = { id: "test-id" };

describe("MemberService", () => {
  beforeAll(async () => {
    const { syncPromise } = require("@/db");
    await syncPromise;

    user = await User.create({
      username: "test-username",
      password: "test-password",
    });
  });

  afterEach(async () => {
    await Promise.all([
      Member.destroy({ where: {} }),
      SeasonTeam.destroy({ where: {} }),
      Team.destroy({ where: {} }),
      User.destroy({ where: {} }),
    ]);
  });

  test("getAll returns members for valid user", async () => {
    await Member.create({
      name: "TestMember",
      abbreviation: "TM",
      UserId: user.id,
    });
    const result = await MemberService.getAll([user.id], user.id);
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(1);
  });

  test("getAll returns empty for invalid user", async () => {
    const result = await MemberService.getAll(
      ["invalid-user-id"],
      "invalid-user-id",
    );
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(0);
  });

  test("findById returns member for valid id/user", async () => {
    const member = await Member.create({
      name: "TestMember",
      abbreviation: "TM",
      UserId: user.id,
    });
    const result = await MemberService.findById(member.id, user.id);
    expect(result).not.toBeNull();
    if (result) {
      expect(result.id).toBe(member.id);
    }
  });

  test("findById returns null for invalid id", async () => {
    const result = await MemberService.findById("invalid-id", user.id);
    expect(result).toBeNull();
  });

  test("getCount returns correct number", async () => {
    await Member.create({
      name: "TestMember",
      abbreviation: "TM",
      UserId: user.id,
    });
    const count = await MemberService.getCount();
    expect(typeof count).toBe("number");
    expect(count).toBe(1);
  });

  test("getTrend returns correct trend", async () => {
    await Member.create({
      name: "TestMember",
      abbreviation: "TM",
      UserId: user.id,
    });
    const trend = await MemberService.getTrend();
    expect(typeof trend).toBe("number");
    expect(trend).toBeGreaterThanOrEqual(0);
  });

  test("create creates a new Member", async () => {
    const team = await Team.create({ name: "TestTeam", UserId: user.id });
    const seasonTeam = await SeasonTeam.create({
      TeamId: team.id,
      UserId: user.id,
    });
    const member = await MemberService.create(
      "TestMember",
      "Testi",
      null,
      seasonTeam.id,
      user.id,
    );
    expect(member.id).toBeDefined();
    expect(member.name).toBe("TestMember");
  });

  test("findOrCreate creates a new Member", async () => {
    const seasonTeam = await SeasonTeam.create({ UserId: user.id });
    const member = await MemberService.findOrCreate(
      "TestMember",
      "TestNickname",
      null,
      seasonTeam.id,
      user.id,
    );
    expect(member.id).toBeDefined();
    expect(member.name).toBe("TestMember");
  });

  test("update updates a member", async () => {
    const member = await Member.create({
      name: "TestMember",
      abbreviation: "TM",
      UserId: user.id,
    });
    const updatedMember = await MemberService.update(
      member.id,
      { abbreviation: "test-abbreviation" },
      user.id,
    );
    expect(updatedMember).toBeDefined();
    expect(updatedMember?.id).toBe(member.id);
    expect(updatedMember?.abbreviation).toBe("test-abbreviation");
  });

  test("update throws for invalid id", async () => {
    expect(
      MemberService.update(
        "invalid-id",
        { abbreviation: "test-abbreviation" },
        user.id,
      ),
    ).rejects.toThrow();
  });

  test("remove should delete member", async () => {
    const member = await Member.create({
      name: "TestMember",
      abbreviation: "TM",
      UserId: user.id,
    });
    expect(await MemberService.findById(member.id, user.id)).not.toBeNull();
    await MemberService.remove(member.id, user.id);
    expect(await MemberService.findById(member.id, user.id)).toBeNull();
  });

  test("remove on non-existing member should throw", async () => {
    expect(() =>
      MemberService.remove("non-existing-id", user.id),
    ).rejects.toThrow();
  });

  test("create throws when the season team does not exist", async () => {
    await expect(
      MemberService.create(
        "TestMember",
        "Testi",
        null,
        "missing-season-team-id",
        user.id,
      ),
    ).rejects.toThrow("SeasonTeam with ID missing-season-team-id not found");
  });

  test("findOrCreate throws when the season team does not exist", async () => {
    await expect(
      MemberService.findOrCreate(
        "TestMember",
        "Testi",
        null,
        "missing-season-team-id",
        user.id,
      ),
    ).rejects.toThrow("SeasonTeam with ID missing-season-team-id not found");
  });

  test("update touches the parent team for a member on a season team", async () => {
    const team = await Team.create({ name: "TouchedTeam", UserId: user.id });
    const seasonTeam = await SeasonTeam.create({
      TeamId: team.id,
      UserId: user.id,
    });
    const member = await Member.create({
      name: "TeamMember",
      abbreviation: "TM",
      UserId: user.id,
      SeasonTeamId: seasonTeam.id,
    });

    const updated = await MemberService.update(
      member.id,
      { nickname: "NewNickname" },
      user.id,
    );

    expect(updated?.nickname).toBe("NewNickname");
    const reloadedTeam = await Team.findByPk(team.id);
    expect(reloadedTeam?.updaterId).toBe(user.id);
  });

  test("remove throws when the member does not exist", async () => {
    await expect(
      MemberService.remove("non-existing-id", user.id),
    ).rejects.toThrow("No member found with ID non-existing-id when deleting");
  });

  test("remove touches the parent team for a member on a season team", async () => {
    const team = await Team.create({ name: "RemoveTeamT", UserId: user.id });
    const seasonTeam = await SeasonTeam.create({
      TeamId: team.id,
      UserId: user.id,
    });
    const member = await Member.create({
      name: "RemoveTeamMember",
      abbreviation: "RTM",
      UserId: user.id,
      SeasonTeamId: seasonTeam.id,
    });

    await MemberService.remove(member.id, user.id);

    expect(await Member.findByPk(member.id)).toBeNull();
    const reloadedTeam = await Team.findByPk(team.id);
    expect(reloadedTeam?.updaterId).toBe(user.id);
  });

  test("remove skips the team touch when the season team is gone", async () => {
    const team = await Team.create({ name: "GoneTeam", UserId: user.id });
    const seasonTeam = await SeasonTeam.create({
      TeamId: team.id,
      UserId: user.id,
    });
    const member = await Member.create({
      name: "OrphanMember",
      abbreviation: "OM",
      UserId: user.id,
      SeasonTeamId: seasonTeam.id,
    });
    await seasonTeam.destroy();

    await MemberService.remove(member.id, user.id);

    expect(await Member.findByPk(member.id)).toBeNull();
    const reloadedTeam = await Team.findByPk(team.id);
    expect(reloadedTeam?.updaterId).toBeNull();
  });
});
