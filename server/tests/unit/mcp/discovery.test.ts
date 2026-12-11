import { describe, test, expect, beforeAll, afterAll } from "@jest/globals";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import express from "express";

import {
  RESOURCE_METADATA_URL,
  SERVER_CARD_URL,
  mcpDiscoveryRouter,
} from "@/mcp/discovery";

type HttpResponse = Awaited<ReturnType<typeof fetch>>;

describe("MCP discovery router", () => {
  let httpServer: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = express();
    app.use(mcpDiscoveryRouter);
    httpServer = http.createServer(app);
    await new Promise<void>((resolve) => {
      httpServer.listen(0, "127.0.0.1", resolve);
    });
    const { port } = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    (
      httpServer as http.Server & { closeAllConnections?: () => void }
    ).closeAllConnections?.();
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
  });

  async function get(pathname: string): Promise<HttpResponse> {
    return fetch(`${baseUrl}${pathname}`, {
      signal: AbortSignal.timeout(10_000),
    });
  }

  test("serves the server card at the reserved SEP-2127 location", async () => {
    const res = await get("/server-card");

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain(
      "application/mcp-server-card+json",
    );
    expect(res.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(res.headers.get("cross-origin-resource-policy")).toBe(
      "cross-origin",
    );

    const card = (await res.json()) as Record<string, unknown>;
    expect(card.$schema).toBe(
      "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
    );
    expect(card.name).toBe("de.choreo-planer/cheer-choreo-tool");
    expect(typeof card.version).toBe("string");
    expect(card.title).toBe("Choreo Planer MCP Server");
    expect(String(card.description)).toContain("choreographies");

    const remotes = card.remotes as Array<Record<string, unknown>>;
    expect(remotes).toHaveLength(1);
    expect(remotes[0].type).toBe("streamable-http");
    expect(String(remotes[0].url)).toMatch(/\/mcp$/);
    expect(
      Array.isArray(remotes[0].supportedProtocolVersions) &&
        (remotes[0].supportedProtocolVersions as string[]).length > 0,
    ).toBe(true);
  });

  test("serves the server card from both discovery aliases", async () => {
    const first = await get("/mcp/server-card");
    const second = await get("/mcp-server-card.json");

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.headers.get("content-type")).toContain(
      "application/mcp-server-card+json",
    );
    expect(second.headers.get("content-type")).toContain(
      "application/mcp-server-card+json",
    );

    const [firstCard, secondCard] = [
      (await first.json()) as Record<string, unknown>,
      (await second.json()) as Record<string, unknown>,
    ];
    expect(firstCard.name).toBe("de.choreo-planer/cheer-choreo-tool");
    expect(secondCard).toEqual(firstCard);
  });

  test("serves the AI catalog at both well-known entrypoints", async () => {
    const first = await get("/.well-known/ai-catalog.json");
    const second = await get("/.well-known/mcp");

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.headers.get("content-type")).toContain(
      "application/ai-catalog+json",
    );
    expect(second.headers.get("content-type")).toContain(
      "application/ai-catalog+json",
    );

    const catalog = (await first.json()) as {
      specVersion: string;
      entries: Array<Record<string, string>>;
    };
    expect(catalog.specVersion).toBe("1.0");
    expect(catalog.entries).toHaveLength(1);
    expect(catalog.entries[0].identifier).toBe(
      "urn:air:choreo-planer.de:mcp:cheer-choreo-tool",
    );
    expect(catalog.entries[0].type).toBe("application/mcp-server-card+json");
    expect(catalog.entries[0].url).toMatch(/\/mcp\/server-card$/);

    expect((await second.json()) as unknown).toEqual(catalog);
  });

  test("serves RFC 9728 protected resource metadata without authorization servers", async () => {
    const first = await get("/.well-known/oauth-protected-resource");
    const second = await get("/.well-known/oauth-protected-resource/mcp");

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.headers.get("content-type")).toContain("application/json");

    const metadata = (await first.json()) as Record<string, unknown>;
    expect(String(metadata.resource)).toMatch(/\/mcp$/);
    expect(metadata.bearer_methods_supported).toEqual(["header"]);
    expect(metadata.resource_name).toBe("Choreo Planer MCP Server");
    expect(String(metadata.resource_documentation)).toMatch(/\/auth\.md$/);
    expect(metadata.authorization_servers).toBeUndefined();

    expect((await second.json()) as unknown).toEqual(metadata);
  });

  test("serves the auth guide as markdown", async () => {
    const res = await get("/auth.md");

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/markdown");
    expect(res.headers.get("cache-control")).toBe("public, max-age=3600");

    const body = await res.text();
    const source = fs.readFileSync(
      path.resolve(__dirname, "../../../src/mcp/resources/auth.md"),
      "utf8",
    );
    expect(body).toBe(source);
  });

  test("exports absolute discovery URLs", () => {
    expect(RESOURCE_METADATA_URL).toMatch(
      /\/\.well-known\/oauth-protected-resource$/,
    );
    expect(SERVER_CARD_URL).toMatch(/\/mcp\/server-card$/);
  });
});
