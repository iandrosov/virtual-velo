# Plan: project README

One new file, `README.md` at the repo root, plus doc updates. No code changes.

## Sources

| README section | Source                                                                                 |
| -------------- | -------------------------------------------------------------------------------------- |
| Overview       | `docs/spec.md` Problem, Product, Users; `docs/changes/mvp/intent.md`                   |
| Quick start    | `docs/spec.md` R1–R4, C1; `package.json` (`engines.node >=22`, `start`)                |
| Riding         | `docs/spec.md` Sections, Riding and steering                                           |
| Bike-trainer   | `docs/spec.md` Device (`POST /forward`), R4; ESP8266 repo link                         |
| Tech stack     | `docs/TECH_STACK.md`                                                                   |
| Design & arch. | `docs/spec.md` Architecture (Mermaid diagram), Chosen mockup                           |
| Known issues   | `docs/spec.md` Constraints, Not built, Open questions; `docs/STATUS.md` "Known:" lines |
| Development    | `package.json` scripts; `AGENTS.md`                                                    |

## README outline

Target: about 120–160 lines.

1. **Title and one-line pitch**, logo (`public/v-velo-logo.png`).
2. **Overview**: what Virtual-Velo is and who it is for (3–4 sentences). Image `docs/mockups/mockup-b-docked.png` captioned as the Home and Journey design.
3. **Quick start**
   - Requirements: Node.js 22+, npm, latest Chrome desktop, internet connection. Optional: Google Maps API key.
   - `git clone`, `npm install`, `npm start`, open `http://localhost:3000`.
   - Optional env: `MAP_API_KEY`, `PORT`, shown for macOS/Linux (`MAP_API_KEY=... npm start`) and Windows PowerShell (`$env:MAP_API_KEY="..."; npm start`). No `.env` file.
   - Startup log line shows the local URL and the sensor board `/forward` address.
4. **Riding**: Home, Journey (`/start`, pick a preset or click a road), Ride (`/bike`). Controls table: Forward button / Up arrow / pedal stroke; turn with Left/Right buttons, arrow keys or drag. Distance and time; resume after refresh from `localStorage`. Images `strat-journey-map.png` and `split-view-map.png`.
5. **Bike-trainer device**: ESP8266 NodeMCU sends `POST /forward` per pedal stroke; point it at the address from the startup log; same local network. Link to https://github.com/iandrosov/trailblazer-bike-esp8266 for build and firmware (out of scope here). Without a device, the on-screen buttons and keys work.
6. **Tech stack**: short table condensed from `docs/TECH_STACK.md`, with a link to it.
7. **Design & architecture**: the Mermaid flowchart from `docs/spec.md` Architecture, 3–4 bullets on the flow (device → server → WebSocket → Ride page → Street View), link to `docs/spec.md` Design and `docs/BRAND.md`.
8. **Known issues and limits**
   - Without `MAP_API_KEY`: maps darkened with a "for development purposes only" watermark, and console warnings (`NoApiKeys`, `ApiProjectMapError`, `Marker` deprecation). `split-view-map.png` shows this; the caption says so.
   - Chrome desktop only; no Safari, Firefox or mobile layout.
   - No device authentication; anyone on the LAN can send `/forward`.
   - Single user, local only; distance and time not saved.
   - Not checked by hand yet: Windows, a real ESP8266 over the LAN (`docs/STATUS.md`).
9. **Development**: `npm run check`, `npm run check:quick`, `npm run format`, `npm test`, `npm run test:e2e`; gitleaks must be installed for `check`. Links to `AGENTS.md`, `docs/spec.md`, `docs/STATUS.md`, `docs/STANDARDS.md`, `docs/REVIEW.md`, `docs/changes/`.
10. **Docs index**: one-line pointer per file in `docs/`.

## Rules

- Copy facts from the sources; don't add behaviour the spec doesn't describe.
- Relative links and image paths so they render on GitHub.
- Tone per `docs/BRAND.md` copy guidance; plain words, short sentences.
- Prettier formats Markdown, so run `npm run format` before `npm run check`.

## Docs

- `docs/spec.md` Files: add `README.md` (rider quick start and overview).
- `docs/STATUS.md`: add a "README (`docs/changes/insta-docs/`)" entry with the check result.

## Proof

- `npm run check` passes (Prettier covers `README.md`).
- Every relative link and image path in `README.md` resolves to an existing file (checked with a short `rg` / `test -e` pass).
- Commands in Quick start match `package.json` and `docs/spec.md` R1–R2.
- Mermaid diagram renders in a GitHub Markdown preview.
