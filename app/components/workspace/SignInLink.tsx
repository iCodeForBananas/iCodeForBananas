"use client";

import Link from "next/link";
import { useAuth } from "@/app/hooks/useAuth";

/** The front page's sign-in button, for anyone not signed in yet. */
export default function SignInLink({ href, track, className }: { href: string; track: string; className: string }) {
  const { user, loading } = useAuth();
  if (loading || user) return null;
  return (
    <Link data-track={track} href={href} className={className}>
      Sign in
    </Link>
  );
}
