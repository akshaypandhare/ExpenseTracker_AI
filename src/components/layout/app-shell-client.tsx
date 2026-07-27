"use client";

import { SessionProvider } from "next-auth/react";
import { AppShell } from "@/components/layout/app-shell";

export function AppShellClient({
  children,
  userName,
}: {
  children: React.ReactNode;
  userName?: string | null;
}) {
  return (
    <SessionProvider>
      <AppShell userName={userName}>{children}</AppShell>
    </SessionProvider>
  );
}
