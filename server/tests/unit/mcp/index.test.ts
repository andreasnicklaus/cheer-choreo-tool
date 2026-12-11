import {
  describe,
  test,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
} from "@jest/globals";

jest.mock("@/plugins/winston", () => {
  const logger = {
    debug: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  };
  return {
    __esModule: true,
    default: logger,
    logger,
    debug: jest.fn(),
    info: jest.fn(),
  };
});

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

jest.mock("jsonwebtoken", () => ({
  verify: jest.fn(),
}));

jest.mock("@/db/models/user", () => ({
  __esModule: true,
  default: {
    findByPk: jest.fn(),
  },
}));

jest.mock("@/services/FeatureFlagService", () => ({
  __esModule: true,
  default: {
    isEnabled: jest.fn(),
  },
  FeatureFlagKey: {
    ACCESS_SHARING: "access-sharing",
  },
}));

jest.mock("@/services/UserAccessService", () => ({
  __esModule: true,
  default: {
    getOwners: jest.fn(),
  },
}));

jest.mock("@/services/ClubService", () => ({
  __esModule: true,
  default: {
    getAll: jest.fn().mockResolvedValue([]),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
}));

jest.mock("@/services/TeamService", () => ({
  __esModule: true,
  default: {
    getAll: jest.fn().mockResolvedValue([]),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
}));

jest.mock("@/services/SeasonService", () => ({
  __esModule: true,
  default: { getAll: jest.fn().mockResolvedValue([]), create: jest.fn() },
}));

jest.mock("@/services/SeasonTeamService", () => ({
  __esModule: true,
  default: { getAll: jest.fn().mockResolvedValue([]), create: jest.fn() },
}));

jest.mock("@/services/MemberService", () => ({
  __esModule: true,
  default: {
    getAll: jest.fn().mockResolvedValue([]),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  },
}));

jest.mock("@/services/ChoreoService", () => ({
  __esModule: true,
  default: {
    getAll: jest.fn().mockResolvedValue([]),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  },
}));

jest.mock("@/services/HitService", () => ({
  __esModule: true,
  default: {
    getAll: jest.fn().mockResolvedValue([]),
    mcpCreate: jest.fn(),
    mcpBulkCreate: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  },
}));

jest.mock("@/services/LineupService", () => ({
  __esModule: true,
  default: {
    findByChoreoId: jest.fn().mockResolvedValue([]),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  },
}));

jest.mock("@/services/PositionService", () => ({
  __esModule: true,
  default: {
    findByLineupId: jest.fn().mockResolvedValue([]),
    mcpFindOrCreate: jest.fn(),
    mcpBulkFindOrCreate: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  },
}));

import http from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { mcpRouter } from "@/mcp/index";
import ClubService from "@/services/ClubService";
import HitService from "@/services/HitService";
import PositionService from "@/services/PositionService";
import User from "@/db/models/user";
import FeatureFlagService from "@/services/FeatureFlagService";

const jwt = require("jsonwebtoken");

const BEARER_TOKEN = "test-token";
const AUTH_HEADER = { Authorization: `Bearer ${BEARER_TOKEN}` };

type FetchResponse = Awaited<ReturnType<typeof fetch>>;

describe("MCP HTTP endpoint", () => {
  let httpServer: http.Server;
  let baseUrl: string;
  let client: Client;
  let transport: StreamableHTTPClientTransport;
  let clientSessionId: string | undefined;

  beforeAll(async () => {
    (jwt.verify as jest.Mock).mockImplementation(
      (
        _token: string,
        _secret: string,
        cb: (
          err: Error | null,
          decoded: { UserId: string; exp: number } | null,
        ) => void,
      ) => {
        cb(null, {
          UserId: "user-123",
          exp: Math.floor(Date.now() / 1000) + 3600,
        });
      },
    );
    (User.findByPk as jest.Mock).mockResolvedValue({
      id: "user-123",
      username: "testuser",
    });
    (FeatureFlagService.isEnabled as jest.Mock).mockResolvedValue(false);

    const app = express();
    app.use(express.json());
    app.use("/mcp", mcpRouter);

    httpServer = http.createServer(app);
    await new Promise<void>((resolve) => {
      httpServer.listen(0, "127.0.0.1", resolve);
    });
    const { port } = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;

    transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: { headers: AUTH_HEADER },
    });
    client = new Client({ name: "http-test-client", version: "1.0.0" });
    await client.connect(transport);
    clientSessionId = transport.sessionId;
  });

  afterAll(async () => {
    await client.close().catch(() => undefined);
    (
      httpServer as http.Server & { closeAllConnections?: () => void }
    ).closeAllConnections?.();
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  async function postMcp(
    body: unknown,
    headers: Record<string, string> = {},
    contentType = "application/json",
  ): Promise<FetchResponse> {
    return fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "content-type": contentType,
        accept: "application/json, text/event-stream",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  }

  async function requestMcp(
    method: string,
    headers: Record<string, string> = {},
  ): Promise<FetchResponse> {
    return fetch(`${baseUrl}/mcp`, {
      method,
      headers,
      signal: AbortSignal.timeout(10_000),
    });
  }

  async function readRpcResult(
    res: FetchResponse,
  ): Promise<Record<string, unknown>> {
    const text = await res.text();
    if ((res.headers.get("content-type") ?? "").includes("text/event-stream")) {
      const dataLines = text
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"));
      return JSON.parse(dataLines[dataLines.length - 1].slice(5).trim());
    }
    return JSON.parse(text);
  }

  function toolText(result: unknown) {
    const { content } = result as {
      content: Array<{ type: string; text: string }>;
    };
    return content[0].text;
  }

  function parseToolText(result: unknown) {
    return JSON.parse(toolText(result));
  }

  const INITIALIZE_BODY = {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "raw-client", version: "1.0.0" },
    },
  };

  // ──────── Unauthenticated and unknown-session traffic ────────

  test("accepts the initialize handshake without a bearer token", async () => {
    const res = await postMcp(INITIALIZE_BODY);

    expect(res.status).toBe(200);
    expect(res.headers.get("mcp-session-id")).toBeTruthy();

    const rpc = await readRpcResult(res);
    expect(rpc).toMatchObject({
      result: { serverInfo: { name: "cheer-choreo-tool" } },
    });
  });

  test("answers 401 with the protected-resource metadata pointer for an unauthenticated tools/call", async () => {
    const res = await postMcp({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "list_clubs", arguments: {} },
    });

    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain(
      ".well-known/oauth-protected-resource",
    );
    const body = (await res.json()) as Record<string, string>;
    expect(body.error).toBe("invalid_token");
  });

  test("answers 401 for an unauthenticated GET", async () => {
    const res = await requestMcp("GET", {
      accept: "text/event-stream",
    });

    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain("resource_metadata=");
  });

  test("returns 404 for GET without a session id", async () => {
    const res = await requestMcp("GET", {
      accept: "text/event-stream",
      ...AUTH_HEADER,
    });

    expect(res.status).toBe(404);
    expect((await res.json()) as unknown).toEqual({
      error: "Session not found",
    });
  });

  test("returns 404 for GET with an unknown session id", async () => {
    const res = await requestMcp("GET", {
      accept: "text/event-stream",
      "mcp-session-id": "does-not-exist",
      ...AUTH_HEADER,
    });

    expect(res.status).toBe(404);
    expect((await res.json()) as unknown).toEqual({
      error: "Session not found",
    });
  });

  test("returns 404 for DELETE without a session id", async () => {
    const res = await requestMcp("DELETE", AUTH_HEADER);

    expect(res.status).toBe(404);
    expect((await res.json()) as unknown).toEqual({
      error: "Session not found",
    });
  });

  test("returns 404 for DELETE with an unknown session id", async () => {
    const res = await requestMcp("DELETE", {
      "mcp-session-id": "does-not-exist",
      ...AUTH_HEADER,
    });

    expect(res.status).toBe(404);
    expect((await res.json()) as unknown).toEqual({
      error: "Session not found",
    });
  });

  test("rejects a JSON body that carries no JSON-RPC method", async () => {
    const res = await postMcp({}, AUTH_HEADER);

    expect(res.status).toBe(400);
    const body = (await res.json()) as {
      error: { code: number; message: string };
    };
    expect(body.error.message).toContain("Invalid JSON-RPC message");
  });

  test("rejects a POST body that is not JSON", async () => {
    const res = await postMcp("not json", AUTH_HEADER, "text/plain");

    expect(res.status).toBe(415);
  });

  // ──────── Authenticated session traffic ────────

  test("enumerates the tool catalog over an authenticated session", async () => {
    expect(clientSessionId).toBeTruthy();

    const { tools } = await client.listTools();
    const names = tools.map((tool) => tool.name);

    expect(names).toContain("list_clubs");
    expect(names).toContain("create_club");
    expect(names).toContain("create_hits");
    expect(names).toContain("create_positions");
    expect(names).toContain("suggest_formation");
  });

  test("runs list_clubs with the verified bearer token", async () => {
    const clubs = [{ id: "club-1", name: "Test Club" }];
    (ClubService.getAll as jest.Mock).mockResolvedValueOnce(clubs);

    const result = await client.callTool(
      { name: "list_clubs", arguments: {} },
      undefined,
      { signal: AbortSignal.timeout(4000) },
    );

    expect(parseToolText(result)).toEqual(clubs);
  });

  test("runs create_club and reports the created club", async () => {
    const club = { id: "club-1", name: "New Club" };
    (ClubService.create as jest.Mock).mockResolvedValueOnce(club);

    const result = await client.callTool(
      { name: "create_club", arguments: { name: "New Club" } },
      undefined,
      { signal: AbortSignal.timeout(4000) },
    );

    expect(result.isError).toBeUndefined();
    expect(parseToolText(result)).toEqual(club);
  });

  test("reports create_club failures", async () => {
    (ClubService.create as jest.Mock).mockRejectedValueOnce(
      new Error("club name taken"),
    );

    const result = await client.callTool(
      { name: "create_club", arguments: { name: "New Club" } },
      undefined,
      { signal: AbortSignal.timeout(4000) },
    );

    expect(result.isError).toBe(true);
    expect(toolText(result)).toBe("club name taken");
  });

  test("runs create_hits and reports the created hits", async () => {
    const hits = [{ id: "hit-1", name: "Hit 1" }];
    (HitService.mcpBulkCreate as jest.Mock).mockResolvedValueOnce(hits);

    const result = await client.callTool(
      {
        name: "create_hits",
        arguments: {
          choreoId: "choreo-1",
          hits: [{ name: "Hit 1", count: 0 }],
        },
      },
      undefined,
      { signal: AbortSignal.timeout(4000) },
    );

    expect(result.isError).toBeUndefined();
    expect(parseToolText(result)).toEqual(hits);
  });

  test("reports create_hits failures", async () => {
    (HitService.mcpBulkCreate as jest.Mock).mockRejectedValueOnce(
      new Error("hit limit reached"),
    );

    const result = await client.callTool(
      {
        name: "create_hits",
        arguments: {
          choreoId: "choreo-1",
          hits: [{ name: "Hit 1", count: 0 }],
        },
      },
      undefined,
      { signal: AbortSignal.timeout(4000) },
    );

    expect(result.isError).toBe(true);
    expect(toolText(result)).toBe("hit limit reached");
  });

  test("runs create_positions and reports the created positions", async () => {
    const positions = [{ id: "pos-1", x: 1, y: 2 }];
    (PositionService.mcpBulkFindOrCreate as jest.Mock).mockResolvedValueOnce(
      positions,
    );

    const result = await client.callTool(
      {
        name: "create_positions",
        arguments: {
          lineupId: "lineup-1",
          positions: [{ x: 1, y: 2, memberId: "m1" }],
        },
      },
      undefined,
      { signal: AbortSignal.timeout(4000) },
    );

    expect(result.isError).toBeUndefined();
    expect(parseToolText(result)).toEqual(positions);
  });

  test("reports create_positions failures", async () => {
    (PositionService.mcpBulkFindOrCreate as jest.Mock).mockRejectedValueOnce(
      new Error("lineup is locked"),
    );

    const result = await client.callTool(
      {
        name: "create_positions",
        arguments: {
          lineupId: "lineup-1",
          positions: [{ x: 1, y: 2, memberId: "m1" }],
        },
      },
      undefined,
      { signal: AbortSignal.timeout(4000) },
    );

    expect(result.isError).toBe(true);
    expect(toolText(result)).toBe("lineup is locked");
  });

  // ──────── Session teardown ────────

  test("terminates the session with DELETE", async () => {
    expect(clientSessionId).toBeTruthy();

    await expect(transport.terminateSession()).resolves.toBeUndefined();
  });

  test("returns 404 for GET after the session was terminated", async () => {
    const res = await requestMcp("GET", {
      accept: "text/event-stream",
      "mcp-session-id": clientSessionId as string,
      ...AUTH_HEADER,
    });

    expect(res.status).toBe(404);
    expect((await res.json()) as unknown).toEqual({
      error: "Session not found",
    });
  });

  test("returns 404 for DELETE after the session was terminated", async () => {
    const res = await requestMcp("DELETE", {
      "mcp-session-id": clientSessionId as string,
      ...AUTH_HEADER,
    });

    expect(res.status).toBe(404);
    expect((await res.json()) as unknown).toEqual({
      error: "Session not found",
    });
  });
});
