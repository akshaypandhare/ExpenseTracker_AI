import { redirect } from "next/navigation";
import { ProfileClient } from "@/components/profile/profile-client";
import { getCurrentUser } from "@/lib/auth/current-user";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  let user;
  try {
    user = await getCurrentUser();
  } catch {
    redirect("/login");
  }

  return (
    <ProfileClient
      user={{
        name: user.name,
        email: user.email,
        defaultCurrency: user.defaultCurrency,
        createdAt: user.createdAt.toISOString(),
      }}
    />
  );
}
