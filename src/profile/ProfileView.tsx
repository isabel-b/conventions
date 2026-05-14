import { api } from "~/trpc/react";

export const ProfileView = () => {
  const users = api.profile.list.useQuery();
  const current = api.profile.current.useQuery();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-12">
      <div className="flex w-full max-w-md flex-col items-center gap-10">
        <div className="flex flex-col items-center gap-2 text-center">
          <h1 className="text-4xl font-medium tracking-tight">
            Pick a profile
          </h1>
          <p className="text-sm text-muted-foreground">
            {current.data
              ? `Signed in as ${current.data.name}.`
              : "No passwords. Local wifi only."}
          </p>
        </div>

        <div className="flex w-full flex-col gap-3">
          {users.data?.map((u) => (
            <form
              key={u.id}
              action="/api/profile/set"
              method="POST"
              className="w-full"
            >
              <input type="hidden" name="userId" value={u.id} />
              <button
                type="submit"
                className="flex w-full items-center gap-4 rounded-lg border bg-card px-5 py-4 text-left transition-colors hover:bg-accent"
              >
                <span
                  aria-hidden
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-2xl font-medium text-primary-foreground"
                >
                  {u.name[0]}
                </span>
                <span className="text-xl">{u.name}</span>
                <span className="ml-auto text-muted-foreground">→</span>
              </button>
            </form>
          ))}
        </div>
      </div>
    </main>
  );
};
