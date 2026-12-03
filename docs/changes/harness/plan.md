# Plan: code checks harness

1. Dev dependencies: eslint, @eslint/js, globals, eslint-plugin-n, @html-eslint/eslint-plugin and parser, prettier, typescript, @types/node 22, @types/express 4, @types/ws, @types/google.maps, vitest, @vitest/coverage-v8. gitleaks is a system binary
2. Config: `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `tsconfig.json`, `vitest.config.mjs`, `.gitleaks.toml`
3. Move `test.js` to `test.mjs` on Vitest (`beforeAll`/`afterAll`, static import of `ride-logic.js`, `vi.useFakeTimers` for the step-queue timeout)
4. Scripts: `format`, `format:check`, `lint`, `typecheck`, `secrets`, `check:quick`, `check`; `test` runs Vitest with coverage
5. Fix findings: Prettier over the repo; EJS indentation and attribute layout; heading order and an empty `<p>` on Home; title and viewport moved into each page so they're visible to the linter; JSDoc types across the JS for strict `tsc`; `continueUrl()` removed once unused
6. Docs: `AGENTS.md`, `docs/TECH_STACK.md`, `docs/spec.md` (Files, Testing, Checks), `docs/STATUS.md`
