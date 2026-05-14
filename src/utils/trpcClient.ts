import { createTRPCClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";

import { type AppRouter } from "~/server/api/root";

/**
 * Singleton tRPC client for use inside MobX controllers (and any other
 * non-React code that needs to call the API). Components should use the
 * hooks from `~/trpc/react` instead — they get loading states and caching
 * for free via React Query.
 */
let trpcClient: ReturnType<typeof createTRPCClient<AppRouter>> | undefined;

export function getTrpcClient() {
  if (typeof window === "undefined") {
    throw new Error("getTrpcClient should only be used client side");
  }

  trpcClient ??= createTRPCClient<AppRouter>({
    links: [
      httpBatchLink({
        url: "/api/trpc",
        transformer: superjson,
      }),
    ],
  });

  return trpcClient;
}
