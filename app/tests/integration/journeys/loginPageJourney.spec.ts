// sloplint-disable-file TEST-001 -- Assertions are encapsulated in the Playwright page-object methods invoked by these journeys.
import { test, expect } from "../utils/fixtures";
import LoginPage from "../pages/loginPage";
import {
  mockLoginRequest,
  mockRegistrationRequest,
  mockSsoLoginRequest,
} from "../utils/requests";
import {
  mockOAuthProviderRequest,
  mockOAuthProviderError,
} from "../utils/oauthRequests";
import { defaultChoreos } from "../testData/choreo";

let loginPage: LoginPage;

test.beforeEach(async ({ page }) => {
  loginPage = new LoginPage(page);
  await loginPage.goToPage();
});

test.describe("Not yet logged in", () => {
  test("should display the login page with the correct title", async () => {
    await loginPage.iCheckTitle();
  });

  test("should register a new user", async () => {
    await mockRegistrationRequest(loginPage.page);
    await loginPage.iSwitchToRegistration();
    await loginPage.iInputUserName("newUserName");
    await loginPage.iInputEmail("newUserName@gmail.com");
    await loginPage.iInputPassword("newPassword", "Register");
    await loginPage.iInputPasswordRepetition("newPassword");
    await loginPage.iClickOnRegisterButton();
    await loginPage.iCheckRedirectionToPage();
  });
  test("should display an error message on registration", async () => {
    await mockRegistrationRequest(loginPage.page);
    await loginPage.iSwitchToRegistration();
    await loginPage.iInputUserName("newUserName");
    await loginPage.iInputEmail("newUserName@gmail.com");
    await loginPage.iInputPassword("falsePassword", "Register");
    await loginPage.iInputPasswordRepetition("falsePassword");
    await loginPage.iClickOnRegisterButton();
    await loginPage.iCheckErrorAlert(
      "It seems that there is already a user with this name or email address"
    );
  });
  test("should redirect to redirectUrl after registration", async () => {
    await mockRegistrationRequest(loginPage.page);
    const redirectUrl = `/en/choreo/${defaultChoreos[0].id}`;
    await loginPage.page.goto(
      `/en/login?redirectUrl=${encodeURIComponent(redirectUrl)}`
    );
    await loginPage.iSwitchToRegistration();
    await loginPage.iInputUserName("newUserName");
    await loginPage.iInputEmail("newUserName@gmail.com");
    await loginPage.iInputPassword("newPassword", "Register");
    await loginPage.iInputPasswordRepetition("newPassword");
    await loginPage.iClickOnRegisterButton();
    await loginPage.iCheckRedirectionToPage(redirectUrl);
  });
  test("should log in", async () => {
    await mockLoginRequest(loginPage.page);
    await loginPage.iInputUserName("newUserName");
    await loginPage.iInputPassword("newPassword", "Log in");
    await loginPage.iClickOnLoginButton();
    await loginPage.iCheckRedirectionToPage();
  });
  test("should display an error message on login", async () => {
    await mockLoginRequest(loginPage.page);
    await loginPage.iInputUserName("newUserName");
    await loginPage.iInputPassword("falsePassword", "Log in");
    await loginPage.iClickOnLoginButton();
    await loginPage.iCheckErrorAlert();
  });
  test("tracks failed login attempts in Matomo", async ({ page }) => {
    const trackingRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("matomo.php"))
        trackingRequests.push(`${request.url()} ${request.postData() ?? ""}`);
    });

    await page.evaluate(() => localStorage.removeItem("isTestEnvironment"));
    await page.reload();
    await page.getByRole("button", { name: "Consent" }).click();

    // ConsentWindow only queues rememberConsentGiven in _paq; matomo.js
    // writes the mtm_consent cookie when it drains that queue. Wait for the
    // cookie so the reload can't discard a still-queued consent command —
    // without it, requireConsent keeps Matomo silent and the LoginFailed poll
    // below times out. Restoring the flag then re-gates Better Stack ingest
    // (logging.ts reads it at module load) and keeps the consent banner
    // hidden (issue #734).
    await page.waitForFunction(() => document.cookie.includes("mtm_consent"));

    await page.evaluate(() =>
      localStorage.setItem("isTestEnvironment", "true")
    );
    await page.reload();

    await mockLoginRequest(page);
    await loginPage.iInputUserName("newUserName");
    await loginPage.iInputPassword("falsePassword", "Log in");
    await loginPage.iClickOnLoginButton();
    await loginPage.iCheckErrorAlert();

    await expect
      .poll(() =>
        trackingRequests.some((request) => request.includes("LoginFailed"))
      )
      .toBe(true);
  });
  test("should redirect to redirectUrl after login", async () => {
    await mockLoginRequest(loginPage.page);
    const redirectUrl = `/en/choreo/${defaultChoreos[0].id}`;
    await loginPage.page.goto(
      `/en/login?redirectUrl=${encodeURIComponent(redirectUrl)}`
    );
    await loginPage.iInputUserName("newUserName");
    await loginPage.iInputPassword("newPassword", "Log in");
    await loginPage.iClickOnLoginButton();
    await loginPage.iCheckRedirectionToPage(redirectUrl);
  });
});
test.describe("Already logged in", () => {
  test.use({
    storageState: "tests/integration/testData/.localstorage-dev.loggedIn.json",
  });

  test("should go to the start page if already logged in", async () => {
    await loginPage.iCheckRedirectionToPage();
  });

  test("should go to the redirect URL if already logged in", async () => {
    await loginPage.page.goto("/en/login?redirectUrl=/en/hilfe");
    await loginPage.iCheckRedirectionToPage("/en/help");
  });
});

