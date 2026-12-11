// sloplint-disable-file TEST-001 -- console and log transport calls are the logging utility's observable effects
import VersionService from "@/services/VersionService";
import {
  debug,
  error,
  log,
  logRequest,
  logWelcomeMessage,
  warn,
} from "@/utils/logging";
import {
  test,
  expect,
  describe,
  vi,
  beforeEach,
  afterEach,
  beforeAll,
} from "vitest";
import { Logtail } from "@logtail/browser";

vi.mock("@logtail/browser");

describe("logging", () => {
  let consoleDebug;
  let consoleLog;
  let consoleWarn;
  let consoleError;
  let consoleImage;
  let versionServiceSpy;

  beforeAll(() => {});

  beforeEach(() => {
    consoleDebug = vi.spyOn(console, "debug").mockImplementation(() => {});
    consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});
    consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    consoleImage = vi.spyOn(console, "image").mockImplementation(() => {});
    versionServiceSpy = vi
      .spyOn(VersionService, "getServerVersion")
      .mockImplementation(() => "test");

    Logtail.mockClear();
  });
  afterEach(() => {
    consoleDebug.mockReset();
    consoleLog.mockReset();
    consoleWarn.mockReset();
    consoleError.mockReset();
    consoleImage.mockReset();
    versionServiceSpy.mockReset();
  });
  test("console.log is called thrice in welcome message", async () => {
    await logWelcomeMessage();
    expect(consoleLog).toHaveBeenCalledTimes(3);
  });
  test("console.image is called once in welcome message", async () => {
    await logWelcomeMessage();
    expect(consoleImage).toHaveBeenCalledTimes(1);
  });
  test("console.debug is called in debug function", async () => {
    debug();
    expect(consoleDebug).toHaveBeenCalledTimes(1);
  });
  test("console.log is called in log function", async () => {
    log();
    expect(consoleLog).toHaveBeenCalledTimes(1);
  });
  test("console.warn is called in warn function", async () => {
    warn();
    expect(consoleWarn).toHaveBeenCalledTimes(1);
  });
  test("console.error is called in warn function", async () => {
    error();
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  test("logRequest logs correct success message", () => {
    logRequest(200, 150, "/test-endpoint");
    expect(consoleDebug).toHaveBeenCalledWith(
      "/test-endpoint responded with status 200 in 150 ms"
    );
  });

  test("welcome message falls back to unknown without a server version", async () => {
    versionServiceSpy.mockImplementationOnce(() => "");

    await logWelcomeMessage();

    const details = consoleLog.mock.calls[2][0] as string;
    expect(details).toContain("unknown");
  });

  describe("with BetterStack ingestion configured", () => {
    const freshLogging = async () => {
      vi.resetModules();
      return import("@/utils/logging");
    };

    beforeAll(() => {
      vi.stubEnv("VITE_BETTERSTACK_SOURCE_TOKEN", "test-token");
      vi.stubEnv(
        "VITE_BETTERSTACK_INGESTING_HOST",
        "https://logs.example.test"
      );
      localStorage.removeItem("isTestEnvironment");
    });

    afterAll(() => {
      vi.unstubAllEnvs();
      vi.resetModules();
    });

    test("log, debug, warn and error forward to Logtail", async () => {
      const logging = await freshLogging();

      logging.log("hello");
      logging.debug({ nested: true });
      logging.warn("careful");
      logging.error("boom", "E123");

      expect(Logtail).toHaveBeenCalledTimes(1);
      const transport = Logtail.mock.results[0].value;
      expect(transport.info).toHaveBeenCalledTimes(1);
      expect(transport.debug).toHaveBeenCalledTimes(1);
      expect(transport.warn).toHaveBeenCalledTimes(1);
      expect(transport.error).toHaveBeenCalledTimes(1);
    });

    test("logRequest reports failing requests to Logtail", async () => {
      const logging = await freshLogging();

      logging.logRequest(500, 42, "/failing");

      const transport = Logtail.mock.results[0].value;
      expect(consoleDebug).not.toHaveBeenCalled();
      expect(transport.warn).toHaveBeenCalledWith(
        "/failing responded with status 500 in 42 ms",
        expect.objectContaining({
          request: { status: 500, time: 42, url: "/failing" },
        })
      );
    });

    test("logRequest reports successful requests as debug entries", async () => {
      const logging = await freshLogging();

      logging.logRequest(200, 12, "/ok");

      const transport = Logtail.mock.results[0].value;
      expect(consoleDebug).toHaveBeenCalledWith(
        "/ok responded with status 200 in 12 ms"
      );
      expect(transport.debug).toHaveBeenCalledTimes(1);
    });
  });

  describe("with BetterStack ingestion disabled", () => {
    test("does not create a Logtail transport in the test environment", async () => {
      localStorage.setItem("isTestEnvironment", "true");
      vi.resetModules();

      try {
        const callsBefore = Logtail.mock.calls.length;
        const logging = await import("@/utils/logging");

        logging.log("quiet");

        expect(Logtail.mock.calls.length).toBe(callsBefore);
      } finally {
        localStorage.removeItem("isTestEnvironment");
        vi.resetModules();
      }
    });
  });
});
