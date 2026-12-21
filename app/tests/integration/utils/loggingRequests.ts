import { Page } from "@playwright/test";

// Answers Better Stack log batches locally so test runs never ship logs to
// the production UI source, regardless of the isTestEnvironment flag (issue #734).
export function mockLoggingRequests(page: Page) {
  return page.route("https://*.betterstackdata.com/**", (route) => {
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({}),
    });
  });
}
