# Status

## Done

- `docs/changes/mvp/intent.md`: MVP intent, refined via interview (users, steering, persistence, device link, metrics, no-key behaviour, local-only scope)
- `docs/TECH_STACK.md`: stack, carried over from the `trailblazer-bike-web` prototype (updated for Pico CSS, ES-module page scripts, `/bike` input checks)

- `public/vendor/fonts/`: self-hosted brand fonts (latin subset, `.woff2`, Fontsource 5.3.0) with each font's `OFL.txt`
- `docs/spec.md`: MVP requirements and design, with concerns at the top (decided 2026-11-30)
- `docs/mockups/mockup-{a-classic,b-docked,c-map-first}.html` + `.png`: three Home and Journey design options (static, stylised SVG map in `kagawa-map.svg`); mockup B chosen and recorded in `docs/spec.md` (Visual design, Chosen mockup)
- `docs/mockups/mockup-b-docked-photo.html` + `.png`: mockup B with the hero map replaced by `public/bike-rest.jpg`; approved
- `docs/changes/mvp/plan.md`: implementation plan (files, phased order of work, risks, unit and e2e tests); approved 2026-11-30; Phase 0 decisions done (Playwright approved, C1/C5 agreed, C2 no `.env` in MVP, C16 intentional), `docs/TECH_STACK.md` updated to match

### MVP build (`docs/changes/mvp/plan.md`, 2026-11-30)

- Phase 1, server: `package.json` (`virtual-velo`, Node 22, `ws` 8), `index.js` (`/`, `/start`, `/bike` with input checks and optional heading, `POST /forward` broadcast, LAN addresses, `start(port)`), `test.js` server tests
- Phase 2, client logic: `public/js/ride-logic.js` (heading maths, link choice, rider image, formatting, last-position parsing, `rideUrl`, step queue), `presets.js`, `last-position.js`, `maps-loader.js`; unit tests in `test.js`
- Phase 3, shared shell: `views/partials/head.ejs` and `header.ejs`, self-hosted Pico CSS 2.1.1 (`public/vendor/pico.min.css`), `public/stylesheets/fonts.css`, `brand.css`, `app.css`
- Phase 4, Home: `views/pages/home.ejs`, `public/js/home.js` (last ride card, no-key notice, sensor board addresses with Copy, troubleshooting)
- Phase 5, Journey: `views/pages/journey.ejs`, `public/js/journey.js` (numbered preset pins, sidebar, own location, click a road to start, Continue card)
- Phase 6, Ride: `views/pages/ride.ejs`, `public/js/ride.js` (split view, Forward, turn, arrow keys, pedal events over WebSocket with reconnect, step queue, rider marker, distance and time, dead-end notice, saved position)
- Phase 7: Playwright suite with a fake Maps (`e2e/fake-maps.js`, `fixtures.js`, `home`, `journey`, `ride` specs) and one live smoke test (`e2e/live.spec.js`)

Changes from the plan:

- E2E server uses a fixed port (3107, or `E2E_PORT`), not a random one: Playwright re-reads the config in each worker
- `public/js/package.json` (`"type": "module"`) so `node --test` imports the page modules without a warning
- `ride-logic.js` also has `formatCoordinates` and `rideUrl`, shared by Home, Journey and Ride
- E2E tests that send `POST /forward` start their own server, since one pedal event moves every open Ride page
- Holding the Up arrow does not repeat steps; each press is one step

### Rider image (2026-12-03)

- Replaced the `okoy-ride-*.png` rider with a gender-neutral two-tone pictogram: `public/rider-right.svg`, `rider-left.svg` (SVG, sharp on high-density screens), `v-velo-logo.png` regenerated as a 2x PNG of it; unused `okoy-ride1-right*.png` removed. Options considered are in `docs/mockups/rider-options/`
- `app.css` keeps Pico button styles off the markers and controls Google Maps renders (they are `div[role=button]` and `button` elements)

### Results (2026-11-30)

| Suite                                           | Result                                              |
| ----------------------------------------------- | --------------------------------------------------- |
| `npm test` (U1–U22 plus `rideUrl`)              | 23/23 pass, about 0.1 s                             |
| `npm run test:e2e` (E1–E25, fake Maps)          | 30/30 pass, about 8 s; 90/90 with `--repeat-each=3` |
| `npm run test:e2e:live` (L1, real Maps, no key) | 1/1 pass; 3/3 with `--repeat-each=3`                |

Manual check, real Google Maps without a key, headless Chromium on macOS:

