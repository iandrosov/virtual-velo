# Status

## Done

- `docs/intent.md`: MVP intent, refined via interview (users, steering, persistence, device link, metrics, no-key behaviour, local-only scope)
- `docs/TECH_STACK.md`: stack, carried over from the `trailblazer-bike-web` prototype (updated for Pico CSS, ES-module page scripts, `/bike` input checks)

- `public/vendor/fonts/`: self-hosted brand fonts (latin subset, `.woff2`, Fontsource 5.3.0) with each font's `OFL.txt`
- `docs/spec.md`: MVP requirements and design, with concerns at the top (decided 2026-11-30)
- `docs/mockups/mockup-{a-classic,b-docked,c-map-first}.html` + `.png`: three Home and Journey design options (static, stylised SVG map in `kagawa-map.svg`); mockup B chosen and recorded in `docs/spec.md` (Visual design, Chosen mockup)
- `docs/mockups/mockup-b-docked-photo.html` + `.png`: mockup B with the hero map replaced by `public/bike-rest.jpg`; approved
- `docs/plan.md`: implementation plan (files, phased order of work, risks, unit and e2e tests); approved 2026-11-30; Phase 0 decisions done (Playwright approved, C1/C5 agreed, C2 no `.env` in MVP, C16 intentional), `docs/TECH_STACK.md` updated to match

## How to run

To run the app locally using Node.
npm install
npm start
