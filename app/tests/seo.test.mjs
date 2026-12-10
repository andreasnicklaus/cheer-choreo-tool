import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const dist = path.resolve("dist");
const siteOrigin = "https://www.choreo-planer.de";
const locales = ["de", "en"];
const slugs = {
  About: { de: "ueber-uns", en: "about" },
  Contact: { de: "kontakt", en: "contact" },
  Datenschutz: { de: "datenschutz", en: "privacy" },
  Help: { de: "hilfe", en: "help" },
  Home: { de: "", en: "" },
  Impressum: { de: "impressum", en: "imprint" },
  Login: { de: "login", en: "login" },
  Pricing: { de: "preise", en: "pricing" },
};

function canonicalPath(routeKey, locale) {
  if (routeKey === "Home" && locale === "de") return "/";
  const slug = slugs[routeKey][locale];
  return slug ? `/${locale}/${slug}/` : `/${locale}/`;
}

function readPage(route) {
  const relativePath = route.split("/").filter(Boolean).join(path.sep);
  const file = relativePath
    ? path.join(dist, relativePath, "index.html")
    : path.join(dist, "index.html");
  assert.ok(
    fs.existsSync(file),
    `Expected prerendered page ${route} at ${file}`
  );
  return fs.readFileSync(file, "utf8");
}

function tags(html, tagName) {
  return [...html.matchAll(new RegExp(`<${tagName}\\b[^>]*>`, "gi"))].map(
    (match) => match[0]
  );
}

function attribute(tag, name) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return tag.match(
    new RegExp(`(?:^|\\s)${escapedName}=(['"])([\\s\\S]*?)\\1`, "i")
  )?.[2];
}

function metaContent(html, key, value) {
  const meta = tags(html, "meta").find((tag) => attribute(tag, key) === value);
  return meta ? attribute(meta, "content") : undefined;
}

const pages = [
  { routeKey: "Home", locale: "de", route: "/" },
  { routeKey: "Home", locale: "en", route: "/en/" },
  ...Object.entries(slugs)
    .filter(([routeKey]) => routeKey !== "Home")
    .flatMap(([routeKey]) =>
      locales.map((locale) => ({
        routeKey,
        locale,
        route: canonicalPath(routeKey, locale),
      }))
    ),
];

test("prerendered public pages have localized SEO metadata and reciprocal hreflang", () => {
  for (const page of pages) {
    const html = readPage(page.route);
    const expectedCanonical = `${siteOrigin}${canonicalPath(page.routeKey, page.locale)}`;
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
    const description = metaContent(html, "name", "description") ?? "";
    const canonical = tags(html, "link").find(
      (tag) => attribute(tag, "rel") === "canonical"
    );
    const alternates = new Map(
      tags(html, "link")
        .filter(
          (tag) =>
            attribute(tag, "rel") === "alternate" && attribute(tag, "hreflang")
        )
        .map((tag) => [attribute(tag, "hreflang"), attribute(tag, "href")])
    );

    assert.ok(title.trim(), `${page.route} has a title`);
    assert.ok(
      title.length <= 60,
      `${page.route} title is ${title.length} characters`
    );
    assert.ok(description.trim(), `${page.route} has a description`);
    assert.ok(
      description.length <= 160,
      `${page.route} description is ${description.length} characters`
    );
    assert.equal(attribute(tags(html, "html")[0], "lang"), page.locale);
    assert.equal(attribute(canonical ?? "", "href"), expectedCanonical);

    for (const locale of locales) {
      const alternatePath = canonicalPath(page.routeKey, locale);
      assert.equal(
        alternates.get(locale),
        `${siteOrigin}${alternatePath}`,
        `${page.route} has reciprocal ${locale} hreflang`
      );
    }
    assert.equal(
      alternates.get("x-default"),
      `${siteOrigin}${canonicalPath(page.routeKey, "de")}`
    );

    for (const [key, value] of [
      ["property", "og:image"],
      ["name", "twitter:image"],
    ]) {
      const image = metaContent(html, key, value);
      assert.ok(image, `${page.route} has ${value}`);
      assert.equal(new URL(image).origin, siteOrigin);
    }

    for (const script of html.matchAll(
      /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
    )) {
      assert.doesNotThrow(
        () => JSON.parse(script[1]),
        `${page.route} JSON-LD parses`
      );
    }
  }
});

