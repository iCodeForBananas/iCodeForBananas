"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, LogIn, LogOut, Menu, UserPlus, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { useAuth } from "@/app/hooks/useAuth";
import { cn } from "@/app/lib/utils";

type HeaderMenuModule = typeof import("./HeaderMenu");
/** The dropdown loads on first use; hovering a trigger starts it early. */
const loadHeaderMenu = (): Promise<HeaderMenuModule> => import("./HeaderMenu");

type TunerDialogModule = typeof import("./TunerDialog");
/** Likewise the tuner's dialog. */
const loadTunerDialog = (): Promise<TunerDialogModule> => import("./TunerDialog");
/** Opens over the current page from the header rather than navigating to it. */
const TUNER = "/tuner";

export type Category = "Music" | "Guitar" | "Trading" | "Tools" | "Education" | "Experiments";

const CATEGORIES: Category[] = ["Music", "Guitar", "Trading", "Tools", "Education", "Experiments"];

/**
 * The header shows one mode's tools at a time; the picker in the top-left
 * corner swaps the menu between them.
 */
export type Mode = "Music" | "Trading" | "Workout";

const MODES: Mode[] = ["Music", "Trading", "Workout"];
const MODE_KEY = "header-mode";

/**
 * Each mode's own fill, from the design system's ANSI colours so it follows
 * the theme: the deep light-theme hues carry the page's light base as ink,
 * the pale dark-theme ones its dark base.
 */
const MODE_COLORS: Record<Mode, string> = {
  Music: "var(--ds-color-ansi-magenta)",
  Trading: "var(--ds-color-ansi-green)",
  Workout: "var(--ds-color-ansi-blue)",
};
const MODE_INK = "var(--ds-color-surface-base)";

export const LINKS: {
  href: string;
  text: string;
  category: Category;
  mode: Mode;
  auth?: boolean;
  /** Its own link in the header bar rather than an item in its category's menu. */
  topLevel?: boolean;
}[] = [
  // Songwriter and Recorder lead. The guitar tools follow in the order a song
  // takes shape: pick a progression, place it in a key, voice the chords,
  // find the melody's scale.
  { href: "/songwriter", mode: "Music", text: "Songwriter", category: "Music", topLevel: true },
  { href: "/recorder", mode: "Music", text: "Recorder", category: "Music", topLevel: true },
  { href: "/progressions", mode: "Music", text: "Progressions", category: "Guitar", topLevel: true },
  { href: "/circle-of-fifths", mode: "Music", text: "Circle of Fifths", category: "Guitar", topLevel: true },
  { href: "/chord-finder", mode: "Music", text: "Chord Finder", category: "Guitar", topLevel: true },
  { href: "/scale-tool", mode: "Music", text: "Scales", category: "Guitar", topLevel: true },
  { href: "/tuner", mode: "Music", text: "Tuner", category: "Guitar", topLevel: true },
  { href: "/voice-range", mode: "Music", text: "Voice Range", category: "Guitar", topLevel: true },
  // Tools
  { href: "/algo-backtest", mode: "Trading", text: "Backtester", category: "Tools", topLevel: true },
  { href: "/trading-leaderboard", mode: "Trading", text: "Leaderboard", category: "Tools", topLevel: true },
  { href: "/workout-tracker", mode: "Workout", text: "Workout", category: "Tools", topLevel: true },
  { href: "/timer", mode: "Workout", text: "Timer", category: "Tools", topLevel: true },
  // Experiments
];

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

/**
 * The site's navigation, across the top of every page. It replaced a 16rem
 * sidebar that cost every tool that much width. On desktop each category is a
 * menu; below lg the whole list folds into one panel under the bar.
 */
