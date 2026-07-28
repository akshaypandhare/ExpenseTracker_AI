export default function Loading() {
  return (
    <div className="space-y-4 animate-pulse pt-2" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-48 rounded-2xl bg-white/70 ring-1 ring-[var(--panel-border)]" />
      <div className="h-40 rounded-3xl bg-white/70 ring-1 ring-[var(--panel-border)]" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-28 rounded-3xl bg-white/70 ring-1 ring-[var(--panel-border)]" />
        <div className="h-28 rounded-3xl bg-white/70 ring-1 ring-[var(--panel-border)]" />
        <div className="h-28 rounded-3xl bg-white/70 ring-1 ring-[var(--panel-border)]" />
        <div className="h-28 rounded-3xl bg-white/70 ring-1 ring-[var(--panel-border)]" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-64 rounded-3xl bg-white/70 ring-1 ring-[var(--panel-border)]" />
        <div className="h-64 rounded-3xl bg-white/70 ring-1 ring-[var(--panel-border)]" />
      </div>
    </div>
  );
}
