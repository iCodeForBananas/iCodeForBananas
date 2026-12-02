"use client";

// Browser sign-in and session calls for whichever backend this build uses.
// Supabase and Amplify's auth APIs differ (signInWithPassword vs
// signIn.email, onAuthStateChange vs a store), so pages call these instead
// of `client.auth` directly.

import { amplifyBackend, createClient } from "@/utils/supabase/client";
import { usesAmplify } from "@/utils/backend/config";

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

const toUser = (u: { id: string; email?: string | null } | null | undefined): AppUser | null =>
  u ? { id: u.id, email: u.email ?? null } : null;

const toFailure = (e: { message: string; code?: string; status?: number } | null | undefined): AuthFailure | null =>
  e ? { message: e.message, code: e.code ?? undefined, status: e.status ?? undefined } : null;

/** The stored session's user, read without a round trip where the backend allows. */
export async function getStoredUser(): Promise<AppUser | null> {
  if (usesAmplify) {
    const backend = amplifyBackend();
    if (!backend) return null;
    const { data } = await backend.auth.getSession();
    return toUser(data?.session?.user);
  }
  const sb = createClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return toUser(data.session?.user);
}

/**
 * The user as the server sees it. `offline` means the server could not be
 * reached, so the caller should keep what it has.
 */
export async function confirmUser(): Promise<{ user: AppUser | null; offline: boolean }> {
  if (usesAmplify) {
    const backend = amplifyBackend();
    if (!backend) return { user: null, offline: false };
    const { data, error } = await backend.auth.getSession();
    return { user: toUser(data?.session?.user), offline: error?.status === 0 };
  }
  const sb = createClient();
  if (!sb) return { user: null, offline: false };
  const { data, error } = await sb.auth.getUser();
  return { user: toUser(data.user), offline: Boolean(error && !data.user && error.name === "AuthRetryableFetchError") };
}

/** Calls `listener` whenever the signed-in user may have changed. Returns an unsubscribe. */
export function onUserChange(listener: (user: AppUser | null) => void): () => void {
  if (usesAmplify) {
    const backend = amplifyBackend();
    if (!backend) return () => {};
    return backend.auth.$store.subscribe((state) => {
      if (state.isPending) return;
      listener(toUser(state.data?.user));
    });
  }
  const sb = createClient();
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange((_e, session) => listener(toUser(session?.user)));
  return () => data.subscription.unsubscribe();
}

export async function signIn(email: string, password: string): Promise<{ error: AuthFailure | null }> {
  if (usesAmplify) {
    const backend = amplifyBackend();
    if (!backend) return { error: NOT_CONFIGURED };
    const { error } = await backend.auth.signIn.email({ email, password });
    return { error: toFailure(error) };
  }
  const sb = createClient();
  if (!sb) return { error: NOT_CONFIGURED };
  const { error } = await sb.auth.signInWithPassword({ email, password });
  return { error: toFailure(error) };
}

/** `next` is the app path the confirmation link should open. */
export async function signUp(
  email: string,
  password: string,
  next: string,
): Promise<{ error: AuthFailure | null; signedIn: boolean }> {
  if (usesAmplify) {
    const backend = amplifyBackend();
    if (!backend) return { error: NOT_CONFIGURED, signedIn: false };
    const { data, error } = await backend.auth.signUp.email({
      email,
      password,
      name: email.split("@")[0],
      callbackURL: `${window.location.origin}${next}`,
    });
    return { error: toFailure(error), signedIn: Boolean(data?.session) };
  }
  const sb = createClient();
  if (!sb) return { error: NOT_CONFIGURED, signedIn: false };
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  return { error: toFailure(error), signedIn: Boolean(data.session) };
}

export async function signOut(): Promise<{ error: AuthFailure | null }> {
  if (usesAmplify) {
    const backend = amplifyBackend();
    if (!backend) return { error: null };
    const { error } = await backend.auth.signOut();
    return { error: toFailure(error) };
  }
  const sb = createClient();
  if (!sb) return { error: null };
  const { error } = await sb.auth.signOut();
  return { error: toFailure(error) };
}

/**
 * Emails a reset link. Supabase's goes through /auth/callback and arrives
 * signed in; Amplify's opens /reset-password?token=...
 */
export async function requestPasswordReset(email: string): Promise<{ error: AuthFailure | null }> {
  if (usesAmplify) {
    const backend = amplifyBackend();
    if (!backend) return { error: NOT_CONFIGURED };
    const { error } = await backend.auth.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error: toFailure(error) };
  }
  const sb = createClient();
  if (!sb) return { error: NOT_CONFIGURED };
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
  });
  return { error: toFailure(error) };
}

/**
 * Sets the new password. Amplify needs the link's `token` and leaves the
 * user signed out; Supabase uses the session the link created.
 */
export async function setNewPassword(
  password: string,
  token: string | null,
): Promise<{ error: AuthFailure | null; signedIn: boolean }> {
  if (usesAmplify) {
    const backend = amplifyBackend();
    if (!backend) return { error: NOT_CONFIGURED, signedIn: false };
    if (!token) return { error: { message: "Missing reset token.", code: "session_not_found" }, signedIn: false };
    const { error } = await backend.auth.resetPassword({ token, newPassword: password });
    return { error: toFailure(error), signedIn: false };
  }
  const sb = createClient();
  if (!sb) return { error: NOT_CONFIGURED, signedIn: false };
  const { error } = await sb.auth.updateUser({ password });
  return { error: toFailure(error), signedIn: !error };
}
