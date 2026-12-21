// sloplint-disable-file TEST-001 -- console and log transport calls are the logging utility's observable effects
import VersionService from "@/services/VersionService";
import {
  debug,
  error,
  log,
  logQueryFailure,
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
    warn("careful");
    expect(consoleWarn).toHaveBeenCalledTimes(1);
  });
  test("console.error is called in warn function", async () => {
    error();
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  describe("warn error codes", () => {
    test("prefixes the console line with the code when one is given", () => {
      warn("careful", "E123");

      expect(consoleWarn).toHaveBeenCalledWith(
        expect.any(String),
        "WARN",
        "E123",
        "careful"
      );
    });

    test("leaves the console line bare when no code is given", () => {
      warn("careful");

      expect(consoleWarn).toHaveBeenCalledWith(
        expect.any(String),
        "WARN",
        "careful"
      );
      expect(consoleWarn.mock.calls[0]).toHaveLength(3);
    });
  });

  describe("logQueryFailure", () => {
    const clientError = (status: number) => ({ response: { status } });

    test.each([400, 401, 403, 404, 409, 429])(
      "logs a %i response as a warning, not an error",
      (status) => {
        logQueryFailure(clientError(status), "failed", "E006");

        expect(consoleWarn).toHaveBeenCalledTimes(1);
        expect(consoleError).not.toHaveBeenCalled();
      }
    );

    test.each([500, 502, 503])(
      "logs a %i response as an error, not a warning",
      (status) => {
        logQueryFailure(clientError(status), "failed", "E006");

        expect(consoleError).toHaveBeenCalledTimes(1);
        expect(consoleWarn).not.toHaveBeenCalled();
      }
    );

    test.each([
      ["a network failure with no response", {}],
      ["a null rejection", null],
      ["an undefined rejection", undefined],
      ["a non-Axios throw", new Error("boom")],
      ["a response without a status", { response: {} }],
      ["a status outside the 4xx/5xx range", { response: { status: 0 } }],
    ])("logs %s as an error", (_label, cause) => {
      logQueryFailure(cause, "failed", "E006");

      expect(consoleError).toHaveBeenCalledTimes(1);
      expect(consoleWarn).not.toHaveBeenCalled();
    });

    test("keeps the error code on whichever level it lands on", () => {
      logQueryFailure(clientError(404), "expected", "E006");
      logQueryFailure(clientError(500), "unexpected", "E006");

      expect(consoleWarn).toHaveBeenCalledWith(
        expect.any(String),
        "WARN",
        "E006",
        "expected",
        expect.objectContaining({ status: 404 })
      );
      expect(consoleError).toHaveBeenCalledWith(
        expect.any(String),
        "ERROR",
        "E006",
        "unexpected",
        expect.objectContaining({ status: 500 })
      );
    });

    test("keeps the HTTP status and error message of the cause", () => {
      logQueryFailure({ response: { status: 422 } }, "invalid", "E006");
      logQueryFailure(new Error("boom"), "broke", "E006");

      expect(consoleWarn).toHaveBeenCalledWith(
        expect.any(String),
        "WARN",
        "E006",
        "invalid",
        { status: 422 }
      );
      expect(consoleError).toHaveBeenCalledWith(
        expect.any(String),
        "ERROR",
        "E006",
        "broke",
        { cause: "boom" }
      );
    });

    test("logs exactly once per failure", () => {
      logQueryFailure(clientError(404), "failed", "E006");

      expect(consoleWarn).toHaveBeenCalledTimes(1);
      expect(consoleError).not.toHaveBeenCalled();
    });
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

    test("warn sends the error code as a structured field", async () => {
      const logging = await freshLogging();

      logging.warn("careful", "E123");

      const transport = Logtail.mock.results[0].value;
      expect(transport.warn).toHaveBeenCalledWith(
        "E123 careful",
        expect.objectContaining({ errorCode: "E123" })
      );
      expect(transport.error).not.toHaveBeenCalled();
    });

    test("warn omits the error code field when none is given", async () => {
      const logging = await freshLogging();

      logging.warn("careful");

      const transport = Logtail.mock.results[0].value;
      const [, context] = transport.warn.mock.calls[0];
      expect(context).not.toHaveProperty("errorCode");
    });

    test("error keeps sending the error code as a structured field", async () => {
      const logging = await freshLogging();

      logging.error("boom", "E123");

      const transport = Logtail.mock.results[0].value;
      expect(transport.error).toHaveBeenCalledWith(
        "E123 boom",
        expect.objectContaining({ errorCode: "E123" })
      );
      expect(transport.warn).not.toHaveBeenCalled();
    });

    test("logQueryFailure sends an expected failure to Logtail as a warning", async () => {
      const logging = await freshLogging();

      logging.logQueryFailure({ response: { status: 401 } }, "expired", "E006");

      const transport = Logtail.mock.results[0].value;
      expect(transport.warn).toHaveBeenCalledWith(
        "E006 expired",
        expect.objectContaining({ errorCode: "E006" })
      );
      expect(transport.error).not.toHaveBeenCalled();
    });

    test("logQueryFailure sends an unexpected failure to Logtail as an error", async () => {
      const logging = await freshLogging();

      logging.logQueryFailure({ response: { status: 500 } }, "broke", "E006");

      const transport = Logtail.mock.results[0].value;
      expect(transport.error).toHaveBeenCalledWith(
        "E006 broke",
        expect.objectContaining({ errorCode: "E006", status: 500 })
      );
      expect(transport.warn).not.toHaveBeenCalled();
    });

    test("logQueryFailure adds the HTTP status to the Logtail context", async () => {
      const logging = await freshLogging();

      logging.logQueryFailure({ response: { status: 401 } }, "expired", "E006");

      const transport = Logtail.mock.results[0].value;
      expect(transport.warn).toHaveBeenCalledWith(
        "E006 expired",
        expect.objectContaining({ errorCode: "E006", status: 401 })
      );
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
