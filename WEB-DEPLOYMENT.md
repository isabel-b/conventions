# Web deployment & complex apps

Companion to [`STARTER-CONVENTIONS.md`](./STARTER-CONVENTIONS.md). The
main doc covers the local-first SQLite + Mac mini case, which is the
simplest shape and what the starter is set up for. This doc covers what
changes when you need:

- The app reachable from outside your home wifi
- Real authentication (passwords, sessions, multi-user)
- A database that handles concurrent writes from many devices
- An LLM-powered feature (Anthropic API)

You don't need any of this for a household app. Reach for it only when
the requirements demand it.

---

## Hosting beyond the home wifi

Three options, in increasing order of complexity.

### 1. Cloudflare Tunnel (easiest)

Keep everything on the Mac mini. Install `cloudflared`, run a tunnel,
get a public URL like `https://my-app.trycloudflare.com` that proxies
to `http://localhost:3000`.

- **Pros**: Zero changes to the app. Free for personal use. Works
  immediately. The Mac mini stays the only host.
- **Cons**: If the Mac mini is off, the app is down. Public URL is
  randomly generated unless you bring your own domain.

```bash
brew install cloudflared
cloudflared tunnel --url http://localhost:3000
```

For a stable URL with your own domain, follow Cloudflare's "Named
Tunnel" docs — it's a few more steps but you get `app.yourdomain.com`
pointed at the Mac mini permanently.

### 2. Vercel + Neon (proper hosting)

Move the Next.js app to **Vercel** (free tier covers most personal
projects) and the database to **Neon** (Postgres, free tier).

What changes in this repo:
- **`drizzle.config.ts`**: change `dialect: "sqlite"` → `dialect: "postgresql"`
- **`src/server/db/index.ts`**: swap `@libsql/client` + `drizzle-orm/libsql`
  for `postgres` + `drizzle-orm/postgres-js`. Drizzle's docs have the
  exact import.
- **`schema.ts`**: change SQLite-specific types: `sqliteTable` →
  `pgTable`, `integer({ mode: "timestamp" })` → `timestamp()`, etc.
  Drizzle has good docs on the differences.
- **`.env`**: `DATABASE_URL` becomes a Postgres connection string from
  the Neon dashboard.
- **Vercel project**: connect the GitHub repo, add `DATABASE_URL` and
  `NODE_ENV` as project env vars, deploy. Auto-deploys on push to main.

The deploy scripts under `scripts/deploy/` become unnecessary — Vercel
replaces them.

### 3. Self-host on a VPS (most control)

Rent a small VM ($5-10/month from Hetzner, DigitalOcean, etc.), run
the app under systemd or pm2, point a domain at it. The same `deploy.sh`
pattern works — just on Linux instead of macOS, and replacing launchd
with systemd.

This is the "I want to own my own infrastructure" option. More setup
than the others; rarely worth it for a hobby app.

---

## Authentication

The starter's profile picker is **not authentication**. It's a
cookie-based "who are you using right now" picker that assumes anyone
on the local wifi is trusted. Fine for a household app. Catastrophic
for a public-facing one.

If you put the app on the open internet, you need real auth. The two
common shapes:

### NextAuth (auth.js)

The default for Next.js apps. Supports email/password, magic links,
OAuth (Google, GitHub, etc.), JWT or database sessions.

- Install: `pnpm add next-auth @auth/drizzle-adapter`
- Wire up: an API route at `src/pages/api/auth/[...nextauth].ts`
- Sessions live in cookies (JWT mode) or in the DB (database mode)
- Protect tRPC procedures by checking `ctx.session` — adapt the
  starter's `userProcedure` pattern: rename to `protectedProcedure`,
  check session instead of cookie.

NextAuth is the right choice for ~80% of cases. The docs are good
once you find the Pages Router examples (the App Router examples can
mislead).

### Clerk / Auth0 (managed)

Pay a SaaS to handle auth. Drop their `<SignIn />` component into a
page, get a `useUser()` hook everywhere. Faster setup, a per-user cost
above their free tier.

Worth it if auth complexity is keeping you from shipping. Probably not
worth it for a small personal project.

---

## Switching from SQLite to Postgres

When you outgrow SQLite (concurrent writes from many users, or you
moved off the Mac mini), the migration is mostly Drizzle config:

