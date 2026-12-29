# CLAUDE.md

> Stacks on the workspace root `CLAUDE.md`, which loads by itself. Only what the code does not show.

GitScope adds contribution insights to GitHub profiles: a Chrome and Firefox extension (`src/`, vanilla JS), a website (`website/`, served at https://sagargupta.online/GitScope/) and a Cloudflare Worker (`worker/`) that does the OAuth exchange for both. Public, and published on the Chrome Web Store.

## Run and check

`npm` at the root, `pnpm` in `website/`.

```
npm install
pnpm --dir website install
npm run watch                 # extension; load dist/ unpacked
pnpm --dir website dev
npx wrangler dev --config worker/wrangler.toml
```

Before a PR, what CI runs:

```
npm test
npm run typecheck
npm run build
npm run build:firefox
npm run lint:firefox          # after build:firefox; fetches web-ext through npx
npm run build:worker          # dry run, deploys nothing
pnpm --dir website build
```

## Deploy and release

- Worker: deployed by hand with `npx wrangler deploy --config worker/wrangler.toml`. `CLIENT_ID` and `REDIRECT_URI` are in that file, `CLIENT_SECRET` is a Worker secret. Deploy a Worker change before merging the client change that needs it: the Pages and release workflows both check `/health` for the `state-v1` protocol.
- Website: a push to `main` under `website/**` or `docs/**` builds and deploys Pages. `npm run check:production` (with `EXPECTED_SHA`) checks the served release and assets.
- Extension: release-please keeps a release PR that bumps `package.json`, `src/manifest.json` and the changelog; merging it tags and publishes to the Chrome Web Store. Never bump a version or push a `v*` tag by hand.
- CI and Release readiness on that release PR can sit at `action_required`, so only CodeQL and GitGuardian show green. Approve those runs and let them pass before merging.
- A green release means the store holds the version, not that users have it. `node scripts/check-store-served.mjs` (needs `CHROME_EXTENSION_ID`) says what Chrome serves.
- Repo secrets the release uses: `CHROME_CLIENT_ID`, `CHROME_CLIENT_SECRET`, `CHROME_REFRESH_TOKEN`, `CHROME_PUBLISHER_ID`, `CHROME_EXTENSION_ID`.
- `docs/` is build output: `pnpm --dir website build` rewrites it, and Pages serves what CI builds, not the committed copy. Never edit it by hand.

## Outside contracts

- The extension reads earned achievement tiers from GitHub's profile page (`img.achievement-badge-sidebar`, `.achievement-tier-label`). The website cannot (no CORS on github.com) and shows count-based tiers.
- GitHub publishes no tier thresholds; both clients share the ones in `shared/achievements.json`. Galaxy Brain leaves out community/community (achievements are off there) and self-asked discussions.

## Rules here

- Basic sign-in requests `read:user read:org` only; `repo` is an explicit upgrade for traffic data.
- Extension DOM classes are prefixed `gpi-` so they do not collide with GitHub's CSS, and colors use GitHub's CSS custom properties so every GitHub theme works.
- The extension has no charting library (`src/js/charts.js` is CSS and SVG). The website ports its analytics to `website/src/lib/analytics.ts`, so a change to the numbers goes in both.
