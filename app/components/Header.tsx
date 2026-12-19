"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, LogIn, LogOut, Menu, UserPlus, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { useAuth } from "@/app/hooks/useAuth";
import { cn } from "@/app/lib/utils";
import ModePicker from "./ModePicker";
import ModeBar from "./ModeBar";
import { isWindowTool } from "./toolWindow/tools";
import { authHref, useReturnTo } from "@/app/lib/useReturnTo";
import { ANALYTICS_TABS } from "@/app/analytics/_lib/tabs";
import { workspaceOf, type WorkspaceId } from "@/app/lib/workspaces";
import { APP_PARAM, toolApp } from "@/app/lib/toolApps";
import { TOOL_PAGES } from "@/app/lib/seo";

type HeaderMenuModule = typeof import("./HeaderMenu");
/** The dropdown loads on first use; hovering a trigger starts it early. */
const loadHeaderMenu = (): Promise<HeaderMenuModule> => import("./HeaderMenu");

type ToolWindowsModule = typeof import("./toolWindow/ToolWindows");
/** Likewise the tool windows (see WINDOW_TOOLS). */
const loadToolWindows = (): Promise<ToolWindowsModule> => import("./toolWindow/ToolWindows");

export type Category = "Music" | "Guitar" | "Trading" | "Tools" | "Education" | "Experiments";

const CATEGORIES: Category[] = ["Music", "Guitar", "Trading", "Tools", "Education", "Experiments"];

/**
 * The header shows one mode's tools at a time; the picker in the top-left
 * corner swaps the menu between them.
 */
export type Mode = "Music" | "Trading" | "Workout" | "Education" | "Analytics";

const MODES: Mode[] = ["Music", "Trading", "Workout", "Education", "Analytics"];
/** Analytics is for signed-in people only; its one page is behind sign-in too. */
const PUBLIC_MODES: Mode[] = MODES.filter((m) => m !== "Analytics");
const MODE_KEY = "header-mode";

/** The header mode for each workspace (app/lib/workspaces.ts). */
const WORKSPACE_MODE: Record<WorkspaceId, Mode> = { music: "Music", workout: "Workout", trading: "Trading", education: "Education" };

/**
 * Whether the page is running as an installed app. Each workspace installs as
 * its own app scoped to its own prefix, so inside one the header offers only
 * that workspace: no picker for the others, and the logo goes to the
 * workspace's own front page rather than out of the app to the site's.
 */