test("duplicate login and German-home aliases canonicalize to their preferred URLs", () => {
  const aliases = [
    ["/de/", `${siteOrigin}/`],
    ["/de/willkommen/", `${siteOrigin}/de/login/`],
    ["/en/willkommen/", `${siteOrigin}/en/login/`],
    ["/login/", `${siteOrigin}/de/login/`],
    ["/willkommen/", `${siteOrigin}/de/login/`],
  ];

  for (const [route, expectedCanonical] of aliases) {
    const canonical = tags(readPage(route), "link").find(
      (tag) => attribute(tag, "rel") === "canonical"
    );
    assert.equal(attribute(canonical ?? "", "href"), expectedCanonical, route);
  }
});

test("the homepage avoids global markdown preloads and keeps CSS blocking until loaded", () => {
  const html = readPage("/");
  const markdownPreloads = tags(html, "link").filter(
    (tag) =>
      attribute(tag, "rel") === "modulepreload" &&
      tag.includes("vendor-markdown")
  );

  assert.equal(markdownPreloads.length, 0);
  assert.equal(
    tags(html, "script").some((tag) =>
      tag.includes("uptime.betterstack.com/widgets/announcement.js")
    ),
    false
  );
  assert.equal(
    tags(html, "link").some(
      (tag) =>
        attribute(tag, "rel") === "preload" && attribute(tag, "as") === "style"
    ),
    false
  );
  assert.ok(
    tags(html, "link").some((tag) => attribute(tag, "rel") === "stylesheet")
  );
});

test("agent discovery documents parse and advertise the implemented MCP services", () => {
  const discoveryFiles = [
    ".well-known/ai-catalog.json",
    ".well-known/ard.json",
    ".well-known/agent-card.json",
    ".well-known/ai-plugin.json",
    ".well-known/agent-skills/index.json",
    ".well-known/mcp/server-card.json",
  ];
  const documents = Object.fromEntries(
    discoveryFiles.map((file) => [
      file,
      JSON.parse(fs.readFileSync(path.join(dist, file), "utf8")),
    ])
  );
  const expectedServices = [
    "choreo-service",
    "team-service",
    "club-service",
    "member-service",
    "position-service",
    "lineup-service",
    "season-service",
    "season-team-service",
  ];
  const agentCardServices = documents[".well-known/agent-card.json"].skills.map(
    (skill) => skill.id
  );
  const mcpDiscovery = documents[".well-known/ard.json"].entries.find(
    (entry) =>
      entry.identifier === "urn:air:choreo-planer.de:mcp:cheer-choreo-tool"
  );

  for (const service of expectedServices) {
    assert.ok(
      agentCardServices.includes(service),
      `Agent card includes ${service}`
    );
    assert.ok(
      mcpDiscovery.capabilities.includes(service),
      `ARD includes ${service}`
    );
  }
});

test("sitemap contains only canonical pages with accurate dates and alternates", () => {
  const sitemap = fs.readFileSync(path.join(dist, "sitemap.xml"), "utf8");
  const urlBlocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(
    (match) => match[1]
  );
  const locations = urlBlocks.map(
    (block) => block.match(/<loc>(.*?)<\/loc>/)?.[1]
  );

  assert.equal(new Set(locations).size, pages.length);
  for (const page of pages) {
    const location = `${siteOrigin}${canonicalPath(page.routeKey, page.locale)}`;
    const block = urlBlocks.find((entry) =>
      entry.includes(`<loc>${location}</loc>`)
    );
    assert.ok(block, `Sitemap includes canonical page ${location}`);
    assert.match(block, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    assert.doesNotMatch(block, /<(?:changefreq|priority)>/);
    for (const locale of locales) {
      const expected = `${siteOrigin}${canonicalPath(page.routeKey, locale)}`;
      assert.ok(block.includes(`hreflang="${locale}" href="${expected}"`));
    }
  }

  assert.ok(
    sitemap.includes(
      `xhtml:link rel="alternate" hreflang="x-default" href="${siteOrigin}/"`
    )
  );
  assert.ok(!locations.includes(`${siteOrigin}/de/`));
  assert.ok(
    !locations.some((location) => /willkommen|\/docs\//.test(location))
  );
});
