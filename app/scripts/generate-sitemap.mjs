import fs from "fs/promises";
import path from "path";
import { execFileSync } from "node:child_process";
import {
  routeSlugs,
  allSlugs,
  canonicalSlug,
  defaultLocale as defaultRouteLocale,
} from "../src/router/routeSlugs.js";
import unlocalizedRoutes from "../src/router/unlocalized-routes.mjs";

const DIST_DIR = path.join(process.cwd(), "dist");
const HOSTNAME = "https://www.choreo-planer.de";
const REPO_ROOT = path.resolve(process.cwd(), "..");
const VIEW_BY_ROUTE = {
  About: "AboutView.vue",
  Contact: "ContactView.vue",
  Datenschutz: "DatenschutzView.vue",
  Help: "HelpView.vue",
  Home: "HomeView.vue",
  Impressum: "ImpressumView.vue",
  Login: "LoginView.vue",
  Pricing: "PricingView.vue",
};

function latestCommitDate(paths) {
  try {
    const date = execFileSync(
      "git",
      ["log", "-1", "--format=%cs", "--", ...paths],
      { cwd: REPO_ROOT, encoding: "utf8" }
    ).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  } catch (error) {
    console.warn(
      `Could not read git history for sitemap lastmod: ${error.message}`
    );
    return null;
  }
}

function latestDate(...dates) {
  return dates.filter(Boolean).sort().at(-1) ?? null;
}

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const ent of entries) {
    const res = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      files.push(...(await walk(res)));
    } else {
      files.push(res);
    }
  }
  return files;
}

function toRoute(distDir, filePath) {
  const rel = path.relative(distDir, filePath).split(path.sep).join("/");
  if (!rel.endsWith("index.html")) return null;
  const parts = rel.split("/");
  parts.pop(); // remove index.html
  const route = "/" + parts.filter(Boolean).join("/");
  return route === "/" ? "/" : route + "/";
}

