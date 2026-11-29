# Changelog

All notable changes to this project are documented in this file, for developers. The format follows Keep a
Changelog 1.1.0 (https://keepachangelog.com/en/1.1.0/), and the versions follow Semantic Versioning
(https://semver.org). The user-facing release notes are on the public Release page of each version.

## [Unreleased]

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
