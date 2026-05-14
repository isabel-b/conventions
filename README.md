# isabel-starter

A runnable starter for local-first apps: Next.js 15 (Pages Router, used
for routing — **not for SSR**) + tRPC + Drizzle + SQLite + Tailwind v4 +
MobX, with a two-profile cookie picker and Mac mini deployment scripts
pre-wired.

Every page renders client-side via `dynamic({ ssr: false })` shims —
the real components live in feature folders under `src/`. See
[`STARTER-CONVENTIONS.md`](./STARTER-CONVENTIONS.md) for the full
rationale. For what changes when you need real auth, web hosting, or
LLM features, see [`WEB-DEPLOYMENT.md`](./WEB-DEPLOYMENT.md).

---

## Quick start

```bash
pnpm install
cp .env.example .env
pnpm db:push      # creates db.sqlite from src/server/db/schema.ts
pnpm db:seed      # seeds Isabel + Xavier as the two profiles
pnpm dev          # http://localhost:3000
```

You'll land on a profile picker. Pick one and you're in the app shell.
The home page is a placeholder with a tRPC ping demo and a tiny MobX
controller — replace `src/home/HomeView.tsx` with whatever your app does.

---

## Starting a new project from this template

```bash
# Copy this directory under a new name
cp -R ~/isabel-starter ~/my-new-app
cd ~/my-new-app

# Reset git history
rm -rf .git
git init -b main

# Rename the package
# Edit package.json: change "name" to your project's name
# Edit src/pages/_app.tsx: change the page title in <Head>

# (Optional) Create the GitHub repo
gh repo create isabel-b/my-new-app --private --source=. --remote=origin
git add . && git commit -m "Initial scaffold"
git push -u origin main
```

Keep `STARTER-CONVENTIONS.md` and `CLAUDE.md` in the repo. Claude Code
reads `CLAUDE.md` automatically each session, so the conventions stick.

---

## What's wired up

### Two-profile picker
- `/profile` — pick a profile (cookie-scoped, no passwords).
- All other pages redirect to `/profile` if no profile cookie is set
  (cheap server-side check via `getServerSideProps`, no rendering done
  server-side).
- The current profile is loaded into the tRPC context as
  `ctx.currentUser`, so every server endpoint knows who's calling.

### Page-as-shim pattern
Every file in `src/pages/` is a thin shim that loads its real component
client-side:

```tsx
// src/pages/index.tsx
const HomeView = dynamic(() => import("~/home/HomeView").then(m => ({ default: m.HomeView })), {
  ssr: false,
  loading: () => <div>Loading…</div>,
});
export default function HomePage() { return <HomeView />; }
```

The real component lives in `src/home/HomeView.tsx`. Because it's
loaded with `ssr: false`, you never have to think about what runs where
— everything inside it is client-only.

### MobX for state management
Controllers are plain classes with `@observable` fields and `@action`
methods. Components wrap themselves in `observer()` to re-render when
the observables change. See `src/home/homeController.ts` for the
canonical shape.

For trivial UI state (an open dropdown, a typed-but-not-submitted form
field), `useState` is fine. Reach for MobX when state needs to outlive
a single component.

### Database
- SQLite via `@libsql/client`. The DB file lives at `./db.sqlite`
  (gitignored).
- Schema in `src/server/db/schema.ts`. Edit it, then `pnpm db:push` to
  apply changes. (No migration files in dev — Drizzle just diffs and
  pushes. For production schema changes use `pnpm db:generate` +
  `pnpm db:migrate`.)
- Drizzle Studio (`pnpm db:studio`) opens a web UI to browse the DB.

### tRPC — two ways to call it

**In a component (with loading state):**
```tsx
import { api } from "~/trpc/react";
const { data, isLoading } = api.health.ping.useQuery();
```

**In a MobX controller:**
```ts
import { getTrpcClient } from "~/utils/trpcClient";
const data = await getTrpcClient().health.ping.query();
```

Procedures in `src/server/api/routers/*.ts`; register new routers in
`src/server/api/root.ts`. Two procedure types: `publicProcedure`
(anyone can call) and `userProcedure` (requires the profile cookie —
`ctx.currentUser` is non-null inside).

### Styling
- Tailwind v4 (`@import "tailwindcss"` in `globals.css`).
- A `cn()` helper in `src/lib/utils.ts` for conditional classes.
- No UI primitives included — run `pnpm dlx shadcn@latest init`
  followed by `pnpm dlx shadcn@latest add button` (etc.) when you
  want them.

### Utilities
- `~/utils/UnreachableError` — for exhaustive switch defaults
- `~/utils/preconditions` — `Preconditions.checkExists(value)` /
  `.checkState(condition)` with TS narrowing
- `~/utils/trpcClient` — `getTrpcClient()` singleton

---

## Mac mini deployment

The `scripts/deploy/` folder has everything you need to run the app
permanently on a Mac mini, polling GitHub for updates every 2 minutes.

**One-time setup on the Mac mini:**

1. `brew install node pnpm` (Node 22+, pnpm 10+)
2. Generate an SSH deploy key for the repo:
   ```bash
   ssh-keygen -t ed25519 -C "mac-mini-deploy" -f ~/.ssh/<repo-name>-deploy
   cat ~/.ssh/<repo-name>-deploy.pub
   # paste into GitHub: <repo>/settings/keys → Add deploy key (read-only is fine)
   ```
3. Add to `~/.ssh/config`:
   ```
   Host github.com-<repo-name>
     HostName github.com
     User git
     IdentityFile ~/.ssh/<repo-name>-deploy
   ```
4. Clone:
   ```bash
   cd ~ && git clone git@github.com-<repo-name>:isabel-b/<repo-name>.git
   cd <repo-name> && pnpm install
   cp .env.example .env  # edit DATABASE_URL etc.
   pnpm db:push && pnpm db:seed
   ```
5. Edit the two plist files in `scripts/deploy/` to use your project's
   label and path, then run:
   ```bash
   ./scripts/deploy/install.sh
   ```

**Phone access:** find the Mac mini's IP (`ipconfig getifaddr en0`)
and browse to `http://<that-ip>:3000`, or use `http://mac-mini.local:3000`
if mDNS works on your network.

---

## Useful commands

```bash
pnpm dev           # Dev server (Turbopack)
pnpm build         # Production build
pnpm start         # Run the build
pnpm typecheck     # tsc --noEmit
pnpm db:push       # Apply schema.ts to db.sqlite
pnpm db:generate   # Generate migration from schema changes
pnpm db:migrate    # Apply pending migrations
pnpm db:seed       # Run scripts/seed.ts
pnpm db:studio     # Open Drizzle Studio
```

---

## Files you'll edit most

| File | What it does |
|---|---|
| `src/server/db/schema.ts` | Add tables |
| `src/server/api/routers/*.ts` | Add API endpoints |
| `src/server/api/root.ts` | Register new routers |
| `src/home/HomeView.tsx` | The home view component |
| `src/home/homeController.ts` | Home page state (MobX) |
| `src/styles/globals.css` | Theme colors, fonts |
| `src/env.js` | Add new env vars (paired with `.env.example`) |
| `scripts/seed.ts` | Initial data on a fresh DB |
