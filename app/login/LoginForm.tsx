"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { signIn } from "@/utils/backend/auth";
import { useRouter } from "next/navigation";
import { AFTER_SIGN_IN, authHref, useReturnTo } from "@/app/lib/useReturnTo";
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
  const returnTo = useReturnTo();

  useEffect(() => {
    track("login_view");
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    track("login_submit");
    const { error } = await signIn(email, password);
    if (error) {
      track("login_failed", { reason: error.message });
      setError(error.message);
      setLoading(false);
      return;
    }
    track("login", { method: "password" });
    if (returnTo) {
      window.location.href = returnTo;
    } else {
      router.push(AFTER_SIGN_IN);
      router.refresh();
    }
  };

  return (
    <div className='flex items-center justify-center min-h-full p-4'>
      <Bento size='4' className='w-full max-w-sm'>
        <Heading as='h1' size='6' mb='5'>
          Sign In
        </Heading>
        <form data-track-view='login.login-form.form' onSubmit={handleLogin} className='space-y-4'>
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
          <Button data-track='login.sign-in' type='submit' variant='primary' size='lg' disabled={loading} className='w-full'>
            {loading ? "Signing in…" : "Sign In"}
          </Button>
        </form>
        <p className='mt-4 text-center text-13 text-ink-muted'>
          <Link data-track='login.login-form.forgot-your-password' href='/reset-password' className='underline hover:text-ink-primary'>
            Forgot your password?
          </Link>
        </p>
        <p className='mt-5 text-center text-13 text-ink-muted'>
          New here?{" "}
          <Link data-track='login.login-form.create-an-account' href={authHref("/register", returnTo)} className='underline hover:text-ink-primary'>
            Create an account
          </Link>
        </p>
      </Bento>
    </div>
  );
}
