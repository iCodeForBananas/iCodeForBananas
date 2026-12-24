import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/app/components/ui/button";

/**
 * What a tool shows a visitor who isn't signed in, when it has nothing to
 * show without an account. One look everywhere: a line on what signing in
 * gets you, why it's private, and the two ways in, centred in the space the
 * tool would have used.
 */
export default function SignInPrompt({
  track,
  returnTo,
  title,
  children,
}: {
  /** The tool's tracking prefix: its buttons are `${track}.sign-in` and `${track}.create-account`. */
  track: string;
  /** Where signing in comes back to. */
  returnTo: string;
  title: string;
  children?: ReactNode;
}) {
  const back = encodeURIComponent(returnTo);
  return (
    <section data-track-view={`${track}.signed-out`} className='flex flex-1 items-center justify-center px-4 py-12'>
      <div className='flex max-w-md flex-col items-center gap-3 text-center'>
        <h2 className='text-24 font-semibold text-ink-primary'>{title}</h2>
        {children && <p className='text-15 text-ink-muted'>{children}</p>}
        <div className='mt-3 flex flex-wrap justify-center gap-3'>
          <Button asChild variant='primary' size='lg'>
            <Link data-track={`${track}.sign-in`} href={`/login?returnTo=${back}`}>
              Sign in
            </Link>
          </Button>
          <Button asChild variant='secondary' size='lg'>
            <Link data-track={`${track}.create-account`} href={`/register?returnTo=${back}`}>
              Create account
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
