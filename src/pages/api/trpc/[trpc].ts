import { createNextApiHandler } from "@trpc/server/adapters/next";

import { env } from "~/env";
import { appRouter } from "~/server/api/root";
import { createTRPCContext } from "~/server/api/trpc";

export default createNextApiHandler({
  router: appRouter,
  createContext: ({ req }) =>
    createTRPCContext({ headers: new Headers(req.headers as HeadersInit) }),
  onError:
    env.NODE_ENV === "development"
      ? ({ path, error }) => {
          console.error(
            `tRPC failed on ${path ?? "<no-path>"}: ${error.message}`,
          );
        }
      : undefined,
});
