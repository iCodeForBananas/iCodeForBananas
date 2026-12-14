"use client";

// Browser sign-in and session calls against the Amplify backend's auth API.

import { backendConfigured, LAST_USER_KEY } from "@/utils/backend/config";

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

/**
 * The last user this browser was signed in as. The session is an HTTP-only
 * cookie the backend has to read, so with no connection there is no way to
 * ask who is signed in; this is what lets the songwriter open its offline
 * copies on a device with no signal. It is a rendering hint only: the data
 * API still checks the real session on every request once back online.
 */
const LAST_USER = LAST_USER_KEY;
const isOffline = () => typeof navigator !== "undefined" && !navigator.onLine;

function remember(user: AppUser | null) {
  try {
    if (user) localStorage.setItem(LAST_USER, JSON.stringify({ id: user.id, email: user.email ?? null }));
    else localStorage.removeItem(LAST_USER);
  } catch {}
}

let rememberedRaw: string | null = null;
let rememberedValue: AppUser | null = null;

/**
 * The user this browser was last signed in as, read synchronously; see above.
 * The same object until what is stored changes, so it can back
 * useSyncExternalStore.
 */
export function rememberedUser(): AppUser | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(LAST_USER);
  } catch {}
  if (raw !== rememberedRaw) {
    rememberedRaw = raw;
    rememberedValue = recall();
  }
  return rememberedValue;
}

function recall(): AppUser | null {
  try {
    const raw = localStorage.getItem(LAST_USER);
    return raw ? (JSON.parse(raw) as AppUser) : null;
  } catch {
    return null;
  }
}

/**
 * A failed read that says nothing about who is signed in: no connection, a
 * timeout, a server error. Only a refusal (401/403) means the session is over;
 * anything else keeps the remembered user, so bad wifi never signs you out.
 */
const unreachable = (error: { status?: number } | null | undefined) =>
  isOffline() || !(error?.status === 401 || error?.status === 403);

type SessionRead = Awaited<ReturnType<NonNullable<Awaited<ReturnType<typeof backend>>>["auth"]["getSession"]>>;

/** getSession, with a thrown failure (a dropped connection mid-exchange) read as unreachable. */
const readSession = async (b: NonNullable<Awaited<ReturnType<typeof backend>>>): Promise<SessionRead> => {
  try {
    return await b.auth.getSession();
  } catch {
    return { data: { session: null }, error: { status: 0, message: "unreachable" } } as unknown as SessionRead;
  }
};

const toFailure = (e: { message: string; code?: string; status?: number } | null | undefined): AuthFailure | null =>
  e ? { message: e.message, code: e.code ?? undefined, status: e.status ?? undefined } : null;

/** The stored session's user; offline, the last one this browser saw. */
export async function getStoredUser(): Promise<AppUser | null> {
  if (isOffline()) return recall();
  const b = await backend().catch(() => null);
  if (!b) return isOffline() ? recall() : null;
  const { data, error } = await readSession(b);
  if (error && unreachable(error)) return recall();
  const user = toUser(data?.session?.user);
  if (!error) remember(user);
  return user;
}

/**
 * The user as the server sees it. `offline` means the server could not be
 * reached, so the caller should keep what it has.
 */
export async function confirmUser(): Promise<{ user: AppUser | null; offline: boolean }> {
  if (isOffline()) return { user: recall(), offline: true };
  const b = await backend().catch(() => null);
  if (!b) return { user: null, offline: isOffline() };
  const { data, error } = await readSession(b);
  if (error && unreachable(error)) return { user: recall(), offline: true };
  const user = toUser(data?.session?.user);
  if (!error) remember(user);
  return { user, offline: false };
}

/** Calls `listener` whenever the signed-in user may have changed. Returns an unsubscribe. */
export function onUserChange(listener: (user: AppUser | null) => void): () => void {
  let unsubscribe: (() => void) | null = null;
  let stopped = false;
  void backend().then((b) => {
    if (stopped || !b) return;
    unsubscribe = b.auth.$store.subscribe((state) => {
      if (state.isPending) return;
      const user = toUser(state.data?.user);
      // A read that failed for want of a connection says nothing about who
      // is signed in; keep the remembered user rather than signing out.
      if (!user && (isOffline() || (state.error && unreachable(state.error as { status?: number })))) return;
      remember(user);
      listener(user);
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
  if (!error) remember(null);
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