export default function Header() {
  const pathname = usePathname();
  const { user, loading: authLoading, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [MenuComponent, setMenuComponent] = useState<HeaderMenuModule["default"] | null>(null);
  const [firstOpen, setFirstOpen] = useState<Category | null>(null);
  const [tunerOpen, setTunerOpen] = useState(false);
  const [TunerDialog, setTunerDialog] = useState<TunerDialogModule["default"] | null>(null);

  /**
   * The Tuner link opens the tuner over the page that is already up, so a
   * song stays where it was. It is still a real link: a modified or middle
   * click, or a click on the tuner's own page, goes to /tuner as before.
   */
  const linkProps = (href: string) =>
    href !== TUNER
      ? {}
      : {
          "aria-haspopup": "dialog" as const,
          onPointerEnter: () => void loadTunerDialog(),
          onClick: (e: React.MouseEvent) => {
            setMenuOpen(false);
            if (pathname === TUNER || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            setTunerOpen(true);
            void loadTunerDialog().then((m) => setTunerDialog(() => m.default));
          },
        };

  // Opening a tool's page puts the header in that tool's mode; elsewhere the
  // last mode picked holds.
  const modeOf = (path: string) => LINKS.find((l) => path === l.href || path.startsWith(`${l.href}/`))?.mode;
  const [mode, setModeState] = useState<Mode>(() => modeOf(pathname) ?? "Music");
  const setMode = (m: Mode) => {
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {}
  };

  useEffect(() => {
    if (modeOf(pathname)) return;
    try {
      const saved = localStorage.getItem(MODE_KEY) as Mode | null;
      if (saved && MODES.includes(saved)) setModeState(saved);
    } catch {}
    // Only on first load: after that the picker and the page set it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close the mobile panel whenever the page changes, back/forward included.
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenuOpen(false);
    const m = modeOf(pathname);
    if (m && m !== mode) setModeState(m);
  }

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const visible = LINKS.filter((link) => link.mode === mode && (!link.auth || !!user));
  const topLinks = visible.filter((link) => link.topLevel);
  const groups = CATEGORIES.map((category) => ({
    category,
    items: visible.filter((link) => link.category === category && !link.topLevel),
  })).filter((g) => g.items.length > 0);

  // A top-level tool stays lit on its sub-pages too (a song open in the
  // songwriter is still the songwriter).
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const authButton =
    user ? (
      <Button variant='ghost' onClick={signOut} aria-label='Sign out'>
        <LogOut className='h-4 w-4' />
        Sign out
      </Button>
    ) : (
      <Button asChild variant='ghost'>
        <Link href='/login' aria-label='Sign in'>
          <LogIn className='h-4 w-4' />
          Sign in
        </Link>
      </Button>
    );

  return (
    <header className='relative z-40 shrink-0 border-b border-line-subtle bg-surface-sunken text-ink-primary print:hidden'>
      <div className='flex h-12 items-center gap-2 px-3 sm:px-4'>
        <Link
          href='/'
          className={cn(
            "mr-2 shrink-0 font-display text-14 font-semibold uppercase tracking-[0.18em] text-primary-text",
            focusRing
          )}
        >
          <span className='hidden sm:inline'>iCodeForBananas</span>
          <span className='sm:hidden'>iCFB</span>
        </Link>

        {/* Styled as part of the bar, not a form control: plain text with a
            divider, and a chevron that only appears on hover or focus. */}
        <div className='group relative mr-1 flex h-12 shrink-0 items-stretch'>
          <select
            aria-label='Mode'
            value={mode}
            onChange={(e) => setMode(e.target.value as Mode)}
            style={{ backgroundColor: MODE_COLORS[mode], color: MODE_INK }}
            className={cn(
              "h-12 cursor-pointer appearance-none rounded-none border-0 pl-4 pr-8 text-13 font-bold uppercase tracking-wider",
              "transition-[background-color,filter] duration-120 ease-ui motion-reduce:transition-none hover:brightness-95",
              focusRing
            )}
          >
            {MODES.map((m) => (
              <option key={m} value={m} style={{ backgroundColor: MODE_COLORS[m], color: MODE_INK }}>
                {m}
              </option>
            ))}
          </select>
          <ChevronDown
            style={{ color: MODE_INK }}
            className='pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-0 transition-opacity duration-120 group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none'
            aria-hidden
          />
        </div>

        <nav className='hidden lg:flex items-center gap-1' aria-label='Main'>
          {topLinks.map(({ href, text }) => (
            <Link
              key={href}
              href={href}
              aria-current={isCurrent(href) ? "page" : undefined}
              className={cn(
                "flex h-8 items-center rounded-md px-3 text-13 font-medium",
                "transition-colors duration-120 ease-ui motion-reduce:transition-none",
                focusRing,
                isCurrent(href)
                  ? "bg-surface-overlay text-ink-primary"
                  : "text-ink-muted hover:bg-surface-overlay hover:text-ink-primary"
              )}
              {...linkProps(href)}
            >
              {text}
            </Link>
          ))}
          {groups.map(({ category, items }) => {
            const active = items.some((i) => i.href === pathname);
            const triggerClassName = cn(
              "flex h-8 items-center gap-1 rounded-md px-3 text-13 font-medium",
              "transition-colors duration-120 ease-ui motion-reduce:transition-none",
              focusRing,
              active ? "bg-surface-overlay text-ink-primary" : "text-ink-muted hover:bg-surface-overlay hover:text-ink-primary"
            );
            if (MenuComponent) {
              return (
                <MenuComponent
                  key={category}
                  category={category}
                  items={items}
                  pathname={pathname}
                  triggerClassName={triggerClassName}
                  defaultOpen={firstOpen === category}
                />
              );
            }
            return (
              <button
                key={category}
                type='button'
                aria-haspopup='menu'
                aria-expanded={false}
                className={triggerClassName}
                onPointerEnter={() => void loadHeaderMenu()}
                onClick={() => {
                  setFirstOpen(category);
                  void loadHeaderMenu().then((m) => setMenuComponent(() => m.default));
                }}
              >
                {category}
                <ChevronDown className='h-3.5 w-3.5' aria-hidden />
              </button>
            );
          })}
        </nav>

        <div className='ml-auto flex items-center gap-1'>
          <div className='hidden lg:block'>{authButton}</div>
          {/* Signed out only, and not until auth has answered, so a signed-in
              visitor never sees it flash. On every screen size: it is the one
              thing a new visitor came to the corner for. */}
          {!authLoading && !user && (
            <Button asChild variant='primary' size='sm' className='ml-1'>
              <Link href='/register' aria-current={pathname === "/register" ? "page" : undefined}>
                <UserPlus className='h-4 w-4' />
                Create account
              </Link>
            </Button>
          )}
          <Button
            variant='ghost'
            size='icon'
            className='lg:hidden'
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls='mobile-nav'
          >
            {menuOpen ? <X className='h-5 w-5' /> : <Menu className='h-5 w-5' />}
          </Button>
        </div>
      </div>

      {menuOpen && (
        <>
          <div
            className='fixed inset-x-0 top-12 bottom-0 bg-surface-sunken/70 lg:hidden'
            onClick={() => setMenuOpen(false)}
            aria-hidden
          />
          <nav
            id='mobile-nav'
            aria-label='Main'
            className='absolute inset-x-0 top-full max-h-[calc(100dvh-3rem)] overflow-y-auto border-b border-line-subtle bg-surface-sunken p-4 shadow-overlay lg:hidden'
          >
            {topLinks.length > 0 && (
              <div className='mb-5 grid grid-cols-2 gap-x-4'>
                {topLinks.map(({ href, text }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={isCurrent(href) ? "page" : undefined}
                    className={cn(
                      "rounded-md px-3 py-2 text-14 font-semibold",
                      focusRing,
                      isCurrent(href)
                        ? "bg-primary-solid text-ink-on-primary"
                        : "text-ink-primary hover:bg-surface-overlay"
                    )}
                    {...linkProps(href)}
                  >
                    {text}
                  </Link>
                ))}
              </div>
            )}
            <div className='grid grid-cols-2 gap-x-4 gap-y-5'>
              {groups.map(({ category, items }) => (
                <div key={category} className='flex flex-col'>
                  <p className='px-3 mb-1 text-10 font-semibold uppercase tracking-wider text-ink-muted'>
                    {category}
                  </p>
                  {items.map(({ href, text }) => (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={pathname === href ? "page" : undefined}
                      className={cn(
                        "rounded-md px-3 py-2 text-13 font-medium",
                        focusRing,
                        pathname === href
                          ? "bg-primary-solid text-ink-on-primary"
                          : "text-ink-muted hover:bg-surface-overlay hover:text-ink-primary"
                      )}
                    >
                      {text}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
            <div className='mt-4 border-t border-line-subtle pt-4'>{authButton}</div>
          </nav>
        </>
      )}

      {tunerOpen && TunerDialog && <TunerDialog onClose={() => setTunerOpen(false)} />}
    </header>
  );
}
