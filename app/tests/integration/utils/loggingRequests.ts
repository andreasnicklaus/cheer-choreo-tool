import { Page } from "@playwright/test";

// Answers Better Stack log batches locally so test runs never ship logs to
// the production UI source, regardless of the isTestEnvironment flag (issue #734).
// The route alone is not enough: Logtail flushes on visibilitychange with a
// keepalive fetch when the page unloads (e.g. the reload in the Matomo
// journey), and Playwright does not intercept those — the request reaches the
// network. The init-script fetch guard runs inside the page instead, so it
// catches every flush, including the unload ones.
export function mockLoggingRequests(page: Page) {
  return Promise.all([
    page.route("https://*.betterstackdata.com/**", (route) => {
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({}),
      });
    }),
    page.addInitScript(() => {
      const originalFetch = window.fetch.bind(window);
      window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string"
            ? input
            : input instanceof Request
              ? input.url
              : String(input);
        if (url.includes("betterstackdata.com"))
          return Promise.resolve(
            new Response("{}", {
              status: 200,
              headers: { "Content-Type": "application/json" },
            })
          );
        return originalFetch(input, init);
      }) as typeof window.fetch;
    }),
  ]);
}
