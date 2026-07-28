"use client";

import { useActionState, useEffect } from "react";
import { useSession } from "next-auth/react";
import {
  changePasswordAction,
  updateProfileAction,
  type PasswordFormState,
  type ProfileFormState,
} from "@/app/actions/profile";
import { Button, FieldLabel, FieldSelect, TextField } from "@/components/ui/fields";
import { Panel, PanelTitle } from "@/components/ui/panel";

const profileInitial: ProfileFormState = {};
const passwordInitial: PasswordFormState = {};

type ProfileUser = {
  name: string;
  email: string;
  defaultCurrency: string;
  createdAt: string;
};

export function ProfileClient({ user }: { user: ProfileUser }) {
  const { update } = useSession();
  const [profileState, profileAction, profilePending] = useActionState(
    updateProfileAction,
    profileInitial,
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    changePasswordAction,
    passwordInitial,
  );

  useEffect(() => {
    if (!profileState.ok || !profileState.name) return;
    void update({ name: profileState.name });
  }, [profileState.ok, profileState.name, update]);

  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent)] text-lg font-semibold text-white">
          {initials || "?"}
        </div>
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl tracking-tight">
            Profile
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Manage your account details and password.
          </p>
        </div>
      </div>

      <Panel>
        <PanelTitle title="Account" subtitle="Basic details for your SpendSense login." />
        <form id="profile-form" action={profileAction} className="space-y-4">
          <div>
            <FieldLabel htmlFor="name">Name</FieldLabel>
            <TextField
              id="name"
              name="name"
              defaultValue={user.name}
              required
              autoComplete="name"
            />
            {profileState.errors?.name?.[0] ? (
              <p className="mt-1 text-xs text-[var(--danger)]">
                {profileState.errors.name[0]}
              </p>
            ) : null}
          </div>

          <div>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <TextField
              id="email"
              name="email"
              type="email"
              value={user.email}
              readOnly
              disabled
              className="opacity-80"
            />
            <p className="mt-1 text-xs text-[var(--muted)]">
              Email can’t be changed yet.
            </p>
          </div>

          <div>
            <FieldLabel htmlFor="defaultCurrency">Default currency</FieldLabel>
            <FieldSelect
              id="defaultCurrency"
              name="defaultCurrency"
              defaultValue={user.defaultCurrency}
            >
              <option value="INR">INR — Indian Rupee</option>
              <option value="USD">USD — US Dollar</option>
              <option value="EUR">EUR — Euro</option>
            </FieldSelect>
            {profileState.errors?.defaultCurrency?.[0] ? (
              <p className="mt-1 text-xs text-[var(--danger)]">
                {profileState.errors.defaultCurrency[0]}
              </p>
            ) : null}
          </div>

          <p className="text-xs text-[var(--muted)]">
            Member since{" "}
            {new Date(user.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "Asia/Kolkata",
            })}
          </p>

          {profileState.message ? (
            <p
              className={
                profileState.ok
                  ? "text-sm text-[var(--accent-strong)]"
                  : "text-sm text-[var(--danger)]"
              }
            >
              {profileState.message}
            </p>
          ) : null}

          <Button type="submit" disabled={profilePending}>
            {profilePending ? "Saving…" : "Save profile"}
          </Button>
        </form>
      </Panel>

      <Panel>
        <PanelTitle
          title="Change password"
          subtitle="Use at least 8 characters with a letter and a number."
        />
        <form action={passwordAction} className="space-y-4">
          <div>
            <FieldLabel htmlFor="currentPassword">Current password</FieldLabel>
            <TextField
              id="currentPassword"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
            {passwordState.errors?.currentPassword?.[0] ? (
              <p className="mt-1 text-xs text-[var(--danger)]">
                {passwordState.errors.currentPassword[0]}
              </p>
            ) : null}
          </div>
          <div>
            <FieldLabel htmlFor="newPassword">New password</FieldLabel>
            <TextField
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              required
            />
            {passwordState.errors?.newPassword?.[0] ? (
              <p className="mt-1 text-xs text-[var(--danger)]">
                {passwordState.errors.newPassword[0]}
              </p>
            ) : null}
          </div>
          <div>
            <FieldLabel htmlFor="confirmPassword">Confirm new password</FieldLabel>
            <TextField
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
            />
            {passwordState.errors?.confirmPassword?.[0] ? (
              <p className="mt-1 text-xs text-[var(--danger)]">
                {passwordState.errors.confirmPassword[0]}
              </p>
            ) : null}
          </div>

          {passwordState.message ? (
            <p
              className={
                passwordState.ok
                  ? "text-sm text-[var(--accent-strong)]"
                  : "text-sm text-[var(--danger)]"
              }
            >
              {passwordState.message}
            </p>
          ) : null}

          <Button type="submit" variant="secondary" disabled={passwordPending}>
            {passwordPending ? "Updating…" : "Update password"}
          </Button>
        </form>
      </Panel>
    </div>
  );
}
