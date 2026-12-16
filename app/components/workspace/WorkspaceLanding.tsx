import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { TOOL_PAGES } from "@/app/lib/seo";
import { WORKSPACES, type WorkspaceId } from "@/app/lib/workspaces";
import ToolCards, { type ToolCard } from "./ToolCards";
import SignedInRedirect from "./SignedInRedirect";

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const ctaPrimary = cn(
  "inline-flex w-full items-center justify-center gap-2 rounded-[var(--radius-4)] bg-primary-solid px-6 py-3.5 sm:w-auto text-base font-semibold text-ink-on-primary transition-opacity duration-120 ease-ui hover:opacity-90 motion-reduce:transition-none",
  focusRing,
);
const ctaSecondary = cn(
  "inline-flex w-full items-center justify-center gap-2 rounded-[var(--radius-4)] border border-line-strong px-6 py-3.5 sm:w-auto text-base font-semibold text-ink-primary transition-colors duration-120 ease-ui hover:bg-surface-overlay motion-reduce:transition-none",
  focusRing,
);

/** A workspace's public tools, as cards, from the one list of tool pages. */
export function workspaceTools(id: WorkspaceId, extra: ToolCard[] = []): ToolCard[] {
  return [
    ...TOOL_PAGES.filter((t) => t.path.startsWith(`/${id}/`)).map((t) => ({ href: t.path, name: t.name, description: t.description })),
    ...extra,
  ];
}

/**
 * A workspace's front page, for visitors who aren't signed in: what it is,
 * the way in, and its tools. Signed in, it goes straight to the workspace's
 * main view instead.
 */
export default function WorkspaceLanding({
  id,
  headline,
  lede,
  cta,
  tools,
}: {
  id: WorkspaceId;
  headline: string;
  lede: string;
  cta: { href: string; label: string };
  tools: ToolCard[];
}) {
  const ws = WORKSPACES[id];
  return (
    <>
      <SignedInRedirect to={ws.mainView} />
      <main data-track-view={`${id}-home.page`} className='flex-1 bg-surface-base'>
        <section data-track-view={`${id}-home.hero`} className='border-b border-line-subtle bg-surface-sunken'>
          <div className='mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 sm:gap-6 sm:px-6 sm:py-24'>
            <p className='text-sm font-semibold uppercase tracking-widest text-primary-text'>{ws.shortName}</p>
            <h1 className='max-w-4xl text-balance font-display text-[2rem] font-semibold leading-[1.15] sm:text-6xl sm:leading-tight'>{headline}</h1>
            <p className='max-w-2xl text-base text-ink-muted sm:text-xl'>{lede}</p>
            <div className='flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap'>
              <Link data-track={`${id}-home.cta`} href={cta.href} className={ctaPrimary}>
                {cta.label} <ArrowRight className='h-4 w-4' aria-hidden />
              </Link>
              <Link data-track={`${id}-home.sign-in`} href={`/login?returnTo=${encodeURIComponent(ws.mainView)}`} className={ctaSecondary}>
                Sign in
              </Link>
            </div>
          </div>
        </section>
        <section
          data-track-view={`${id}-home.tools`}
          aria-labelledby={`${id}-tools-heading`}
          className='mx-auto flex max-w-6xl flex-col gap-5 px-5 py-10 sm:gap-8 sm:px-6 sm:py-20'
        >
          <h2 id={`${id}-tools-heading`} className='font-display text-2xl font-semibold sm:text-4xl'>
            The tools
          </h2>
          <ToolCards tools={tools} track={`${id}-home.tool`} />
        </section>
      </main>
    </>
  );
}
