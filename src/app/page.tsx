import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { getDashboardData } from "@/lib/domain/insights";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let data;
  let error: string | null = null;

  try {
    data = await getDashboardData({ preset: "this_month" });
  } catch (err) {
    error = err instanceof Error ? err.message : "Failed to load dashboard";
  }

  if (error || !data) {
    return (
      <div className="rounded-3xl bg-white/80 p-6 ring-1 ring-[var(--panel-border)]">
        <h1 className="font-[family-name:var(--font-display)] text-2xl">
          Dashboard not ready
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">{error}</p>
        <p className="mt-4 text-sm text-[var(--muted)]">
          Make sure Postgres is running and the database is seeded:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-2xl bg-[#14201b] p-4 text-xs text-[#d8f3ef]">
{`docker compose up -d
npm run db:migrate
npm run db:seed`}
        </pre>
      </div>
    );
  }

  return <DashboardClient initialData={data} />;
}
