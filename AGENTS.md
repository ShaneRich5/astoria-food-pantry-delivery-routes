<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project conventions

## File naming

- Component files and folders under `components/` are kebab-case: `components/route-card.tsx`, `components/pages/home.tsx`. The components they export stay PascalCase (`export function RouteCard`).
- Import by the kebab-case path: `import { RouteCard } from "@/components/route-card"`.
- ESLint enforces this (`eslint-plugin-check-file` in `eslint.config.mjs`), so a PascalCase file under `components/` fails `npm run lint`, the pre-commit hook, and CI.
- On Windows, do case-only renames with `git mv` (e.g. `git mv components/Foo.tsx components/foo.tsx`). A plain rename leaves the old casing in git, and the Linux build on Vercel won't find the file.

## Onboarding and user documentation

- Use Driver.js for in-app guided walkthroughs and keep the standalone user guide at `/guide`.
- Treat onboarding and the guide as part of the UI contract. When changing a screen, label, control, map interaction, or delivery workflow, review the corresponding tour steps, target selectors, guide instructions, screenshots, and deep links in the same PR. Update affected material or explicitly record why no update is needed.
- Use stable `data-tour` attributes rather than presentation classes or translated labels. Keep tours optional, replayable, responsive, and keyboard accessible; handle missing targets without trapping users.
- Review the Driver.js dependency during regular dependency maintenance. Apply appropriate security and compatibility updates, regenerate the lockfile with npm, and verify the walkthroughs after upgrades.
- Use only synthetic delivery data in public guides, screenshots, and practice tours. Hands-on walkthroughs must not overwrite, publish, or otherwise modify real delivery records.
- Add or update Playwright coverage for affected walkthroughs (including skip/replay, missing targets, and mobile layout) and guide links. Run the relevant tests and normal project checks before requesting review.

## Before you finish

Run `npm run check` (ESLint, Prettier check, type-check). CI additionally runs `npm run build` on every PR and every push to `main`.

## Formatting and linting

- Prettier owns formatting (default config); ESLint owns code quality. Don't hand-format or add stylistic ESLint rules.
- `npm run format` and `npm run lint:fix` fix most issues.

## Commits

- Use Conventional Commits (`feat:`, `fix:`, `refactor:`, `chore:`, `ci:`, `docs:`); commitlint enforces this in the `commit-msg` hook.
- The `pre-commit` hook runs lint-staged: ESLint and Prettier on staged files, then a type-check when TypeScript changed. Don't bypass hooks with `--no-verify`.

## Attribution

Commits, PRs, issues and comments here carry no AI attribution. Several people contribute, and these lines read as marketing and blur who did the work.

- Commit as the person you're working for, never as an AI identity. If `git config user.email` is `noreply@anthropic.com` (cloud sessions start that way), set it before committing. For the maintainer: `git config user.name "Shane Richards"` and `git config user.email "6422774+ShaneRich5@users.noreply.github.com"`.
- No `Co-Authored-By` trailer naming an AI, no `Claude-Session` trailer, and no "Generated with Claude Code" footer or session link, in commit messages, PR descriptions, issues or comments.
- The `commit-msg` hook runs `scripts/check-attribution.mjs` and rejects these. The Attribution workflow fails a PR whose commits or description carry them. Fix the commit (set your identity, then `git commit --amend --reset-author`) rather than bypassing the hook.
