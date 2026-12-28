"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, LogIn, LogOut, UserPlus } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { useAuth } from "@/app/hooks/useAuth";
import { cn } from "@/app/lib/utils";
import WorkspaceMenu, { COLORS, ICONS, focusRing, type MenuLink } from "./WorkspaceMenu";
import { isWindowTool } from "./toolWindow/tools";
import { authHref, useReturnTo } from "@/app/lib/useReturnTo";
import { ANALYTICS_TABS } from "@/app/analytics/_lib/tabs";
import { WORKSPACES, workspaceOf, type WorkspaceId } from "@/app/lib/workspaces";
import { APP_PARAM, toolApp } from "@/app/lib/toolApps";
import { TOOL_PAGES } from "@/app/lib/seo";

type ToolWindowsModule = typeof import("./toolWindow/ToolWindows");
/** The tool windows load on first use (see WINDOW_TOOLS). */
const loadToolWindows = (): Promise<ToolWindowsModule> => import("./toolWindow/ToolWindows");

/** Each workspace is a button in the header that opens a menu of its tools. */
type Mode = "Music" | "Trading" | "Workout" | "Education" | "Analytics";

const MODES: Mode[] = ["Music", "Trading", "Workout", "Education", "Analytics"];
/** Analytics is for signed-in people only; its one page is behind sign-in too. */
const PUBLIC_MODES: Mode[] = MODES.filter((m) => m !== "Analytics");

/** The header mode for each workspace (app/lib/workspaces.ts). */
const WORKSPACE_MODE: Record<WorkspaceId, Mode> = { music: "Music", workout: "Workout", trading: "Trading", education: "Education" };
const MODE_WORKSPACE = Object.fromEntries(Object.entries(WORKSPACE_MODE).map(([id, m]) => [m, id])) as Partial<Record<Mode, WorkspaceId>>;

/** A tool's description, cut to its first sentence for the menu. */
const firstSentence = (s: string) => s.match(/^.*?[.!?](\s|$)/)?.[0].trim() ?? s;
const DESCRIPTIONS = new Map(TOOL_PAGES.map((t) => [t.path, firstSentence(t.description)]));

/** A mode's menu: its header links, then every other tool page in its workspace. */
function menuOf(mode: Mode, signedIn: boolean): { links: MenuLink[]; more: MenuLink[] } {
  const links = LINKS.filter((l) => l.mode === mode && (!l.auth || signedIn)).map((l) => ({
    href: l.href,
    text: l.text,
    description: DESCRIPTIONS.get(l.href),
  }));
  const ws = MODE_WORKSPACE[mode];
  const more = ws
    ? TOOL_PAGES.filter((t) => t.path.startsWith(`/${ws}/`) && !links.some((l) => l.href === t.path)).map((t) => ({ href: t.path, text: t.name }))
    : [];
  return { links, more };
}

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
  mode: Mode;
  auth?: boolean;
}[] = [
  // Songwriter and Recorder lead. The guitar tools follow in the order a song
  // takes shape: pick a progression, place it in a key, voice the chords,
  // find the melody's scale.
  { href: "/music/songwriter", mode: "Music", text: "Songwriter" },
  { href: "/music/recorder", mode: "Music", text: "Recorder" },
  { href: "/music/progressions", mode: "Music", text: "Progressions" },
  { href: "/music/circle-of-fifths", mode: "Music", text: "Circle of Fifths" },
  { href: "/music/chord-chart", mode: "Music", text: "Chord Chart" },
  { href: "/music/chord-finder", mode: "Music", text: "Chord Finder" },
  { href: "/music/chord-practice", mode: "Music", text: "Chord Practice" },
  { href: "/music/scale-tool", mode: "Music", text: "Scales" },
  { href: "/music/tuner", mode: "Music", text: "Tuner" },
  { href: "/music/voice-range", mode: "Music", text: "Voice Range" },
  // Tools
  { href: "/trading/algo-backtest", mode: "Trading", text: "Backtester" },
  { href: "/trading/trading-leaderboard", mode: "Trading", text: "Leaderboard" },
  { href: "/trading/strategy-deployments", mode: "Trading", text: "Deployments" },
  { href: "/workout/workout-tracker", mode: "Workout", text: "Workout" },
  { href: "/workout/timer", mode: "Workout", text: "Timer" },
  { href: "/education/tools", mode: "Education", text: "All tools" },
  { href: "/education/space-math", mode: "Education", text: "Space Math" },
  { href: "/education/letter-monster", mode: "Education", text: "Letter Monster" },
  { href: "/education/learning-progress", mode: "Education", text: "Learning Progress" },
  ...ANALYTICS_TABS.map(({ href, text }) => ({ href, text, mode: "Analytics" as const, auth: true })),
];

