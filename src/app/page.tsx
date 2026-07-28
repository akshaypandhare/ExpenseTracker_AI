import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { getDashboardData } from "@/lib/domain/insights";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let data;
  let error: string | null = null;

  try {
    data = await getDashboardData({ preset: "this_month" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load dashboard";
    if (/prepared statement/i.test(message)) {
      error =
        "Database pooler misconfigured. On Vercel, DATABASE_URL must include ?pgbouncer=true&connection_limit=1 then redeploy.";
    } else if (/Unauthorized/i.test(message)) {
      error = "You are not signed in. Open /login and sign in again.";
    } else {
      error = message;
    }
  }

  if (error || !data) {
    return (
      <div className="rounded-3xl bg-white/80 p-6 ring-1 ring-[var(--panel-border)]">
        <h1 className="font-[family-name:var(--font-display)] text-2xl">
          Dashboard not ready
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">{error}</p>
        <p className="mt-4 text-sm text-[var(--muted)]">
          Production checklist: Vercel env must have DATABASE_URL (with
          pgbouncer=true), DIRECT_URL, AUTH_SECRET, and AUTH_URL — then
          Redeploy.
        </p>
      </div>
    );
  }

  return <DashboardClient initialData={data} />;
}
