import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { users } from "~/server/db/schema";

export const profileRouter = createTRPCRouter({
  list: publicProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(users).orderBy(users.id);
  }),

  current: publicProcedure.query(({ ctx }) => ctx.currentUser),
});
