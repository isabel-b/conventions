# Starter conventions

A self-contained guide to the choices baked into this starter — what they
are, why they're here, and when to deviate.

The starter is set up for **local-first apps with SQLite, hosted from a
home Mac mini**. If you're building something that needs real auth,
multiple machines hitting a shared database, or web hosting, see
[`WEB-DEPLOYMENT.md`](./WEB-DEPLOYMENT.md) for what changes.

---

## Stack at a glance

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15** with **Pages Router** | Used for deployment ergonomics (file-based routing, API routes, dev server, build pipeline). Not used for SSR — see "Why client-side rendering" below. |
| Rendering | **Pure client-side React** | Every page is a thin shim that loads the real component via `dynamic({ ssr: false })`. No server-rendered HTML beyond the loading state. |
| State management | **MobX** for non-trivial state, `useState` for trivial | Controllers as classes; components observe via `mobx-react-lite`. See "MobX controllers" below. |
| Language | **TypeScript** (strict, with `noUncheckedIndexedAccess`) | Errors caught at compile time. Strict mode catches off-by-one bugs that loose TS misses. |
| Package manager | **pnpm** | Faster installs, smaller `node_modules`, deterministic. |
| API layer | **tRPC v11** | End-to-end type safety: change a server type, get a red squiggle in the React component that calls it. No REST schemas to maintain. |
| Data fetching (UI) | **React Query** via tRPC hooks | Caching, refetching, loading states for free. Use in components. |
| Data fetching (controllers) | **`getTrpcClient()` singleton** | Plain async/await, no hooks. Use inside MobX controllers. |
| ORM | **Drizzle** with **`@libsql/client`** | Lightweight, schema-as-TypeScript, plays nicely with SQLite. |
| Database | **SQLite** (file-backed at `./db.sqlite`) | Zero ops. The "database" is a single file. Perfect for solo / household apps. |
| Env vars | **`@t3-oss/env-nextjs`** + Zod | Validates env vars at build time so missing `DATABASE_URL` fails immediately, not in production. |
| Styling | **Tailwind CSS v4** | Utility-first; no CSS files to chase down. Add **shadcn** components when you need polished primitives. |
| Validation | **Zod** | Already used by tRPC for input schemas; reuse for form validation. |
| Hosting | **Mac mini** under launchd, polling git every 2 min | See `scripts/deploy/`. Push to GitHub → app updates in ~2 min. |

---

## Why client-side rendering, always

Server-Side Rendering (SSR) and React Server Components (RSC) sound
appealing — you get faster initial paint, smaller JS bundles, and
"isomorphic" data fetching. In practice, for any app that's even a
little interactive, they introduce a category of bugs that don't exist
in pure client-side apps:

- **The server/client boundary is invisible until it bites you.**
  Forgetting that a piece of code runs server-side leaks server data
  (or worse, secrets) into the browser bundle. Forgetting it runs
  client-side gives you `window is not defined` crashes.
- **Hydration mismatches** are silent failures. The server renders one
  thing, the client renders another, React tries to reconcile, and you
  get whatever-half-rendered-state in production.
- **State management gets weird.** A controller can't be in a Server
  Component. So you split your component tree along boundaries that
  have nothing to do with what your app actually does.

