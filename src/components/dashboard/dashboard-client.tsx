"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronDown, ChevronRight, LoaderCircle, Sparkles } from "lucide-react";
import { Button, FieldLabel, TextField } from "@/components/ui/fields";
import { Panel, PanelTitle } from "@/components/ui/panel";
import type { DashboardData } from "@/lib/domain/insights";
import { formatCompactINR, formatINR } from "@/lib/utils";
import { cn } from "@/lib/utils";

const FALLBACK_COLORS = [
  "#0F766E",
  "#1D4ED8",
  "#B45309",
  "#BE123C",
  "#475569",
  "#0E7490",
  "#C2410C",
  "#7C3AED",
];

const DAY_LABELS: Record<string, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

const PRESETS: { id: DashboardData["window"]["preset"]; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "this_week", label: "This week" },
  { id: "last_week", label: "Last week" },
  { id: "this_month", label: "This month" },
  { id: "last_month", label: "Last month" },
  { id: "last_7_days", label: "Last 7 days" },
  { id: "last_30_days", label: "Last 30 days" },
  { id: "custom", label: "Custom" },
];

export function DashboardClient({ initialData }: { initialData: DashboardData }) {
  const [data, setData] = useState(initialData);
  const [preset, setPreset] = useState(initialData.window.preset);
  const [customFrom, setCustomFrom] = useState(initialData.window.from);
  const [customTo, setCustomTo] = useState(initialData.window.to);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [narrative, setNarrative] = useState<string | null>(null);
  const [narrativeLoading, setNarrativeLoading] = useState(false);
  const [narrativeError, setNarrativeError] = useState<string | null>(null);

  async function loadDashboard(
    nextPreset: DashboardData["window"]["preset"],
    from = customFrom,
    to = customTo,
  ) {
    setLoading(true);
    setError(null);
    setNarrative(null);

    const params = new URLSearchParams({ preset: nextPreset });
    if (nextPreset === "custom") {
      params.set("from", from);
      params.set("to", to);
    }

    const res = await fetch(`/api/insights/dashboard?${params.toString()}`);
    const json = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(json.error ?? "Failed to load dashboard");
      return;
    }

    setData(json);
    setPreset(json.window.preset);
    setCustomFrom(json.window.from);
    setCustomTo(json.window.to);
  }

  async function loadNarrative() {
    setNarrativeLoading(true);
    setNarrativeError(null);
    const res = await fetch("/api/ai/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preset: data.window.preset,
        from: data.window.from,
        to: data.window.to,
      }),
    });
    const json = await res.json();
    setNarrativeLoading(false);
    if (!res.ok) {
      setNarrativeError(json.error ?? "Could not generate AI summary");
      return;
    }
    setNarrative(json.narrative);
  }

  const { overview } = data;

  return (
    <div className="space-y-6">
      <Panel>
        <PanelTitle
          title="Time window"
          subtitle="All metrics and the AI summary follow this selection."
        />
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setPreset(item.id);
                if (item.id !== "custom") {
                  void loadDashboard(item.id);
                }
              }}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm transition",
                preset === item.id
                  ? "bg-[var(--accent)] text-white"
                  : "bg-white/70 ring-1 ring-[var(--panel-border)] hover:bg-white",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {preset === "custom" ? (
          <form
            className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              void loadDashboard("custom", customFrom, customTo);
            }}
          >
            <div>
              <FieldLabel htmlFor="from">From</FieldLabel>
              <TextField
                id="from"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                required
              />
            </div>
            <div>
              <FieldLabel htmlFor="to">To</FieldLabel>
              <TextField
                id="to"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                required
              />
            </div>
            <div className="flex items-end">
              <Button type="submit">Apply</Button>
            </div>
          </form>
        ) : null}

        <p className="mt-3 text-sm text-[var(--muted)]">
          Showing{" "}
          <span className="font-medium text-[var(--foreground)]">
            {data.window.label}
          </span>
          {" · "}
          {data.window.from} to {data.window.to}
          {loading ? " · refreshing…" : ""}
        </p>
        {error ? <p className="mt-2 text-sm text-[var(--danger)]">{error}</p> : null}
      </Panel>

      <section className="overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#0b5f59_0%,#0f766e_42%,#134e4a_100%)] p-5 text-white shadow-[var(--shadow)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm/none tracking-wide text-teal-100/90">
              Total spend · {data.window.label}
            </p>
            <p className="money mt-3 text-4xl font-semibold tracking-tight !text-white sm:text-5xl">
              {formatINR(overview.total)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 px-3 py-2 text-right text-xs text-teal-50 ring-1 ring-white/15">
            <p>{overview.dayCount} day{overview.dayCount === 1 ? "" : "s"}</p>
            <p className="mt-0.5 opacity-80">
              {overview.expenseCount} expense
              {overview.expenseCount === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <HeroStat
            label="Per day"
            value={formatINR(overview.avgPerDay)}
            hint="Average across the window"
          />
          <HeroStat
            label="Per expense"
            value={formatINR(overview.avgPerExpense)}
            hint="Typical ticket size"
          />
          <HeroStat
            label="Entries"
            value={String(overview.expenseCount)}
            hint="Logged in this window"
          />
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <HighlightCard
          eyebrow="Top category"
          title={overview.topCategory?.name ?? "—"}
          value={
            overview.topCategory ? formatINR(overview.topCategory.amount) : "—"
          }
          detail={
            overview.topCategory
              ? `${overview.topCategory.percent}% of total spend`
              : "Add expenses to see a leader"
          }
          accent={overview.topCategory?.color ?? "#0F766E"}
          meter={overview.topCategory?.percent ?? 0}
        />
        <HighlightCard
          eyebrow="Biggest hit"
          title={
            data.largest
              ? formatINR(data.largest.amount)
              : "—"
          }
          value={data.largest?.categoryName ?? "No expenses yet"}
          detail={
            data.largest
              ? [data.largest.notes, data.largest.expenseDate]
                  .filter(Boolean)
                  .join(" · ") || data.largest.paymentModeName
              : "Your largest single expense will show here"
          }
          accent="#B45309"
          invertValue
        />
        <HighlightCard
          eyebrow="Busiest day"
          title={
            overview.busiestDay
              ? (DAY_LABELS[overview.busiestDay.day] ?? overview.busiestDay.day)
              : "—"
          }
          value={
            overview.busiestDay
              ? formatINR(overview.busiestDay.amount)
              : "—"
          }
          detail="Highest spend day in this window"
          accent="#1D4ED8"
        />
        <HighlightCard
          eyebrow="Paid mostly with"
          title={overview.primaryPayment?.name ?? "—"}
          value={
            overview.primaryPayment
              ? `${overview.primaryPayment.percent}%`
              : "—"
          }
          detail={
            overview.primaryPayment
              ? `${formatINR(overview.primaryPayment.amount)} via ${overview.primaryPayment.name}`
              : "Payment mix appears after you log spends"
          }
          accent="#0E7490"
          meter={overview.primaryPayment?.percent ?? 0}
        />
      </div>

      <Panel>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <PanelTitle
            title="AI summary"
            subtitle={`Short narrative for ${data.window.label}.`}
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => void loadNarrative()}
            disabled={narrativeLoading}
          >
            {narrativeLoading ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Generating…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {narrative ? "Regenerate" : "Generate summary"}
              </>
            )}
          </Button>
        </div>
        {narrative ? (
          <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--foreground)]">
            {narrative}
          </p>
        ) : (
          <p className="text-sm text-[var(--muted)]">
            Generate a 3–4 line Gemini summary for this window when you want it.
          </p>
        )}
        {narrativeError ? (
          <p className="mt-2 text-sm text-[var(--danger)]">{narrativeError}</p>
        ) : null}
      </Panel>

      {data.insights.length > 0 ? (
        <Panel>
          <PanelTitle
            title="Quick insights"
            subtitle="Computed from this window (no AI needed)."
          />
          <div className="grid gap-3 md:grid-cols-2">
            {data.insights.map((insight) => (
              <div
                key={insight.id}
                className="rounded-2xl bg-[var(--accent-soft)]/70 px-4 py-3 ring-1 ring-[var(--panel-border)]"
              >
                <p className="text-sm font-medium">{insight.title}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">{insight.body}</p>
              </div>
            ))}
          </div>
        </Panel>
      ) : null}

      {data.budgets.length > 0 ? (
        <Panel>
          <PanelTitle
            title="Budget pace"
            subtitle="Spend in this window against your monthly category budgets."
          />
          <div className="space-y-3">
            {data.budgets.map((budget) => (
              <div
                key={budget.id}
                className="rounded-2xl bg-white/65 p-3.5 ring-1 ring-[var(--panel-border)]"
              >
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: budget.categoryColor ?? "#0F766E",
                      }}
                    />
                    <p className="text-sm font-medium">{budget.categoryName}</p>
                  </div>
                  <p className="money text-sm font-medium">
                    {formatINR(budget.spent)} / {formatINR(budget.amount)}
                  </p>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--accent-soft)]">
                  <div
                    className={
                      budget.status === "over"
                        ? "h-full bg-[var(--danger)]"
                        : budget.status === "warning"
                          ? "h-full bg-[#B45309]"
                          : "h-full bg-[var(--accent)]"
                    }
                    style={{ width: `${Math.min(100, budget.percentage)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-[var(--muted)]">
                  {budget.status === "over"
                    ? `Over by ${formatINR(Math.abs(budget.remaining))}`
                    : `${budget.percentage}% of budget used in this window`}
                </p>
              </div>
            ))}
          </div>
        </Panel>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <PanelTitle
            title="Category spend"
            subtitle="Parents first — expand for subcategories."
          />
          {data.categories.length === 0 ? (
            <EmptyChart />
          ) : (
            <>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.categories}
                      dataKey="amount"
                      nameKey="name"
                      innerRadius={50}
                      outerRadius={90}
                      paddingAngle={2}
                    >
                      {data.categories.map((entry, index) => (
                        <Cell
                          key={entry.id}
                          fill={
                            entry.color ??
                            FALLBACK_COLORS[index % FALLBACK_COLORS.length]
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatINR(Number(value ?? 0))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-2">
                {data.categories.map((item, index) => {
                  const open = expanded[item.id];
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-2 text-left text-sm hover:bg-white/60"
                        onClick={() =>
                          setExpanded((current) => ({
                            ...current,
                            [item.id]: !current[item.id],
                          }))
                        }
                      >
                        <span className="inline-flex items-center gap-2">
                          {item.children.length > 0 ? (
                            open ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )
                          ) : (
                            <span className="w-4" />
                          )}
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor:
                                item.color ??
                                FALLBACK_COLORS[index % FALLBACK_COLORS.length],
                            }}
                          />
                          {item.name}
                          <span className="text-xs text-[var(--muted)]">
                            {item.percent}%
                          </span>
                        </span>
                        <span className="money font-medium">
                          {formatINR(item.amount)}
                        </span>
                      </button>
                      {open && item.children.length > 0 ? (
                        <ul className="mb-1 ml-8 space-y-1">
                          {item.children.map((child) => (
                            <li
                              key={child.id}
                              className="flex items-center justify-between text-xs text-[var(--muted)]"
                            >
                              <span>
                                {child.name} · {child.percent}%
                              </span>
                              <span className="money">
                                {formatINR(child.amount)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Panel>

        <Panel>
          <PanelTitle
            title="Payment mix"
            subtitle={`How you paid in ${data.window.label.toLowerCase()}.`}
          />
          {data.paymentModeSplit.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.paymentModeSplit}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={56}
                    tickFormatter={(value) => formatCompactINR(Number(value))}
                  />
                  <Tooltip
                    formatter={(value) => formatINR(Number(value ?? 0))}
                  />
                  <Bar dataKey="amount" fill="#0F766E" radius={[10, 10, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <PanelTitle
            title="Day-of-week pattern"
            subtitle="Which days cost more in this window."
          />
          {data.dayOfWeek.every((d) => d.amount === 0) ? (
            <EmptyChart />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.dayOfWeek}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={56}
                    tickFormatter={(value) => formatCompactINR(Number(value))}
                  />
                  <Tooltip
                    formatter={(value) => formatINR(Number(value ?? 0))}
                  />
                  <Bar dataKey="amount" fill="#1D4ED8" radius={[10, 10, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel>
          <PanelTitle
            title="Month-over-month trend"
            subtitle="Last 6 months of total spend (context)."
          />
          {data.trend.every((point) => point.amount === 0) ? (
            <EmptyChart />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.trend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={56}
                    tickFormatter={(value) => formatCompactINR(Number(value))}
                  />
                  <Tooltip formatter={(value) => formatINR(Number(value ?? 0))} />
                  <Bar dataKey="amount" fill="#0E7490" radius={[10, 10, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function HeroStat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/12">
      <p className="text-xs uppercase tracking-[0.08em] text-teal-100/80">
        {label}
      </p>
      <p className="money mt-1.5 text-xl font-semibold !text-white sm:text-2xl">
        {value}
      </p>
      <p className="mt-1 text-xs text-teal-50/75">{hint}</p>
    </div>
  );
}

function HighlightCard({
  eyebrow,
  title,
  value,
  detail,
  accent,
  meter,
  invertValue = false,
}: {
  eyebrow: string;
  title: string;
  value: string;
  detail: string;
  accent: string;
  meter?: number;
  invertValue?: boolean;
}) {
  return (
    <Panel className="!p-4 sm:!p-5">
      <div className="mb-3 flex items-center gap-2">
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: accent }}
        />
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-[var(--muted)]">
          {eyebrow}
        </p>
      </div>
      {invertValue ? (
        <>
          <p className="money text-2xl font-semibold tracking-tight sm:text-3xl">
            {title}
          </p>
          <p className="mt-1 font-[family-name:var(--font-display)] text-lg tracking-tight">
            {value}
          </p>
        </>
      ) : (
        <>
          <p className="font-[family-name:var(--font-display)] text-xl tracking-tight sm:text-2xl">
            {title}
          </p>
          <p className="money mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {value}
          </p>
        </>
      )}
      <p className="mt-2 text-sm text-[var(--muted)]">{detail}</p>
      {typeof meter === "number" && meter > 0 ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--accent-soft)]">
          <div
            className="h-full rounded-full transition-[width]"
            style={{
              width: `${Math.min(100, meter)}%`,
              backgroundColor: accent,
            }}
          />
        </div>
      ) : null}
    </Panel>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-48 items-center justify-center rounded-2xl bg-white/50 text-sm text-[var(--muted)] ring-1 ring-[var(--panel-border)]">
      Add a few expenses to see this chart.
    </div>
  );
}
