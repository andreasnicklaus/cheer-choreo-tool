import { expect, Page } from "@playwright/test";
import TestPage from "./page";

export default class DatenschutzPage extends TestPage {
  route = "/en/privacy";

  constructor(page: Page) {
    super(page);
  }

  iCheckTitle() {
    return expect(this.page).toHaveTitle("Data protection | Choreo Planner");
  }

  iCheckSectionHeading(heading: string) {
    return expect(
      this.page.getByRole("heading", { name: heading })
    ).toBeVisible();
  }

  iCheckSectionContent(content: string) {
    return expect(this.page.getByText(content)).toBeVisible();
  }
}
