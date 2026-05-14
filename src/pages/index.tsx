import { type GetServerSideProps } from "next";
import dynamic from "next/dynamic";

import { CURRENT_USER_COOKIE } from "~/lib/cookies";

/**
 * Page-as-shim pattern: no SSR, no React rendering on the server. The
 * real component lives in `~/home/HomeView` and is loaded client-side.
 *
 * `getServerSideProps` is used only for the cheap cookie-existence check
 * — no data fetching, no rendering. This keeps the redirect instant
 * without needing client-side JS to mount first.
 */
export const getServerSideProps: GetServerSideProps = async ({ req }) => {
  if (!req.cookies[CURRENT_USER_COOKIE]) {
    return { redirect: { destination: "/profile", permanent: false } };
  }
  return { props: {} };
};

const HomeView = dynamic(
  () => import("~/home/HomeView").then((m) => ({ default: m.HomeView })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen items-center justify-center text-muted-foreground">
        Loading…
      </div>
    ),
  },
);

export default function HomePage() {
  return <HomeView />;
}
