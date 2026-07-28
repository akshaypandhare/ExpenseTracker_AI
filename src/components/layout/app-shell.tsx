"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Receipt,
  Tags,
  Wallet,
} from "lucide-react";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/expenses", label: "Expenses", icon: Receipt },
  { href: "/add", label: "Quick Add", icon: PlusCircle },
  { href: "/budgets", label: "Budgets", icon: Wallet },
  { href: "/categories", label: "Categories", icon: Tags },
];

export function AppShell({
  children,
  userName,
}: {
  children: React.ReactNode;
  userName?: string | null;
}) {
  const pathname = usePathname();
  const isAuthPage = pathname === "/login" || pathname === "/register";

  if (isAuthPage) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 pb-10 pt-10 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <p className="font-[family-name:var(--font-display)] text-3xl tracking-tight">
            SpendSense
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Your personal expense tracker
          </p>
        </div>
        <main className="flex-1">{children}</main>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 pb-10 pt-6 sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-[family-name:var(--font-display)] text-3xl tracking-tight text-[var(--foreground)] sm:text-4xl">
            SpendSense
          </p>
          <p className="mt-1 max-w-xl text-sm text-[var(--muted)] sm:text-base">
            Log the week’s spends fast. See where the money actually went.
            {userName ? ` · ${userName}` : ""}
          </p>
        </div>
        <nav className="flex flex-wrap gap-2">
          {links.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/"
                ? pathname === "/"
                : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                prefetch
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm transition",
                  active
                    ? "bg-[var(--accent)] text-white shadow-[var(--shadow)]"
                    : "bg-white/70 text-[var(--foreground)] ring-1 ring-[var(--panel-border)] hover:bg-white",
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => void signOut({ callbackUrl: "/login" })}
            className="inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-2 text-sm ring-1 ring-[var(--panel-border)] transition hover:bg-white"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
