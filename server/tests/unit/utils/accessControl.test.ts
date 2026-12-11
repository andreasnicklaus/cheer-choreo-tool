import {
  describe,
  test,
  expect,
  beforeAll,
  beforeEach,
  afterEach,
} from "@jest/globals";
import {
  canRead,
  canWrite,
  canDelete,
  checkReadAccess,
  checkWriteAccess,
  checkDeleteAccess,
  filterAccessibleOwnerIds,
} from "@/utils/accessControl";
import UserAccessService from "@/services/UserAccessService";
import FeatureFlagService from "@/services/FeatureFlagService";
import UserAccess, { AccessRole } from "@/db/models/userAccess";
import User from "@/db/models/user";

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

let owner: User;
let child: User;
let athlete: User;
let assistant: User;
let coach: User;
let stranger: User;

async function grant(
  ownerId: string,
  childId: string,
  role: AccessRole,
): Promise<void> {
  await UserAccess.create({
    ownerUserId: ownerId,
    childUserId: childId,
    role,
    enabled: true,
    accepted: true,
  });
}

describe("accessControl", () => {
  beforeAll(async () => {
    const { syncPromise } = require("@/db");
    await syncPromise;
  });

  beforeEach(async () => {
    owner = await User.create({
      username: "access-owner",
      password: "password",
    });
    child = await User.create({
      username: "access-child",
      password: "password",
    });
    athlete = await User.create({
      username: "access-athlete",
      password: "password",
    });
    assistant = await User.create({
      username: "access-assistant",
      password: "password",
    });
    coach = await User.create({
      username: "access-coach",
      password: "password",
    });
    stranger = await User.create({
      username: "access-stranger",
      password: "password",
    });
  });

  afterEach(async () => {
    await UserAccess.destroy({ where: {}, force: true });
    await User.destroy({ where: {}, force: true });
  });

  test("canRead is true for the owner of the resource", async () => {
    expect(await canRead(owner.id, owner.id)).toBe(true);
  });

  test("canRead is true for admins", async () => {
    expect(await canRead(owner.id, stranger.id, true)).toBe(true);
  });

  test("canRead is true for a user with a shared role", async () => {
    await grant(owner.id, child.id, AccessRole.ATHLETE);
    expect(await canRead(owner.id, child.id)).toBe(true);
  });

  test("canRead is false for a user without any access", async () => {
    expect(await canRead(owner.id, stranger.id)).toBe(false);
  });

  test("canWrite allows coaches and assistants but not athletes", async () => {
    await grant(owner.id, coach.id, AccessRole.COACH);
    await grant(owner.id, assistant.id, AccessRole.ASSISTANT);
    await grant(owner.id, athlete.id, AccessRole.ATHLETE);

    expect(await canWrite(owner.id, coach.id)).toBe(true);
    expect(await canWrite(owner.id, assistant.id)).toBe(true);
    expect(await canWrite(owner.id, athlete.id)).toBe(false);
  });

  test("canDelete allows coaches only", async () => {
    await grant(owner.id, coach.id, AccessRole.COACH);
    await grant(owner.id, assistant.id, AccessRole.ASSISTANT);
    await grant(owner.id, athlete.id, AccessRole.ATHLETE);

    expect(await canDelete(owner.id, coach.id)).toBe(true);
    expect(await canDelete(owner.id, assistant.id)).toBe(false);
    expect(await canDelete(owner.id, athlete.id)).toBe(false);
  });

  test("checkReadAccess resolves when read access exists", async () => {
    await grant(owner.id, child.id, AccessRole.ATHLETE);
    await expect(checkReadAccess(owner.id, child.id)).resolves.toBeUndefined();
  });

  test("checkReadAccess throws when read access is missing", async () => {
    await expect(checkReadAccess(owner.id, stranger.id)).rejects.toThrow(
      "You do not have read access to this resource",
    );
  });

  test("checkWriteAccess throws when write access is missing", async () => {
    await grant(owner.id, athlete.id, AccessRole.ATHLETE);
    await expect(checkWriteAccess(owner.id, athlete.id)).rejects.toThrow(
      "You do not have write access to this resource",
    );
  });

  test("checkDeleteAccess throws when delete access is missing", async () => {
    await grant(owner.id, assistant.id, AccessRole.ASSISTANT);
    await expect(checkDeleteAccess(owner.id, assistant.id)).rejects.toThrow(
      "You do not have delete access to this resource",
    );
  });

  test("filterAccessibleOwnerIds keeps only readable owners", async () => {
    await grant(owner.id, child.id, AccessRole.COACH);
    const result = await filterAccessibleOwnerIds(
      [owner.id, stranger.id],
      child.id,
    );
    expect(result).toEqual([owner.id, child.id]);
  });

  test("filterAccessibleOwnerIds falls back to the acting user when sharing is disabled", async () => {
    jest.mocked(FeatureFlagService.isEnabled).mockResolvedValueOnce(false);

    const result = await filterAccessibleOwnerIds([owner.id], child.id);
    expect(result).toEqual([child.id]);
  });

  test("filterAccessibleOwnerIds returns an empty list for empty input", async () => {
    const result = await filterAccessibleOwnerIds([], child.id);
    expect(result).toEqual([]);
  });

  test("getRole short-circuits to null when access sharing is disabled", async () => {
    await grant(owner.id, child.id, AccessRole.COACH);
    jest.mocked(FeatureFlagService.isEnabled).mockResolvedValueOnce(false);

    expect(await UserAccessService.getRole(owner.id, child.id)).toBeNull();
  });
});