The only real win from SSR is **SEO**, because search engine crawlers
can read the HTML directly without running JS. If you don't care about
SEO (most apps that live behind a profile picker or auth gate don't),
that win evaporates.

So: this starter uses Next.js for the **deployment ergonomics** —
file-based routing, the API route layer, the dev server, the build
pipeline — and renders everything on the client.

### The `dynamic({ ssr: false })` shim pattern

Every page in `src/pages/` is a thin shim. The real component lives in a
feature folder and is loaded via Next's `dynamic` import with
`ssr: false`:

```tsx
// src/pages/index.tsx — page shim
import dynamic from "next/dynamic";

const HomeView = dynamic(
  () => import("~/home/HomeView").then((m) => ({ default: m.HomeView })),
  {
    ssr: false,
    loading: () => <div>Loading…</div>,
  },
);

export default function HomePage() {
  return <HomeView />;
}
```

```tsx
// src/home/HomeView.tsx — real component
export const HomeView = () => {
  // useState, useEffect, MobX controllers, useQuery hooks — all client-side
  return <div>...</div>;
};
```

Because the real component is loaded only on the client, you never
have to think about what runs where. Everything inside `HomeView` runs
in the browser.

`getServerSideProps` is allowed for cheap, render-free work like
checking a cookie and returning a redirect — that's a request hook,
not React rendering. The starter's `src/pages/index.tsx` does this
to redirect unauthenticated visitors to `/profile` before any JS
loads.

---

## MobX controllers for non-trivial state

A controller is a plain class with `@observable` fields and `@action`
methods. Components wrap themselves in `observer()` from
`mobx-react-lite` to re-render whenever an observable they read changes.

```ts
// src/feature/featureController.ts
import { action, computed, makeObservable, observable } from "mobx";

import { getTrpcClient } from "~/utils/trpcClient";

export class FeatureController {
  @observable items: Item[] = [];
  @observable selectedId: number | undefined = undefined;
  @observable status: "idle" | "loading" | "error" = "idle";

  private trpc = getTrpcClient();

  constructor() {
    makeObservable(this);
    void this.load();
  }

  @computed
  get selected(): Item | undefined {
    return this.items.find((i) => i.id === this.selectedId);
  }

  @action
  async load(): Promise<void> {
    this.status = "loading";
    try {
      const items = await this.trpc.feature.list.query();
      runInAction(() => {
        this.items = items;
        this.status = "idle";
      });
    } catch (err) {
      runInAction(() => {
        this.status = "error";
      });
    }
  }

  @action
  select(id: number): void {
    this.selectedId = id;
  }
}

let controller: FeatureController | undefined;

export function getFeatureController(): FeatureController {
  if (typeof window === "undefined") {
    throw new Error("FeatureController is client-only");
  }
  controller ??= new FeatureController();
  return controller;
}
```

```tsx
// src/feature/FeatureView.tsx
import { observer } from "mobx-react-lite";
import { getFeatureController } from "./featureController";

export const FeatureView = observer(() => {
  const c = getFeatureController();

  if (c.status === "loading") return <div>Loading…</div>;

  return (
    <ul>
      {c.items.map((item) => (
        <li
          key={item.id}
          onClick={() => c.select(item.id)}
          className={item.id === c.selectedId ? "font-bold" : ""}
        >
          {item.label}
        </li>
      ))}
    </ul>
  );
});
```

### Critical MobX rules

- **Always explicitly initialize `@observable` fields**, even to
  `undefined`. Uninitialized observables silently break in production
  builds: `@observable foo: string | undefined = undefined`, not
  `@observable foo: string | undefined`.
- **Mutations that happen outside `@action` methods** (typically inside
  `await` continuations) need to be wrapped in `runInAction(() => { ... })`,
  otherwise MobX won't fire reactions. The error message is helpful;
  if you see "Strict-mode violation" or similar, that's why.
- **Components reading observables must be wrapped in `observer()`.**
  Without it, the component renders once with the initial values and
  never updates.
- **Don't put React lifecycle (`useEffect`, `useState`) into business
  logic.** If a piece of state is "what's currently loaded" or "what
  happens when X is true", that's controller territory. `useState` is
  for purely presentational state (an open/closed dropdown).

### When *not* to use MobX

For state that lives in one component and isn't shared (a form's
typed-but-not-submitted text, a "show details" toggle), `useState` is
fine. Don't summon a controller for a checkbox.

---

## Code style

Opinionated rules. The starter's `CLAUDE.md` references this section so
Claude Code follows them automatically.

### Exports

```ts
// ✅ Named exports — easier to refactor and grep
export const MyComponent = () => { ... };
export function myFunction() { ... };

// ❌ Default exports — refactoring tools struggle, IDE rename is unreliable
export default MyComponent;
```

The only exception: Next.js page files in `src/pages/` must default-export
the page component. That's the framework, not a choice.

