"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button } from "@/app/components/ui/button";

const RELOADED_KEY = "stale-code-reload";

/** The error a missing code file throws: webpack's, Turbopack's, or the browser's own. */
function isStaleCode(error: Error): boolean {
  return (
    error.name === "ChunkLoadError" ||
    /Loading (CSS )?chunk|Failed to load chunk|dynamically imported module|Importing a module script failed/i.test(error.message)
  );
}

/*
 * What a page shows when it throws while rendering. The header stays (this
 * replaces only the page under it), so the rest of the site is a click away,
 * and Try again re-renders the page without a full reload. Songs in the
 * editor are saved as they are typed and queued offline, so nothing typed
 * before the crash is lost by trying again.
 */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    // A page kept from before a deploy can ask for code the deploy replaced.
    // Trying again asks for the same missing file; a reload gets the new page
    // (the service worker has fetched it by now). Once a minute at most, so a
    // file that is really gone can't reload forever.
    if (isStaleCode(error)) {
      try {
        const last = Number(sessionStorage.getItem(RELOADED_KEY) ?? 0);
        if (Date.now() - last > 60_000) {
          sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
          window.location.reload();
        }
      } catch {}
    }
  }, [error]);

  return (
    <main data-track-view='error.page' className='flex flex-1 items-start justify-center bg-surface-base'>
      <div className='flex max-w-xl flex-col gap-4 px-5 py-12 sm:py-20'>
        <h1 className='font-display text-3xl font-semibold'>Something went wrong on this page.</h1>
        <p className='text-base text-ink-muted'>
          Trying again usually fixes it. Anything you wrote in a song was already saved.
        </p>
        {error.digest && <p className='text-sm text-ink-muted'>Error reference: {error.digest}</p>}
        <div className='flex flex-wrap gap-3 pt-2'>
          <Button data-track='error.try-again' variant='primary' size='lg' onClick={() => reset()}>
            <RotateCcw className='h-4 w-4' aria-hidden /> Try again
          </Button>
          <Button variant='secondary' size='lg' asChild>
            <Link data-track='error.go-home' href='/'>
              Go home
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
