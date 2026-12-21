import { Page } from "@playwright/test";
import { defaultUser } from "../testData/user";
import { defaultSeasons } from "../testData/season";
import { defaultVersion } from "../testData/version";
import { defaultNotifications } from "../testData/notification";
import { defaultClubs } from "../testData/club";
import { defaultTeams } from "../testData/team";
import { checkAuthorization } from "./authorization";
import { defaultChoreos } from "../testData/choreo";
import { defaultMembers } from "../testData/member";
import { defaultLineups } from "../testData/lineup";
import { defaultPositions } from "../testData/position";
import { defaultHits } from "../testData/hit";
import { sharedWithMe, managedByMe } from "../testData/userAccess";

const API_URL = "https://api.choreo-planer.de";

// Answers authenticated API requests locally and aborts unauthenticated ones,
// so no e2e request ever reaches the production API (issue #734). Aborting
// keeps logged-out specs on the current page; a synthetic 401/403 would make
// RequestService redirect them to the login page.
// Known exception: bare CORS preflight OPTIONS requests fired by the last page
// load while Playwright tears the context down still reach the API — by then
// interception is already off, so Playwright's synthetic preflight answer no
// longer applies. They carry no data beyond the localhost referrer and are
// accepted as a Playwright limitation (see PR #757).
export async function authAnyBackEndRequest(page: Page) {
  await page.route(`${API_URL}/**`, async (route) => {
    if (await checkAuthorization(route.request())) {
      await route.fulfill({ status: 204 });
    } else await route.abort();
  });
}

export async function mockAuthMe(page: Page, user = defaultUser) {
  return page.route(`${API_URL}/auth/me`, async (route) => {
    if (await checkAuthorization(route.request()))
      await route.fulfill({
        json: user,
      });
  });
}

export async function mockNotifications(
  page: Page,
  notifications = defaultNotifications
) {
  return page.route(`${API_URL}/notifications`, async (route) => {
    if (await checkAuthorization(route.request()))
      await route.fulfill({
        json: notifications,
      });
  });
}

export async function mockSeasons(page: Page, seasons = defaultSeasons) {
  return page.route(`${API_URL}/season`, async (route) => {
    if (await checkAuthorization(route.request()))
      await route.fulfill({
        json: seasons,
      });
  });
}

export async function mockFeedback(page: Page, feedback = []) {
  return page.route(`${API_URL}/feedback`, async (route) => {
    if (await checkAuthorization(route.request()))
      await route.fulfill({
        json: feedback,
      });
  });
}

export async function mockClubs(page: Page, clubs = defaultClubs) {
  return Promise.all([
    page.route(`${API_URL}/club`, async (route) => {
      if (await checkAuthorization(route.request()))
        await route.fulfill({
          json: clubs,
        });
    }),
    clubs
      .map((club) =>
        page.route(`${API_URL}/club/${club.id}`, async (route) => {
          if (await checkAuthorization(route.request()))
            await route.fulfill({
              json: club,
            });
        })
      )
      .flat(),
  ]);
}

export async function mockVersion(page: Page, version = defaultVersion) {
  return page.route(`${API_URL}/version`, async (route) => {
    await route.fulfill({
      body: version,
    });
  });
}

export async function mockTeams(page: Page, teams = defaultTeams) {
  return Promise.all([
    page.route(`${API_URL}/team`, async (route) => {
      if (await checkAuthorization(route.request()))
        await route.fulfill({
          json: teams,
        });
    }),
    teams
      .map((team) =>
        page.route(`${API_URL}/team/${team.id}`, async (route) => {
          if (await checkAuthorization(route.request()))
            await route.fulfill({
              json: team,
            });
        })
      )
      .flat(),
  ]);
}
export async function mockChoreos(page: Page, choreos = defaultChoreos) {
  return Promise.all([
    page.route(`${API_URL}/choreo`, async (route) => {
      if (await checkAuthorization(route.request()))
        await route.fulfill({
          json: choreos,
        });
    }),
    choreos
      .map((choreo) =>
        page.route(`${API_URL}/choreo/${choreo.id}`, async (route) => {
          if (await checkAuthorization(route.request()))
            await route.fulfill({
              json: choreo,
            });
        })
      )
      .flat(),
  ]);
}

export async function mockSsoLoginRequest(page: Page) {
  return page.route(`${API_URL}/auth/sso`, async (route) => {
    await route.fulfill({
      json: "sso-auth-token",
    });
  });
}

export async function mockLoginRequest(page: Page) {
  return page.route(`${API_URL}/auth/login`, async (route) => {
    const postData = JSON.parse(route.request().postData() as string);
    if (postData?.username && postData?.password) {
      if (postData.password == "falsePassword") {
        await route.fulfill({
          status: 401,
          json: "Invalid credentials",
        });
      } else
        await route.fulfill({
          json: "login-auth-token",
        });
    }
  });
}

