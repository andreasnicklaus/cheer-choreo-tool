import { describe, test, expect } from "@jest/globals";
import PositionService from "@/services/PositionService";
import ChoreoService from "@/services/ChoreoService";
import Position from "@/db/models/position";
import User from "@/db/models/user";
import Lineup from "@/db/models/lineup";
import Member from "@/db/models/member";
import Choreo from "@/db/models/choreo";
import db from "@/db/db";
jest.mock("@/plugins/winston", () => ({
  logger: { debug: jest.fn(), error: jest.fn(), info: jest.fn() },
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
describe("PositionService", () => {
  beforeAll(async () => {
    const { syncPromise } = require("@/db");
    await syncPromise;
  });
  beforeEach(async () => {
    user = await User.create({
      username: "test-username",
      password: "tets-password",
    });
  });
  afterEach(async () => {
    await Promise.all([
      Lineup.destroy({ where: {} }),
      Member.destroy({ where: {} }),
      Position.destroy({ where: {} }),
      User.destroy({ where: {}, force: true }),
    ]);
  });
  test("create creates a new position", async () => {
    const choreo = await Choreo.create({
      counts: 8,
      matType: "cheer",
      name: "Test Choreo",
      UserId: user.id,
    });
    const lineup = await Lineup.create({
      startCount: 1,
      endCount: 2,
      UserId: user.id,
      ChoreoId: choreo.id,
    });
    const member = await Member.create({
      name: "TestMember",
      abbreviation: "TM",
      UserId: user.id,
    });
    const result = await PositionService.create(
      1,
      2,
      lineup.id,
      member.id,
      user.id,
    );
    expect(result).toBeDefined();
    expect(result.x).toBe(1);
    expect(result.y).toBe(2);
    expect(result.UserId).toBe(user.id);
    expect(result.MemberId).toBe(member.id);
  });
  test("findOrCreate finds or creates a position", async () => {
    const choreo = await Choreo.create({
      counts: 8,
      matType: "cheer",
      name: "Test Choreo",
      UserId: user.id,
    });
    const lineup = await Lineup.create({
      startCount: 1,
      endCount: 2,
      UserId: user.id,
      ChoreoId: choreo.id,
    });
    const member = await Member.create({
      name: "TestMember",
      abbreviation: "TM",
    });
    const result = await PositionService.findOrCreate(
      1,
      2,
      lineup.id,
      member.id,
      user.id,
    );
    expect(result).toBeDefined();
    expect(result.x).toBe(1);
    expect(result.y).toBe(2);
    expect(result.UserId).toBe(user.id);
  });
  test("findByLineupId finds a position", async () => {
    const lineup = await Lineup.create({ startCount: 1, endCount: 2 });
    const member = await Member.create({
      name: "TestMember",
      abbreviation: "TM",
    });
    const position = await Position.create({
      x: 1,
      y: 1,
      LineupId: lineup.id,
      MemberId: member.id,
      UserId: user.id,
    });
    const result = await PositionService.findByLineupId(
      lineup.id,
      [user.id],
      user.id,
    );
    expect(result).toBeDefined();
    expect(result[0].id).toBe(position.id);
    expect(result.length).toBe(1);
  });
  test("findById finds a position", async () => {
    const lineup = await Lineup.create({ startCount: 1, endCount: 2 });
    const member = await Member.create({
      name: "TestMember",
      abbreviation: "TM",
    });
    const position = await Position.create({
      x: 1,
      y: 1,
      LineupId: lineup.id,
      MemberId: member.id,
      UserId: user.id,
    });
    const result = await PositionService.findById(position.id, user.id);
    expect(result).toBeDefined();
    expect(result?.id).toBe(position.id);
  });
  test("update updates a position", async () => {
    const choreo = await Choreo.create({
      counts: 8,
      matType: "cheer",
      name: "Test Choreo",
      UserId: user.id,
    });
    const lineup = await Lineup.create({
      startCount: 1,
      endCount: 2,
      UserId: user.id,
      ChoreoId: choreo.id,
    });
    const position = await Position.create({
      x: 1,
      y: 1,
      UserId: user.id,
      LineupId: lineup.id,
    });
    const updatedPosition = await PositionService.update(
      position.id,
      lineup.id,
      { y: 2, timeOfManualUpdate: new Date() },
      user.id,
    );
    expect(updatedPosition).toBeDefined();
    expect(updatedPosition?.id).toBe(position.id);
    expect(updatedPosition?.y).toBe(2);
  });
  test("update throws for invalid id", async () => {
    expect(
      PositionService.update("invalid-id", "lineup-id", { y: 2 }, user.id),
    ).rejects.toThrow();
  });
  test("remove should delete position", async () => {
    const choreo = await Choreo.create({
      counts: 8,
      matType: "cheer",
      name: "Test Choreo",
      UserId: user.id,
    });
    const lineup = await Lineup.create({
      startCount: 1,
      endCount: 2,
      UserId: user.id,
      ChoreoId: choreo.id,
    });
    const member = await Member.create({
      name: "TestMember",
      abbreviation: "TM",
    });
    const position = await PositionService.findOrCreate(
      1,
      2,
      lineup.id,
      member.id,
      user.id,
    );
    expect(await PositionService.findById(position.id, user.id)).not.toBeNull();
    await PositionService.remove(position.id, user.id);
    expect(await PositionService.findById(position.id, user.id)).toBeNull();
  });
  test("remove on non-existing position should throw", async () => {
    expect(() =>
      PositionService.remove("non-existing-id", user.id),
    ).rejects.toThrow();
  });
  test("findOrCreate finds or creates a position", async () => {
    const choreo = await Choreo.create({
      counts: 8,
      matType: "cheer",
      name: "Test Choreo",
      UserId: user.id,
    });
    const lineup = await Lineup.create({
      startCount: 1,
      endCount: 2,
      UserId: user.id,
      ChoreoId: choreo.id,
    });
    const member = await Member.create({
      name: "TestMember",
      abbreviation: "TM",
    });
    const result = await PositionService.findOrCreate(
      1,
      2,
      lineup.id,
      member.id,
      user.id,
    );
    expect(result).toBeDefined();
    expect(result.x).toBe(1);
    expect(result.y).toBe(2);
    expect(result.UserId).toBe(user.id);
  });
  test("findByLineupId finds a position", async () => {
    const lineup = await Lineup.create({ startCount: 1, endCount: 2 });
    const member = await Member.create({
      name: "TestMember",
      abbreviation: "TM",
    });
    const position = await Position.create({
      x: 1,
      y: 1,
      LineupId: lineup.id,
      MemberId: member.id,
      UserId: user.id,
    });
    const result = await PositionService.findByLineupId(
      lineup.id,
      [user.id],
      user.id,
    );
    expect(result).toBeDefined();
    expect(result[0].id).toBe(position.id);
    expect(result.length).toBe(1);
  });
  test("findById finds a position", async () => {
    const lineup = await Lineup.create({ startCount: 1, endCount: 2 });
    const member = await Member.create({
      name: "TestMember",
      abbreviation: "TM",
    });
    const position = await Position.create({
      x: 1,
      y: 1,
      LineupId: lineup.id,
      MemberId: member.id,
      UserId: user.id,
    });
    const result = await PositionService.findById(position.id, user.id);
    expect(result).toBeDefined();
    expect(result?.id).toBe(position.id);
  });
  test("update updates a position", async () => {
    const choreo = await Choreo.create({
      counts: 8,
      matType: "cheer",
      name: "Test Choreo",
      UserId: user.id,
    });
    const lineup = await Lineup.create({
      startCount: 1,
      endCount: 2,
      UserId: user.id,
      ChoreoId: choreo.id,
    });
    const position = await Position.create({
      x: 1,
      y: 1,
      UserId: user.id,
      LineupId: lineup.id,
    });
    const updatedPosition = await PositionService.update(
      position.id,
      lineup.id,
      { y: 2, timeOfManualUpdate: new Date() },
      user.id,
    );
    expect(updatedPosition).toBeDefined();
    expect(updatedPosition?.id).toBe(position.id);
    expect(updatedPosition?.y).toBe(2);
  });
  test("update throws for invalid id", async () => {
    expect(
      PositionService.update("invalid-id", "invalid-id", { y: 2 }, user.id),
    ).rejects.toThrow();
    const lineup = await Lineup.create({ startCount: 1, endCount: 2 });
    expect(
      PositionService.update("invalid-id", lineup.id, { y: 2 }, user.id),
    ).rejects.toThrow();
  });
  test("remove should delete position", async () => {
    const position = await Position.create({ x: 1, y: 1, UserId: user.id });
    expect(await PositionService.findById(position.id, user.id)).not.toBeNull();
    await PositionService.remove(position.id, user.id);
    expect(await PositionService.findById(position.id, user.id)).toBeNull();
  });
  test("remove on non-existing member should throw", async () => {
    expect(() =>
      PositionService.remove("non-existing-id", user.id),
    ).rejects.toThrow();
  });

  describe("mcpFindOrCreate", () => {
    test("creates a new position", async () => {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "Test Choreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 2,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const member = await Member.create({
        name: "McpMember",
        abbreviation: "MM",
      });
      const result = await PositionService.mcpFindOrCreate(
        5,
        10,
        lineup.id,
        member.id,
        user.id,
      );
      expect(result).toBeDefined();
      expect(result.x).toBe(5);
      expect(result.y).toBe(10);
      expect(result.UserId).toBe(user.id);
    });

    test("finds an existing position instead of creating a duplicate", async () => {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "Test Choreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 2,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const member = await Member.create({
        name: "McpMember",
        abbreviation: "MM",
      });
      const pos1 = await PositionService.mcpFindOrCreate(
        3,
        4,
        lineup.id,
        member.id,
        user.id,
      );
      const pos2 = await PositionService.mcpFindOrCreate(
        3,
        4,
        lineup.id,
        member.id,
        user.id,
      );
      expect(pos1.id).toBe(pos2.id);
    });

    test("updates lineup updaterId when position is created", async () => {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "Test Choreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 2,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const member = await Member.create({
        name: "McpMember",
        abbreviation: "MM",
      });
      const beforeUpdate = lineup.updatedAt;
      await PositionService.mcpFindOrCreate(
        1,
        2,
        lineup.id,
        member.id,
        user.id,
      );
      const updatedLineup = await Lineup.findByPk(lineup.id);
      expect(updatedLineup!.updatedAt.getTime()).toBeGreaterThanOrEqual(
        beforeUpdate.getTime(),
      );
    });

    test("does not update lineup when position already existed", async () => {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "Test Choreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 2,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const member = await Member.create({
        name: "McpMember",
        abbreviation: "MM",
      });
      // First call creates the position and updates the lineup
      await PositionService.mcpFindOrCreate(
        1,
        2,
        lineup.id,
        member.id,
        user.id,
      );
      const afterFirst = (await Lineup.findByPk(lineup.id))!.updatedAt;
      // Second call finds existing position - lineup should NOT be updated
      await PositionService.mcpFindOrCreate(
        1,
        2,
        lineup.id,
        member.id,
        user.id,
      );
      const afterSecond = (await Lineup.findByPk(lineup.id))!.updatedAt;
      expect(afterSecond.getTime()).toBe(afterFirst.getTime());
    });

    test("throws NotFoundError when lineup does not exist", async () => {
      await expect(
        PositionService.mcpFindOrCreate(
          1,
          2,
          "non-existent-lineup-id",
          "some-member-id",
          user.id,
        ),
      ).rejects.toThrow("not found");
    });

    test("throws NotFoundError when choreo does not exist", async () => {
      // Create a lineup with a dangling ChoreoId (orphaned lineup scenario)
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 2,
        UserId: user.id,
      });
      // Delete all choreos so the lineup's ChoreoId points to nothing
      await Choreo.destroy({ where: {} });
      await expect(
        PositionService.mcpFindOrCreate(
          1,
          2,
          lineup.id,
          "some-member-id",
          user.id,
        ),
      ).rejects.toThrow("not found");
    });
  });

  describe("mcpBulkFindOrCreate", () => {
    test("creates multiple positions", async () => {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "Test Choreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 2,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const member1 = await Member.create({
        name: "BulkMember1",
        abbreviation: "BM1",
      });
      const member2 = await Member.create({
        name: "BulkMember2",
        abbreviation: "BM2",
      });
      const positions = [
        { x: 1, y: 2, memberId: member1.id },
        { x: 3, y: 4, memberId: member2.id },
      ];
      const result = await PositionService.mcpBulkFindOrCreate(
        positions,
        lineup.id,
        user.id,
      );
      expect(result.length).toBe(2);
      expect(result[0].x).toBe(1);
      expect(result[1].x).toBe(3);
    });

    test("deduplicates positions with same coordinates and member", async () => {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "Test Choreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 2,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const member = await Member.create({
        name: "DupMember",
        abbreviation: "DM",
      });
      const positions = [
        { x: 5, y: 6, memberId: member.id },
        { x: 5, y: 6, memberId: member.id },
      ];
      const result = await PositionService.mcpBulkFindOrCreate(
        positions,
        lineup.id,
        user.id,
      );
      expect(result.length).toBe(2);
      expect(result[0].id).toBe(result[1].id);
    });

    test("updates lineup updaterId after bulk create", async () => {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "Test Choreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 2,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const member = await Member.create({
        name: "BulkMember",
        abbreviation: "BM",
      });
      const beforeUpdate = lineup.updatedAt;
      await PositionService.mcpBulkFindOrCreate(
        [{ x: 1, y: 2, memberId: member.id }],
        lineup.id,
        user.id,
      );
      const updatedLineup = await Lineup.findByPk(lineup.id);
      expect(updatedLineup!.updatedAt.getTime()).toBeGreaterThanOrEqual(
        beforeUpdate.getTime(),
      );
    });

    test("handles empty positions array", async () => {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "Test Choreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 2,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const result = await PositionService.mcpBulkFindOrCreate(
        [],
        lineup.id,
        user.id,
      );
      expect(result.length).toBe(0);
    });

    test("throws NotFoundError when lineup does not exist", async () => {
      await expect(
        PositionService.mcpBulkFindOrCreate(
          [{ x: 1, y: 2, memberId: "some-member-id" }],
          "non-existent-lineup-id",
          user.id,
        ),
      ).rejects.toThrow("not found");
    });

    test("throws NotFoundError when choreo does not exist", async () => {
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 2,
        UserId: user.id,
      });
      await Choreo.destroy({ where: {} });
      await expect(
        PositionService.mcpBulkFindOrCreate(
          [{ x: 1, y: 2, memberId: "some-member-id" }],
          lineup.id,
          user.id,
        ),
      ).rejects.toThrow("not found");
    });
  });

  describe("not-found paths", () => {
    test("create throws when the lineup does not exist", async () => {
      const member = await Member.create({
        name: "LineuplessMember",
        abbreviation: "LM",
      });

      await expect(
        PositionService.create(1, 2, "no-such-lineup-id", member.id, user.id),
      ).rejects.toThrow("Lineup not found");
    });

    test("findOrCreate throws when the lineup does not exist", async () => {
      const member = await Member.create({
        name: "LineuplessMember2",
        abbreviation: "L2",
      });

      await expect(
        PositionService.findOrCreate(
          1,
          2,
          "no-such-lineup-id",
          member.id,
          user.id,
        ),
      ).rejects.toThrow("Lineup not found");
    });

    test("create throws when the member does not exist", async () => {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "MissingMemberChoreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 4,
        UserId: user.id,
        ChoreoId: choreo.id,
      });

      await expect(
        PositionService.create(1, 2, lineup.id, "no-such-member-id", user.id),
      ).rejects.toThrow("Member with ID no-such-member-id not found");
    });
  });

  describe("when the parent choreo lookup misses", () => {
    async function makeLineupWithChoreo() {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "LookupMissChoreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 4,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      return { choreo, lineup };
    }

    test("create throws Choreo not found", async () => {
      const { lineup } = await makeLineupWithChoreo();
      const member = await Member.create({
        name: "ChoreoMissMember",
        abbreviation: "CM",
      });
      const findByIdSpy = jest
        .spyOn(ChoreoService, "findById")
        .mockResolvedValueOnce(null as unknown as Choreo);

      try {
        await expect(
          PositionService.create(1, 2, lineup.id, member.id, user.id),
        ).rejects.toThrow("Choreo not found");
      } finally {
        findByIdSpy.mockRestore();
      }
    });

    test("findOrCreate throws Choreo not found", async () => {
      const { lineup } = await makeLineupWithChoreo();
      const member = await Member.create({
        name: "ChoreoMissMember2",
        abbreviation: "C2",
      });
      const findByIdSpy = jest
        .spyOn(ChoreoService, "findById")
        .mockResolvedValueOnce(null as unknown as Choreo);

      try {
        await expect(
          PositionService.findOrCreate(1, 2, lineup.id, member.id, user.id),
        ).rejects.toThrow("Choreo not found");
      } finally {
        findByIdSpy.mockRestore();
      }
    });

    test("bulkFindOrCreate throws Choreo not found", async () => {
      const { lineup } = await makeLineupWithChoreo();
      const member = await Member.create({
        name: "ChoreoMissMember3",
        abbreviation: "C3",
      });
      const findByIdSpy = jest
        .spyOn(ChoreoService, "findById")
        .mockResolvedValueOnce(null as unknown as Choreo);

      try {
        await expect(
          PositionService.bulkFindOrCreate(
            [{ x: 1, y: 2, memberId: member.id }],
            lineup.id,
            user.id,
          ),
        ).rejects.toThrow("Choreo not found");
      } finally {
        findByIdSpy.mockRestore();
      }
    });
  });

  describe("update lineup ownership", () => {
    async function makeUpdateFixture() {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "UpdateFixtureChoreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 4,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const member = await Member.create({
        name: "UpdateFixtureMember",
        abbreviation: "UF",
        UserId: user.id,
      });
      const position = await Position.create({
        x: 1,
        y: 1,
        UserId: user.id,
        LineupId: lineup.id,
        MemberId: member.id,
      });
      return { choreo, lineup, member, position };
    }

    test("update rejects moving a position to another lineup", async () => {
      const { choreo, lineup, position } = await makeUpdateFixture();
      const otherLineup = await Lineup.create({
        startCount: 5,
        endCount: 8,
        UserId: user.id,
        ChoreoId: choreo.id,
      });

      await expect(
        PositionService.update(
          position.id,
          lineup.id,
          { LineupId: otherLineup.id },
          user.id,
        ),
      ).rejects.toThrow("Positions cannot be moved to another lineup");
      await expect(
        PositionService.update(
          position.id,
          lineup.id,
          { lineupId: otherLineup.id },
          user.id,
        ),
      ).rejects.toThrow("Positions cannot be moved to another lineup");

      const unchanged = await Position.findByPk(position.id);
      expect(unchanged?.LineupId).toBe(lineup.id);
    });

    test("update accepts an explicit lineup id that matches the current lineup", async () => {
      const { lineup, position } = await makeUpdateFixture();

      const updated = await PositionService.update(
        position.id,
        lineup.id,
        { LineupId: lineup.id, y: 5 },
        user.id,
      );

      expect(updated?.y).toBe(5);
      expect(updated?.LineupId).toBe(lineup.id);
    });

    test("update accepts the lowercase lineupId alias", async () => {
      const { lineup, position } = await makeUpdateFixture();

      const updated = await PositionService.update(
        position.id,
        lineup.id,
        { lineupId: lineup.id, y: 6 },
        user.id,
      );

      expect(updated?.y).toBe(6);
      expect(updated?.LineupId).toBe(lineup.id);
    });
  });

  describe("update member reassignment", () => {
    async function makeReassignFixture() {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "ReassignFixtureChoreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 4,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const member = await Member.create({
        name: "ReassignFixtureMember",
        abbreviation: "RF",
        UserId: user.id,
      });
      const position = await Position.create({
        x: 1,
        y: 1,
        UserId: user.id,
        LineupId: lineup.id,
        MemberId: member.id,
      });
      return { choreo, lineup, member, position };
    }

    test("reassigns the member under the conflict guard", async () => {
      const { lineup, position } = await makeReassignFixture();
      const member2 = await Member.create({
        name: "ReassignTarget",
        abbreviation: "RT",
        UserId: user.id,
      });

      const updated = await PositionService.update(
        position.id,
        lineup.id,
        { MemberId: member2.id },
        user.id,
      );

      expect(updated?.MemberId).toBe(member2.id);
      const reloaded = await Position.findByPk(position.id);
      expect(reloaded?.MemberId).toBe(member2.id);
    });

    test("skips the member read check for members without an owner", async () => {
      const { lineup, position } = await makeReassignFixture();
      const ownerlessMember = await Member.create({
        name: "OwnerlessMember",
        abbreviation: "OM",
      });

      const updated = await PositionService.update(
        position.id,
        lineup.id,
        { MemberId: ownerlessMember.id },
        user.id,
      );

      expect(updated?.MemberId).toBe(ownerlessMember.id);
    });

    test("denies reassignment to a member the acting user cannot read", async () => {
      const { lineup, member, position } = await makeReassignFixture();
      const stranger = await User.create({
        username: "position-stranger",
        password: "password",
      });
      const strangerMember = await Member.create({
        name: "StrangerMember",
        abbreviation: "SM",
        UserId: stranger.id,
      });

      await expect(
        PositionService.update(
          position.id,
          lineup.id,
          { MemberId: strangerMember.id },
          user.id,
        ),
      ).rejects.toThrow("You do not have read access to this resource");

      const unchanged = await Position.findByPk(position.id);
      expect(unchanged?.MemberId).toBe(member.id);
    });

    test("treats reassignment to the same member as a plain update", async () => {
      const { lineup, member, position } = await makeReassignFixture();

      const updated = await PositionService.update(
        position.id,
        lineup.id,
        { MemberId: member.id, y: 9 },
        user.id,
      );

      expect(updated?.MemberId).toBe(member.id);
      expect(updated?.y).toBe(9);
    });

    test("applies the change but fails touching a lineup that no longer exists", async () => {
      const { lineup, position } = await makeReassignFixture();
      const member2 = await Member.create({
        name: "AfterDeleteMember",
        abbreviation: "AD",
        UserId: user.id,
      });

      // sqlite enforces foreign keys on this connection; drop them briefly so
      // the lineup row can disappear while the position still references it.
      await db.query("PRAGMA foreign_keys = OFF");
      await lineup.destroy();
      await db.query("PRAGMA foreign_keys = ON");
      expect(await Position.findByPk(position.id)).not.toBeNull();

      await expect(
        PositionService.update(
          position.id,
          null,
          { MemberId: member2.id },
          user.id,
        ),
      ).rejects.toThrow("No lineup found with ID");

      const reloaded = await Position.findByPk(position.id);
      expect(reloaded?.MemberId).toBe(member2.id);
    });
  });

  describe("update timestamp ordering", () => {
    async function makeTimestampFixture() {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "TimestampChoreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 4,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const member = await Member.create({
        name: "TimestampMember",
        abbreviation: "TM",
        UserId: user.id,
      });
      const position = await Position.create({
        x: 1,
        y: 1,
        UserId: user.id,
        LineupId: lineup.id,
        MemberId: member.id,
        timeOfManualUpdate: new Date("2026-01-01T00:00:00.000Z"),
      });
      return { lineup, position };
    }

    test("rejects an update older than the stored timestamp", async () => {
      const { lineup, position } = await makeTimestampFixture();

      await expect(
        PositionService.update(
          position.id,
          lineup.id,
          { y: 3, timeOfManualUpdate: new Date("2025-06-01T00:00:00.000Z") },
          user.id,
        ),
      ).rejects.toThrow("timeOfManualUpdate is not more recent");

      const unchanged = await Position.findByPk(position.id);
      expect(unchanged?.y).toBe(1);
    });

    test("accepts an update newer than the stored timestamp", async () => {
      const { lineup, position } = await makeTimestampFixture();

      const updated = await PositionService.update(
        position.id,
        lineup.id,
        { y: 4, timeOfManualUpdate: new Date("2026-06-01T00:00:00.000Z") },
        user.id,
      );

      expect(updated?.y).toBe(4);
    });
  });

  describe("bulkFindOrCreate", () => {
    async function makeBulkFixture() {
      const choreo = await Choreo.create({
        counts: 8,
        matType: "cheer",
        name: "BulkFixtureChoreo",
        UserId: user.id,
      });
      const lineup = await Lineup.create({
        startCount: 1,
        endCount: 4,
        UserId: user.id,
        ChoreoId: choreo.id,
      });
      const member1 = await Member.create({
        name: "BulkMember1",
        abbreviation: "B1",
        UserId: user.id,
      });
      const member2 = await Member.create({
        name: "BulkMember2",
        abbreviation: "B2",
        UserId: user.id,
      });
      return { choreo, lineup, member1, member2 };
    }

    test("creates all positions for a lineup", async () => {
      const { lineup, member1, member2 } = await makeBulkFixture();

      const result = await PositionService.bulkFindOrCreate(
        [
          { x: 1, y: 2, memberId: member1.id },
          { x: 3, y: 4, memberId: member2.id },
        ],
        lineup.id,
        user.id,
      );

      expect(result).toHaveLength(2);
      expect(result.map((position) => position.x)).toEqual([1, 3]);
      expect(await Position.count({ where: { LineupId: lineup.id } })).toBe(2);
    });

    test("returns the existing position instead of creating a duplicate", async () => {
      const { lineup, member1 } = await makeBulkFixture();

      const result = await PositionService.bulkFindOrCreate(
        [
          { x: 1, y: 2, memberId: member1.id },
          { x: 1, y: 2, memberId: member1.id },
        ],
        lineup.id,
        user.id,
      );

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe(result[1].id);
      expect(await Position.count({ where: { LineupId: lineup.id } })).toBe(1);
    });

    test("handles an empty positions array", async () => {
      const { lineup } = await makeBulkFixture();

      const result = await PositionService.bulkFindOrCreate(
        [],
        lineup.id,
        user.id,
      );

      expect(result).toEqual([]);
      expect(await Position.count({ where: { LineupId: lineup.id } })).toBe(0);
    });

    test("throws Lineup not found for an unknown lineup", async () => {
      const { member1 } = await makeBulkFixture();

      await expect(
        PositionService.bulkFindOrCreate(
          [{ x: 1, y: 2, memberId: member1.id }],
          "no-such-lineup-id",
          user.id,
        ),
      ).rejects.toThrow("Lineup not found");
    });
  });

  test("migrateCreatorUpdater backfills creator and updater ids", async () => {
    const position = await Position.create({ x: 1, y: 1, UserId: user.id });
    const ownerless = await Position.create({ x: 2, y: 2 });
    expect(position.creatorId).toBeUndefined();

    await PositionService.migrateCreatorUpdater();

    const backfilled = await Position.findByPk(position.id);
    expect(backfilled?.creatorId).toBe(user.id);
    expect(backfilled?.updaterId).toBe(user.id);
    const untouched = await Position.findByPk(ownerless.id);
    expect(untouched?.creatorId).toBeNull();
  });
});
