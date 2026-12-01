# Changelog

All notable changes to this project are documented in this file, for developers. The format follows Keep a
Changelog 1.1.0 (https://keepachangelog.com/en/1.1.0/), and the versions follow Semantic Versioning
(https://semver.org). The user-facing release notes are on the public Release page of each version.

## [Unreleased]

## [0.5.1] - 2026-12-01

### Fixed

- Fixed an issue where nothing seemed to happen when users selected Deep Research.
- Fixed an issue where a pasted posting was lost when users went to another page and back.

## [0.5.0] - 2026-12-01

### Added

- Introduced a Copy for LLM button that allows users to copy the Deep Research prompt into any AI assistant with one click, or open it in Claude.

### Changed

- Changed the site's address to callbackd.jamesventura.dev; the old address callbackd.vercel.app now redirects there.

### Fixed

- Fixed an issue where Quick Check stayed unavailable with no explanation when the bot check failed or did not load.

### Security

- Fixed a vulnerability that could send an API key to another address when a free model provider redirected a request.
- Fixed a vulnerability that could send the bot check's secret to another address when Cloudflare redirected a request.

## [0.4.0] - 2026-11-30

### Added

- Introduced a link that allows users to download the callbackd skill for their own AI subscription.
- Introduced a bot check that allows the site to refuse automated requests before any model call.
- Introduced a fallback for Quick Check that allows checks to run on another free model when the first one is unavailable.
- Introduced a prompt file that allows people who cannot use skills to run the Deep Research check in any AI assistant.

### Changed

- Changed the Deep Research button to point to the skill and an example when no live provider is available.
- Changed the response to a rate-limited request to show the run-out note with the skill and an example.
- Changed a failed bot check to show a note with a button that opens an example.
- Changed Quick Check to run on the site's free models without a model list, with a note that names the providers and how they use the posting.
- BREAKING: Changed the callbackd skill to run Deep Research only, requiring users who want a Quick Check to use the website.
- Improved the skill download page to give complete install steps for claude.ai, Cowork, and Claude Code, and a prompt for people who cannot use skills.
- Changed the Quick Check note to say how each free model uses the posting, whatever its place in the fallback order.
- Changed the skill and the prompt to give the report as a page with the same look as the website.
- feat(app): a time-boxed eval window for picking a listed model, and verdicts scored on every posting
- fix(app): an eval window more than 24 hours ahead counts as closed
- fix(app): the Quick Check chain stops at a deadline, and each call gets only the time left
- fix(app): the Quick Check chain's deadline uses the monotonic clock

### Fixed

- Fixed an issue where running out of today's free checks showed "could not be reached" instead of offering the skill and an example.
- Fixed an issue where the developer documentation described a rate limit that the site did not have.
- Fixed an issue where a copy of the site without its bot check set up ran checks without it.
- Fixed an issue where the page could stop working when the server answered with an error in an unexpected form.
- Fixed an issue where the callbackd skill sometimes made no report file in Claude Code.
- Fixed an issue where the page's footer split "Get the skill" across two lines on narrow screens.
- Fixed an issue where the callbackd skill could save the report inside its own folder, where it was deleted when the skill was updated.

## [0.3.0] - 2026-11-29

### Added

- Introduced a demo mode that allows users to try Quick Check, Deep Research, the prompt-injection check, and the browser extension flow with saved example results and no API key.
- Introduced the callbackd skill that allows users to check a job posting in their own Claude, with no API key.
- Introduced a model choice that allows users to run Quick Check with a free model provider, with a note on how each provider uses the posting.
- Introduced a download page that allows users to get the callbackd skill and install it step by step.

### Changed

- Changed the site's address to https://callbackd.jamesventura.dev.
- refactor: one rubric file for the prompts and the page
- chore(app): demo prompts D1-D8 with saved results from real runs
- chore(skill): the callbackd skill folder, generated from the website's rubric
- chore(skill): the HTML report, and stricter key and color guards
- chore(skill): Deep Research lookups that match the website's
- test: the SSRF guards of the website and the skill
- test: the same-verdicts eval of the skill against the website

### Removed

- Removed the launch countdown page, so the app opens even when the server is unavailable.

### Fixed

- Fixed an issue where the documentation described durations, limits, and slides that differ from the app.

### Security

- Fixed a vulnerability that could let a crafted posting URL make the server or the skill request internal or special-use network addresses.
- Fixed a vulnerability that could let a changing DNS answer make the server or the skill request an internal network address.

### Known Issues

- The callbackd skill can rate up to two of the nine categories differently from the website for the same posting; the overall verdict is the same.

## [0.2.0] - 2026-11-29

### Added

- Introduced the app version at the bottom of the page that allows users to see which release they are using.

## [0.1.1] - 2026-11-29

### Removed

- Removed internal working notes from documentation/.

## [0.1.0] - 2026-08-14

### Added

- First version: the website, the API, and the browser extension.