async function main() {
  try {
    // ensure dist exists
    await fs.access(DIST_DIR);
  } catch (e) {
    console.error("Dist directory not found, run a production build first.");
    process.exit(1);
  }

  const files = await walk(DIST_DIR);

  // Use source-control dates rather than build output timestamps. Shared app
  // changes can affect every route; each view's own history captures its copy.
  const sharedLastmod = latestCommitDate(["app", ":(exclude)app/src/views/**"]);
  const viewLastmodByRoute = Object.fromEntries(
    Object.entries(VIEW_BY_ROUTE).map(([routeKey, view]) => [
      routeKey,
      latestCommitDate([`app/src/views/${view}`]),
    ])
  );
  const entries = files
    .map((file) => ({ route: toRoute(DIST_DIR, file), file }))
    .filter((entry) => entry.route);

  // detect locale prefixes (two-letter lowercase) from routes
  const localeSet = new Set();
  for (const e of entries) {
    const segs = e.route.split("/").filter(Boolean);
    if (segs.length && /^[a-z]{2}$/.test(segs[0])) localeSet.add(segs[0]);
  }
  const locales = Array.from(localeSet).sort();
  const defaultLocale = locales.includes(defaultRouteLocale)
    ? defaultRouteLocale
    : locales.includes("en")
      ? "en"
      : locales[0] || null;

  // The unprefixed default-language homepage is canonical; /de/ is only an
  // alternate entry point and is therefore omitted from the sitemap.
  const defaultHomeRoute = `/${defaultLocale}/`;

  // Build a reverse map slug -> route key per locale so that localized slug
  // variants (e.g. /de/preise and /en/pricing) are grouped together for
  // hreflang alternates instead of being treated as unrelated pages.
  const slugToKey = {};
  for (const loc of locales) slugToKey[loc] = {};
  // Map every slug variant of a route key (canonical + aliases from other
  // locales) to that route key in every locale, so that e.g. /de/about and
  // /en/ueber-uns are grouped with /about and /ueber-uns.
  for (const key of Object.keys(routeSlugs)) {
    const variants = allSlugs(key);
    const slugs = variants.length ? variants : [""];
    for (const loc of locales) {
      if (!slugToKey[loc]) slugToKey[loc] = {};
      for (const slug of slugs) {
        const normalized = slug ? slug : "";
        slugToKey[loc][normalized] = key;
      }
    }
  }
  for (const route of unlocalizedRoutes) {
    const aliases = Array.isArray(route.alias)
      ? route.alias
      : route.alias
        ? [route.alias]
        : [];
    for (const locale of locales) {
      for (const alias of aliases) {
        slugToKey[locale][alias.replace(/^\/+/, "")] = route.name;
      }
    }
  }

  // group by route key (localized-slug aware)
  const groups = new Map();
  for (const e of entries) {
    if (e.route === defaultHomeRoute) continue;
    // Exclude generated docs from the sitemap entirely.
    if (e.route === "/docs/" || e.route.startsWith("/docs/")) continue;
    const segs = e.route.split("/").filter(Boolean);
    // Top-level (non-prefixed) URLs are redirects now, except for the root.
    if (segs.length > 0 && !locales.includes(segs[0])) continue;
    let locale = null;
    let slug = "";
    if (segs.length && locales.includes(segs[0])) {
      locale = segs[0];
      slug = segs.slice(1).join("/");
    } else {
      // The unprefixed root is the canonical default-language homepage.
      locale = defaultLocale;
      slug = segs.join("/");
    }
    const routeKey =
      (locale && slugToKey[locale] && slugToKey[locale][slug]) ||
      (slug === "" ? "Home" : slug || "(home)");
    // Skip non-canonical alias URLs (e.g. /de/about, /en/ueber-uns) so the
    // sitemap only lists canonical locale/slug combinations.
    if (
      routeKey &&
      routeKey !== "(home)" &&
      Object.prototype.hasOwnProperty.call(routeSlugs, routeKey)
    ) {
      const canonical = canonicalSlug(routeKey, locale);
      if (canonical !== null && canonical !== slug) continue;
    }
    if (!groups.has(routeKey)) groups.set(routeKey, []);
    groups.get(routeKey).push({
      route: e.route,
      lastmod: latestDate(sharedLastmod, viewLastmodByRoute[routeKey]),
      locale,
    });
  }

  // build urlset entries with hreflang alternates
  const urlEntries = [];
  for (const [base, variants] of groups.entries()) {
    // for each variant, write a <url> with alternates for all variants in group
    for (const v of variants) {
      const loc = `${HOSTNAME}${v.route}`;
      const lastmod = v.lastmod;

      // x-default points to default locale variant if available, otherwise to first variant
      let xDefaultHref = `${HOSTNAME}${variants[0].route}`;
      if (defaultLocale) {
        const found = variants.find((a) => a.locale === defaultLocale);
        if (found) xDefaultHref = `${HOSTNAME}${found.route}`;
      }

      const linkMap = new Map();
      for (const a of variants) {
        const hl = a.locale || "x-default";
        if (!linkMap.has(hl)) linkMap.set(hl, `${HOSTNAME}${a.route}`);
      }
      linkMap.set("x-default", xDefaultHref);
      const alternateLinks = Array.from(linkMap.entries())
        .map(
          ([hl, href]) =>
            `    <xhtml:link rel="alternate" hreflang="${hl}" href="${href}"/>`
        )
        .join("\n");

      const lastmodTag = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : "";
      const urlXml = `  <url>\n    <loc>${loc}</loc>\n${alternateLinks}${lastmodTag}\n  </url>`;
      urlEntries.push(urlXml);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urlEntries.join("\n")}\n</urlset>`;

  await fs.writeFile(path.join(DIST_DIR, "sitemap.xml"), xml, "utf-8");
  console.log(
    `Wrote sitemap with ${urlEntries.length} entries to ${path.join(DIST_DIR, "sitemap.xml")}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
