# Firefox adaptation implementation plan

## Goal

Produce a Firefox 140+ build of GitScope from the existing sources, verify it in Firefox, and add non-blocking PR CI for the Firefox build, with Chrome behavior unchanged. Then keep Firefox documentation current so future contributors (and agents) do not have to rediscover the browser differences. The finished change must be deliverable to the upstream project (Sagargupta16/GitScope) as one focused PR; see [upstream-pr.md](upstream-pr.md).

## Architecture and constraints

- Single source for JS/CSS/HTML: `src/`; existing Chrome build remains `npm run build` -> `dist/`.
- New Firefox build: `npm run build:firefox` -> `dist-firefox/`; only `manifest.json` is transformed by `scripts/firefox-manifest.cjs`.
- Manifest transform: deep-clone `src/manifest.json`, replace `background` with `{ "scripts": ["js/background.js"] }`, add `browser_specific_settings.gecko` with ID, minimum version, and data-collection declaration. Preserve permissions, host permissions, content scripts, icons, action, version, and name.
- Default gecko ID: `gitscope@sagargupta16.github.io` (single constant; confirm before AMO signing). Minimum version: `140.0`. Data declaration: `required: ["authenticationInfo"]`.
- Do not change `worker/`, `website/`, or `docs/`. `docs/` is generated website output and is emptied by Vite.
- No new extension runtime dependencies. `web-ext` is a pinned devDependency.
- Do not bump the extension version by hand; release-please owns version bumps.
- Upstream PR is a deliverable: target Sagargupta16/GitScope, branch from its latest `main`, keep one feature per PR, use conventional commits, and leave worker, website, and release workflows alone.

## Task 1: Extract and test the Firefox manifest transform

**Files:**
- Create: `scripts/firefox-manifest.cjs`
- Create: `tests/firefox.test.cjs`

**Interface:**

```js
// scripts/firefox-manifest.cjs
const FIREFOX_EXTENSION_ID = "gitscope@sagargupta16.github.io";
const FIREFOX_MIN_VERSION = "140.0";
const FIREFOX_DATA_COLLECTION = { required: ["authenticationInfo"] };

function createFirefoxManifest(sourceManifest) {
  // deep clone, replace background, add browser_specific_settings.gecko
}

module.exports = {
  FIREFOX_EXTENSION_ID,
  FIREFOX_MIN_VERSION,
  FIREFOX_DATA_COLLECTION,
  createFirefoxManifest,
};
```

**Steps:**
- [x] Read `src/manifest.json` and `tests/extension.test.cjs` for existing test conventions.
- [x] Implement the pure transform with no file I/O so it is directly testable.
- [x] Add `tests/firefox.test.cjs` using `node:test` and `assert`:
  - generated manifest has `background.scripts` and no `background.service_worker`;
  - version, name, permissions, host_permissions, content_scripts, action, icons, and entry filenames match the source manifest;
  - gecko ID, `strict_min_version`, and `data_collection_permissions.required` are present and valid;
  - source manifest object is not mutated;
  - generated manifest is valid JSON when serialized.
- [x] Run `node --test tests/firefox.test.cjs` and `npm test`.

## Task 2: Add the Firefox build target

**Files:**
- Modify: `build.js`
- Modify: `package.json`
- Modify: `.gitignore`

**Steps:**
- [x] Add a `--firefox` flag parser in `build.js`; default behavior must remain unchanged.
- [x] For Firefox: clean `dist-firefox/`, copy the same static files and `icons/`, write the generated manifest, and bundle with esbuild target `["firefox140"]`.
- [x] Add `"build:firefox": "node build.js --firefox"` to `package.json`.
- [x] Add `dist-firefox/` to `.gitignore`.
- [x] Add a build check (in `build.js` or a test) that every manifest-referenced file exists in `dist-firefox/`, including icons, popup HTML, content scripts, CSS, and background script.
- [x] Run `npm run build` and `npm run build:firefox`; compare file lists and confirm Chrome manifest is untouched.
- [x] Confirm `dist-firefox/manifest.json` has no `service_worker` and has the gecko block.

