"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { createClient } from "@/utils/backend/client";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Bento } from "@/app/components/ui/bento";
import { Heading } from "@radix-ui/themes";
import { track } from "@/app/lib/analytics";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const backendRef = useRef<ReturnType<typeof createClient> | null>(null);
  const getBackend = () => {
    if (!backendRef.current) backendRef.current = createClient();
    return backendRef.current;
  };

  useEffect(() => {
    track("login_view");
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    track("login_submit");
    const sb = getBackend();
    if (!sb) {
      setError("Sign-in isn't available here.");
      setLoading(false);
      return;
    }
    const { error } = await sb.auth.signIn.email({ email, password });
    if (error) {
      track("login_failed", { reason: error.code ?? error.message });
      setError(
        error.code === "INVALID_EMAIL_OR_PASSWORD"
          ? "That email and password don't match. Moved here from the old sign-in? Reset your password below."
          : error.status === 0
            ? "Can't reach the server. Check your connection and try again."
            : error.message
      );
      setLoading(false);
      return;
    }
    track("login", { method: "password" });
    const returnTo = searchParams.get("returnTo");
    if (returnTo && returnTo.startsWith("/")) {
      window.location.href = returnTo;
    } else {
      router.push("/workout-tracker");
      router.refresh();
    }
  };

  return (
    <div className='flex items-center justify-center min-h-full p-4'>
      <Bento size='4' className='w-full max-w-sm'>
        <Heading as='h1' size='6' mb='5'>
          Sign In
        </Heading>
        <form onSubmit={handleLogin} className='space-y-4'>
          {error && (
            <p role='alert' className='text-center text-13 text-danger'>
              {error}
            </p>
          )}
          <Input
            type='email'
            placeholder='Email'
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            size='3'
          />
          <Input
            type='password'
            placeholder='Password'
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            size='3'
          />
          <Button type='submit' variant='primary' size='lg' disabled={loading} className='w-full'>
            {loading ? "Signing in…" : "Sign In"}
          </Button>
        </form>
        <p className='mt-4 text-center text-13 text-ink-muted'>
          <Link href='/reset-password' className='underline hover:text-ink-primary'>
            Forgot your password?
          </Link>
        </p>
        <p className='mt-2 text-center text-13 text-ink-muted'>
          New here?{" "}
          <Link href='/register' className='underline hover:text-ink-primary'>
            Create an account
          </Link>
        </p>
      </Bento>
    </div>
  );
}