| SC  | Result                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `npm start` logs the URL and the sensor board addresses; Home renders as mockup B. Windows not checked                                            |
| 2   | Presets and numbered pins render; info card opens with Start ride. Own location prompt and dropping a pin not checked in a headed browser         |
| 3   | Forward moves the panorama and rewrites the URL. Arrows and drag covered by the fake-Maps suite only                                              |
| 4   | `POST /forward` on localhost: step completes in 142–182 ms (median about 148 ms over 8 events). Real ESP8266 and a second LAN machine not checked |
| 5   | Rider marker follows each step (L1). Flip covered by E18 only                                                                                     |
| 6   | 8 steps gave 0.08 km, plausible for Street View spacing of about 10 m                                                                             |
| 7   | Covered by E22 and E24 (fake Maps). Not checked by hand with real Maps                                                                            |

Known: Google logs `NoApiKeys`, `ApiProjectMapError` and a `google.maps.Marker` deprecation warning without a key, as expected (C1, C13).

### Docs reorganised (2026-12-03)

- `docs/spec.md` rewritten to describe the whole product as built, with the problem statement, users, constraints and success criteria brought in from the MVP intent; build changes from the plan folded in
- MVP intent and plan moved to `docs/changes/mvp/`; each future change gets `docs/changes/<branch name>/` with its own `intent.md` and `plan.md`
- `AGENTS.md`: read `docs/spec.md` first, then only the current branch's change folder
- `docs/REVIEW.md` added: flag code that `docs/spec.md` doesn't describe

### Checks harness (`docs/changes/harness/`, 2026-12-03)

- `npm run check` (Prettier, ESLint with complexity 15, `tsc` strict `checkJs`, gitleaks, Vitest with 70% coverage, e2e), `npm run check:quick` (no e2e), `npm run format`
- `test.js` moved to `test.mjs` on Vitest; coverage over `index.js` and `ride-logic.js`
- Findings fixed: Prettier over the repo; EJS indentation and attributes; Home heading order (Your last ride is an h2; a visually hidden h2 heads the steps) and the empty position `<p>` is now an `<output>`; each page sets its own viewport and `<title>`; JSDoc types across all JS; unused `continueUrl()` removed

| Check           | Result                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------- |
| `npm run check` | pass: format, lint, types, no leaks, 23/23 unit (93.8% lines, 91.0% branches), 30/30 e2e |

### CI (2026-12-03)

- `.github/workflows/ci.yml`: job `check` on every push; gitleaks first, then Node 22, `npm run check` on the runner's Google Chrome; Playwright HTML report uploaded on failure
- `playwright.config.js`: `PLAYWRIGHT_CHROME_CHANNEL` picks the browser channel; HTML reporter added when `CI` is set
- Not yet run on GitHub. Locally on macOS with Google Chrome 159, E17 fails intermittently because Chrome quits mid-test (exit 0, no page crash); it passes every time with the bundled Chromium

### Hooks (2026-12-03)

- lefthook pre-commit (`lefthook.yml`): format staged files and re-stage, then lint, types, gitleaks on staged changes; no tests
- Claude Code hooks in `.claude/settings.json`: `Stop` runs `npm run check:quick` and blocks once on failure; `PreToolUse` blocks edits to `.env`
- Tested with probe files and piped hook input (see the change summary); the `.env` hook could not be triggered from a live tool call because the `Read(./.env)` deny rule rejects the write first

### Harness improvement step (2026-12-03)

- `docs/IMPROVE.md`: at Deploy, after the review fixes and before the merge, turn repeated mistakes into rules or checks, prune stale guidance, then improve the file itself; linked from `AGENTS.md`

### README (`docs/changes/insta-docs/`, 2026-12-03)

- `README.md`: overview, quick start (Node 22, `npm install`, `npm start`, optional `MAP_API_KEY` and `PORT`), riding controls, ESP8266 device with a link to `trailblazer-bike-esp8266`, tech stack, architecture diagram, known issues, development commands, docs index
- Images: `mockup-b-docked.png` (chosen design); `start-journey-map.png` and `split-view-map.png` are prototype screenshots without a Maps key and are captioned as such

### Presets moved to Shodoshima (2026-12-04)

- `public/js/presets.js`: Shodoshima Tonosho, Nakayama Terrace, Shodo Furusatomura (Shodoshima, Kagawa) replace the POC presets in Sanuki and Takamatsu; Shodoshima Tonosho is the default start
- Tests follow: `e2e/fake-maps.js` road start, ride, live, journey and home specs, and `test.mjs` sample coordinates; `docs/spec.md` Presets and examples
- Mockups in `docs/mockups/` still show the POC presets; they are reference only

## How to run

Needs Node 22 or later.

```bash
npm install
npm start                      # http://localhost:3000, PORT to change
MAP_API_KEY=your-key npm start # optional; without it maps show a watermark
```

Tests:

```bash
npm run check                      # every check; needs gitleaks (brew install gitleaks)
npm run check:quick                # the same without e2e
npm run format                     # fix formatting
npm test                           # unit and server tests with coverage, nothing else needed
npx playwright install chromium    # once, for the e2e suites
npm run test:e2e                   # Playwright with fake Maps, offline
npm run test:e2e:live              # one smoke test against real Google Maps, needs internet
```
