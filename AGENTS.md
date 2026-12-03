# Virtual-Velo

SIDENOTE: this repo is part of the project virtual-velo to virtually visit places anywhere  
in the world while biking. Anyone can ride around globe with this simple app, ride, visit places, enjoy the views and get some body movement for health and wellness while at it.

## Where to find things

- `docs/spec.md`: what the product is and does today. Read this first.
- `docs/changes/<branch name>/`: one folder per change, holding its `intent.md` (what the change is for) and `plan.md` (how it gets built). Read only the folder for the current branch; other change folders are history.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: coding standards to follow
- `docs/REVIEW.md`: what to check in review
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge.

When a change lands, update `docs/spec.md` so it describes the product including that change.

Update `docs/STATUS.md` when you finish a piece of work

## Before you finish

Run `npm run check` and fix what it finds. It runs formatting (Prettier), lint (ESLint, complexity 15), types (`tsc`), secrets (gitleaks), unit tests with 70% coverage and the e2e tests, and fails if any of them fails. Use `npm run check:quick` to skip the e2e tests while iterating, and `npm run format` to fix formatting. Don't weaken a rule to make a check pass; ask first if a rule doesn't suit the code.