## Task 3: Add Firefox lint and packaging scripts

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`

**Steps:**
- [x] Add a pinned `web-ext` version to `devDependencies` and update the lockfile with npm.
- [x] Add:
  - `"lint:firefox": "web-ext lint --source-dir dist-firefox"`
  - `"package:firefox": "web-ext build --source-dir dist-firefox --artifacts-dir .artifacts/firefox --overwrite-dest"`
- [x] Run `npm install`, `npm run build:firefox`, `npm run lint:firefox`, and `npm run package:firefox`.
- [x] Record any lint warnings that are intentionally accepted; fix lint errors rather than suppressing them.

## Task 4: Add Firefox checks to PR CI

**Files:**
- Modify: `.github/workflows/ci.yml`

**Steps:**
- [x] In the existing validate job, after the Chrome build steps, add:
  - `npm run build:firefox`
  - `npm run lint:firefox`
- [x] Add an artifact upload for `dist-firefox` (name `tested-firefox-extension`), alongside the existing `tested-extension` artifact.
- [x] Do not add secrets or a signing step to PR CI.
- [ ] Confirm the workflow still passes `npm test`, `npm run typecheck`, Chrome build, worker build, and website build unchanged (local checks done; GitHub Actions run pending PR).
- [ ] Verify locally where possible with `act`/manual inspection; otherwise validate YAML and rely on the PR run.

## Task 5: Real Firefox QA and documentation update

**Files:**
- Modify: `firefox/README.md`
- Modify: `firefox/compatibility.md`

**Steps (Firefox 140+):**
- [x] Load `dist-firefox/manifest.json` via `about:debugging#/runtime/this-firefox` -> **Load Temporary Add-on**; confirm no manifest errors. Verified with `web-ext run` and manually via `about:debugging` on Firefox 162.0.1.
- [x] Open a GitHub profile page; confirm the GitScope dashboard renders in the sidebar, data loads, and dark/light themes follow GitHub. Verified with a real token; light/dark variables were forced via GitHub's `data-color-mode`.
- [ ] Navigate between GitHub pages (full load and SPA navigation); confirm no duplicate panels or errors. Profile -> Repositories kept one panel with no errors; explicit pushState/Turbo navigation was not instrumented (`turbo:load` listener count 0).
- [x] Sign in through the popup; confirm the worker callback window sets the token, the popup shows the signed-in account, and the dashboard viewer data loads. Test sign-out and repeat sign-in. Real OAuth was confirmed manually in the default-release profile; callback save, popup state, sign-out, and dashboard refresh were also verified in the automated QA profile.
- [x] Confirm popup version display, icons, and `npm run build:firefox`/lint output. Version `v1.3.0` shown; build passes; lint reports 0 errors and 6 warnings. Toolbar icon visuals were not inspected.
- [ ] Check `about:addons` permissions and test revoking/re-enabling GitHub host access; document recovery behavior. Not exercised: WebDriver BiDi navigation to `about:addons` is blocked.
- [ ] Check the browser console for errors and record Firefox version, OS, and results in the docs. Version/OS/results recorded; page console during dashboard load showed no errors, but extension background/content-script console output was not captured.
- [x] If runtime fixes are required, keep them browser-neutral and add tests where possible. No runtime fixes were required during QA.

## Task 6 (after implementation): prepare the upstream PR

**Files:**
- Modify: `firefox/upstream-pr.md` (only if upstream state or the PR plan changes)

**Steps:**
- [ ] Re-check upstream `main`, issues, and open PRs for Firefox work; if a duplicate exists, coordinate instead of opening a competing PR.
- [ ] Create `feat/firefox-support` from the latest upstream `main` and replay the Firefox commits without unrelated fork history.
- [ ] Run the full checklist in [upstream-pr.md](upstream-pr.md), including real-Firefox QA and the repository checks required by upstream `CONTRIBUTING.md`.
- [ ] Open one focused PR using the template in [upstream-pr.md](upstream-pr.md); put the add-on ID, AMO data declaration, and docs location in front of the maintainer.
- [ ] Keep AMO signing/release automation out of the first PR unless the maintainer requests it.

## Task 7 (deferred): Firefox release signing workflow

**Files:**
- Create (later): `.github/workflows/firefox-release.yml` (or a job in the existing release workflow if maintainers prefer)

**Steps:**
- [ ] Trigger on release tag or explicit `workflow_dispatch` only; keep Chrome release job independent.
- [ ] Build `dist-firefox`, run lint, package zip, and sign with `web-ext sign` using `WEB_EXT_API_KEY` / `WEB_EXT_API_SECRET` repository secrets and an explicit channel (`listed` or `unlisted`).
- [ ] Attach the signed `.xpi` (and source archive if required) to the GitHub release.
- [ ] Document AMO listing requirements, including source-code upload for minified bundles.
- [ ] Do not enable until the add-on ID and AMO account ownership are confirmed by the maintainer.

## Acceptance criteria

- `npm test` and `npm run typecheck` pass.
- `npm run build` produces the same Chrome `dist/` behavior as before.
- `npm run build:firefox` produces `dist-firefox/` with a valid Firefox manifest and all referenced files present.
- `npm run lint:firefox` has no errors; accepted warnings are documented.
- PR CI passes and uploads both Chrome and Firefox artifacts.
- Manual QA in Firefox 140+ passes: temporary install, profile dashboard, sign-in, API data, sign-out, theme, SPA navigation, and permission recovery.
- `firefox/` docs reflect actual commands, QA results, and any deviations.
- The diff is limited to Firefox build/manifest, tests, CI, and docs, and can be opened against upstream `main` as one conventional-commit PR with no generated artifacts or secrets.

## Out of scope

- Changing the OAuth worker or website.
- Chrome UI/UX changes.
- Automated real-browser testing (candidate follow-up once the basic port is stable).
- AMO listing copy, screenshots, or credentials.
- Version bumping and release publishing.
