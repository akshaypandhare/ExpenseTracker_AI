"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  loginAction,
  registerAction,
  type AuthFormState,
} from "@/app/actions/auth";
import { Button, FieldLabel, TextField } from "@/components/ui/fields";
import { Panel, PanelTitle } from "@/components/ui/panel";

const initialState: AuthFormState = {};

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, action, pending] = useActionState(loginAction, initialState);

  return (
    <Panel className="mx-auto w-full max-w-md">
      <PanelTitle
        title="Sign in"
        subtitle="Use your email and password to open SpendSense."
      />
      <form action={action} className="space-y-4">
        <input type="hidden" name="callbackUrl" value={callbackUrl || "/"} />
        <div>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <TextField
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
          />
          {state.errors?.email?.[0] ? (
            <p className="mt-1 text-xs text-[var(--danger)]">{state.errors.email[0]}</p>
          ) : null}
        </div>
        <div>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <TextField
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
          />
          {state.errors?.password?.[0] ? (
            <p className="mt-1 text-xs text-[var(--danger)]">
              {state.errors.password[0]}
            </p>
          ) : null}
        </div>
        {state.message ? (
          <p className="text-sm text-[var(--danger)]">{state.message}</p>
        ) : null}
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-4 text-sm text-[var(--muted)]">
        No account yet?{" "}
        <Link href="/register" className="text-[var(--accent-strong)] underline">
          Create one
        </Link>
      </p>
    </Panel>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, initialState);

  return (
    <Panel className="mx-auto w-full max-w-md">
      <PanelTitle
        title="Create account"
        subtitle="Email + password for now. Google/OAuth can be added later."
      />
      <form action={action} className="space-y-4">
        <div>
          <FieldLabel htmlFor="name">Name</FieldLabel>
          <TextField
            id="name"
            name="name"
            required
            placeholder="Akshay"
            autoComplete="name"
          />
          {state.errors?.name?.[0] ? (
            <p className="mt-1 text-xs text-[var(--danger)]">{state.errors.name[0]}</p>
          ) : null}
        </div>
        <div>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <TextField
            id="email"
            name="email"
            type="email"
            required
            placeholder="you@example.com"
            autoComplete="email"
          />
          {state.errors?.email?.[0] ? (
            <p className="mt-1 text-xs text-[var(--danger)]">{state.errors.email[0]}</p>
          ) : null}
        </div>
        <div>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <TextField
            id="password"
            name="password"
            type="password"
            required
            placeholder="At least 8 chars, letter + number"
            autoComplete="new-password"
          />
          {state.errors?.password?.[0] ? (
            <p className="mt-1 text-xs text-[var(--danger)]">
              {state.errors.password[0]}
            </p>
          ) : null}
        </div>
        {state.message ? (
          <p className="text-sm text-[var(--danger)]">{state.message}</p>
        ) : null}
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Creating…" : "Create account"}
        </Button>
      </form>
      <p className="mt-4 text-sm text-[var(--muted)]">
        Already have an account?{" "}
        <Link href="/login" className="text-[var(--accent-strong)] underline">
          Sign in
        </Link>
      </p>
    </Panel>
  );
}