export async function mockRegistrationRequest(page: Page) {
  return page.route(`${API_URL}/auth`, async (route) => {
    const postData = JSON.parse(route.request().postData() as string);
    if (postData?.username && postData?.email && postData?.password) {
      if (postData.password == "falsePassword") {
        await route.fulfill({
          status: 401,
          json: "Invalid credentials",
        });
      } else
        await route.fulfill({
          json: "registration-auth-token",
        });
    }
  });
}

export async function mockMembers(page: Page, members = defaultMembers) {
  return Promise.all([
    page.route(`${API_URL}/member`, async (route) => {
      if (await checkAuthorization(route.request()))
        if (route.request().method() === "POST") {
          const postData = JSON.parse(route.request().postData() as string);
          await route.fulfill({
            json: {
              ...postData,
              id: "new-member-id",
            },
          });
        } else
          await route.fulfill({
            json: members,
          });
    }),
    members
      .map((member) =>
        page.route(`${API_URL}/member/${member.id}`, async (route) => {
          if (await checkAuthorization(route.request()))
            await route.fulfill({
              json: member,
            });
        })
      )
      .flat(),
  ]);
}

export async function mockLineups(page: Page, lineups = defaultLineups) {
  return Promise.all([
    page.route(`${API_URL}/lineup`, async (route) => {
      if (await checkAuthorization(route.request()))
        if (route.request().method() === "POST") {
          const postData = JSON.parse(route.request().postData() as string);
          await route.fulfill({
            json: {
              ...postData,
              id: "new-lineup-id",
            },
          });
        } else
          await route.fulfill({
            json: lineups,
          });
    }),
    lineups
      .map((lineup) =>
        page.route(`${API_URL}/lineup/${lineup.id}`, async (route) => {
          if (await checkAuthorization(route.request())) {
            const method = route.request().method();
            const url = route.request().url();
            if (method === "PUT") {
              const postData = JSON.parse(route.request().postData() as string);
              await route.fulfill({
                json: {
                  ...lineup,
                  ...postData,
                },
              });
            } else
              await route.fulfill({
                json: lineup,
              });
          }
        })
      )
      .flat(),
  ]);
}

export async function mockPositions(page: Page, positions = defaultPositions) {
  return Promise.all(
    [{ id: "new-lineup-id" }, ...defaultLineups].map(({ id }) => [
      page.route(`${API_URL}/lineup/${id}/position`, async (route) => {
        if (await checkAuthorization(route.request()))
          if (route.request().method() === "POST") {
            const postData = JSON.parse(route.request().postData() as string);
            await route.fulfill({
              json: {
                ...postData,
                id: "new-position-id" + Math.random().toString(36).substring(7),
                Member:
                  defaultMembers.find((m) => m.id === postData.MemberId) ||
                  null,
              },
            });
          } else
            await route.fulfill({
              json: positions,
            });
      }),
      positions
        .map((position) =>
          page.route(
            `${API_URL}/lineup/${id}/position/${position.id}`,
            async (route) => {
              if (await checkAuthorization(route.request()))
                await route.fulfill({
                  json: position,
                });
            }
          )
        )
        .flat(),
    ])
  );
}

export async function mockHits(page: Page, hits = defaultHits) {
  return Promise.all([
    page.route(`${API_URL}/hit`, async (route) => {
      if (await checkAuthorization(route.request()))
        if (route.request().method() === "POST") {
          const postData = JSON.parse(route.request().postData() as string);
          await route.fulfill({
            json: {
              ...postData,
              id: "new-hit-id",
              Member:
                defaultMembers.find((m) => m.id === postData.MemberId) || null,
            },
          });
        } else
          await route.fulfill({
            json: hits,
          });
    }),
    hits
      .map((hit) =>
        page.route(`${API_URL}/hit/${hit.id}`, async (route) => {
          if (await checkAuthorization(route.request())) {
            const method = route.request().method();
            const url = route.request().url();
            if (method === "PUT") {
              const postData = JSON.parse(route.request().postData() as string);
              await route.fulfill({
                json: {
                  ...hit,
                  ...postData,
                },
              });
            } else
              await route.fulfill({
                json: hit,
              });
          }
        })
      )
      .flat(),
  ]);
}

export async function mockUserAccess(
  page: Page,
  owners = sharedWithMe,
  children = managedByMe
) {
  return Promise.all([
    page.route(`${API_URL}/user/access`, async (route) => {
      if (await checkAuthorization(route.request()))
        await route.fulfill({
          json: children,
        });
    }),
    page.route(`${API_URL}/user/access/owner`, async (route) => {
      if (await checkAuthorization(route.request()))
        await route.fulfill({
          json: owners,
        });
    }),
  ]);
}

export async function mockContactMessages(page: Page, success: boolean = true) {
  return page.route(`${API_URL}/contact`, async (route) => {
    if (success) await route.fulfill({ body: "Message received" });
    else
      await route.fulfill({
        status: 400,
        body: "Failed to send message",
      });
  });
}
