import { describe, test, expect } from "@jest/globals";
import NotificationService from "@/services/NotificationService";
import NotificationModel from "@/db/models/notification";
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

let user = { id: "test-id" };

describe("NotificationService", () => {
  beforeAll(async () => {
    const { syncPromise } = require("@/db");
    await syncPromise;
  });

  beforeEach(async () => {
    user = await User.create({
      username: "test-username",
      password: "test-password",
    });
  });

  afterEach(async () => {
    await Promise.all([NotificationModel.destroy({ where: {} })]);
    await User.destroy({ where: {}, force: true });
  });

  test("getAll returns notifications for valid user", async () => {
    await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    const result = await NotificationService.getAll(user.id);
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(1);
  });

  test("getAll returns empty for invalid user", async () => {
    const result = await NotificationService.getAll("invalid-user-id");
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(0);
  });

  test("findById returns notification for valid id/user", async () => {
    const notification = await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    const result = await NotificationService.findById(notification.id, user.id);
    expect(result).not.toBeNull();
    if (result) {
      expect(result.id).toBe(notification.id);
    }
  });

  test("findById returns null for invalid id", async () => {
    const result = await NotificationService.findById("invalid-id", "user-id");
    expect(result).toBeNull();
  });

  test("createForAll creates a notification for all users", async () => {
    await NotificationService.createForAll(
      "Title for test-case",
      "Message for test-case",
    );
    expect((await NotificationService.getAll(user.id)).length).toBe(1);
  });

  test("createOne creates a notification for a user", async () => {
    await NotificationService.createOne(
      "Title for test-case",
      "Message for test-case",
      user.id,
    );
    expect((await NotificationService.getAll(user.id)).length).toBe(1);
  });

  test("findOrCreate creates a notification for a user", async () => {
    await NotificationService.findOrCreate(
      "Title for test-case",
      "Message for test-case",
      user.id,
    );
    expect((await NotificationService.getAll(user.id)).length).toBe(1);
  });

  test("markRead sets read to true", async () => {
    const notification = await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    const updatedNotification = await NotificationService.markRead(
      notification.id,
      user.id,
    );
    expect(updatedNotification.read).toBeTruthy();
  });

  test("markUnread sets read to false", async () => {
    const notification = await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      read: true,
      UserId: user.id,
    });
    expect(notification.read).toBeTruthy();
    const updatedNotification = await NotificationService.markUnread(
      notification.id,
      user.id,
    );
    expect(updatedNotification.read).toBeFalsy();
  });

  test("update throws for an invalid id", async () => {
    expect(
      NotificationService.update("invalid-id", user.id, { read: true }),
    ).rejects.toThrow();
  });

  test("remove should delete notification", async () => {
    const notification = await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    expect((await NotificationService.getAll(user.id)).length).toBe(1);
    await NotificationService.remove(notification.id, user.id);
    expect((await NotificationService.getAll(user.id)).length).toBe(0);
  });

  test("remove on non-existing notification should throw", async () => {
    expect(() =>
      NotificationService.remove("non-existing-id", user.id),
    ).rejects.toThrow();
  });

  test("getReadPercentage returns correct percentage", async () => {
    await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
      read: true,
    });
    expect(await NotificationService.getReadPercentage()).toBe(50);
  });

  test("getCount returns the number of notifications of a single user", async () => {
    await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    const otherUser = await User.create({
      username: "other-username",
      password: "test-password",
    });
    await NotificationModel.create({
      title: "Other title",
      message: "Other message",
      UserId: otherUser.id,
    });
    expect(await NotificationService.getCount(user.id)).toBe(1);
  });

  test("getCount returns the total when no user is given", async () => {
    await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    const otherUser = await User.create({
      username: "other-username",
      password: "test-password",
    });
    await NotificationModel.create({
      title: "Other title",
      message: "Other message",
      UserId: otherUser.id,
    });
    expect(await NotificationService.getCount(null)).toBe(2);
  });

  test("getCount returns the total when all is requested", async () => {
    await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    const otherUser = await User.create({
      username: "other-username",
      password: "test-password",
    });
    await NotificationModel.create({
      title: "Other title",
      message: "Other message",
      UserId: otherUser.id,
    });
    expect(await NotificationService.getCount(user.id, { all: true })).toBe(2);
  });

  test("getAll supports limit and offset", async () => {
    for (let index = 0; index < 3; index++) {
      await NotificationModel.create({
        title: `Title ${index}`,
        message: "Message for test-case",
        UserId: user.id,
      });
    }
    const page = await NotificationService.getAll(user.id, {
      limit: 2,
      offset: 1,
    });
    expect(page.length).toBe(2);
  });

  test("getAll returns every notification of every user when all is set", async () => {
    await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    const otherUser = await User.create({
      username: "other-username",
      password: "test-password",
    });
    await NotificationModel.create({
      title: "Other title",
      message: "Other message",
      UserId: otherUser.id,
    });
    const all = await NotificationService.getAll(user.id, { all: true });
    expect(all.length).toBe(2);
  });

  test("getAll returns every notification when no user is given", async () => {
    await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    const all = await NotificationService.getAll(null);
    expect(all.length).toBe(1);
  });

  test("getReadPercentage returns 100 when there are no notifications", async () => {
    expect(await NotificationService.getReadPercentage()).toBe(100);
  });

  test("getReadTrend returns 0 when there are no notifications", async () => {
    expect(await NotificationService.getReadTrend()).toBe(0);
  });

  test("getReadTrend returns 0 when all notifications are from the last month", async () => {
    await NotificationModel.create({
      title: "Old title",
      message: "Old message",
      UserId: user.id,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 40),
    });
    await NotificationModel.create({
      title: "Recent title",
      message: "Recent message",
      UserId: user.id,
      read: true,
    });
    await NotificationModel.create({
      title: "Recent title",
      message: "Recent message",
      UserId: user.id,
    });
    expect(await NotificationService.getReadTrend()).toBe(0);
  });

  test("getReadTrend cannot compare when there was no activity last month", async () => {
    await NotificationModel.create({
      title: "Old title",
      message: "Old message",
      UserId: user.id,
      read: true,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 40),
    });
    // No notifications in the last month: the trend formula divides by zero.
    expect(Number.isNaN(await NotificationService.getReadTrend())).toBe(true);
  });

  test("remove deletes a notification regardless of owner when all is set", async () => {
    const notification = await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    await NotificationService.remove(notification.id, "another-user-id", {
      all: true,
    });
    expect((await NotificationService.getAll(user.id)).length).toBe(0);
  });

  test("remove deletes a notification when no owner is given", async () => {
    const notification = await NotificationModel.create({
      title: "Title for test-case",
      message: "Message for test-case",
      UserId: user.id,
    });
    await NotificationService.remove(notification.id, null);
    expect((await NotificationService.getAll(user.id)).length).toBe(0);
  });
});