### Types vs interfaces

```ts
// ✅ type aliases by default
type User = { name: string; age: number };

// ✅ interface only when you need `implements`
interface Drawable { draw(): void; }
class Shape implements Drawable { draw() {...} }
```

### Inline component prop types

```tsx
// ✅ Inline — props live with the component
export const MyComponent = ({ name, age }: { name: string; age: number }) => {
  return <div>{name}</div>;
};

// ❌ Separate interface, just adds noise
type MyComponentProps = { name: string; age: number };
export const MyComponent = ({ name, age }: MyComponentProps) => { ... };
```

### Prefer `undefined` over `null`, check with `== null`

```ts
let value: string | undefined;

// ✅ Catches both null and undefined in one check
if (value == null) return;

// ❌ Truthy check — also fires on '', 0, false
if (!value) return;
```

### Always use curly braces

```ts
// ✅
if (user == null) {
  return;
}

// ❌
if (user == null) return;
```

### Early returns

```ts
function processUser(user: User | undefined) {
  if (user == null) return;
  // Main logic unindented
  doMore(user);
}
```

### Object parameters when 3+ args

```ts
// ✅ Named, self-documenting, order-independent
function createUser({
  name,
  email,
  age,
}: {
  name: string;
  email: string;
  age: number;
}) {}

// ❌ Order-dependent, easy to mix up at call sites
function createUser(name: string, email: string, age: number) {}
```

### Discriminated unions + exhaustive switches

```ts
import { UnreachableError } from "~/utils/UnreachableError";

type Animal =
  | { type: "dog"; bark: () => void }
  | { type: "cat"; meow: () => void };

function handle(a: Animal) {
  switch (a.type) {
    case "dog": return a.bark();
    case "cat": return a.meow();
    default: throw new UnreachableError(a);
  }
}
```

`UnreachableError` takes a `never` parameter — TypeScript errors at
compile time if you add a new case to `Animal` and forget to handle it
here. Prefer this shape over an object with optional properties
(`{ type, bark?, meow? }`).

### File naming

| Kind | Convention | Example |
|---|---|---|
| React component (`.tsx`) | PascalCase | `FeatureView.tsx` |
| TS file (`.ts`) | camelCase | `featureController.ts`, `dateUtils.ts` |
| Folder | camelCase | `feature/`, `utils/` |
| **Never** | `index.ts` / `index.tsx` | Use a descriptive name so imports are clear |

### Console logs (when debugging)

```ts
// ✅ Single template string, numbers formatted
console.log(`Position: x=${x.toFixed(2)}, y=${y.toFixed(2)}`);

// ❌ Logging objects (hard to grep, noisy in JSON output)
console.log("Position:", { x, y });
```

---

## Project structure

```
src/
  pages/                       Next.js Pages Router — page shims only
    _app.tsx                   Root wrapper — TRPCReactProvider, global CSS
    index.tsx                  Home — dynamic({ssr:false}) loads HomeView
    profile.tsx                Profile picker — dynamic loads ProfileView
    api/
      trpc/[trpc].ts           tRPC HTTP handler
      profile/                 Plain API routes for cookie set/clear
  home/                        Feature folder for the home view
    HomeView.tsx               Real React component (client-only)
    homeController.ts          MobX controller singleton
  profile/                     Feature folder for the profile picker
    ProfileView.tsx
  components/
    AppShell.tsx               Shared header + nav + profile chip
  server/
    db/
      schema.ts                Drizzle schema (source of truth for tables)
      index.ts                 Drizzle client instance
    api/
      trpc.ts                  tRPC initialization, context, procedures
      root.ts                  Combines all routers
      routers/                 One file per domain — health.ts, profile.ts, …
  trpc/
    react.tsx                  React-Query-backed hooks (use in components)
    query-client.ts            React Query config
  utils/
    trpcClient.ts              `getTrpcClient()` singleton (use in controllers)
    UnreachableError.ts        For exhaustive switches
    preconditions.ts           Runtime assertions with TS narrowing
  lib/
    cookies.ts                 Cookie name constants
    utils.ts                   `cn()` helper for Tailwind class merging
  styles/
    globals.css                Tailwind import + CSS variables for theme
  env.js                       Zod-validated env vars
scripts/
  seed.ts                      `pnpm db:seed` — initial data
  deploy/                      Mac mini launchd plists + deploy.sh
```

