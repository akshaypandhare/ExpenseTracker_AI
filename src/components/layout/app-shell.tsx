"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Handshake,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Receipt,
  Tags,
  Wallet,
  X,
} from "lucide-react";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";

const navLinks = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/expenses", label: "Expenses", icon: Receipt },
  { href: "/budgets", label: "Budgets", icon: Wallet },
  { href: "/categories", label: "Categories", icon: Tags },
];

const duesLink = { href: "/dues", label: "Dues", icon: Handshake };

function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({
  children,
  userName,
  userEmail,
}: {
  children: React.ReactNode;
  userName?: string | null;
  userEmail?: string | null;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const quickAddActive = isActivePath(pathname, "/add");
  const profileActive = isActivePath(pathname, "/profile");
  const duesActive = isActivePath(pathname, duesLink.href);
  const DuesIcon = duesLink.icon;
  const closeMobile = () => setMobileOpen(false);

  const initials = (userName ?? "U")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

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

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-1 pb-5">
        <Link href="/" className="block" prefetch onClick={closeMobile}>
          <p className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--foreground)]">
            SpendSense
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Track spends. Spot patterns.
          </p>
        </Link>
      </div>

      <Link
        href="/add"
        prefetch
        onClick={closeMobile}
        className={cn(
          "mb-4 inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition",
          quickAddActive
            ? "bg-[var(--accent-strong)] text-white shadow-[var(--shadow)]"
            : "bg-[var(--accent)] text-white shadow-[var(--shadow)] hover:bg-[var(--accent-strong)]",
        )}
      >
        <PlusCircle className="h-4 w-4" />
        Quick Add
      </Link>

      <nav className="flex flex-1 flex-col gap-1">
        {navLinks.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              prefetch
              onClick={closeMobile}
              className={cn(
                "inline-flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition",
                active
                  ? "bg-[var(--accent-soft)] font-medium text-[var(--accent-strong)]"
                  : "text-[var(--foreground)] hover:bg-white/70",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </Link>
          );
        })}

        <div
          className="my-3 mx-3 h-px bg-[var(--panel-border)]"
          aria-hidden="true"
        />
        <Link
          href={duesLink.href}
          prefetch
          onClick={closeMobile}
          className={cn(
            "inline-flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition",
            duesActive
              ? "bg-[var(--accent-soft)] font-medium text-[var(--accent-strong)]"
              : "text-[var(--foreground)] hover:bg-white/70",
          )}
        >
          <DuesIcon className="h-4 w-4 shrink-0" />
          {duesLink.label}
        </Link>
      </nav>

      <div className="mt-4 border-t border-[var(--panel-border)] pt-4">
        <Link
          href="/profile"
          prefetch
          onClick={closeMobile}
          className={cn(
            "mb-2 flex items-center gap-3 rounded-2xl px-2.5 py-2.5 transition",
            profileActive
              ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/20"
              : "hover:bg-white/70",
          )}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-xs font-semibold text-white">
            {initials || "?"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-[var(--foreground)]">
              {userName || "Profile"}
            </span>
            <span className="block truncate text-xs text-[var(--muted)]">
              {userEmail || "Account settings"}
            </span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => void signOut({ callbackUrl: "/login" })}
          className="inline-flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-[var(--foreground)] transition hover:bg-white/70"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-[var(--panel-border)] bg-[var(--panel)]/90 px-4 py-6 backdrop-blur-sm lg:block">
        {sidebar}
      </aside>

      <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-[var(--panel-border)] bg-[var(--panel)]/90 px-4 py-3 backdrop-blur-sm lg:hidden">
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setMobileOpen(true)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/70 ring-1 ring-[var(--panel-border)]"
        >
          <Menu className="h-5 w-5" />
        </button>
        <p className="min-w-0 flex-1 truncate font-[family-name:var(--font-display)] text-xl tracking-tight">
          SpendSense
        </p>
        <Link
          href="/add"
          prefetch
          aria-label="Quick Add"
          className={cn(
            "inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-white shadow-[var(--shadow)]",
            quickAddActive
              ? "bg-[var(--accent-strong)]"
              : "bg-[var(--accent)]",
          )}
        >
          <PlusCircle className="h-4 w-4" />
          <span>Add</span>
        </Link>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-[#14201b]/35"
            onClick={closeMobile}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col bg-[var(--panel)] px-4 py-6 shadow-[var(--shadow)] backdrop-blur-sm">
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                aria-label="Close menu"
                onClick={closeMobile}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/70 ring-1 ring-[var(--panel-border)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="min-w-0 flex-1">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