1. Set up a Postgres database (Neon's free tier is fine).
2. Update `drizzle.config.ts`:
   ```ts
   export default {
     schema: "./src/server/db/schema.ts",
     dialect: "postgresql",
     dbCredentials: { url: env.DATABASE_URL },
   } satisfies Config;
   ```
3. Update `src/server/db/index.ts`:
   ```ts
   import { drizzle } from "drizzle-orm/postgres-js";
   import postgres from "postgres";
   const client = postgres(env.DATABASE_URL);
   export const db = drizzle(client, { schema });
   ```
4. Update `schema.ts` imports: `sqliteTable` → `pgTable`, etc.
   Drizzle's "SQL Dialects" docs have a side-by-side comparison.
5. Replace `pnpm db:push` with proper migrations: `pnpm db:generate`
   to create migration files, `pnpm db:migrate` to apply. Don't use
   `db:push` against a production database — it can drop columns
   silently.

Your tRPC routers and React components don't change.

---

## LLM features (Anthropic SDK)

When an app needs an LLM — a chat, a "describe what you want" form,
photo recognition, structured extraction — the canonical shape is a
**tool-calling agent loop**.

### Install

```bash
pnpm add @anthropic-ai/sdk
```

Add `ANTHROPIC_API_KEY` to `.env` and to the schema in `src/env.js`:

```js
server: {
  // ...
  ANTHROPIC_API_KEY: z.string().optional(),
},
runtimeEnv: {
  // ...
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
},
```

### The pattern

Two files in `src/server/agent/`:

**`tools.ts`** — define your tools as `Anthropic.Tool[]` plus a
`runTool(name, input, ctx)` switch that executes them against your DB.
Each tool is something the LLM can call: search a table, save a
record, fetch external data.

**`runner.ts`** — the conversation loop:

```ts
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

for (let i = 0; i < 12; i++) {
  const response = await client.messages.create({
    model: "claude-opus-4-7",
    max_tokens: 16000,
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    tools: TOOLS,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium" },
    messages,
  });

  if (response.stop_reason === "end_turn") break;
  if (response.stop_reason !== "tool_use") break;

  // Execute each requested tool, feed the results back as a user message
  const toolResults = await Promise.all(
    response.content
      .filter((b) => b.type === "tool_use")
      .map(async (t) => ({
        type: "tool_result" as const,
        tool_use_id: t.id,
        content: (await runTool(t.name, t.input, ctx)).content,
      })),
  );
  messages.push({ role: "assistant", content: response.content });
  messages.push({ role: "user", content: toolResults });
}
```

### Settings worth knowing

- **Model**: default to `claude-opus-4-7` (the best). For cost-sensitive
  apps, `claude-sonnet-4-6` is much cheaper with most of the capability.
  `claude-haiku-4-5-20251001` for the cheapest tier.
- **`cache_control: ephemeral`** on the system prompt — reuses the
  prompt prefix between turns, big cost win when the same agent is
  called repeatedly.
- **`thinking: { type: "adaptive" }`** — lets the model decide when
  to think harder. `output_config.effort` (`"low" | "medium" | "high" |
  "xhigh"`) caps overall token spend.
- **Gate behind a flag**: in dev, if `ANTHROPIC_API_KEY` isn't set,
  show an empty-state message rather than crashing. Lets you scaffold
  agent features without an API key.

### Photo input

Anthropic's vision API takes images directly:

```ts
content: [
  { type: "image", source: { type: "base64", media_type: "image/jpeg", data: base64 } },
  { type: "text", text: userMessage },
];
```

For mobile camera capture, your file input needs `capture="environment"`
so iOS Safari opens the camera directly:

```html
<input type="file" accept="image/*" capture="environment" />
```

---

## When to escalate (a checklist)

You've outgrown the local-first / Mac mini shape when:

- [ ] You want the app reachable from outside your home wifi → **Cloudflare Tunnel** first, **Vercel + Neon** if you want proper hosting
- [ ] More than ~5 active users at once → Postgres
- [ ] You need real passwords, not "anyone on wifi is trusted" → **NextAuth**
- [ ] You're paying for an LLM by the call and need cost visibility → look at `claude-sonnet-4-6` or `claude-haiku-4-5` instead of Opus
- [ ] Your DB file is over a few hundred MB → Postgres (SQLite handles GBs but backup/inspection gets painful)

You don't need any of this until you do. The starter's defaults are
deliberately small.
