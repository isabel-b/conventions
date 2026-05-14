import Link from "next/link";

import { type users } from "~/server/db/schema";

const NAV = [
  { href: "/", label: "Home" },
  // Add more routes here as you build them out.
] as const;

export function AppShell({
  user,
  children,
}: {
  user: typeof users.$inferSelect;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3 lg:px-8">
          <Link href="/" className="text-lg font-medium tracking-tight">
            Isabel Starter
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                {label}
              </Link>
            ))}
          </nav>

          <Link
            href="/profile"
            aria-label={`Signed in as ${user.name}. Switch profile.`}
            className="flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm transition-colors hover:bg-accent"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
              {user.name[0]}
            </span>
            <span className="hidden sm:inline">{user.name}</span>
          </Link>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}
