import { type NextApiRequest, type NextApiResponse } from "next";

import { CURRENT_USER_COOKIE } from "~/lib/cookies";

/**
 * POST handler for the profile picker form. Sets the current-user cookie
 * and redirects to the home page. Plain HTML form submission — no JS
 * needed on the client.
 */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.status(405).end();
    return;
  }

  const userId = Number(req.body?.userId);
  if (!Number.isFinite(userId)) {
    res.status(400).send("Invalid userId");
    return;
  }

  const oneYear = 60 * 60 * 24 * 365;
  res.setHeader(
    "Set-Cookie",
    `${CURRENT_USER_COOKIE}=${userId}; Path=/; Max-Age=${oneYear}; SameSite=Lax`,
  );
  res.redirect(303, "/");
}
