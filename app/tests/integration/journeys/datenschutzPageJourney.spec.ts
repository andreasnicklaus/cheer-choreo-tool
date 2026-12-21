// sloplint-disable-file TEST-001 -- Assertions are encapsulated in the Playwright page-object methods invoked by these journeys.
import { test } from "../utils/fixtures";
import DatenschutzPage from "../pages/datenschutzPage";

let datenschutzPage: DatenschutzPage;

test.beforeEach(async ({ page }) => {
  datenschutzPage = new DatenschutzPage(page);
  await datenschutzPage.goToPage();
});

test("should have the correct title", async () => {
  await datenschutzPage.iCheckTitle();
});

test("should display the first section with the title", async () => {
  await datenschutzPage.iCheckSectionHeading("General Information");
  await datenschutzPage.iCheckSectionContent(
    "The protection of your personal data"
  );
});
