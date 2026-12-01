'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import type { User } from '@supabase/supabase-js';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) { setLoading(false); return; }
    let cancelled = false;
    const keepIdentity = (next: User | null) =>
      setUser((prev) => (prev?.id === next?.id ? prev : next));
    // The stored session first: it is read locally, so pages that wait on auth
    // can draw at once instead of after a round trip to the Auth server.
    supabase.auth.getSession()
      .then(({ data }) => {
        if (cancelled) return;
        keepIdentity(data.session?.user ?? null);
        setLoading(false);
      })
      .catch(() => { if (!cancelled) setLoading(false); });
    // Then confirm it with the server. A session the server no longer honours
    // signs the page out; a network failure (offline) keeps the stored one.
    supabase.auth.getUser()
      .then(({ data, error }) => {
        if (cancelled || (error && !data.user && error.name === "AuthRetryableFetchError")) return;
        keepIdentity(data.user);
        setLoading(false);
      })
      .catch(() => {});
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      // Supabase re-emits auth state (with a fresh user object) on tab focus,
      // e.g. for token refresh. Keep referential stability when the identity
      // hasn't changed so consumers keyed on `user` in a dep array don't refetch.
      setUser((prev) => {
        const next = session?.user ?? null;
        return prev?.id === next?.id ? prev : next;
      });
    });
    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = () => { const sb = createClient(); return sb ? sb.auth.signOut() : Promise.resolve({ error: null }); };

  return { user, loading, signOut };
}
