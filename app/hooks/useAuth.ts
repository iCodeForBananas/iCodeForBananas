'use client';

import { useEffect, useState } from 'react';
import { confirmUser, getStoredUser, onUserChange, signOut, type AppUser } from '@/utils/backend/auth';
import { backendConfigured } from '@/utils/backend/config';

export function useAuth() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!backendConfigured) { setLoading(false); return; }
    let cancelled = false;
    // Keep referential stability when the identity hasn't changed (auth state
    // is re-emitted on tab focus and token refresh), so consumers keyed on
    // `user` in a dep array don't refetch.
    const keepIdentity = (next: AppUser | null) =>
      setUser((prev) => (prev?.id === next?.id ? prev : next));
    // The stored session first: it is read locally, so pages that wait on auth
    // can draw at once instead of after a round trip to the Auth server.
    getStoredUser()
      .then((u) => {
        if (cancelled) return;
        keepIdentity(u);
        setLoading(false);
      })
      .catch(() => { if (!cancelled) setLoading(false); });
    // Then confirm it with the server. A session the server no longer honours
    // signs the page out; a network failure (offline) keeps the stored one.
    confirmUser()
      .then(({ user: u, offline }) => {
        if (cancelled || offline) return;
        keepIdentity(u);
        setLoading(false);
      })
      .catch(() => {});
    const unsubscribe = onUserChange(keepIdentity);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  return { user, loading, signOut };
}
