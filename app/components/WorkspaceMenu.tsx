"use client";

import Link from "next/link";
import type { CSSProperties, MouseEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, ChartCandlestick, ChartNoAxesColumn, Dumbbell, GraduationCap, Music } from "lucide-react";
import { cn } from "@/app/lib/utils";

/**
 * Each workspace's colour: the brand gold (the logo's own colour, which
 * already differs per theme) with only its hue turned, so they sit beside the
 * logo as siblings in light and dark alike.
 */
export const COLORS: Record<string, string> = {
  Music: "var(--ds-color-primary-text)",
  Trading: "oklch(from var(--ds-color-primary-text) l calc(c * 0.85) 150)",
  Workout: "oklch(from var(--ds-color-primary-text) l calc(c * 0.85) 250)",
  Education: "oklch(from var(--ds-color-primary-text) l calc(c * 0.85) 320)",
  Analytics: "oklch(from var(--ds-color-primary-text) l calc(c * 0.85) 200)",
};

export const ICONS: Record<string, LucideIcon> = {
  Music,
  Trading: ChartCandlestick,
  Workout: Dumbbell,
  Education: GraduationCap,
  Analytics: ChartNoAxesColumn,
};

export const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

export type MenuLink = { href: string; text: string; description?: string };

type LinkExtras = (href: string) => Record<string, unknown> & { onClick?: (e: MouseEvent) => void };

/**
 * One workspace's tools, in a panel that floats over the page under the
 * header. Its main tools come first, each with a line on what it does; the
 * rest follow as a compact list so nothing in the workspace is out of reach.
 */
export default function WorkspaceMenu({
  id,
  mode,
  blurb,
  home,
  links,
  more,
  left,
  isCurrent,
  linkProps,
  onNavigate,
}: {
  id: string;
  mode: string;
  blurb?: string;
  /** The workspace's front page, when it has one. */
  home?: string;
  links: MenuLink[];
  more: MenuLink[];
  /** Where the panel's left edge sits on a wide screen, in px from the header's. */
  left: number;
  isCurrent: (href: string) => boolean;
  linkProps: LinkExtras;
  onNavigate: () => void;
}) {
  const Icon = ICONS[mode];
  const extras = (href: string) => {
    const { onClick, ...rest } = linkProps(href);
    return {
      ...rest,
      onClick: (e: MouseEvent) => {
        onClick?.(e);
        onNavigate();
      },
    };
  };

  return (
    <nav
      id={id}
      data-track-view='header.workspace-menu'
      aria-label={`${mode} tools`}
      style={{ "--menu-left": `${left}px` } as CSSProperties}
      className={cn(
        "absolute inset-x-2 top-full z-10 mt-1 max-h-[calc(100dvh-4rem)] overflow-y-auto rounded-xl border border-line-subtle bg-surface-raised p-2 shadow-overlay",
        "md:right-auto md:left-[var(--menu-left)] md:w-[36rem]"
      )}
    >
      <div className='flex items-start gap-3 px-3 pb-3 pt-2'>
        {Icon && <Icon className='mt-0.5 h-5 w-5 shrink-0' style={{ color: COLORS[mode] }} aria-hidden />}
        <div className='min-w-0 flex-1'>
          <p className='font-display text-14 font-semibold uppercase tracking-[0.18em]' style={{ color: COLORS[mode] }}>
            {mode}
          </p>
          {blurb && <p className='mt-0.5 text-13 text-ink-muted'>{blurb}</p>}
        </div>
        {home && (
          <Link
            data-track='header.workspace-home'
            href={home}
            onClick={onNavigate}
            className={cn(
              "flex min-h-10 shrink-0 items-center gap-1 rounded-md px-2 text-13 font-medium text-ink-muted hover:bg-surface-overlay hover:text-ink-primary",
              focusRing
            )}
          >
            Home
            <ArrowRight className='h-4 w-4' aria-hidden />
          </Link>
        )}
      </div>

      <ul className='grid grid-cols-1 gap-1 sm:grid-cols-2'>
        {links.map(({ href, text, description }) => (
          <li key={href}>
            <Link
              data-track='header.workspace-link'
              href={href}
              prefetch={false}
              aria-current={isCurrent(href) ? "page" : undefined}
              className={cn(
                "flex min-h-12 flex-col justify-center rounded-lg px-3 py-2",
                "transition-colors duration-120 ease-ui motion-reduce:transition-none",
                focusRing,
                isCurrent(href) ? "bg-surface-overlay" : "hover:bg-surface-overlay"
              )}
              {...extras(href)}
            >
              <span className='text-14 font-semibold text-ink-primary'>{text}</span>
              {description && <span className='line-clamp-1 text-12 text-ink-muted sm:line-clamp-2'>{description}</span>}
            </Link>
          </li>
        ))}
      </ul>

      {more.length > 0 && (
        <div className='mt-2 border-t border-line-subtle px-3 pb-1 pt-3'>
          <p className='text-12 font-medium uppercase tracking-wider text-ink-muted'>More</p>
          <ul className='mt-1 flex flex-wrap gap-x-1'>
            {more.map(({ href, text }) => (
              <li key={href}>
                <Link
                  data-track='header.workspace-more-link'
                  href={href}
                  prefetch={false}
                  aria-current={isCurrent(href) ? "page" : undefined}
                  className={cn(
                    "flex min-h-10 items-center rounded-md px-2 text-13 font-medium",
                    focusRing,
                    isCurrent(href) ? "bg-surface-overlay text-ink-primary" : "text-ink-muted hover:bg-surface-overlay hover:text-ink-primary"
                  )}
                  {...extras(href)}
                >
                  {text}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </nav>
  );
}