### Where things live (the cheat sheet)

| What you want to do | Where it goes |
|---|---|
| Add a database table | Edit `src/server/db/schema.ts`, then `pnpm db:push` |
| Add an API endpoint | New procedure in a router under `src/server/api/routers/`, register in `src/server/api/root.ts` |
| Add a new page | (1) Create `src/<feature>/<Feature>View.tsx` and `<feature>Controller.ts`. (2) Create `src/pages/<route>.tsx` as a `dynamic` shim. |
| Read data in a component (with loading state) | `import { api } from "~/trpc/react"; const q = api.<router>.<proc>.useQuery();` |
| Read/write data in a controller | `getTrpcClient().<router>.<proc>.query(...)` or `.mutate(...)` |
| Add an env var | Add to `.env.example`, then to schema in `src/env.js` |
| Server-side cookie/session | API route in `src/pages/api/` |

### Two procedure types in tRPC

The starter ships two:
- `publicProcedure` — anyone can call. Use for read-only data or things
  that don't depend on a user.
- `userProcedure` — requires the profile cookie. Inside,
  `ctx.currentUser` is guaranteed non-null.

Add more (e.g. `adminProcedure`) by composing on top of `publicProcedure`
the same way `userProcedure` does in `src/server/api/trpc.ts`.

### Hooks vs controller — when to use which

You'll be using both `api.<x>.useQuery()` (React-Query hooks) and
`getTrpcClient().<x>.query()` (controller singleton) for the same
endpoints. Pick based on where the call lives:

| Where | Use | Why |
|---|---|---|
| Inside a component, just to display data | `useQuery` hook | Loading state, caching, refetching for free |
| Inside a MobX controller | `getTrpcClient()` | Plain async/await; controller owns the loading state |
| Imperative side effect (button click that doesn't need to render the result) | `getTrpcClient()` | Hooks force render integration; the singleton doesn't |

---

## Local Mac mini deployment

Two launchd jobs in `scripts/deploy/`:

1. **`<app>.server.plist`** — runs `pnpm start` on port 3000.
   `KeepAlive=true` restarts it if it crashes.
2. **`<app>.deploy.plist`** — runs `deploy.sh` every 120 seconds.
   `deploy.sh` does `git fetch`; if there are new commits it pulls,
   re-runs `pnpm install` (only if `pnpm-lock.yaml` changed), re-runs
   `db:push` (only if `schema.ts` changed), builds, and kicks the
   server job.

Net effect: **push to GitHub → app updates within ~2 min**. No Vercel,
no Docker, no cloud DB. Just a Mac at home.

The starter ships both plists with placeholder paths. Run
`scripts/deploy/install.sh` on the Mac mini once and it wires up.

For phone access on the same wifi: `http://mac-mini.local:3000` (mDNS
should "just work"), or use the Mac mini's local IP (`ipconfig getifaddr en0`).

If you want the app reachable from outside your home wifi, see
[`WEB-DEPLOYMENT.md`](./WEB-DEPLOYMENT.md).

---

## Useful commands

```bash
pnpm dev              # Dev server with Turbopack at http://localhost:3000
pnpm build            # Production build
pnpm start            # Run the production build
pnpm typecheck        # tsc --noEmit (no JS output, just type errors)
pnpm db:push          # Apply schema.ts to db.sqlite (dev — no migrations)
pnpm db:generate      # Generate a migration file from schema changes (prod)
pnpm db:migrate       # Apply pending migrations
pnpm db:seed          # Run scripts/seed.ts to populate the DB
pnpm db:studio        # Drizzle Studio — browse the DB in a web UI
```

The starter intentionally ships without ESLint or Prettier configs.
Add them when you actually want them.
