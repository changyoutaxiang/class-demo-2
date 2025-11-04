<!-- OPENSPEC:START -->
# OpenSpec Instructions

These instructions are for AI assistants working in this project.

Always open `@/openspec/AGENTS.md` when the request:
- Mentions planning or proposals (words like proposal, spec, change, plan)
- Introduces new capabilities, breaking changes, architecture shifts, or big performance/security work
- Sounds ambiguous and you need the authoritative spec before coding

Use `@/openspec/AGENTS.md` to learn:
- How to create and apply change proposals
- Spec format and conventions
- Project structure and guidelines

Keep this managed block so 'openspec update' can refresh the instructions.

<!-- OPENSPEC:END -->

# Repository Guidelines

## Project Structure & Module Organization
- `app/` contains Next.js routes, API handlers, and layout groups such as `(dashboard)`; add new features beside the segment they extend.
- Reusable UI lives in `components/` (providers in `components/providers/`), while shared logic stays in `lib/`, `hooks/`, `contexts/`, and Zustand stores in `store/` using the `@/` alias.
- Place unit specs in `tests/` or `__tests__/`, Playwright suites in `e2e/`, mocks in `__mocks__/`, static assets in `public/`, and scripts in `scripts/`.

## Build, Test, and Development Commands
- `npm run dev` starts the local server; `npm run build` creates the production bundle for smoke checks.
- `npm run lint` applies repo ESLint rules; use `npm run lint -- --fix` for automatic formatting and import cleanup.
- `npm run test` and `npm run test:coverage` execute Vitest and write `/coverage`; `npm run test:e2e[:ui|:debug]` runs Playwright suites.
- `npm run setup-storage` and `npm run backup:test-data` keep Supabase fixtures in sync with `.env.local` credentials.

## Coding Style & Naming Conventions
- TypeScript strict mode is on; favor functional components, React hooks, and explicit server/client markers.
- Keep two-space indentation and double quotes; rely on ESLint autofix before committing.
- Name components and hooks in PascalCase, route folders in kebab-case or parentheses groups, and store files `*-store.ts`.

## Testing Guidelines
- Write unit and integration specs with Vitest + Testing Library; place `*.test.ts(x)` beside modules or in `__tests__/`.
- Reuse factories and mocks from `__mocks__/` for Supabase, AI, and network layers.
- Run `npm run test:coverage` to maintain the baseline and cover auth, storage, and AI flows with Playwright suites in `e2e/`.

## Commit & Pull Request Guidelines
- Follow Conventional Commits (`feat:`, `fix:`, `refactor:`) and squash WIP branches before sharing.
- PR descriptions should note user impact, touched areas, linked issues, and include screenshots for UI changes or copy updates.
- Verify lint, unit, and relevant e2e suites locally before requesting review, flagging outstanding risks or TODOs.

## Environment & Configuration Tips
- Store secrets in `.env.local`; Supabase and AI clients consume them via `@supabase/ssr`.
- After schema changes run `npm run setup-storage`; back up seeded data with `npm run backup:test-data`.
- Document configuration updates in `docs/` and mirror template changes in `templates/` or `public/`.
