# CLAUDE.md

Project conventions for Claude Code sessions. The full reference is
[`STARTER-CONVENTIONS.md`](./STARTER-CONVENTIONS.md). Web-deployment /
auth / LLM topics live in [`WEB-DEPLOYMENT.md`](./WEB-DEPLOYMENT.md).

## Stack
- Next.js 15+ with **Pages Router** (used for routing/build, **not for SSR**)
- All pages render **client-side only** via `dynamic({ ssr: false })` shims
- TypeScript (strict, `noUncheckedIndexedAccess`, `experimentalDecorators`)
- **MobX** for non-trivial state; `useState` only for trivial UI toggles
- tRPC v11 — hooks (`~/trpc/react`) in components, singleton (`~/utils/trpcClient`) in controllers
- Drizzle ORM over SQLite (`@libsql/client`)
- Tailwind CSS v4
- pnpm

## Architecture — non-negotiable
- **Never use Server Components or SSR for rendering.** Every page in `src/pages/` is a thin shim that loads its real component via `dynamic({ ssr: false })`. The real component lives in a feature folder (e.g. `src/home/HomeView.tsx`).
- **`getServerSideProps` is allowed only for cheap, render-free work** (cookie redirects). Do not fetch data in it.
- **Business logic lives in MobX controllers**, not in `useEffect`. A controller is a class with `@observable` fields, `@action` methods, and a singleton getter (`getXController()`) that throws if called server-side.
- **Always explicitly initialize `@observable` fields**, even to `undefined`. Uninitialized observables silently break in production.
- **Mutations inside async `await` continuations** need `runInAction(() => { ... })` because MobX has lost the action context by then.
- **Components that read observables** must be wrapped in `observer()` from `mobx-react-lite`.

## Code style — non-negotiable
- **Named exports only.** Default exports allowed only where Next.js requires them (page files in `src/pages/`).
- **`type` over `interface`.** Use `interface` only when you need `implements`.
- **Inline component prop types** — no separate `type FooProps`.
- **Prefer `undefined` over `null`.** Check with `== null` / `!= null` (catches both).
- **Always curly braces** on `if` statements.
- **Early returns** to reduce nesting.
- **Object parameters** for functions with 3+ args.
- **Discriminated unions + exhaustive switches** with `UnreachableError` (in `~/utils/UnreachableError`) over optional properties.
- **No `index.ts` / `index.tsx`** for utility files — always use a descriptive filename.
- **File naming**: PascalCase only for `.tsx` React components. camelCase for `.ts` files and folders.

## What goes where
- New page → `src/pages/<route>.tsx` (shim) + `src/<feature>/<Feature>View.tsx` (real component) + `src/<feature>/<feature>Controller.ts` (state if non-trivial)
- New domain → new file in `src/server/api/routers/`, register in `src/server/api/root.ts`
- New table → edit `src/server/db/schema.ts`, then `pnpm db:push`
- Server-side cookies/session → API route in `src/pages/api/`
- Read data in a component (with loading state) → `api.<router>.<proc>.useQuery()` from `~/trpc/react`
- Read/write data in a controller → `getTrpcClient().<router>.<proc>.query(...)` from `~/utils/trpcClient`

## Utilities provided
- `~/utils/UnreachableError` — for exhaustive switch defaults
- `~/utils/preconditions` — `Preconditions.checkExists(value)` and `.checkState(condition)` with TS narrowing
- `~/utils/trpcClient` — `getTrpcClient()` singleton for use inside controllers

## Commands
- `pnpm dev` — dev server (don't start it yourself if the user is already running it)
- `pnpm typecheck` — quickest way to verify changes compile
- `pnpm db:push` after editing `schema.ts`
- `pnpm db:studio` to inspect the DB

## Don't
- Don't introduce SSR, RSC, or App Router. The starter is intentionally CSR-only — see `STARTER-CONVENTIONS.md` for the rationale.
- Don't use `useEffect` for business logic — use a MobX controller.
- Don't add libraries without good reason.
- Don't introduce ESLint/Prettier configs unless asked — the starter intentionally ships without them.
- Don't change LLM model names (`claude-opus-4-7` etc.) without explicit permission.
- Don't `git commit` without the user asking.
