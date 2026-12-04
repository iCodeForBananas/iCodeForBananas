'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { confirmUser, getStoredUser, onUserChange, rememberedUser, signOut, type AppUser } from '@/utils/backend/auth';
import { backendConfigured } from '@/utils/backend/config';

const noSubscribe = () => () => {};

export function useAuth() {
  // Whoever this browser was last signed in as, from the first client render:
  // the session check below needs the auth code loaded and a trip to the
  // server, and pages that wait on auth (the song library) should not wait on
  // that. If the session has ended, the check signs the page out a moment
  // later; the data API checks the real session on every request regardless.
  const remembered = useSyncExternalStore(noSubscribe, rememberedUser, () => null);
  /** What the session check said; undefined until it has answered. */
  const [checked, setChecked] = useState<AppUser | null | undefined>(undefined);

  useEffect(() => {
    if (!backendConfigured) return;
    let cancelled = false;
    // Keep referential stability when the identity hasn't changed (auth state
    // is re-emitted on tab focus and token refresh), so consumers keyed on
    // `user` in a dep array don't refetch.
    const keepIdentity = (next: AppUser | null) =>
      setChecked((prev) => (prev !== undefined && prev?.id === next?.id ? prev : next));
    // The stored session first, then the server's word on it. A session the
    // server no longer honours signs the page out; a network failure
    // (offline) keeps the stored one.
    getStoredUser()
      .then((u) => { if (!cancelled) keepIdentity(u); })
      // A read that blew up says nothing about who is signed in: keep the
      // remembered user, and only settle as signed out when there is none.
      .catch(() => { if (!cancelled && !rememberedUser()) keepIdentity(null); });
    confirmUser()
      .then(({ user: u, offline }) => {
        if (cancelled || offline) return;
        keepIdentity(u);
      })
      .catch(() => {});
    const unsubscribe = onUserChange(keepIdentity);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // The remembered object stands in for a checked user with the same id, so
  // the check arriving doesn't change `user` and make consumers refetch.
  const user = useMemo(() => {
    if (!backendConfigured) return null;
    if (checked === undefined) return remembered;
    return checked && remembered && checked.id === remembered.id ? remembered : checked;
  }, [checked, remembered]);
  const loading = backendConfigured && checked === undefined && !remembered;

  return { user, loading, signOut };
}
