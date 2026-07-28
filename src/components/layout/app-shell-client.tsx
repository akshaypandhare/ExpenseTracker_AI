"use client";

import { SessionProvider } from "next-auth/react";
import { AppShell } from "@/components/layout/app-shell";

export function AppShellClient({
  children,
  userName,
  userEmail,
}: {
  children: React.ReactNode;
  userName?: string | null;
  userEmail?: string | null;
}) {
  return (
    <SessionProvider refetchInterval={0} refetchOnWindowFocus={false}>
      <AppShell userName={userName} userEmail={userEmail}>
        {children}
      </AppShell>
    </SessionProvider>
  );
}
