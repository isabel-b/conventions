import { type NextApiRequest, type NextApiResponse } from "next";

import { CURRENT_USER_COOKIE } from "~/lib/cookies";

/** POST handler that clears the current-user cookie and redirects to /profile. */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.status(405).end();
    return;
  }

  res.setHeader(
    "Set-Cookie",
    `${CURRENT_USER_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`,
  );
  res.redirect(303, "/profile");
}
