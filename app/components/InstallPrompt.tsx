"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Bento } from "@/app/components/ui/bento";
import { track } from "@/app/lib/analytics";
import { workspaceOf } from "@/app/lib/workspaces";
import { toolAppOf, toolIcon } from "@/app/lib/toolApps";

/** The app a page installs as: its tool's own, else its workspace's. */
function appOf(pathname: string): { id: string; name: string; icon: string } | null {
  const tool = toolAppOf(pathname);
  if (tool) return { id: `tool:${tool.slug}`, name: tool.tool.name, icon: toolIcon(tool.slug, "192") };
  const ws = workspaceOf(pathname);
  return ws ? { id: ws.id, name: ws.name, icon: `/icons/${ws.id}-192.png` } : null;
}

/**
 * What Chrome fires once a site meets its install criteria — a manifest with
 * PNG icons, a service worker with a fetch handler, and HTTPS. Not in the DOM
 * lib, since only Chromium implements it.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

declare global {
  interface Window {
    /** Parked by the inline script in the root layout; see the note there. */
    __installPromptEvent?: BeforeInstallPromptEvent | null;
  }
}

/**
 * iPhone and iPad browsers never fire beforeinstallprompt: the only way in is
 * Share, then Add to Home Screen. There the card says so instead. (iPadOS
 * reports itself as a Mac, so a touch screen gives it away.)
 */
function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && navigator.standalone === true);
const noSubscription = () => () => {};
/** An iPhone or iPad browser tab, where the card gives the Share steps. */
const useIosBrowser = () => useSyncExternalStore(noSubscription, () => isIos() && !isStandalone(), () => false);

/** How long "Not now" keeps the card away. */
const SNOOZE_DAYS = 30;
/** Per app: "Not now" on Music leaves Workout's card, and the Tuner's, alone. */
const snoozeKey = (workspace: string) => `installPrompt:${workspace}:snoozedUntil`;

function snoozed(workspace: string): boolean {
  try {
    const until = localStorage.getItem(snoozeKey(workspace));
    return !!until && Date.now() < parseInt(until);
  } catch {
    return false;
  }
}

function snooze(workspace: string) {
  try {
    localStorage.setItem(snoozeKey(workspace), String(Date.now() + SNOOZE_DAYS * 24 * 60 * 60 * 1000));
  } catch {}
}

/**
 * Registers the service worker and offers the browser's own install dialog.
 *
 * Chrome hands the prompt over to the page rather than showing it itself, so
 * catching the event is the only way to get the native "Install app" sheet on
 * Android. The card below is just the doorway — tapping Install opens Chrome's
 * dialog, not one of ours.
 */
export default function InstallPrompt() {
  // A tool page installs as that tool (app/lib/toolApps.ts), any other
  // workspace page as the workspace (app/lib/workspaceManifest.ts).
  const workspace = appOf(usePathname() ?? "/");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const ios = useIosBrowser();
  /** Bumped by a snooze on iOS, so the card re-reads it. */
  const [, setSnoozes] = useState(0);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      // `next dev` keeps a chunk's URL across edits, so sw.js's cache-first
      // rule for /_next/static would keep serving the code from before them.
      // Run without a service worker here, and drop any an earlier visit left.
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => registrations.forEach((registration) => registration.unregister()))
        .catch(() => {});
      caches
        .keys()
        .then((keys) => keys.forEach((key) => caches.delete(key)))
        .catch(() => {});
      return;
    }
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // No service worker means no install offer, which is the status quo.
      });
    };
    if (document.readyState === "complete") register();
    else {
      window.addEventListener("load", register);
      return () => window.removeEventListener("load", register);
    }
  }, []);

  useEffect(() => {
    // Already running as an installed app — there's nothing to offer.
    if (isStandalone() || isIos()) return;

    // The event usually landed before this component existed, so start by
    // taking whatever the layout parked on the window.
    const adopt = () => {
      const event = window.__installPromptEvent;
      if (!event) return;
      setDeferred(event);
      // Read at the time: the page may have moved to another workspace since mount.
      const here = appOf(window.location.pathname);
      if (here && !snoozed(here.id)) {
        setVisible((was) => {
          if (!was) track("install_prompt_shown");
          return true;
        });
      }
    };
    const onBeforeInstallPrompt = (e: Event) => {
      // Chrome's own mini-infobar goes away the moment this is preventDefault'd,
      // and the event becomes ours to fire whenever the card is tapped.
      e.preventDefault();
      window.__installPromptEvent = e as BeforeInstallPromptEvent;
      adopt();
    };
    const onInstalled = () => {
      track("app_installed");
      window.__installPromptEvent = null;
      setDeferred(null);
      setVisible(false);
    };

    adopt();
    window.addEventListener("installpromptready", adopt);
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("installpromptready", adopt);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!deferred) return;
    setVisible(false);
    track("install_prompt_click");
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    track("install_prompt_result", { outcome });
    // A prompt can only be fired once; Chrome sends a fresh event if the app
    // is still installable later.
    window.__installPromptEvent = null;
    setDeferred(null);
    if (outcome === "dismissed" && workspace) snooze(workspace.id);
  }, [deferred, workspace]);

  const dismiss = () => {
    track("install_prompt_dismiss");
    if (workspace) snooze(workspace.id);
    // On iOS the snooze alone hides it, so the next app's pages still offer theirs.
    if (ios) setSnoozes((n) => n + 1);
    else setVisible(false);
  };

  // On iOS it shows on every app's pages until that app is snoozed, so moving
  // to another app offers that one.
  if (!workspace || snoozed(workspace.id) || (ios ? false : !visible || !deferred)) return null;

  return (
    <div className='fixed bottom-[calc(1rem+var(--mode-bar-h,0px))] left-4 right-4 z-[70] sm:left-auto sm:w-80 print:hidden'>
      {/* An overlay, so it takes the overlay surface and the overlay shadow —
          the one place a shadow is allowed to be noticeable, because this has
          to read as detached from whatever page is behind it. */}
      <Bento className='p-0 shadow-overlay'>
        <div className='flex items-start gap-3 p-4'>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={workspace.icon} alt='' className='h-10 w-10 shrink-0 rounded-lg' />
          <div className='min-w-0 flex-1'>
            <p className='text-13 font-medium text-ink-primary'>Install {workspace.name}</p>
            <p className='mt-1 text-12 text-ink-muted'>
              {ios ? (
                <>
                  Tap <Share className='inline h-3.5 w-3.5 -translate-y-px' aria-label='Share' /> Share, then Add to Home Screen. It opens full screen, on its own.
                </>
              ) : (
                "Add it to your home screen — full screen, no address bar."
              )}
            </p>
          </div>
          <Button
            data-track='install-prompt.dismiss-install-offer'
            variant='ghost'
            size='icon'
            onClick={dismiss}
            aria-label='Dismiss install offer'
            className='-mr-1 -mt-1'
          >
            <X className='h-4 w-4' />
          </Button>
        </div>
        <div className='flex gap-2 px-4 pb-4'>
          {ios ? (
            <Button data-track='install-prompt.got-it' variant='secondary' size='lg' onClick={dismiss} className='flex-1'>
              Got it
            </Button>
          ) : (
            <>
              <Button data-track='install-prompt.not-now' variant='secondary' size='lg' onClick={dismiss} className='flex-1'>
                Not now
              </Button>
              <Button data-track='install-prompt.install' variant='primary' size='lg' onClick={install} className='flex-[2]'>
                <Download className='h-4 w-4' />
                Install
              </Button>
            </>
          )}
        </div>
      </Bento>
    </div>
  );
}