/**
 * The name of the tool a path is in (a song open in the songwriter is still
 * the Songwriter), for the header's top-left corner: the page itself
 * no longer repeats it as a title.
 */
const PAGE_NAMES = [
  ...TOOL_PAGES.map((t) => ({ href: t.path, name: t.name })),
  ...LINKS.map((l) => ({ href: l.href, name: l.text })),
  // Not a tool, but a page of its own: without it the corner repeats the workspace.
  { href: "/music/songs", name: "Songs" },
];
function pageNameOf(path: string): string | undefined {
  let best: { href: string; name: string } | undefined;
  for (const p of PAGE_NAMES) {
    if ((path === p.href || path.startsWith(`${p.href}/`)) && (!best || p.href.length > best.href.length)) best = p;
  }
  return best?.name;
}

/**
 * The site's navigation, one bar across the top of every page. Each workspace
 * is a button in it; a button opens that workspace's tools in a panel that
 * floats over the page, and a second press, Escape, a click outside or a
 * new page closes it.
 */
export default function Header() {
  const pathname = usePathname();
  // Signing in comes back here; on the sign-in pages, to wherever they were already headed.
  const returnTo = useReturnTo();
  const here = pathname === "/login" || pathname === "/register" ? returnTo : pathname;
  const { user, loading: authLoading, signOut } = useAuth();
  /** The workspace whose menu is open, if any. */
  const [openMode, setOpenMode] = useState<Mode | null>(null);
  const [menuLeft, setMenuLeft] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Partial<Record<Mode, HTMLButtonElement | null>>>({});
  /** The tool windows open, in stacking order: the last is in front. */
  const [windows, setWindows] = useState<string[]>([]);
  const [ToolWindows, setToolWindows] = useState<ToolWindowsModule["default"] | null>(null);
  const toFront = (href: string) => setWindows((w) => (w[w.length - 1] === href ? w : [...w.filter((h) => h !== href), href]));
  const closeMenu = () => setOpenMode(null);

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
            if (pathname === href || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            toFront(href);
            void loadToolWindows().then((m) => setToolWindows(() => m.default));
          },
        };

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
  // In a tool's installed app, its own pages show its name; anywhere else
  // that app wanders to shows where it is. A workspace's front page shows
  // the workspace.
  const inTool = !!tool && (pathname === tool.tool.path || pathname.startsWith(`${tool.tool.path}/`));
  const pageName = inTool ? tool.tool.name : (pageNameOf(pathname) ?? workspace?.shortName);
  const currentMode = modeOf(pathname);
  // An installed workspace app offers only its own workspace.
  const appMode = inApp ? (tool ? modeOf(tool.tool.path) : currentMode) : undefined;
  const modes: Mode[] = appMode ? [appMode] : user ? MODES : PUBLIC_MODES;

  // Close the menu whenever the page changes, back/forward included.
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpenMode(null);
  }

  useEffect(() => {
    if (!openMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenMode(null);
      buttonRefs.current[openMode]?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openMode]);

  /** Opens a workspace's menu under its button, kept on screen; a second press closes it. */
  const toggle = (m: Mode) => {
    if (openMode === m) return setOpenMode(null);
    const bar = barRef.current?.getBoundingClientRect();
    const btn = buttonRefs.current[m]?.getBoundingClientRect();
    if (bar && btn) {
      const width = Math.min(576, bar.width - 16);
      setMenuLeft(Math.max(8, Math.min(btn.left - bar.left, bar.width - width - 8)));
    }
    setOpenMode(m);
  };

  // A link is current for its own pages, unless a deeper link (an Analytics tab under /analytics) owns the page.
  const owns = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const allHrefs = [...LINKS.map((l) => l.href), ...TOOL_PAGES.map((t) => t.path)];
  const isCurrent = (href: string) => owns(href) && !allHrefs.some((h) => h !== href && h.startsWith(`${href}/`) && owns(h));

  const authButton =
    user ? (
      <Button data-track='header.sign-out' variant='ghost' onClick={signOut} aria-label='Sign out' title='Sign out'>
        <LogOut className='h-4 w-4' />
        <span className='hidden 2xl:inline'>Sign out</span>
      </Button>
    ) : (
      <Button asChild variant='ghost'>
        <Link data-track='header.sign-in' href={authHref("/login", here)} aria-label='Sign in' title='Sign in'>
          <LogIn className='h-4 w-4' />
          <span className='hidden 2xl:inline'>Sign in</span>
        </Link>
      </Button>
    );

  const open = openMode ? menuOf(openMode, !!user) : null;
  const openWs = openMode ? MODE_WORKSPACE[openMode] : undefined;

  return (
    // Above any tool window while a menu is open, so the menu can be used.
    <header
      className={cn(
        "relative shrink-0 border-b border-line-subtle bg-surface-sunken text-ink-primary print:hidden",
        openMode ? "z-[200]" : "z-40"
      )}
    >
      <div ref={barRef} className='relative flex h-12 items-center gap-1 px-2 sm:gap-2 sm:px-4'>
        <Link
          data-track='header.logo'
          href={tool ? tool.tool.path : inApp && workspace ? `/${workspace.id}` : "/"}
          className={cn(
            "min-w-0 shrink truncate pl-1 font-display text-14 font-semibold uppercase tracking-[0.18em] text-primary-text md:max-w-[16rem] xl:max-w-[20rem]",
            focusRing
          )}
        >
          {/* The open tool's or workspace's name, in place of the site's. */}
          {pageName ?? (
            <>
              <span className='hidden sm:inline'>iCodeForBananas</span>
              <span className='sm:hidden'>iCFB</span>
            </>
          )}
        </Link>

        <nav data-track-view='header.workspaces' aria-label='Workspaces' className='ml-auto flex shrink-0 items-center gap-0.5 md:ml-2'>
          {modes.map((m) => {
            const Icon = ICONS[m];
            const here = m === currentMode;
            const isOpen = m === openMode;
            return (
              <button
                key={m}
                ref={(el) => {
                  buttonRefs.current[m] = el;
                }}
                data-track='header.workspace'
                type='button'
                onClick={() => toggle(m)}
                aria-expanded={isOpen}
                aria-controls={isOpen ? "workspace-menu" : undefined}
                aria-label={`${m} tools`}
                title={m}
                className={cn(
                  "flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-md text-13 font-medium md:h-8 md:px-2.5 [@media(pointer:coarse)]:h-10",
                  "transition-colors duration-120 ease-ui motion-reduce:transition-none",
                  focusRing,
                  isOpen || here ? "bg-surface-overlay text-ink-primary" : "text-ink-muted hover:bg-surface-overlay hover:text-ink-primary"
                )}
              >
                {Icon && <Icon className='h-5 w-5 md:h-4 md:w-4' aria-hidden style={isOpen || here ? { color: COLORS[m] } : undefined} />}
                <span className='hidden md:inline'>{m}</span>
                <ChevronDown className={cn("hidden h-3.5 w-3.5 transition-transform md:block", isOpen && "rotate-180")} aria-hidden />
              </button>
            );
          })}
        </nav>

        <div className='flex shrink-0 items-center gap-1 md:ml-auto'>
          {authButton}
          {/* Signed out only, and not until auth has answered, so a signed-in
              visitor never sees it flash. On a phone, just its icon. */}
          {!authLoading && !user && (
            <Button asChild variant='primary' size='sm' className='ml-1 max-sm:w-10 max-sm:px-0'>
              <Link data-track='header.create-account' href={authHref("/register", here)} aria-current={pathname === "/register" ? "page" : undefined}>
                <UserPlus className='h-4 w-4' />
                <span className='max-sm:sr-only'>Create account</span>
              </Link>
            </Button>
          )}
        </div>

        {open && openMode && (
          <>
            {/* A click anywhere off the menu closes it; on a phone it also dims the page. */}
            <div
              data-track='header.workspace-menu-close'
              className='fixed inset-x-0 top-12 bottom-0 bg-surface-sunken/60 md:bg-transparent'
              onClick={closeMenu}
              aria-hidden
            />
            <WorkspaceMenu
              id='workspace-menu'
              mode={openMode}
              blurb={openWs ? WORKSPACES[openWs].description : "Your activity across the site."}
              home={openWs && !inApp ? `/${openWs}` : undefined}
              links={open.links}
              more={open.more}
              left={menuLeft}
              isCurrent={isCurrent}
              linkProps={linkProps}
              onNavigate={closeMenu}
            />
          </>
        )}
      </div>

      {ToolWindows && windows.length > 0 && (
        <ToolWindows open={windows} onFocus={toFront} onClose={(href) => setWindows((w) => w.filter((h) => h !== href))} />
      )}
    </header>
  );
}
