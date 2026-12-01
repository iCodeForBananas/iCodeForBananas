"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/utils/backend/client";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Bento } from "@/app/components/ui/bento";
import { Heading } from "@radix-ui/themes";

const MIN_PASSWORD_LENGTH = 8;

/**
 * Two steps on one page. Without a token: ask for the email and send the
 * reset link, which comes back here as `?token=`. With one: set the new
 * password. Accounts moved over from Supabase start here, since their old
 * passwords couldn't come with them.
 */
export default function ResetPasswordForm() {
  const token = useSearchParams().get("token");
  return token ? <NewPassword token={token} /> : <RequestLink />;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className='flex items-center justify-center min-h-full p-4'>
      <Bento size='4' className='w-full max-w-sm'>
        <Heading as='h1' size='6' mb='5'>
          {title}
        </Heading>
        {children}
      </Bento>
    </div>
  );
}

function RequestLink() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const backend = createClient();
    if (!backend) {
      setError("Password reset isn't available here.");
      return;
    }
    setLoading(true);
    const { error } = await backend.auth.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      setError(error.status === 0 ? "Can't reach the server. Check your connection and try again." : error.message);
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <Card title='Check your email'>
        <p className='text-14 text-ink-muted'>
          If an account uses <strong className='text-ink-primary'>{email}</strong>, a link to set a new password is on
          its way. It works once and expires soon.
        </p>
      </Card>
    );
  }

  return (
    <Card title='Reset your password'>
      <form onSubmit={submit} className='space-y-4'>
        {error && (
          <p role='alert' className='text-center text-13 text-danger'>
            {error}
          </p>
        )}
        <p className='text-13 text-ink-muted'>Enter your account&apos;s email and we&apos;ll send a link to set a new password.</p>
        <Input type='email' placeholder='Email' value={email} onChange={(e) => setEmail(e.target.value)} required size='3' />
        <Button type='submit' variant='primary' size='lg' disabled={loading} className='w-full'>
          {loading ? "Sending…" : "Send reset link"}
        </Button>
      </form>
      <p className='mt-5 text-center text-13 text-ink-muted'>
        <Link href='/login' className='underline hover:text-ink-primary'>
          Back to sign in
        </Link>
      </p>
    </Card>
  );
}

function NewPassword({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    const backend = createClient();
    if (!backend) {
      setError("Password reset isn't available here.");
      return;
    }
    setLoading(true);
    const { error } = await backend.auth.resetPassword({ token, newPassword: password });
    setLoading(false);
    if (error) {
      setError(
        error.status === 400 || error.status === 401
          ? "This reset link has expired or was already used. Ask for a new one."
          : error.message
      );
      return;
    }
    setDone(true);
  };

  if (done) {
    return (
      <Card title='Password updated'>
        <p className='text-14 text-ink-muted'>Your new password is set.</p>
        <Button asChild variant='primary' size='lg' className='mt-5 w-full'>
          <Link href='/login'>Sign in</Link>
        </Button>
      </Card>
    );
  }

  return (
    <Card title='Set a new password'>
      <form onSubmit={submit} className='space-y-4'>
        {error && (
          <p role='alert' className='text-center text-13 text-danger'>
            {error}{" "}
            {error.startsWith("This reset link") && (
              <Link href='/reset-password' className='underline'>
                Send a new link
              </Link>
            )}
          </p>
        )}
        <Input
          type='password'
          placeholder={`New password (${MIN_PASSWORD_LENGTH}+ characters)`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          size='3'
          autoComplete='new-password'
        />
        <Input
          type='password'
          placeholder='Confirm new password'
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          size='3'
          autoComplete='new-password'
        />
        <Button type='submit' variant='primary' size='lg' disabled={loading} className='w-full'>
          {loading ? "Saving…" : "Set password"}
        </Button>
      </form>
    </Card>
  );
}
