import { db } from "~/server/db";
import { users } from "~/server/db/schema";

const STARTER_USERS = ["Isabel", "Xavier"] as const;

async function main() {
  console.log("Seeding users…");
  for (const name of STARTER_USERS) {
    await db.insert(users).values({ name }).onConflictDoNothing();
  }

  const count = await db.$count(users);
  console.log(`Done. ${count} users in DB.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
