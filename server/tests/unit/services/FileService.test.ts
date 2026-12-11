// sloplint-disable-file TEST-001 -- filesystem calls are the service's observable external effects
import { describe, test, expect } from "@jest/globals";
import FileService from "@/services/FileService";
import { Request, Response } from "express";
import { unlink } from "node:fs/promises";

jest.mock("@/plugins/winston", () => ({
  logger: {
    debug: jest.fn(),
    error: jest.fn(),
  },
  debug: jest.fn(),
}));

type StorageOptions = {
  destination: (
    req: unknown,
    file: unknown,
    cb: (error: Error | null, value: string) => void,
  ) => void;
  filename: (
    req: unknown,
    file: unknown,
    cb: (error: Error | null, value: string) => void,
  ) => void;
};
type UploadMiddleware = ((
  req: unknown,
  res: unknown,
  next?: (error?: unknown) => void,
) => void) & {
  storage?: StorageOptions;
  fileKey?: string;
};

jest.mock("multer", () => {
  type MulterMock = jest.Mock & {
    storages: StorageOptions[];
    diskStorage: jest.Mock;
  };
  const multerMock = jest.fn((options: { storage: StorageOptions }) => {
    const upload = {
      single: jest.fn((fileKey: string): UploadMiddleware => {
        const middleware: UploadMiddleware = (_req, _res, next) => {
          if (typeof next === "function") next();
        };
        middleware.storage = options.storage;
        middleware.fileKey = fileKey;
        return middleware;
      }),
    };
    return upload;
  }) as unknown as MulterMock;
  multerMock.storages = [];
  multerMock.diskStorage = jest.fn((options: StorageOptions) => {
    multerMock.storages.push(options);
    return options;
  });
  return multerMock;
});

const multerMock = require("multer") as {
  storages: StorageOptions[];
  diskStorage: jest.Mock;
};

jest.mock("node:fs/promises", () => {
  const mockFiles = [
    "user123.png",
    "user123.jpg",
    "otheruser.png",
    "user123.keepme",
  ];
  return {
    readdir: jest.fn().mockResolvedValueOnce(mockFiles),
    unlink: jest.fn(),
  };
});

jest
  .spyOn(require("node:path"), "join")
  .mockImplementation((...args) => args[args.length - 1]);

describe("FileService", () => {
  test("singleFileMiddleWare returns a function that gets and store and image from an http request", async () => {
    const mockReq = {
      headers: {},
    };
    const mockRes = {};
    const mockNext = jest.fn();

    const middleware = FileService.singleFileMiddleware("profilePicture");
    expect(typeof middleware).toBe("function");

    // We can't run Multer's actual middleware without Express, but we can check that it exists
    expect(() =>
      middleware(mockReq as Request, mockRes as Response, mockNext),
    ).not.toThrow();
  });

  test("singleFileMiddleware uses the profile picture storage callbacks", () => {
    const middleware = FileService.singleFileMiddleware(
      "profilePicture",
    ) as UploadMiddleware;
    expect(middleware.fileKey).toBe("profilePicture");
    expect(middleware.storage).toBe(multerMock.storages[0]);

    const destinationCb = jest.fn();
    middleware.storage!.destination(
      {},
      { originalname: "avatar.png" },
      destinationCb,
    );
    expect(destinationCb).toHaveBeenCalledWith(
      null,
      "uploads/profilePictures/",
    );

    const filenameCb = jest.fn();
    middleware.storage!.filename(
      { actingUserId: "user-1" },
      { originalname: "avatar.png" },
      filenameCb,
    );
    expect(filenameCb).toHaveBeenCalledWith(null, "user-1.png");
  });

  test("singleFileMiddleware uses the club logo storage callbacks", () => {
    const middleware = FileService.singleFileMiddleware(
      "clubLogo",
    ) as UploadMiddleware;
    expect(middleware.fileKey).toBe("clubLogo");
    expect(middleware.storage).toBe(multerMock.storages[1]);

    const destinationCb = jest.fn();
    middleware.storage!.destination(
      {},
      { originalname: "logo.png" },
      destinationCb,
    );
    expect(destinationCb).toHaveBeenCalledWith(null, "uploads/clubLogos/");

    const filenameCb = jest.fn();
    middleware.storage!.filename(
      { params: { id: "club-1" } },
      { originalname: "logo.png" },
      filenameCb,
    );
    expect(filenameCb).toHaveBeenCalledWith(null, "club-1.png");
  });

  test("singleFileMiddleware falls back to the general storage callbacks", () => {
    const middleware = FileService.singleFileMiddleware(
      "document",
    ) as UploadMiddleware;
    expect(middleware.fileKey).toBe("document");
    expect(middleware.storage).toBe(multerMock.storages[2]);

    const destinationCb = jest.fn();
    middleware.storage!.destination(
      {},
      { originalname: "file.txt" },
      destinationCb,
    );
    expect(destinationCb).toHaveBeenCalledWith(null, "uploads/");

    const filenameCb = jest.fn();
    middleware.storage!.filename(
      { actingUserId: "user-9" },
      { originalname: "file.txt" },
      filenameCb,
    );
    expect(filenameCb).toHaveBeenCalledWith(null, "user-9.txt");
  });

  test("clearProfilePictureFolder removes all images for a specific user id but keeps files with specified extension", async () => {
    await FileService.clearProfilePictureFolder("user123", ".keepme");
    // Should call unlink for user123 files except .keepme
    expect(unlink).toHaveBeenCalledWith(expect.stringContaining("user123.png"));
    expect(unlink).toHaveBeenCalledWith(expect.stringContaining("user123.jpg"));
    // Should NOT call unlink for user123.keepme or otheruser.png
    expect(unlink).not.toHaveBeenCalledWith(
      expect.stringContaining("user123.keepme"),
    );
    expect(unlink).not.toHaveBeenCalledWith(
      expect.stringContaining("otheruser.png"),
    );
  });

  test("clearClubLogoFolder removes all images for a specific club id but keeps files with specified extension", async () => {
    // Mock fs/promises readdir and unlink
    const mockFiles = [
      "club456.png",
      "club456.jpg",
      "otherclub.png",
      "club456.keepme",
    ];
    const readdirSpy = jest
      .spyOn(require("node:fs/promises"), "readdir")
      .mockResolvedValue(mockFiles);
    const unlinkSpy = jest
      .spyOn(require("node:fs/promises"), "unlink")
      .mockResolvedValue(undefined);
    await FileService.clearClubLogoFolder("club456", ".keepme");
    // Should call unlink for club456 files except .keepme
    expect(unlinkSpy).toHaveBeenCalledWith(
      expect.stringContaining("club456.png"),
    );
    expect(unlinkSpy).toHaveBeenCalledWith(
      expect.stringContaining("club456.jpg"),
    );
    // Should NOT call unlink for club456.keepme or otherclub.png
    expect(unlinkSpy).not.toHaveBeenCalledWith(
      expect.stringContaining("club456.keepme"),
    );
    expect(unlinkSpy).not.toHaveBeenCalledWith(
      expect.stringContaining("otherclub.png"),
    );
    readdirSpy.mockRestore();
    unlinkSpy.mockRestore();
  });
});
