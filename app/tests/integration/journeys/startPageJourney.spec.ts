// sloplint-disable-file TEST-001 -- Assertions are encapsulated in the Playwright page-object methods invoked by these journeys.
import test from "@playwright/test";
import { mockDefaultStartRequests } from "../utils/multiRequests";
import { mockClubs } from "../utils/requests";
import StartPage from "../pages/startPage";
import { defaultClubs } from "../testData/club";

let startPage: StartPage;

test.beforeEach(async ({ page }) => {
  startPage = new StartPage(page);
  await mockDefaultStartRequests(page);
  await startPage.goToPage();
});

test.use({
  storageState: "tests/integration/testData/.localstorage-dev.loggedIn.json",
});

test("should display the page with the correct title", async () => {
  await startPage.iCheckTitle();
});

test("should display the heading and the toolbar", async () => {
  await startPage.iSeePageHeadingAndToolbar();
});

test("should display choreo cards grouped by season", async () => {
  await startPage.iSeeChoreosGroupedBySeason();
});

test("should keep matching choreos when searching", async () => {
  await startPage.iSearch("season 30");
  await startPage.iSeeMatchingChoreos();
});

test("should show no results for a term without matches", async () => {
  await startPage.iSearch("29");
  await startPage.iSeeNoSearchResults("29");
});

test("should require every word of the search term to match", async () => {
  await startPage.iSearch("default 30");
  await startPage.iSeeMatchingChoreos();
  await startPage.iSearch("default 29");
  await startPage.iSeeNoSearchResults("default 29");
});

test("should tolerate typos in the search term", async () => {
  await startPage.iSearch("defaut");
  await startPage.iSeeMatchingChoreos();
});

test("should restore all choreos when the search is cleared", async () => {
  await startPage.iSearch("29");
  await startPage.iSeeNoSearchResults("29");
  await startPage.iClearSearch();
});

test("should open the create team modal from the toolbar", async () => {
  await startPage.iOpenCreateTeamModal();
});

test("should open the create season modal with a team select from the toolbar", async () => {
  await startPage.iOpenCreateSeasonModal();
});

test("should open the create choreo modal from the toolbar", async () => {
  await startPage.iOpenCreateChoreoModal();
});

test("should preselect the season when adding a choreo from a season section", async () => {
  await startPage.iOpenCreateChoreoModalForSeason();
});

test("should display the empty state for a club without teams", async ({
  page,
}) => {
  await mockClubs(page, [{ ...defaultClubs[0], Teams: [] }]);
  await startPage.goToPage();
  await startPage.iSeeEmptyState();
});