test.describe("Social login", () => {
  test("should display Google OAuth button when feature flags are enabled", async () => {
    await loginPage.iSeeGoogleButton();
  });

  test("should display GitHub OAuth button when feature flags are enabled", async () => {
    await loginPage.iSeeGitHubButton();
  });

  test("should display Facebook OAuth button when feature flags are enabled", async () => {
    await loginPage.iSeeFacebookButton();
  });

  test("should NOT display OAuth buttons when social login feature flag is disabled", async () => {
    await loginPage.iDisableSocialLogin();
    await loginPage.goToPage();
    await loginPage.iDontSeeOAuthButtons();
  });

  test("should complete Google OAuth login flow", async () => {
    await mockOAuthProviderRequest(loginPage.page, "google");
    await Promise.all([
      loginPage.page.waitForURL("/en/start"),
      loginPage.iClickOnGoogleButton(),
    ]);
    await loginPage.iVerifyLoginToken();
  });

  test("should complete GitHub OAuth login flow", async () => {
    await mockOAuthProviderRequest(loginPage.page, "github");
    await Promise.all([
      loginPage.page.waitForURL("/en/start"),
      loginPage.iClickOnGitHubButton(),
    ]);
    await loginPage.iVerifyLoginToken();
  });

  test("should complete Facebook OAuth login flow", async () => {
    await mockOAuthProviderRequest(loginPage.page, "facebook");
    await Promise.all([
      loginPage.page.waitForURL("/en/start"),
      loginPage.iClickOnFacebookButton(),
    ]);
    await loginPage.iVerifyLoginToken();
  });

  test("should show error on failed Google OAuth", async () => {
    await mockOAuthProviderError(loginPage.page, "google");
    await Promise.all([
      loginPage.page.waitForURL("/en/login"),
      loginPage.iClickOnGoogleButton(),
    ]);
    await loginPage.iSeeSocialLoginError();
  });

  test("should show error on failed GitHub OAuth", async () => {
    await mockOAuthProviderError(loginPage.page, "github");
    await Promise.all([
      loginPage.page.waitForURL("/en/login"),
      loginPage.iClickOnGitHubButton(),
    ]);
    await loginPage.iSeeSocialLoginError();
  });

  test("should show error on failed Facebook OAuth", async () => {
    await mockOAuthProviderError(loginPage.page, "facebook");
    await Promise.all([
      loginPage.page.waitForURL("/en/login"),
      loginPage.iClickOnFacebookButton(),
    ]);
    await loginPage.iSeeSocialLoginError();
  });
});

test.describe("SSO login", () => {
  test("should redirect to the start page on SSO", async () => {
    await mockSsoLoginRequest(loginPage.page);
    await loginPage.page.goto(
      "/en/login?sso=5514a6f3-f327-498c-a352-96afef974ebe"
    );
    await loginPage.iCheckRedirectionToPage();
  });
  test("should redirect to the a page described by redirectUrl on SSO", async () => {
    await mockSsoLoginRequest(loginPage.page);
    const redirectUrl = `/en/choreo/${defaultChoreos[0].id}`;
    await loginPage.page.goto(
      `/login?sso=5514a6f3-f327-498c-a352-96afef974ebe&redirectUrl=${encodeURIComponent(
        redirectUrl
      )}`
    );
    await loginPage.iCheckRedirectionToPage(redirectUrl);
  });
});
