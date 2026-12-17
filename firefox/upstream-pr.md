# Upstream PR playbook

Target repository: [Sagargupta16/GitScope](https://github.com/Sagargupta16/GitScope) (MIT). The Firefox work is intended to be proposed there as one focused feature PR after implementation and real-Firefox QA. This file records the checks and wording needed to make that PR easy to review and merge.

## Upstream state at planning time (2026-12-17)

- Upstream default branch: `main`, HEAD `fed7d42396f05b4915b7b2061513fd0067e276d1` (`chore(deps): update dependency react-router to v8.5.1 [security] (#71)`). Local `main` is at the same commit.
- The upstream `CONTRIBUTING.md` content (3,062 bytes) matched the local copy.
- GitHub API listed 3 open issues (#63 dependency audit, #61 Chrome Web Store refresh token expired, #11 Dependency Dashboard); none was Firefox-specific. The open-PR list could not be fetched from this environment, so re-check open PRs before opening the PR.
- Upstream PR rules from `CONTRIBUTING.md`:
  - link the PR to an existing issue if applicable;
  - test both light and dark GitHub themes;
  - keep changes focused, one feature per PR;
  - follow existing code style (vanilla JS for the extension, TypeScript for the website);
  - use conventional commits: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`.
- Contributors are told to use Node 24 and pnpm 11 for full release checks. Do not change the repository's existing CI tool versions as part of this feature.

## Recommended PR shape

- **One PR**, because all of it serves one feature: Firefox support. Do not split into separate build/docs/CI PRs unless the maintainer asks. Clean, conventional commits inside the PR are enough.
- **Branch:** `feat/firefox-support`, created from the latest upstream `main`. Do not base the PR on `qingzhixing/git-scope-unofficial`'s `main` or include unrelated fork commits.
- **Title:** `feat: add Firefox extension support`. Use the same wording for a squash-merge commit so release-please recognizes a user-facing feature. Do not bump `package.json` or `src/manifest.json` by hand.
- **Suggested commits:**
  1. `feat: add Firefox build target` - `scripts/firefox-manifest.cjs`, `build.js`, `tests/firefox.test.cjs`, `package.json`, `package-lock.json`, `.gitignore`.
  2. `ci: validate Firefox extension package` - `web-ext` scripts and `.github/workflows/ci.yml` additions.
  3. `docs: document Firefox support` - `firefox/*` documentation.
- **Files that must not change:** `worker/`, `website/`, generated `docs/`, `release-please-config.json`, existing release/pages workflows, and version fields.
- **Optional, only if the maintainer welcomes it:** a short Firefox build/load note in `CONTRIBUTING.md` pointing to `firefox/README.md`; keep it to a few lines.

## Decisions to put in front of the maintainer

These are noted in the PR description rather than silently assumed:

1. **Firefox add-on ID:** `gitscope@sagargupta16.github.io` is the proposed constant in `scripts/firefox-manifest.cjs`. Changing it before the first AMO signing is cheap; changing it after publishing is disruptive. The maintainer should confirm it, or request a UUID/other ID before AMO submission.
2. **Data-collection declaration:** `browser_specific_settings.gecko.data_collection_permissions.required = ["authenticationInfo"]`, because the OAuth token is exchanged through the worker and sent to the GitHub API. Keep this transparent in the PR description and confirm at AMO review.
3. **Minimum Firefox version:** `140.0`, matching built-in data-consent support. Changing this would require a different consent plan.
4. **Signing/release:** `web-ext sign`, AMO credentials, and any release workflow are intentionally left out of this PR. They belong to the maintainer's AMO account and can land in a follow-up PR.
5. **Docs location:** the docs are under `firefox/` because `docs/` is generated website output and is emptied by Vite. The maintainer may request another location before merge.

## Pre-submit checklist

QA snapshot (2026-12-17): Firefox 162.0.1 / Windows 11 temporary load, dashboard, popup, callback, sign-out, themes, page navigation, and a manual real OAuth sign-in passed; residual checks are listed in [compatibility.md](compatibility.md#real-firefox-qa-2026-12-17).

- [ ] Search the upstream issue tracker and open PRs for existing Firefox work; link an existing issue or explain that there is none.
- [ ] Fetch upstream `main`, rebase the feature branch, and confirm there are no unrelated commits or merge commits.
- [ ] Run the full checks required by `CONTRIBUTING.md` (with the maintainer's Node/pnpm versions) plus the new Firefox checks:
  - `npm ci`
  - `pnpm --dir website install --frozen-lockfile`
  - `npm test`
  - `npm run typecheck`
  - `npm run build`
  - `npm run build:firefox`
  - `npm run lint:firefox`
  - `npm run build:worker`
  - `pnpm --dir website build`
- [ ] Confirm `git status` is clean of `dist/`, `dist-firefox/`, `.artifacts/`, and generated `docs/` changes.
- [ ] Complete real-Firefox QA and record Firefox version, OS, and results. Test light and dark themes.
- [ ] Capture a screenshot of the dashboard on Firefox and one of the signed-in popup if useful; do not include tokens, emails, or private account data.
- [ ] Check every commit message uses a conventional prefix and the PR body matches the template below.
- [ ] Ensure no credentials, AMO secrets, or personal tokens appear anywhere in the diff or screenshots.

## PR description template

```markdown
## Summary

Adds a Firefox 140+ build target so GitScope can be loaded and signed as a Firefox add-on without changing the Chrome build.

## What changed

- Generate a Firefox-specific manifest from `src/manifest.json`:
  - `background.scripts` instead of `background.service_worker`
  - `browser_specific_settings.gecko` with add-on ID, minimum version, and data-collection declaration
- Add `npm run build:firefox` (`dist-firefox/`), manifest tests, and `web-ext lint`/packaging scripts.
- Extend CI to build, lint, and upload the Firefox artifact. No signing secrets are used in PR CI.
- Document Firefox compatibility, setup, and QA.

## Why

GitScope currently ships only for Chrome because of the MV3 service worker and manifest shape. This keeps one source tree and adds a Firefox package with minimal shared-code changes.

## How tested

- Commands: [paste results]
- Firefox: [version, OS] - temporary load, profile dashboard, sign-in, built-in views, sign-out, light/dark themes, SPA navigation
- Chrome regression: [build/tests]

## Maintainer notes

- Proposed add-on ID: `gitscope@sagargupta16.github.io` (confirm before AMO signing)
- Data collection: `authenticationInfo` for the OAuth token sent to GitHub
- AMO signing/release workflow intentionally out of scope for this PR

Closes #[issue] (if applicable).

## Screenshots

[Firefox dashboard and popup, if available]
```

## If the PR is reviewed or asked to change

- Answer the add-on ID, consent classification, and docs-location questions first; they are the likely maintainer blockers.
- If asked to drop the docs or CI for a first PR, keep the build/manifest/tests and move the rest to follow-ups rather than changing product behavior.
- If review finds a Firefox-specific runtime fix, keep it browser-neutral where possible, add a test, and re-run both Chrome and Firefox checks.
