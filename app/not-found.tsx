import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { TOOL_PAGES } from "./lib/seo";

/*
 * Every 404 on the site: a mistyped address, a retired tool (Chord Diagrams,
 * Note Map), a song that was deleted or never shared. Instead of Next's bare
 * default, it says what happened and offers the way back: home, and the
 * public tools straight from app/lib/seo.ts, so a new tool shows up here too.
 */

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** The music tools lead, the way the header orders them. */
const TOOLS = TOOL_PAGES.filter((t) => t.category === "MusicApplication");

export default function NotFound() {
  return (
    <main data-track-view='not-found.page' className='flex-1 bg-surface-base'>
      <div className='mx-auto flex max-w-4xl flex-col gap-6 px-5 py-12 sm:px-6 sm:py-20'>
        <div className='flex flex-col gap-3'>
          <p className='text-sm font-semibold uppercase tracking-wide text-ink-muted'>404</p>
          <h1 className='font-display text-3xl font-semibold sm:text-5xl'>That page isn&apos;t here.</h1>
          <p className='max-w-2xl text-base text-ink-muted sm:text-lg'>
            The link may be old, or the song may have been deleted or made private. Everything else is still where it was.
          </p>
        </div>
        <div className='flex flex-col gap-3 sm:flex-row'>
          <Link
            data-track='not-found.home'
            href='/'
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-md bg-primary-solid px-5 py-3 text-base font-semibold text-ink-on-primary transition-opacity duration-120 ease-ui hover:opacity-90 motion-reduce:transition-none",
              focusRing,
            )}
          >
            Go home <ArrowRight className='h-4 w-4' aria-hidden />
          </Link>
          <Link
            data-track='not-found.songwriter'
            href='/music/songwriter'
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-md border border-line-strong px-5 py-3 text-base font-semibold text-ink-primary transition-colors duration-120 ease-ui hover:bg-surface-overlay motion-reduce:transition-none",
              focusRing,
            )}
          >
            Your songs
          </Link>
        </div>
        <nav data-track-view='not-found.tools' aria-labelledby='not-found-tools' className='flex flex-col gap-3 pt-4'>
          <h2 id='not-found-tools' className='text-lg font-semibold'>
            Or open a tool
          </h2>
          <ul className='grid gap-2 sm:grid-cols-2 lg:grid-cols-3'>
            {TOOLS.map((tool) => (
              <li key={tool.path}>
                <Link
                  data-track='not-found.tool'
                  href={tool.path}
                  className={cn(
                    "flex h-full flex-col gap-0.5 rounded-lg border border-line-subtle bg-surface-raised px-4 py-3 transition-colors hover:border-line-strong",
                    focusRing,
                  )}
                >
                  <span className='font-semibold'>{tool.name}</span>
                  <span className='text-sm text-ink-muted'>{tool.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </main>
  );
}
