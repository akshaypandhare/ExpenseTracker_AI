import { cn } from "@/lib/utils";

export function Panel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-3xl bg-[var(--panel)] p-5 shadow-[var(--shadow)] ring-1 ring-[var(--panel-border)] backdrop-blur-sm sm:p-6",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function PanelTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-4">
      <h2 className="font-[family-name:var(--font-display)] text-xl tracking-tight">
        {title}
      </h2>
      {subtitle ? (
        <p className="mt-1 text-sm text-[var(--muted)]">{subtitle}</p>
      ) : null}
    </div>
  );
}
