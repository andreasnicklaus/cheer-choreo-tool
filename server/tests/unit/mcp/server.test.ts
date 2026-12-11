import { describe, test, expect, beforeAll, afterAll } from "@jest/globals";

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

jest.mock("@/services/ClubService", () => ({
  __esModule: true,
  default: { getAll: jest.fn(), findById: jest.fn() },
}));
jest.mock("@/services/TeamService", () => ({
  __esModule: true,
  default: { getAll: jest.fn(), findById: jest.fn() },
}));
jest.mock("@/services/SeasonService", () => ({
  __esModule: true,
  default: { getAll: jest.fn() },
}));
jest.mock("@/services/SeasonTeamService", () => ({
  __esModule: true,
  default: { getAll: jest.fn() },
}));
jest.mock("@/services/MemberService", () => ({
  __esModule: true,
  default: { getAll: jest.fn() },
}));
jest.mock("@/services/ChoreoService", () => ({
  __esModule: true,
  default: { getAll: jest.fn(), findById: jest.fn() },
}));
jest.mock("@/services/HitService", () => ({
  __esModule: true,
  default: { getAll: jest.fn() },
}));
jest.mock("@/services/LineupService", () => ({
  __esModule: true,
  default: { findByChoreoId: jest.fn() },
}));
jest.mock("@/services/PositionService", () => ({
  __esModule: true,
  default: { findByLineupId: jest.fn() },
}));

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { CreateMessageRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { createMcpServer } from "@/mcp/tools";

type ToolResultLike = {
  content: Array<{ type: string; text?: string }>;
  isError?: boolean;
};

function parseResult(result: ToolResultLike) {
  return JSON.parse(result.content[0].text ?? "");
}

describe("suggest_formation tool", () => {
  let client: Client;
  let server: ReturnType<typeof createMcpServer>;

  beforeAll(async () => {
    server = createMcpServer();
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    client = new Client(
      { name: "test-client", version: "1.0.0" },
      { capabilities: { sampling: {} } },
    );
    await client.connect(clientTransport);
  });

  afterAll(async () => {
    await client.close();
    await server.close();
  });

  test("parses positions out of the sampled JSON array", async () => {
    let sampledPrompt = "";
    client.setRequestHandler(CreateMessageRequestSchema, async (request) => {
      const message = request.params.messages[0];
      sampledPrompt = Array.isArray(message.content)
        ? message.content
            .filter((content) => content.type === "text")
            .map((content) => content.text)
            .join("")
        : message.content.type === "text"
          ? message.content.text
          : "";
      return {
        role: "assistant",
        model: "test-model",
        content: {
          type: "text",
          text: 'Here is the formation: [{"x":10,"y":20},{"x":30,"y":40}]',
        },
      };
    });

    const result = (await client.callTool({
      name: "suggest_formation",
      arguments: { participantCount: 2, matType: "cheer", hint: "triangle" },
    })) as ToolResultLike;

    expect(result.isError).toBeUndefined();
    expect(parseResult(result)).toEqual({
      participantCount: 2,
      matType: "cheer",
      positions: [
        { x: 10, y: 20 },
        { x: 30, y: 40 },
      ],
    });
    expect(sampledPrompt).toContain(
      "Suggest a cheerleading formation for 2 participants on a cheer mat.",
    );
    expect(sampledPrompt).toContain("Style hint: triangle");
  });

  test("falls back to the raw suggestion when the sample has no JSON array", async () => {
    let sampledPrompt = "";
    client.setRequestHandler(CreateMessageRequestSchema, async (request) => {
      const message = request.params.messages[0];
      sampledPrompt = Array.isArray(message.content)
        ? message.content
            .filter((content) => content.type === "text")
            .map((content) => content.text)
            .join("")
        : message.content.type === "text"
          ? message.content.text
          : "";
      return {
        role: "assistant",
        model: "test-model",
        content: { type: "text", text: "Two clean columns would look best." },
      };
    });

    const result = (await client.callTool({
      name: "suggest_formation",
      arguments: { participantCount: 6, matType: "square" },
    })) as ToolResultLike;

    const payload = parseResult(result);
    expect(payload.participantCount).toBe(6);
    expect(payload.matType).toBe("square");
    expect(payload.rawSuggestion).toBe("Two clean columns would look best.");
    expect(payload.positions).toBeUndefined();
    expect(sampledPrompt).not.toContain("Style hint:");
  });

  test("stringifies non-text sampling results", async () => {
    client.setRequestHandler(CreateMessageRequestSchema, async () => ({
      role: "assistant" as const,
      model: "test-model",
      content: {
        type: "image" as const,
        data: "aGVsbG8=",
        mimeType: "image/png",
      },
    }));

    const result = (await client.callTool({
      name: "suggest_formation",
      arguments: { participantCount: 4, matType: "1:2" },
    })) as ToolResultLike;

    const payload = parseResult(result);
    expect(payload.rawSuggestion).toContain("image/png");
    expect(payload.positions).toBeUndefined();
  });

  test("returns an error when sampling fails", async () => {
    client.setRequestHandler(CreateMessageRequestSchema, async () => {
      throw new Error("sampling declined");
    });

    const result = (await client.callTool({
      name: "suggest_formation",
      arguments: { participantCount: 3, matType: "cheer" },
    })) as ToolResultLike;

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("sampling declined");
  });
});
