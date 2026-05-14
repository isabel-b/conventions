import { observer } from "mobx-react-lite";

import { AppShell } from "~/components/AppShell";
import { api } from "~/trpc/react";
import { getHomeController } from "./homeController";

export const HomeView = observer(() => {
  const user = api.profile.current.useQuery();
  const ping = api.health.ping.useQuery();
  const controller = getHomeController();

  if (!user.data) return null;

  return (
    <AppShell user={user.data}>
      <div className="mx-auto max-w-3xl px-4 py-12 lg:px-8">
        <h1 className="text-4xl font-medium tracking-tight">
          Hello, {user.data.name}.
        </h1>
        <p className="mt-2 text-muted-foreground">
          This is the placeholder home page. The real component lives in{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 text-sm">
            src/home/HomeView.tsx
          </code>
          .
        </p>

        <div className="mt-10 rounded-lg border bg-card p-5">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            tRPC ping (via React hook)
          </p>
          <p className="mt-1 font-mono text-sm">
            {ping.data
              ? `ok: ${String(ping.data.ok)} · timestamp: ${ping.data.timestamp}`
              : "loading…"}
          </p>
        </div>

        <div className="mt-6 rounded-lg border bg-card p-5">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            MobX controller demo
          </p>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="text-3xl font-medium tabular-nums">
              {controller.count}
            </span>
            <span className="text-sm text-muted-foreground">
              (doubled: {controller.doubled})
            </span>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => controller.increment()}
              className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:opacity-90"
            >
              Increment
            </button>
            <button
              type="button"
              onClick={() => controller.reset()}
              className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
            >
              Reset
            </button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Defined in <code>src/home/homeController.ts</code>. Components
            wrapped in <code>observer()</code> re-render automatically when
            an <code>@observable</code> changes.
          </p>
        </div>
      </div>
    </AppShell>
  );
});
