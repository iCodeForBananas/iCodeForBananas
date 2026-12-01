'use client';

import { useState } from 'react';
import { useSessionStore } from '@aws-amplifygen3/auth-js/react';
import type { User } from '@aws-amplifygen3/auth-js';
import { createClient } from '@/utils/backend/client';

// useSessionStore is useSyncExternalStore underneath: `get` must hand back the
// same object every call, or React sees a new snapshot each render and throws
// "Maximum update depth exceeded" (#185).
const SIGNED_OUT_SNAPSHOT = Object.freeze({
  data: null,
  isPending: false,
  isRefetching: false,
  error: null,
  likelySignedIn: false,
});

const STATIC_SIGNED_OUT = {
  get: () => SIGNED_OUT_SNAPSHOT,
  set: () => {},
  subscribe: () => () => {},
};

/**
 * The signed-in user, from the Amplify backend's session. `loading` is true
 * until the first session read settles; with no backend configured it is
 * false at once and `user` is null.
 */
export function useAuth() {
  const backend = createClient();
  const auth = backend?.auth;
  const state = useSessionStore(
    // A stable no-op store when there's no backend, so the hook order never changes.
    (auth?.$store ?? STATIC_SIGNED_OUT) as Parameters<typeof useSessionStore>[0],
    auth ? () => auth.refetch() : async () => STATIC_SIGNED_OUT.get(),
  );

  // The backend re-reads the session (token renewal, tab focus) and hands back
  // a fresh user object. Keep the same object while the identity is unchanged,
  // so consumers that key effects on `user` don't refetch.
  const next = state.data?.user ?? null;
  const [user, setUser] = useState<User | null>(next);
  if ((user?.id ?? null) !== (next?.id ?? null)) setUser(next);

  const signOut = () => (auth ? auth.signOut() : Promise.resolve({ error: null }));

  return { user, loading: state.isPending, signOut };
}
