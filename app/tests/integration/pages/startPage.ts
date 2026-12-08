import { expect, Page } from "@playwright/test";
import TestPage from "./page";
import { defaultChoreos } from "../testData/choreo";
import { defaultSeasons } from "../testData/season";
import { defaultTeams } from "../testData/team";

export default class StartPage extends TestPage {
  route = "/start";

  constructor(page: Page) {
    super(page);
  }

  iCheckTitle() {
    return expect(this.page).toHaveTitle(
      "Start - Choreo Planner | The best free online tool for choreo sport"
    );
  }

  iSeePageHeadingAndToolbar() {
    return Promise.all([
      expect(
        this.page.getByRole("heading", { level: 1, name: "Your choreos" })
      ).toBeVisible(),
      expect(this.page.getByTestId("start-search")).toBeVisible(),
      expect(this.page.getByTestId("start-add-team")).toBeEnabled(),
      expect(this.page.getByTestId("start-add-season")).toBeEnabled(),
      expect(this.page.getByTestId("start-add-choreo")).toBeEnabled(),
    ]);
  }

  async iSeeChoreosGroupedBySeason() {
    const sections = this.page.getByTestId("start-season-section");
    await expect(sections).toHaveCount(1);

    const section = sections.first();
    await expect(section.getByTestId("start-season-heading")).toHaveText(
      defaultSeasons[0].name
    );
    await expect(
      section.getByTestId("start-add-choreo-to-season")
    ).toBeVisible();

    const card = section.getByTestId("start-choreo-card");
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(defaultChoreos[0].name);
    await expect(card).toContainText(defaultTeams[0].name);
    await expect(card).toContainText("7 Eights + 4");

    // The whole card links to the choreo page
    await expect(
      this.page.locator(`a:has([data-testid="start-choreo-card"])`)
    ).toHaveAttribute("href", new RegExp(defaultChoreos[0].id));
  }

  async iSearch(term: string) {
    await this.iFillInput(this.page.getByTestId("start-search"), term);
  }

  async iSeeMatchingChoreos() {
    const sections = this.page.getByTestId("start-season-section");
    await expect(sections).toHaveCount(1);
    await expect(
      sections.first().getByTestId("start-choreo-card")
    ).toContainText(defaultChoreos[0].name);
    await expect(
      this.page.getByTestId("start-no-search-results")
    ).not.toBeVisible();
  }

  async iSeeNoSearchResults(term: string) {
    const noResults = this.page.getByTestId("start-no-search-results");
    await expect(noResults).toBeVisible();
    await expect(noResults).toContainText(term);
    await expect(this.page.getByTestId("start-season-section")).toHaveCount(0);
  }

  async iClearSearch() {
    const clearButton = this.page.getByTestId("start-search-clear");
    await this.iClickButton(clearButton);
    await expect(clearButton).toBeDisabled();
    await expect(this.page.getByTestId("start-season-section")).toHaveCount(1);
    await expect(
      this.page.getByTestId("start-no-search-results")
    ).not.toBeVisible();
  }

  async iOpenCreateTeamModal() {
    await this.iClickButton(this.page.getByTestId("start-add-team"));
    const modal = this.page.locator(
      '[data-testid="create-team-modal"]:visible'
    );
    await expect(modal).toBeVisible();
  }

  async iOpenCreateSeasonModal() {
    await this.iClickButton(this.page.getByTestId("start-add-season"));
    const modal = this.page.locator(
      '[data-testid="create-season-modal"]:visible'
    );
    await expect(modal).toBeVisible();
    // Opened without a preselected team, so the modal must ask for one
    await expect(modal.getByTestId("team-select")).toBeVisible();
  }

  async iOpenCreateChoreoModal() {
    await this.iClickButton(this.page.getByTestId("start-add-choreo"));
    const modal = this.page.locator(
      '[data-testid="create-choreo-modal"]:visible'
    );
    await expect(modal).toBeVisible();
  }

  async iOpenCreateChoreoModalForSeason() {
    const section = this.page.getByTestId("start-season-section").first();
    await this.iClickButton(section.getByTestId("start-add-choreo-to-season"));

    const modal = this.page.locator(
      '[data-testid="create-choreo-modal"]:visible'
    );
    await expect(modal).toBeVisible();
    await expect(modal.getByLabel("Season", { exact: true })).toHaveValue(
      defaultSeasons[0].id
    );
  }

  async iSeeEmptyState() {
    await expect(
      this.page.getByText("You can't find anything here yet...", {
        exact: true,
      })
    ).toBeVisible();
    await expect(this.page.getByTestId("start-add-team")).toBeEnabled();
    await expect(this.page.getByTestId("start-add-season")).toBeDisabled();
    await expect(this.page.getByTestId("start-add-choreo")).toBeDisabled();
    await expect(this.page.getByTestId("start-season-section")).toHaveCount(0);
  }
}
