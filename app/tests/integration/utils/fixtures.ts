import { test as base } from "@playwright/test";
import { mockDefaultStartRequests } from "./multiRequests";

// Every integration spec imports `test` from here, so the hermetic request
// mocks are registered before each test's first navigation and no journey
// can forget them (issue #734). Fixture setup runs before beforeEach hooks.
export const test = base.extend({
  page: async ({ page }, use) => {
    await mockDefaultStartRequests(page);
    await use(page);
  },
});
export { expect } from "@playwright/test";
