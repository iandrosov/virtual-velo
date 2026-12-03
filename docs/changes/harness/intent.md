# Intent: code checks harness

Add one command, `npm run check`, that fails if formatting, lint, types, secrets, unit tests with coverage or e2e tests fail, so every change is checked the same way. `npm run check:quick` is the same without e2e, and `npm run format` fixes formatting.

Asked for: Prettier and ESLint (recommended JavaScript, Node.js and accessibility rules), ruff for the backend, cyclomatic complexity of at most 15, `tsc`, Vitest with coverage of at least 70%, gitleaks allowing the git-ignored `.env`. Fix what the checks find without weakening a rule; ask first if a rule doesn't suit.

Decisions (2026-12-03, with the owner):

- No Python in the repo, so no ruff; ESLint covers the Node backend, including complexity
- "Node.js" rules are `eslint-plugin-n`; accessibility rules are `@html-eslint`'s on the EJS templates (no JSX, so no `jsx-a11y`)
- Coverage is measured on the unit-testable code (`index.js`, `ride-logic.js`); the DOM and Maps page modules are covered by e2e
- New dev dependencies accepted; `tsc` runs `checkJs` in strict mode
- In `e2e/` only: `no-empty-pattern` allows object patterns as parameters (Playwright fixtures), and `n/no-unsupported-features/node-builtins` ignores `localStorage` and `navigator` (browser callbacks)
