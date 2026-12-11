// sloplint-disable-file SEC-001 -- test-only fixture secrets initialize the isolated server app and are never used outside Jest
// Integration test for the composed Express app in src/index.ts.
// The suite boots the real middleware stack on an ephemeral port and drives
// it over HTTP; only infrastructure without a test double (database, mail,
// logging) is mocked.
import {
  describe,
  test,
  expect,
  beforeAll,
  afterAll,
  jest,
} from "@jest/globals";
import http from "http";
import type { AddressInfo } from "net";
import type { Express } from "express";

jest.mock("p-queue", () => {
  class FakePQueue {
    constructor(_options: unknown) {}
    add<T>(task: () => Promise<T>): Promise<T> {
      return task();
    }
  }
  return { __esModule: true, default: FakePQueue };
});

jest.mock("@/db/db", () => {
  const { Sequelize } = require("sequelize");
  return new Sequelize({
    dialect: "sqlite",
    storage: ":memory:",
    logging: false,
  });
});

jest.mock("@/plugins/winston", () => {
  const logger = {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };
  return {
    __esModule: true,
    default: logger,
    logger,
    dbLogger: { debug: jest.fn() },
    mailLogger: {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    },
    isLoggingConfigured: () => false,
  };
});

jest.mock("@/plugins/nodemailer", () => {
  const sendMail = jest.fn();
  const verify = jest.fn(() => Promise.resolve(true));
  return {
    __esModule: true,
    default: { sendMail, verify },
    sendMail,
    verify,
    isMailConfigured: () => false,
    isMailHealthy: () => false,
  };
});

const { version } = require("../../package.json");

process.env.SESSION_SECRET =
  process.env.SESSION_SECRET ?? "test-session-secret";
process.env.TOKEN_SECRET = process.env.TOKEN_SECRET ?? "test-token-secret";

let app: Express;
let startServer: () => void;
let listenSpy: { mock: { calls: unknown[][] } };
let server: http.Server;
let baseUrl: string;

beforeAll(async () => {
  ({ app, startServer } = require("@/index"));

  // Never bind a real port from startServer during tests.
  const appListen = jest.spyOn(app, "listen") as unknown as {
    mock: { calls: unknown[][] };
    mockImplementation: (
      implementation: (...args: unknown[]) => unknown,
    ) => void;
  };
  listenSpy = appListen;
  appListen.mockImplementation((...args: unknown[]) => {
    const callback = args[1];
    if (typeof callback === "function") callback();
    return { close: () => {} };
  });

  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });
});

describe("server app", () => {
  function request(pathname: string, init?: RequestInit): Promise<Response> {
    return fetch(`${baseUrl}${pathname}`, {
      ...init,
      signal: AbortSignal.timeout(10_000),
    });
  }

  test("GET /version returns the package version", async () => {
    const res = await request("/version");

    expect(res.status).toBe(200);
    expect(await res.text()).toBe(version);
  });

  test("GET / serves the status page with the current version", async () => {
    const res = await request("/");

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(await res.text()).toContain(version);
  });

  test("GET /health reports a healthy database", async () => {
    const res = await request("/health");

    expect(res.status).toBe(200);
    const report = await res.json();
    expect(report.version).toBe(version);
    expect(report.services.database.status).toBe("healthy");
    expect(["healthy", "degraded", "unhealthy"]).toContain(report.status);
  });

  test("GET /robots.txt lists the public API paths", async () => {
    const res = await request("/robots.txt");

    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain("User-agent: *");
    expect(body).toContain("Allow: /openapi.json");
  });

  test("GET /llms.txt serves the agent discovery document", async () => {
    const res = await request("/llms.txt");

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(await res.text()).toContain("OpenAPI");
  });

  test("GET /openapi.json returns the OpenAPI specification", async () => {
    const res = await request("/openapi.json");

    expect(res.status).toBe(200);
    const spec = await res.json();
    expect(spec.openapi).toMatch(/^3\./);
    expect(spec.paths).toBeDefined();
  });

  test("GET /api-docs serves the interactive API documentation", async () => {
    const res = await request("/api-docs/");

    expect(res.status).toBe(200);
    expect(await res.text()).toContain("Choreo Planer API Docs");
  });

  test("GET /status serves the status monitor page", async () => {
    const res = await request("/status");

    expect(res.status).toBe(200);
  });

  test("CORS allows whitelisted origins and withholds the header from others", async () => {
    const allowed = await request("/version", {
      headers: { Origin: "http://localhost:8080" },
    });
    expect(allowed.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:8080",
    );

    const denied = await request("/version", {
      headers: { Origin: "https://evil.example" },
    });
    expect(denied.headers.get("access-control-allow-origin")).toBeNull();
  });

  test("returns 404 for unknown routes", async () => {
    const res = await request("/no-such-route");

    expect(res.status).toBe(404);
  });

  test("rejects malformed JSON bodies with a bad request", async () => {
    const res = await request("/version", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });

    expect(res.status).toBe(400);
  });
});

describe("startServer", () => {
  // The listening and diagnostic calls are startServer's externally visible effects.
  // sloplint-disable-next-line TEST-001 -- startServer has no return value; these boundary effects are the behavior under test
  test("logs the configuration and starts listening on port 3000", () => {
    startServer();

    expect(listenSpy.mock.calls[0]).toEqual([3000, expect.any(Function)]);
    const { logger } = require("@/plugins/winston");
    expect(logger.info).toHaveBeenCalledWith("Configuration:");
    expect(logger.info).toHaveBeenCalledWith(
      "App listening on http://localhost:3000",
    );
  });

  // sloplint-disable-next-line TEST-001 -- the database failure is observable through the configured warning logger
  test("logs a warning when the database is unavailable", async () => {
    const db = require("@/db/db");
    jest
      .spyOn(db, "authenticate")
      .mockRejectedValueOnce(new Error("connection refused"));

    startServer();

    await new Promise((resolve) => setImmediate(resolve));
    const { logger } = require("@/plugins/winston");
    expect(logger.warn).toHaveBeenCalledWith(
      "DB not available at startup: connection refused",
    );
  });
});
