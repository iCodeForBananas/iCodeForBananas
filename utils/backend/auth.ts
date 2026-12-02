"use client";

// Browser sign-in and session calls against the Amplify backend's auth API.

import { backendConfigured } from "@/utils/backend/config";

export interface AppUser {
  id: string;
  email?: string | null;
}

export interface AuthFailure {
  message: string;
  code?: string;
  status?: number;
}

const NOT_CONFIGURED: AuthFailure = { message: "Sign-in is not configured for this site." };

/**
 * The backend SDK loads on first use rather than with the page. The header
 * asks for the session on every route, so a static import would put it in
 * every page's initial bundle.
 */
const backend = async () => {
  if (!backendConfigured) return null;
  const { createClient } = await import("@/utils/backend/client");
  return createClient();
};

const toUser = (u: { id: string; email?: string | null } | null | undefined): AppUser | null =>
  u ? { id: u.id, email: u.email ?? null } : null;

const toFailure = (e: { message: string; code?: string; status?: number } | null | undefined): AuthFailure | null =>
  e ? { message: e.message, code: e.code ?? undefined, status: e.status ?? undefined } : null;

/** The stored session's user. */
export async function getStoredUser(): Promise<AppUser | null> {
  const b = await backend();
  if (!b) return null;
  const { data } = await b.auth.getSession();
  return toUser(data?.session?.user);
}

/**
 * The user as the server sees it. `offline` means the server could not be
 * reached, so the caller should keep what it has.
 */
export async function confirmUser(): Promise<{ user: AppUser | null; offline: boolean }> {
  const b = await backend();
  if (!b) return { user: null, offline: false };
  const { data, error } = await b.auth.getSession();
  return { user: toUser(data?.session?.user), offline: error?.status === 0 };
}

/** Calls `listener` whenever the signed-in user may have changed. Returns an unsubscribe. */
export function onUserChange(listener: (user: AppUser | null) => void): () => void {
  let unsubscribe: (() => void) | null = null;
  let stopped = false;
  void backend().then((b) => {
    if (stopped || !b) return;
    unsubscribe = b.auth.$store.subscribe((state) => {
      if (state.isPending) return;
      listener(toUser(state.data?.user));
    });
  });
  return () => {
    stopped = true;
    unsubscribe?.();
  };
}

export async function signIn(email: string, password: string): Promise<{ error: AuthFailure | null }> {
  const b = await backend();
  if (!b) return { error: NOT_CONFIGURED };
  const { error } = await b.auth.signIn.email({ email, password });
  return { error: toFailure(error) };
}

/** `next` is the app path the confirmation link should open. */
export async function signUp(
  email: string,
  password: string,
  next: string,
): Promise<{ error: AuthFailure | null; signedIn: boolean }> {
  const b = await backend();
  if (!b) return { error: NOT_CONFIGURED, signedIn: false };
  const { data, error } = await b.auth.signUp.email({
    email,
    password,
    name: email.split("@")[0],
    callbackURL: `${window.location.origin}${next}`,
  });
  return { error: toFailure(error), signedIn: Boolean(data?.session) };
}

export async function signOut(): Promise<{ error: AuthFailure | null }> {
  const b = await backend();
  if (!b) return { error: null };
  const { error } = await b.auth.signOut();
  return { error: toFailure(error) };
}

/** Emails a reset link, which opens /reset-password?token=... */
export async function requestPasswordReset(email: string): Promise<{ error: AuthFailure | null }> {
  const b = await backend();
  if (!b) return { error: NOT_CONFIGURED };
  const { error } = await b.auth.requestPasswordReset({
    email,
    redirectTo: `${window.location.origin}/reset-password`,
  });
  return { error: toFailure(error) };
}

/** Sets the new password with the link's `token`. Leaves the user signed out. */
export async function setNewPassword(
  password: string,
  token: string | null,
): Promise<{ error: AuthFailure | null; signedIn: boolean }> {
  const b = await backend();
  if (!b) return { error: NOT_CONFIGURED, signedIn: false };
  if (!token) return { error: { message: "Missing reset token.", code: "session_not_found" }, signedIn: false };
  const { error } = await b.auth.resetPassword({ token, newPassword: password });
  return { error: toFailure(error), signedIn: false };
}
