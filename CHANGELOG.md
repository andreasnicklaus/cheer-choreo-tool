# Changelog

<!-- markdownlint-configure-file { "MD024": { "siblings_only": true } } -->

## 1.2 - 2026-12-08

### Added

- Added season-grouped choreography cards, fuzzy search, and the ability to start a season without selecting a team first (#672).
- Added 90% coverage thresholds for the app and server, expanded behavior tests, and live README coverage badges (#695).
- Added SEO regression tests for prerendered pages and updated public agent-discovery metadata.

### Changed

- Replaced the start-page filter sidebar with search and season-grouped cards, including season-level actions to add choreographies (#672).
- Reduced initial page loading work, adjusted stylesheet delivery, and optimized the welcome-page image.
- Logged expected client errors (4xx, e.g. lineup conflicts) as warnings instead of errors to reduce false alert noise (#736).
- Logged expected client errors (4xx) from frontend queries as warnings instead of errors, keeping the error level for 5xx and network failures (#754).

### Fixed

- Fixed 400 errors when creating teams, clubs, seasons, or choreographies with an unselected owner by accepting `ownerId: null` and treating it as omitted (#735).
- Fixed the add-team button being clickable without a club and StartView not persisting the resolved club ID, which sent a null `clubId` (#735).
- Corrected locale selection, canonical URLs, hreflang metadata, and sitemap dates for public pages.
- Corrected team badge colors and added the plural translation for "Eight" (#672).
- Added targeted overrides for vulnerable transitive dependencies to address security advisories (#696).
- Fixed the `Could not find clubnull` log message by capturing the club ID before the request instead of re-reading it after the failure (#754).
- Stopped a network failure during video export from throwing a `TypeError` from inside the error handler; it now shows the offline message instead (#754).

## 1.1 - 2026-11-06

### Added

- Added admin dashboard login history, KPIs, and member and team activity charts (#562, #656, #657).
- Added localized URL slugs, About and Pricing pages, public aggregate statistics, and FAQ search (#596).
- Added a theme-aware demo video with English and German captions (#666).
- Added app/server version checks that warn about major or minor mismatches while ignoring patch differences (#569).

### Changed

- Updated admin navigation, tables, and forms for responsive and accessible use (#562).
- Improved locale-aware routes and sitemap canonical and alternate URL handling (#596).

### Fixed

- Hardened email action links with scoped, expiring tokens; required critical secrets at startup; and restricted CORS origins (#566).
- Fixed lineup creation conflicts, stale lineup display after deletion, and duplicate success notifications (#588).
- Fixed homepage scroll animation initialization after public statistics load (#639).

## 1.0 - 2026-07-25

### Added

- Added Help FAQs and exposed FAQ resources through MCP (#405).
- Added AI-agent discovery resources, MCP discovery metadata, and API and LLM documentation (#410, #411, #414, #415).
- Added an IndexNow index file for search engines (#466).
- Added Docker Compose support for multiple server instances behind an NGINX load balancer (#234).

### Changed

- Improved CountSheet sizing and borders, the login callout, and links to API documentation (#409).
- Made home-page typography and image sizing fluid on smaller screens (#486).
- Updated the deployment configuration to support load-balanced server instances (#234).

### Fixed

- Fixed lineup and position race conditions (#397).
- Fixed CountSheet borders and button sizing and the login callout width (#409).
- Restored service-worker cleanup so clients stuck on stale app versions can recover (#416).
- Serialized database seeding and migrations to avoid concurrent startup conflicts (#422).
- Added the missing production dependency required by the load-balancer setup (#234).

## 0.13 - 2026-04-06

### Added

- Added recovery for soft-deleted accounts (#56).
- Added shared access to clubs, teams, and choreographies (#57).
- Added social login with Google, GitHub, and Facebook (#118).
- Added MCP support, setup guidance, hit and lineup guidance, and bulk-create tools (#203, #226).
- Added server-side validation for API request inputs (#60).

### Changed

- Migrated the app from Vue 2 to Vue 3 and from Vue CLI to Vite (#53).
- Migrated the app from JavaScript to TypeScript (#186).
- Added dark mode and updated the app's visual design (#138).

## 0.12 - 2025-12-22

### Added

- Added automatic lineup and position proposals (#40, #41).
- Added feature-flag service support (#48).
- Added a contact form with backend and email support (#52).

### Changed

- Improved position update performance.

### Fixed

- Fixed position proposals using an incorrect previous position and other proposal update issues (#41).
- Fixed backend errors including shared-memory and import errors (#47).

## 0.11 - 2025-05-29

### Added

- Added generated API and code documentation, including a server documentation endpoint (#26).
- Added BetterStack log ingestion (#29).
- Added controls for video export length by time and help content for video exports (#39).

### Changed

- Updated video export codec settings for MP4 compatibility in Firefox (#39).

### Fixed

- Fixed video codec and export errors, translation issues, and position update handling (#39).
- Improved recovery from stuck page loads.

## 0.10 - 2025-03-25

### Added

- Added English and German localization for the app and server (#21).
- Added fuzzy search and navigation links to the admin dashboard.
- Added email-link single sign-on, profile pictures, club logos, and expanded account settings (#10).
- Added notifications with email integration and admin support (#20).
- Added mat variants for different sports and stage layouts (#22).
- Added last-login information and new-feature badges (#24).

### Changed

- Added backend security headers and request rate limiting.
- Improved profile settings and club branding in exported PDFs and videos (#10).

## 0.9 - 2024-11-11

### Added

- Added editing-view animations, keyboard shortcuts, an account page, and video and PDF exports.
- Added public-page prerendering, search metadata, a sitemap, browser installation support, and legal and privacy pages.
- Added mobile support, email addresses on user profiles, application email, feedback, seasonal icons, server availability information, and an admin application overview.
- Added GitHub and Instagram links and displayed the project version in the app footer.

### Changed

- Moved email delivery and configuration from the mail proxy to the backend server.
- Improved mobile and public-page presentation.

### Fixed

- Fixed server build errors.
- Fixed team creation and prerendering errors, new-team loading, choreography mat dot sizing, mobile UI issues, and spelling errors.
