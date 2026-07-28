import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Sans, Manrope } from "next/font/google";
import { auth } from "@/auth";
import { AppShellClient } from "@/components/layout/app-shell-client";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const body = Manrope({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const money = IBM_Plex_Sans({
  variable: "--font-money",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "SpendSense — Expense Tracker",
  description:
    "Personal expense tracker for batch logging and spending pattern insights.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let userName: string | null | undefined = null;
  let userEmail: string | null | undefined = null;
  try {
    const session = await auth();
    userName = session?.user?.name;
    userEmail = session?.user?.email;
  } catch {
    // Avoid a blank Vercel error page if AUTH_SECRET / session setup is wrong.
    userName = null;
    userEmail = null;
  }

  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${money.variable} h-full`}
    >
      <body className="min-h-full antialiased">
        <AppShellClient userName={userName} userEmail={userEmail}>
          {children}
        </AppShellClient>
      </body>
    </html>
  );
}
