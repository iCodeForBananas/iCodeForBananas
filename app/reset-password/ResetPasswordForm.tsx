"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getStoredUser, onUserChange, requestPasswordReset, setNewPassword } from "@/utils/backend/auth";
import { backendConfigured } from "@/utils/backend/config";
import { parseAuthLinkHash } from "@/app/lib/authLinkHash";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Bento } from "@/app/components/ui/bento";
import { Heading } from "@radix-ui/themes";

const MIN_PASSWORD_LENGTH = 8;
const EXPIRED = "That reset link has expired or was already used. Send yourself a new one.";

type Step = "checking" | "request" | "set";

/**
 * Two steps on one page. Signed out: ask for the email and send the reset
 * link. The link signs the visitor in (through /auth/callback for links the
 * app sends, AuthLinkHandler for ones sent from the Supabase dashboard) and
 * comes back here, where a session means: pick the new password. On
 * Amplify the link opens this page with `?token=`, which the new password is
 * set with instead of a session.
 */
export default function ResetPasswordForm() {
  const params = useSearchParams();
  const expiredParam = params.get("expired") !== null || params.get("error") !== null;
  const token = params.get("token");
  const [step, setStep] = useState<Step>(token ? "set" : "checking");
  const [linkError, setLinkError] = useState(expiredParam ? EXPIRED : "");

  useEffect(() => {
    const link = parseAuthLinkHash(window.location.hash);
    if (link?.kind === "error") window.history.replaceState(null, "", window.location.pathname);

    if (token) return;
    // AuthLinkHandler may still be turning a fragment into a session, so a
    // session that shows up later moves the page on too.
    const unsubscribe = onUserChange((user) => {
      if (user) setStep("set");
    });
    getStoredUser().then((user) => {
      if (link?.kind === "error") setLinkError(EXPIRED);
      if (user) setStep("set");
      else if (link?.kind !== "session" || !backendConfigured) setStep("request");
    });
    return unsubscribe;
  }, [token]);

  if (step === "checking") return <Card title='Reset your password'><p className='text-14 text-ink-muted'>Checking your link…</p></Card>;
  if (step === "set") return <NewPassword token={token} />;
  return <RequestLink initialError={linkError} />;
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

function RequestLink({ initialError }: { initialError: string }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const { error } = await requestPasswordReset(email);
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <Card title='Check your email'>
        <p className='text-14 text-ink-muted'>
          If an account uses <strong className='text-ink-primary'>{email}</strong>, a link to set a new password is on
          its way. Open it in this browser: it works once and expires soon.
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
        <Input type='email' placeholder='Email' value={email} onChange={(e) => setEmail(e.target.value)} required size='3' autoComplete='email' />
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

function NewPassword({ token }: { token: string | null }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<"signed-in" | "signed-out" | null>(null);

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
    setLoading(true);
    const { error, signedIn } = await setNewPassword(password, token);
    setLoading(false);
    if (error) {
      setError(
        error.code === "same_password"
          ? "That's your current password. Pick a different one."
          : error.code === "session_not_found" || error.code === "INVALID_TOKEN" || error.status === 401 || error.status === 403
            ? EXPIRED
            : error.message,
      );
      return;
    }
    setDone(signedIn ? "signed-in" : "signed-out");
  };

  if (done) {
    return (
      <Card title='Password updated'>
        <p className='text-14 text-ink-muted'>
          {done === "signed-in" ? <>Your new password is set and you&apos;re signed in.</> : "Your new password is set."}
        </p>
        <Button asChild variant='primary' size='lg' className='mt-5 w-full'>
          {done === "signed-in" ? <Link href='/'>Continue</Link> : <Link href='/login'>Sign in</Link>}
        </Button>
      </Card>
    );
  }

  return (
    <Card title='Set a new password'>
      <form onSubmit={submit} className='space-y-4'>
        {error && (
          <p role='alert' className='text-center text-13 text-danger'>
            {error}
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
