import {
  AccessDeniedError,
  AuthorizationError,
  FaultyInputError,
  LineupConflictError,
  NotFoundError,
  RequestOrderError,
} from "@/utils/errors";
import { NextFunction, Request, Response } from "express";
import logger from "../plugins/winston";

/**
 * Error classes that are mapped to an expected 4xx response by
 * {@link errorHandlingMiddleWare} — a client-caused condition, not a server fault.
 */
const EXPECTED_CLIENT_ERRORS: readonly (new (...args: never[]) => Error)[] = [
  RequestOrderError,
  LineupConflictError,
  NotFoundError,
  FaultyInputError,
  AuthorizationError,
  AccessDeniedError,
];

/**
 * Middleware to log every incoming request
 * @param {Request} req Incoming request object
 * @param {Response} res Outgoing response object
 * @param {Function} next Next handler function
 */
export function loggerMiddleWare(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  if (["/health", "/mcp"].includes(req.path)) return next();
  if (!req.body) req.body = {};

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { password = null, ...requestBody } = req.body;

  logger.info(
    `${req.method} ${req.url} ; Referrer: ${
      req.get("Referrer") || null
    } ; Body: ${JSON.stringify(requestBody)};`,
  );
  next();
}

/**
 * Middleware to handle all errors
 *
 * Expected client errors (the 4xx classes mapped by the error handling middleware)
 * are logged at `warn`; unexpected failures are logged at `error`.
 * @param {Error} err Error to handle and to log
 * @param {Request} req Incoming request object
 * @param {Response} _res Outgoing response object (unused)
 * @param {Function} next Next handler function (not called)
 */
export function errorLoggingMiddleWare(
  err: Error,
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const message = `${err.name}: ${err.message || "No error message provided"}; ${req.rawBody || "body not available"}`;
  const isExpectedClientError = EXPECTED_CLIENT_ERRORS.some(
    (errorClass) => err instanceof errorClass,
  );

  if (isExpectedClientError) logger.warn(message);
  else logger.error(message);
  next(err);
}
