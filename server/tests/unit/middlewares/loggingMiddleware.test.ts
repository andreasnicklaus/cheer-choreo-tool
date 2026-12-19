// sloplint-disable-file TEST-001 -- the log level chosen by the middleware is its observable output
import { NextFunction, Request, Response } from "express";
import {
  AccessDeniedError,
  AuthorizationError,
  FaultyInputError,
  LineupConflictError,
  NotFoundError,
  RequestOrderError,
} from "@/utils/errors";

const mockWarn = jest.fn();
const mockError = jest.fn();

jest.mock("@/plugins/winston", () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: (...args: unknown[]) => mockWarn(...args),
    error: (...args: unknown[]) => mockError(...args),
  },
}));

import { errorLoggingMiddleWare } from "@/middlewares/loggingMiddleware";

function mockReq(overrides: Partial<Request> = {}): Request {
  return {
    rawBody: undefined,
    ...overrides,
  } as unknown as Request;
}

function mockRes(): Response {
  return {} as Response;
}

function mockNext(): jest.MockedFunction<NextFunction> {
  return jest.fn();
}

describe("errorLoggingMiddleWare", () => {
  const expectedClientErrors: [string, Error][] = [
    ["RequestOrderError", new RequestOrderError("order conflict")],
    ["LineupConflictError", new LineupConflictError("overlap")],
    ["NotFoundError", new NotFoundError("missing")],
    ["FaultyInputError", new FaultyInputError("ownerId: invalid")],
    ["AuthorizationError", new AuthorizationError("no session")],
    ["AccessDeniedError", new AccessDeniedError()],
  ];

  it.each(expectedClientErrors)("logs %s at warn level", (_name, err) => {
    const next = mockNext();

    errorLoggingMiddleWare(err, mockReq(), mockRes(), next);

    expect(mockWarn).toHaveBeenCalledTimes(1);
    expect(mockError).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(err);
  });

  it("logs unexpected errors at error level", () => {
    const err = new Error("database exploded");
    const next = mockNext();

    errorLoggingMiddleWare(err, mockReq(), mockRes(), next);

    expect(mockError).toHaveBeenCalledTimes(1);
    expect(mockError).toHaveBeenCalledWith(
      "Error: database exploded; body not available",
    );
    expect(mockWarn).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(err);
  });

  it("keeps the message format and falls back when message or body are missing", () => {
    const err = new LineupConflictError("");
    const next = mockNext();

    errorLoggingMiddleWare(
      err,
      mockReq({ rawBody: '{"startCount":0}' }),
      mockRes(),
      next,
    );

    expect(mockWarn).toHaveBeenCalledWith(
      'LineupConflictError: No error message provided; {"startCount":0}',
    );
  });
});
