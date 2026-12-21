// sloplint-disable-file TEST-001 -- Assertions are encapsulated in the Playwright page-object methods invoked by these journeys.
import { test } from "@playwright/test";
import HomePage from "../pages/homePage";
import { mockDefaultStartRequests } from "../utils/multiRequests";

let homePage: HomePage;

test.beforeEach(async ({ page }) => {
  homePage = new HomePage(page);
  await mockDefaultStartRequests(page);
  await homePage.goToPage();
});

test("has title", async () => {
  await homePage.iCheckTitle();
});

test("displays all sections", async () => {
  await homePage.iCheckAllSections();
});

test("sections contain correct contents", async ({}, testInfo) => {
  await homePage.iCheckMainSectionContents();
  await homePage.iCheckMatSectionContents();
  await homePage.iCheckFeatureCallouts(Boolean(testInfo.project.use.isMobile));
  await homePage.iCheckCountsheetSectionContents(
    Boolean(testInfo.project.use.isMobile)
  );
  await homePage.iCheckCreateVideoSectionContents();
});
