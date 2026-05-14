import { initTRPC, TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import superjson from "superjson";
import { ZodError } from "zod";

import { CURRENT_USER_COOKIE } from "~/lib/cookies";
import { db } from "~/server/db";
import { users } from "~/server/db/schema";

function parseCookieHeader(header: string | null): Record<string, string> {
  if (!header) return {};
  return Object.fromEntries(
    header
      .split(";")
      .map((s) => {
        const trimmed = s.trim();
        const eq = trimmed.indexOf("=");
        if (eq === -1) return [trimmed, ""] as const;
        return [trimmed.slice(0, eq), trimmed.slice(eq + 1)] as const;
      })
      .filter(([k]) => k.length > 0),
  );
}

export const createTRPCContext = async (opts: { headers: Headers }) => {
  const cookieMap = parseCookieHeader(opts.headers.get("cookie"));
  const raw = cookieMap[CURRENT_USER_COOKIE];
  const currentUserId = raw ? Number.parseInt(raw, 10) : null;

  let currentUser: typeof users.$inferSelect | null = null;
  if (currentUserId && Number.isFinite(currentUserId)) {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.id, currentUserId))
      .limit(1);
    currentUser = rows[0] ?? null;
  }

  return {
    db,
    currentUser,
    ...opts,
  };
};

const t = initTRPC.context<typeof createTRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const createCallerFactory = t.createCallerFactory;
export const createTRPCRouter = t.router;

export const publicProcedure = t.procedure;

/**
 * Procedure that requires a profile cookie. Inside, ctx.currentUser is
 * guaranteed non-null.
 */
export const userProcedure = publicProcedure.use(async ({ ctx, next }) => {
  if (!ctx.currentUser) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "No profile selected",
    });
  }
  return next({
    ctx: {
      ...ctx,
      currentUser: ctx.currentUser,
    },
  });
});
