# Firefox adaptation

This directory contains the research, implementation, and test status for running GitScope as a Firefox add-on. The goal is a normal extension experience on Firefox (build, load, sign in, dashboard, sign out) with a minimal, upstream-friendly diff.

**Status (2026-12-17):** Firefox build, manifest transform, tests, lint/packaging scripts, and CI validation are implemented in the local working tree. Core runtime QA passed on Firefox 162.0.1 / Windows 11 for temporary load, dashboard with a real token, popup/callback, sign-out, themes, and page navigation; real GitHub OAuth sign-in was confirmed manually in the default-release profile. Residual checks (`about:addons` host-permission recovery, actual toolbar popup click, extension console capture, explicit pushState/Turbo instrumentation) and the upstream PR remain; `worker/`, `website/`, and `docs/` are unchanged. The change is intended to be proposed to [Sagargupta16/GitScope](https://github.com/Sagargupta16/GitScope) as one focused PR; see [upstream-pr.md](upstream-pr.md) and the QA record in [compatibility.md](compatibility.md#real-firefox-qa-2026-12-17).

## Documents

- [compatibility.md](compatibility.md) - what already works in Firefox, manifest differences, OAuth/background behavior, permissions, data-consent requirements, and risks.
- [implementation-plan.md](implementation-plan.md) - ordered implementation tasks, exact files and commands, CI changes, and real-browser QA checklist.
- [upstream-pr.md](upstream-pr.md) - PR shape, maintainer decisions, pre-submit checks, and PR description template for proposing the work to Sagargupta16/GitScope.

## Why the Firefox build is separate

- Chrome keeps `npm run build` -> `dist/` with `background.service_worker`.
- Firefox will use `npm run build:firefox` -> `dist-firefox/` with `background.scripts` and `browser_specific_settings.gecko`.
- JavaScript, CSS, HTML, and icons stay single-source. Only `manifest.json` is transformed at build time by `scripts/firefox-manifest.cjs`, so the version still comes from `src/manifest.json` alone.

The Firefox manifest is generated instead of putting both background keys into one manifest:

- Firefox does not support `background.service_worker` yet.
- Chrome before 121 rejects MV3 extensions that contain `background.scripts` or `background.page`; Chrome 121+ ignores the key.
- A generated manifest keeps each store's package valid without relying on ignored keys.

## Documentation location

`docs/` is the published GitHub Pages website output. `website/vite.config.ts` sets `build.outDir = "../docs"` and `emptyOutDir = true`, so anything added there is deleted by the next website build. Firefox documentation therefore lives in this `firefox/` directory.

## Commands

```bash
npm install
npm test
npm run build                 # Chrome -> dist/
npm run build:firefox         # Firefox -> dist-firefox/
npm run lint:firefox          # web-ext lint on dist-firefox/
npm run package:firefox       # zip in .artifacts/firefox/
npx web-ext run --source-dir dist-firefox
```

Temporary install without web-ext: open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `dist-firefox/manifest.json`.

Current `web-ext lint` result (`web-ext` 10.10.0): 0 errors and 6 accepted warnings — five pre-existing `UNSAFE_VAR_ASSIGNMENT` warnings in `js/content.js`, and one `KEY_FIREFOX_ANDROID_UNSUPPORTED_BY_MIN_VERSION` warning because `data_collection_permissions` requires Firefox for Android 142 while the desktop minimum is 140.0. Details are in [compatibility.md](compatibility.md#build-and-tooling).

## Upstream PR

The destination is the original project, not this fork. Keep the diff limited to Firefox build/manifest plumbing, tests, CI, and docs; use one focused PR with conventional commits and do not bump the version manually. Details: [upstream-pr.md](upstream-pr.md).

## Signing and release (not part of the initial change)

AMO signing needs an add-on ID and API credentials. `web-ext sign --channel=listed` (or `unlisted` for a self-distributed signed XPI) reads `WEB_EXT_API_KEY` and `WEB_EXT_API_SECRET` from the environment. This should be a separate, opt-in workflow so the Chrome release pipeline is untouched. See [implementation-plan.md](implementation-plan.md) for the proposed split.

## Sources

Firefox behavior is based on MDN and Extension Workshop pages fetched on 2026-12-17; links are collected in [compatibility.md](compatibility.md#references).
