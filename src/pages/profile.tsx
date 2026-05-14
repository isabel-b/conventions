import dynamic from "next/dynamic";

const ProfileView = dynamic(
  () => import("~/profile/ProfileView").then((m) => ({ default: m.ProfileView })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen items-center justify-center text-muted-foreground">
        Loading…
      </div>
    ),
  },
);

export default function ProfilePage() {
  return <ProfileView />;
}