const STANDALONE = "(display-mode: standalone)";
function subscribeStandalone(onChange: () => void) {
  const mq = window.matchMedia(STANDALONE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const useInstalledApp = () =>
  useSyncExternalStore(subscribeStandalone, () => window.matchMedia(STANDALONE).matches, () => false);

/**
 * Which tool app this window was opened as, if any. A tool app starts at its
 * page with ?app=<slug> (app/lib/toolApps.ts); that is kept for the session,
 * since the parameter is gone after the first click.
 */
const INSTALLED_TOOL_KEY = "icfb:installed-tool";
function installedToolSlug(): string | null {
  try {
    const slug = new URLSearchParams(window.location.search).get(APP_PARAM);
    if (slug) sessionStorage.setItem(INSTALLED_TOOL_KEY, slug);
    return sessionStorage.getItem(INSTALLED_TOOL_KEY);
  } catch {
    return null;
  }
}
const noSubscription = () => () => {};
const useInstalledTool = () => useSyncExternalStore(noSubscription, installedToolSlug, () => null);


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
  { href: "/music/songwriter", mode: "Music", text: "Songwriter", category: "Music", topLevel: true },
  { href: "/music/recorder", mode: "Music", text: "Recorder", category: "Music", topLevel: true },
  { href: "/music/progressions", mode: "Music", text: "Progressions", category: "Guitar", topLevel: true },
  { href: "/music/circle-of-fifths", mode: "Music", text: "Circle of Fifths", category: "Guitar", topLevel: true },
  { href: "/music/chord-chart", mode: "Music", text: "Chord Chart", category: "Guitar", topLevel: true },
  { href: "/music/chord-finder", mode: "Music", text: "Chord Finder", category: "Guitar", topLevel: true },
  { href: "/music/chord-practice", mode: "Music", text: "Chord Practice", category: "Guitar", topLevel: true },
  { href: "/music/scale-tool", mode: "Music", text: "Scales", category: "Guitar", topLevel: true },
  { href: "/music/tuner", mode: "Music", text: "Tuner", category: "Guitar", topLevel: true },
  { href: "/music/voice-range", mode: "Music", text: "Voice Range", category: "Guitar", topLevel: true },
  // Tools
  { href: "/trading/algo-backtest", mode: "Trading", text: "Backtester", category: "Tools", topLevel: true },
  { href: "/trading/trading-leaderboard", mode: "Trading", text: "Leaderboard", category: "Tools", topLevel: true },
  { href: "/trading/strategy-deployments", mode: "Trading", text: "Deployments", category: "Tools", topLevel: true },
  { href: "/workout/workout-tracker", mode: "Workout", text: "Workout", category: "Tools", topLevel: true },
  { href: "/workout/timer", mode: "Workout", text: "Timer", category: "Tools", topLevel: true },
  { href: "/education/tools", mode: "Education", text: "All tools", category: "Education", topLevel: true },
  { href: "/education/space-math", mode: "Education", text: "Space Math", category: "Education", topLevel: true },
  { href: "/education/letter-monster", mode: "Education", text: "Letter Monster", category: "Education", topLevel: true },
  { href: "/education/learning-progress", mode: "Education", text: "Learning Progress", category: "Education", topLevel: true },
  ...ANALYTICS_TABS.map(({ href, text }) => ({ href, text, mode: "Analytics" as const, category: "Tools" as const, topLevel: true, auth: true })),
  // Experiments
];

/**
 * The name of the tool a path is in (a song open in the songwriter is still
 * the Songwriter), for the header's top-left corner on phones: the page itself
 * no longer repeats it as a title.
 */
const PAGE_NAMES = [...TOOL_PAGES.map((t) => ({ href: t.path, name: t.name })), ...LINKS.map((l) => ({ href: l.href, name: l.text }))];
export function pageNameOf(path: string): string | undefined {
  let best: { href: string; name: string } | undefined;
  for (const p of PAGE_NAMES) {
    if ((path === p.href || path.startsWith(`${p.href}/`)) && (!best || p.href.length > best.href.length)) best = p;
  }
  return best?.name;
}

/** The hamburger button and the gap before it, in px. */
const HAMBURGER_SPACE = 40;

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

/**
 * The site's navigation, across the top of every page. It replaced a 16rem
 * sidebar that cost every tool that much width. On desktop each category is a
 * menu; below lg the whole list folds into one panel under the bar.
 */
export default function Header() {
  const pathname = usePathname();
  // Signing in comes back here; on the sign-in pages, to wherever they were already headed.
  const returnTo = useReturnTo();
  const here = pathname === "/login" || pathname === "/register" ? returnTo : pathname;
  const { user, loading: authLoading, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [MenuComponent, setMenuComponent] = useState<HeaderMenuModule["default"] | null>(null);
  const [firstOpen, setFirstOpen] = useState<Category | null>(null);
  /** The tool windows open, in stacking order: the last is in front. */
  const [windows, setWindows] = useState<string[]>([]);
  const [ToolWindows, setToolWindows] = useState<ToolWindowsModule["default"] | null>(null);
  const toFront = (href: string) => setWindows((w) => (w[w.length - 1] === href ? w : [...w.filter((h) => h !== href), href]));

  /**
   * A music tool's link opens it in a window over the page that is already up
   * (see WINDOW_TOOLS), so a song stays where it was, and can be dragged out
   * of the way. It is still a real link: a modified or middle click, or a
   * click on the tool's own page, goes to the page.
   */
  const linkProps = (href: string) =>
    !isWindowTool(href)
      ? {}
      : {
          "aria-haspopup": "dialog" as const,
          onPointerEnter: () => void loadToolWindows(),
          onClick: (e: React.MouseEvent) => {
            setMenuOpen(false);
            if (pathname === href || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            toFront(href);
            void loadToolWindows().then((m) => setToolWindows(() => m.default));
          },
        };

  // Opening a tool's page puts the header in that tool's mode; elsewhere the
  // last mode picked holds.
  // A workspace's pages (its front page included) are in its mode.
  const modeOf = (path: string): Mode | undefined => {
    const ws = workspaceOf(path);
    if (ws) return WORKSPACE_MODE[ws.id];
    return LINKS.find((l) => path === l.href || path.startsWith(`${l.href}/`))?.mode;
  };
  const workspace = workspaceOf(pathname);
  const installed = useInstalledApp();
  const toolSlugInApp = useInstalledTool();
  const tool = installed && toolSlugInApp ? toolApp(toolSlugInApp) : undefined;
  const inApp = installed && (!!workspace || !!tool);
  const pageName = pageNameOf(pathname);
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

  /**
   * Whether the mode's links fit on one line beside everything else in the
   * bar. When they don't (Music's eight on a laptop, say) the bar keeps the
   * hamburger instead of wrapping them onto two lines. The nav keeps its
   * place in the layout while hidden, so it can be measured either way; the
   * hamburger's own width is allowed for so the two states don't flip-flop.
   */
  const navRef = useRef<HTMLElement>(null);
  const navInnerRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  useLayoutEffect(() => {
    const nav = navRef.current;
    const inner = navInnerRef.current;
    if (!nav || !inner) return;
    const measure = () => {
      if (nav.clientWidth === 0) return; // below lg: the panel already handles it
      setCollapsed((was) => inner.scrollWidth > nav.clientWidth + (was ? HAMBURGER_SPACE : 0));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  // Signed out (or signed out since), Analytics isn't offered: fall back to Music.
  const shownMode: Mode = !user && mode === "Analytics" ? "Music" : mode;
  const visible = LINKS.filter((link) => link.mode === shownMode && (!link.auth || !!user));
  const topLinks = visible.filter((link) => link.topLevel);
  const groups = CATEGORIES.map((category) => ({
    category,
    items: visible.filter((link) => link.category === category && !link.topLevel),
  })).filter((g) => g.items.length > 0);

  // A top-level tool stays lit on its sub-pages too (a song open in the
  // songwriter is still the songwriter).
  // A link is current for its own pages, unless a deeper link (an Analytics tab under /analytics) owns the page.
  const owns = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const isCurrent = (href: string) => owns(href) && !LINKS.some((l) => l.href.startsWith(`${href}/`) && owns(l.href));

  const authButton =
    user ? (
      <Button data-track='header.sign-out' variant='ghost' onClick={signOut} aria-label='Sign out' title='Sign out'>
        <LogOut className='h-4 w-4' />
        {/* Icon only on narrower desktops, so Music's links fit beside it. */}
        <span className='lg:max-[1439px]:hidden'>Sign out</span>
      </Button>
    ) : (
      <Button asChild variant='ghost'>
        <Link data-track='header.sign-in' href={authHref("/login", here)} aria-label='Sign in' title='Sign in'>
          <LogIn className='h-4 w-4' />
          <span className='lg:max-[1439px]:hidden'>Sign in</span>
        </Link>
      </Button>
    );

  return (
    // Above any tool window while its menu panel is open, so the panel can be used.
    <header
      className={cn(
        "relative shrink-0 border-b border-line-subtle bg-surface-sunken text-ink-primary print:hidden",
        menuOpen ? "z-[200]" : "z-40"
      )}
    >
      <div className='flex h-12 items-center gap-2 px-3 sm:px-4'>
        <Link
          data-track='header.logo'
          href={tool ? tool.tool.path : inApp && workspace ? `/${workspace.id}` : "/"}
          className={cn(
            "min-w-0 truncate font-display text-14 font-semibold uppercase tracking-[0.18em] text-primary-text lg:shrink-0",
            focusRing
          )}
        >
          {tool ? (
            tool.tool.name
          ) : (
            <>
              {/* On a phone, the open tool's name; on a desktop the nav already lights it. */}
              {pageName && <span className='lg:hidden'>{pageName}</span>}
              <span className={cn(pageName && "hidden lg:inline")}>
                {inApp && workspace ? (
                  workspace.shortName
                ) : (
                  <>
                    <span className='hidden sm:inline'>iCodeForBananas</span>
                    <span className='sm:hidden'>iCFB</span>
                  </>
                )}
              </span>
            </>
          )}
        </Link>

        {/* Below lg the mode switch is the icon bar along the bottom instead. */}
        {!inApp && (
          <div className='hidden lg:contents'>
            <ModePicker modes={user ? MODES : PUBLIC_MODES} value={shownMode} onChange={setMode} />
          </div>
        )}

        <nav
          data-track-view='header.nav'
          ref={navRef}
          className={cn("hidden min-w-0 flex-1 overflow-hidden lg:flex", collapsed && "invisible")}
          aria-label='Main'
          aria-hidden={collapsed || undefined}
        >
          <div ref={navInnerRef} className='flex w-max shrink-0 items-center gap-1'>
          {topLinks.map(({ href, text }) => (
            <Link
              data-track='header.nav-link'
              key={href}
              href={href}
              aria-current={isCurrent(href) ? "page" : undefined}
              className={cn(
                "flex h-8 items-center whitespace-nowrap rounded-md px-2.5 text-13 font-medium",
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
              "flex h-8 items-center gap-1 whitespace-nowrap rounded-md px-2.5 text-13 font-medium",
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
                data-track='header.first-open'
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
          </div>
        </nav>

        <div className='ml-auto flex shrink-0 items-center gap-1'>
          <div className='hidden lg:block'>{authButton}</div>
          {/* Signed out only, and not until auth has answered, so a signed-in
              visitor never sees it flash. On every screen size: it is the one
              thing a new visitor came to the corner for. */}
          {!authLoading && !user && (
            <Button asChild variant='primary' size='sm' className='ml-1'>
              <Link data-track='header.create-account' href={authHref("/register", here)} aria-current={pathname === "/register" ? "page" : undefined}>
                <UserPlus className='h-4 w-4' />
                Create account
              </Link>
            </Button>
          )}
          <Button
            data-track='header.menu-open'
            variant='ghost'
            size='icon'
            className={cn(!collapsed && "lg:hidden")}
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
            data-track='header.menu-open-2'
            className={cn("fixed inset-x-0 top-12 bottom-0 bg-surface-sunken/70", !collapsed && "lg:hidden")}
            onClick={() => setMenuOpen(false)}
            aria-hidden
          />
          <nav
            data-track-view='header.mobile-nav'
            id='mobile-nav'
            aria-label='Main'
            className={cn(
              "absolute inset-x-0 top-full max-h-[calc(100dvh-3rem)] overflow-y-auto border-b border-line-subtle bg-surface-sunken p-4 shadow-overlay",
              !collapsed && "lg:hidden"
            )}
          >
            {topLinks.length > 0 && (
              <div className='mb-5 grid grid-cols-2 gap-x-4'>
                {topLinks.map(({ href, text }) => (
                  <Link
                    data-track='header.menu-open-3'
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
                      data-track='header.menu-open-4'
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
            <div className='mt-4 border-t border-line-subtle pt-4 lg:hidden'>{authButton}</div>
          </nav>
        </>
      )}

      {!inApp && <ModeBar modes={PUBLIC_MODES} value={shownMode} onChange={setMode} />}

      {ToolWindows && windows.length > 0 && (
        <ToolWindows open={windows} onFocus={toFront} onClose={(href) => setWindows((w) => w.filter((h) => h !== href))} />
      )}
    </header>
  );
}
