"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ChevronRight, Download, Plus, RefreshCw, RotateCcw, Trash2, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { ToggleButton } from "@/app/components/ui/toggle-button";
import { EVENTS_KEY, tracker } from "../_lib/tracker";
import { loadRemoteEvents, type RemoteResult } from "../_lib/remote";
import { pageTimes, pageVisits, type PageTime } from "../_lib/pageTime";
import { tabById, type AnalyticsTab } from "../_lib/tabs";
import { backendConfigured } from "@/utils/backend/config";
import HangUps from "./HangUps";
import InfoPopover from "./InfoPopover";
import { INTENT_COLOR_CSS } from "./intentColors";
import JourneyMap from "./JourneyMap";
import SessionChains from "./SessionChains";
import {
  actionCounts,
  annotateIntents,
  bottlenecks,
  formatDuration,
  funnel,
  intentOf,
  intentPaths,
  INTENTS,
  intentSessions,
  intentSummary,
  intentVisits,
  median,
  sessionize,
  stepKey,
  suggestFunnel,
  transitions,
  type Intent,
  type IntentPath,
  type IntentSummary,
  type Session,
  type UiEvent,
} from "../_lib/journey";
import { cn } from "@/app/lib/utils";

const WORKSPACES = ["All", "Home", "Music", "Trading", "Workout", "Education", "Other"] as const;
type Workspace = (typeof WORKSPACES)[number];

const RANGES = [
  { id: "24h", label: "24 hours", ms: 24 * 3600_000 },
  { id: "7d", label: "7 days", ms: 7 * 24 * 3600_000 },
  { id: "30d", label: "30 days", ms: 30 * 24 * 3600_000 },
  { id: "all", label: "All time", ms: Infinity },
] as const;
type RangeId = (typeof RANGES)[number]["id"];

const FUNNEL_KEY = "analytics-funnel-steps";
const INTENT_FUNNEL_KEY = "analytics-intent-funnel-steps";

const card = "rounded-lg border border-line-subtle bg-surface-raised p-4 sm:p-5";
const selectClass =
  "h-8 rounded-md border border-line-subtle bg-surface-base px-2 text-13 text-ink-primary focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus";

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

/** "auto.button.save" reads as untagged; everything else is a hand-checked name. */
function isAuto(key: string): boolean {
  return key.startsWith("auto.");
}

function useEvents(): [UiEvent[], () => void] {
  const [events, setEvents] = useState<UiEvent[]>(() => tracker.events());
  const reload = useCallback(() => setEvents(tracker.events()), []);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === EVENTS_KEY) reload();
    };
    window.addEventListener("storage", onStorage);
    const unsubscribe = tracker.subscribe(reload);
    return () => {
      window.removeEventListener("storage", onStorage);
      unsubscribe();
    };
  }, [reload]);
  return [events, reload];
}

type Source = "everyone" | "device";

/** Everyone's events from the backend, reloaded when `since` changes or on refresh(). */
function useRemoteEvents(enabled: boolean, since: number): [RemoteResult | null, () => void] {
  const [result, setResult] = useState<RemoteResult | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loadRemoteEvents(since).then((r) => {
      if (!cancelled) setResult(r);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, since, tick]);
  const refresh = useCallback(() => {
    setResult(null);
    setTick((t) => t + 1);
  }, []);
  return [enabled ? result : null, refresh];
}

/**
 * A filter that holds across the Analytics tabs: each tab is its own route,
 * so its state lives in sessionStorage rather than the component.
 */
function useFilter<T>(name: string, initial: T): [T, (v: T) => void] {
  const key = `analytics-filter-${name}`;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  const set = useCallback(
    (v: T) => {
      setValue(v);
      try {
        sessionStorage.setItem(key, JSON.stringify(v));
      } catch {
        // Not kept across tabs; still applied here.
      }
    },
    [key],
  );
  return [value, set];
}

/** ?intent= or ?action= on the hang-ups tab, set when another tab sends someone there. */
function focusFromUrl(): { intent: Intent | null; action: string | null } {
  if (typeof location === "undefined") return { intent: null, action: null };
  const q = new URLSearchParams(location.search);
  const intent = q.get("intent");
  return { intent: intent && (INTENTS as readonly string[]).includes(intent) ? (intent as Intent) : null, action: q.get("action") };
}

export default function AnalyticsContent({ tab }: { tab: AnalyticsTab }) {
  const router = useRouter();
  const [localEvents] = useEvents();
  const [source, setSource] = useFilter<Source>("source", backendConfigured ? "everyone" : "device");
  const [workspace, setWorkspace] = useFilter<Workspace>("workspace", "All");
  const [intent, setIntent] = useFilter<Intent | "All">("intent", "All");
  // What the hang-ups panel is looking at: picked there, or sent from the journey map or a funnel.
  const [focusIntent, setFocusIntent] = useState<Intent | null>(() => focusFromUrl().intent);
  const [focusAction, setFocusAction] = useState<string | null>(() => focusFromUrl().action);
  const openHangUps = (q: { intent?: Intent; action?: string }) => router.push(`/analytics/hang-ups?${new URLSearchParams(q as Record<string, string>)}`);
  const [range, setRange] = useFilter<RangeId>("range", "7d");
  const [byLabel, setByLabel] = useFilter("by-label", false);
  // Section views say what was on screen; off by default so journeys stay a chain of decisions.
  const [withSections, setWithSections] = useFilter("with-sections", false);
  const title = tabById(tab)?.text ?? "Analytics";
  const [now, setNow] = useState(() => Date.now());
  const since = now - (RANGES.find((r) => r.id === range)?.ms ?? Infinity);
  const [remote, refreshRemote] = useRemoteEvents(source === "everyone", since);
  const events = useMemo(
    () => (source === "device" ? localEvents : remote?.status === "ok" ? remote.events : []),
    [source, localEvents, remote],
  );

  const annotated = useMemo(() => annotateIntents(events), [events]);
  const filtered = useMemo(() => {
    return annotated.filter(
      (e) =>
        e.t >= since &&
        (withSections || e.kind !== "section") &&
        (workspace === "All" || e.workspace === workspace) &&
        (intent === "All" || intentOf(e) === intent),
    );
  }, [annotated, workspace, intent, since, withSections]);

  const sessions = useMemo(() => sessionize(filtered), [filtered]);
  // Page time is measured over whole sessions, so a filtered-out page still ends the view before it.
  const pageRows = useMemo(() => {
    if (tab !== "time-on-page") return [];
    const all = sessionize(annotated.filter((e) => e.t >= since));
    return pageTimes(
      pageVisits(all).filter((v) => (workspace === "All" || v.workspace === workspace) && (intent === "All" || v.intent === intent)),
    );
  }, [tab, annotated, since, workspace, intent]);
  const counts = useMemo(() => actionCounts(sessions, byLabel), [sessions, byLabel]);
  const pairs = useMemo(() => transitions(sessions, byLabel).slice(0, 15), [sessions, byLabel]);
  const intentLevel = useMemo(() => intentSessions(sessions), [sessions]);
  const intentRows = useMemo(() => intentSummary(intentVisits(sessions)), [sessions]);
  const paths = useMemo(() => intentPaths(sessions), [sessions]);
  const waits = useMemo(() => bottlenecks(sessions, byLabel), [sessions, byLabel]);
  const slowAfter = useMemo(() => new Map(waits.flatMap((w) => (w.p90Ms == null ? [] : [[w.key, w.p90Ms] as const]))), [waits]);

  const clicks = filtered.filter((e) => e.kind === "click");
  const tagged = clicks.filter((e) => !isAuto(e.action)).length;
  const medianLength = median(sessions.map((s) => s.end - s.start));

  return (
    <div data-track-view={`analytics.${tab}`} className='analytics-viz flex w-full flex-1 flex-col px-4 py-6 text-ink-primary sm:px-6 lg:px-8'>
      <style>{INTENT_COLOR_CSS}</style>
      <div className='mb-6 flex flex-wrap items-end justify-between gap-4'>
        <div>
          <div className='flex items-center gap-2'>
            <h1 className='font-display text-24 font-semibold sm:text-32'>{title}</h1>
            <InfoPopover label={title}>
              {source === "everyone"
                ? `Every click and page view from every visitor, signed in or not, start to finish.${remote?.status === "ok" && remote.truncated ? " Showing the newest 50,000 events; pick a shorter range to see all of it." : ""}`
                : "Every click and page view in this browser, start to finish."}
            </InfoPopover>
          </div>
        </div>
        <DataActions events={events} canClear={source === "device"} />
      </div>

      <div className='mb-6 flex flex-wrap items-center gap-3'>
        {backendConfigured && (
          <div className='flex items-center gap-1' role='group' aria-label='Whose events'>
            <ToggleButton data-track='analytics.source-everyone' size='sm' pressed={source === "everyone"} onClick={() => setSource("everyone")}>
              Everyone
            </ToggleButton>
            <ToggleButton data-track='analytics.source-device' size='sm' pressed={source === "device"} onClick={() => setSource("device")}>
              This browser
            </ToggleButton>
            {source === "everyone" && (
              <Button
                data-track='analytics.refresh'
                size='icon-sm'
                variant='ghost'
                aria-label='Reload events'
                title='Reload events'
                onClick={() => {
                  setNow(Date.now());
                  refreshRemote();
                }}
              >
                <RefreshCw className='h-4 w-4' aria-hidden />
              </Button>
            )}
          </div>
        )}
        <label className='flex items-center gap-2 text-13 text-ink-muted'>
          Workspace
          <select data-track='analytics.workspace' className={selectClass} value={workspace} onChange={(e) => setWorkspace(e.target.value as Workspace)}>
            {WORKSPACES.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </label>
        <label className='flex items-center gap-2 text-13 text-ink-muted'>
          Intention
          <select data-track='analytics.intent' className={selectClass} value={intent} onChange={(e) => setIntent(e.target.value as Intent | "All")}>
            <option value='All'>All</option>
            {INTENTS.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </label>
        <div className='flex gap-1' role='group' aria-label='Time range'>
          {RANGES.map((r) => (
            <ToggleButton data-track='analytics.range' key={r.id} size='sm' pressed={range === r.id} onClick={() => setRange(r.id)}>
              {r.label}
            </ToggleButton>
          ))}
        </div>
        <label className='flex items-center gap-2 text-13 text-ink-muted'>
          <input data-track='analytics.split-by-label' type='checkbox' checked={byLabel} onChange={(e) => setByLabel(e.target.checked)} />
          Tell apart same control by its text
        </label>
        <label className='flex items-center gap-2 text-13 text-ink-muted'>
          <input data-track='analytics.with-sections' type='checkbox' checked={withSections} onChange={(e) => setWithSections(e.target.checked)} />
          Include sections seen
        </label>
      </div>

      <div className='mb-6 grid grid-cols-2 gap-3 md:grid-cols-4'>
        <Stat label='Sessions' value={String(sessions.length)} />
        <Stat label='Clicks' value={String(clicks.length)} />
        <Stat label='Median session' value={formatDuration(medianLength)} />
        <Stat label='Clicks on tagged controls' value={clicks.length ? pct(tagged / clicks.length) : "–"} />
      </div>

      {source === "everyone" && remote?.status !== "ok" ? (
        <p className={cn(card, "text-ink-muted")} role='status'>
          {!remote
            ? "Loading everyone's events…"
            : remote.status === "not-viewer"
              ? "Your account isn't an analytics viewer, so it can't see other visitors' events. Add it to analytics_viewers, or switch to This browser."
              : `Couldn't load events: ${remote.message}`}
        </p>
      ) : !events.length ? (
        <p className={cn(card, "text-ink-muted")}>
          Nothing recorded yet. Use any tool in Music, Trading, Workout or Education and its clicks show up here as journeys.
        </p>
      ) : (
        <div className='flex flex-col gap-6'>
          {tab === "journeys" && (
            <>
              <section data-track-view='analytics.map' className={card} aria-labelledby='map-h'>
                <div className='mb-3 flex items-center gap-2'>
                  <h2 id='map-h' className='font-display text-20 font-semibold'>
                    Journey map
                  </h2>
                  <InfoPopover label='Journey map'>
                    Every session as a chain of intentions, step by step. Bar height is sessions; ribbons are where they went next; height with no ribbon out is sessions that ended there. Point at a step to see where its sessions went next; click it to see which actions held people up there.
                  </InfoPopover>
                </div>
                <JourneyMap sessions={sessions} selected={null} onSelect={(i) => i && openHangUps({ intent: i })} />
              </section>
              <div className='grid gap-6 lg:grid-cols-2'>
                <IntentPaths paths={paths} />
                <IntentTable rows={intentRows} />
              </div>
            </>
          )}
          {tab === "time-on-page" && <PageTimeTable rows={pageRows} />}
          {tab === "hang-ups" && (
            <section data-track-view='analytics.hangups' className={card} aria-labelledby='hangups-h'>
              <div className='mb-3 flex items-center gap-2'>
                <h2 id='hangups-h' className='scroll-mt-4 font-display text-20 font-semibold'>
                  Where people get hung up
                </h2>
                <InfoPopover label='Where people get hung up'>
                  How long people sat after each action before doing the next thing, slowest first. A long wait while a song is playing is the point; a long wait while signing in or editing is friction. Click an action to see every wait after it and where people went next.
                </InfoPopover>
              </div>
              <HangUps
                sessions={sessions}
                byLabel={byLabel}
                intent={focusIntent}
                action={focusAction}
                onIntent={(i) => {
                  setFocusIntent(i);
                  setFocusAction(null);
                }}
                onAction={setFocusAction}
              />
            </section>
          )}
          {tab === "funnels" && (
            <>
              <FunnelSection
                id='funnel'
                title={intent === "All" ? "Click funnel" : `Click funnel: ${intent}`}
                storageKey={FUNNEL_KEY}
                sessions={sessions}
                options={counts.map((c) => c.key)}
                byLabel={byLabel}
                onPick={(key) => openHangUps({ action: key })}
              />
              <FunnelSection
                id='intent-funnel'
                title='Intention funnel'
                storageKey={INTENT_FUNNEL_KEY}
                sessions={intentLevel}
                options={intentRows.map((r) => r.intent)}
                byLabel={false}
              />
            </>
          )}
          {tab === "sessions" && (
            <section data-track-view='analytics.chains' className={card} aria-labelledby='chains-h'>
              <div className='mb-3 flex items-center gap-2'>
                <h2 id='chains-h' className='font-display text-20 font-semibold'>
                  Session chains
                </h2>
                <InfoPopover label='Session chains'>
                  Each visit as the chain of actions it took. Open one to see every step and how long it took; ⚠ marks a wait slower than 90% of waits after the same action.
                </InfoPopover>
              </div>
              <SessionChains sessions={sessions} byLabel={byLabel} slowAfter={slowAfter} />
            </section>
          )}
          {tab === "actions" && (
            <div className='grid gap-6 lg:grid-cols-2'>
              <TopActions counts={counts.slice(0, 15)} />
              <Transitions pairs={pairs} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className={card}>
      <p className='text-12 font-semibold uppercase tracking-[0.12em] text-ink-muted'>{label}</p>
      <p className='font-display text-24 font-semibold tabular-nums'>{value}</p>
    </div>
  );
}

function DataActions({ events, canClear }: { events: UiEvent[]; canClear: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(events, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ui-events-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className='flex gap-2'>
      <Button data-track='analytics.export' size='sm' onClick={exportJson} disabled={!events.length}>
        <Download className='h-4 w-4' aria-hidden /> Export JSON
      </Button>
      {!canClear ? null : confirming ? (
        <>
          <Button
            data-track='analytics.clear-confirm'
            size='sm'
            variant='danger'
            onClick={() => {
              tracker.clear();
              setConfirming(false);
            }}
          >
            <Trash2 className='h-4 w-4' aria-hidden /> Delete {events.length} events
          </Button>
          <Button data-track='analytics.clear-cancel' size='sm' variant='ghost' onClick={() => setConfirming(false)}>
            Keep them
          </Button>
        </>
      ) : (
        <Button data-track='analytics.clear' size='sm' variant='ghost' onClick={() => setConfirming(true)} disabled={!events.length}>
          <Trash2 className='h-4 w-4' aria-hidden /> Clear
        </Button>
      )}
    </div>
  );
}

function loadSteps(key: string): string[] | null {
  try {
    const raw = localStorage.getItem(key);
    const v = raw ? (JSON.parse(raw) as unknown) : null;
    return Array.isArray(v) && v.every((s) => typeof s === "string") ? v : null;
  } catch {
    return null;
  }
}

function FunnelSection({
  id,
  title,
  storageKey,
  sessions,
  options,
  byLabel,
  onPick,
}: {
  id: string;
  title: string;
  storageKey: string;
  sessions: Session[];
  options: string[];
  byLabel: boolean;
  /** Called with a step's key when it is clicked, to look closer at it. */
  onPick?: (key: string) => void;
}) {
  const [saved, setSaved] = useState<string[] | null>(() => loadSteps(storageKey));
  const steps = useMemo(() => saved ?? suggestFunnel(sessions, 5, byLabel), [saved, sessions, byLabel]);
  const result = useMemo(() => funnel(sessions, steps, byLabel), [sessions, steps, byLabel]);
  const [adding, setAdding] = useState("");
  const maxGap = Math.max(1, ...result.map((s) => s.medianMs ?? 0));
  const slowest = result.reduce((best, s, i) => ((s.medianMs ?? -1) > (result[best]?.medianMs ?? -1) ? i : best), -1);

  const save = (next: string[] | null) => {
    setSaved(next);
    try {
      if (next) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
    } catch {
      // Not saved for next time; still shown now.
    }
  };
  const total = result.length > 1 ? result[result.length - 1] : null;
  const endToEnd = useMemo(() => {
    if (steps.length < 2) return null;
    return median(
      sessions.flatMap((s) => {
        let i = 0;
        let start = 0;
        for (const e of s.events) {
          if (stepKey(e, byLabel) !== steps[i]) continue;
          if (i === 0) start = e.t;
          if (++i === steps.length) return [e.t - start];
        }
        return [];
      }),
    );
  }, [sessions, steps, byLabel]);

  return (
    <section data-track-view='analytics.funnel' className={card} aria-labelledby={`${id}-h`}>
      <div className='mb-4 flex flex-wrap items-baseline justify-between gap-3'>
        <div>
          <div className='flex items-center gap-2'>
            <h2 id={`${id}-h`} className='font-display text-20 font-semibold'>
              {title}
            </h2>
            <InfoPopover label={title}>
              {saved ? "Your steps." : "The most travelled path, to start from."} A session counts at a step once it has done every earlier step, in order.
            </InfoPopover>
          </div>
          {total && (
            <p className='text-13 tabular-nums text-ink-muted'>
              {pct(total.fromStart)} finish · median {formatDuration(endToEnd)}
            </p>
          )}
        </div>
        {saved && (
          <Button data-track='analytics.funnel-reset' size='sm' variant='ghost' onClick={() => save(null)}>
            <RotateCcw className='h-4 w-4' aria-hidden /> Suggested path
          </Button>
        )}
      </div>

      <ol className='flex flex-col'>
        {result.map((s, i) => (
          <li key={`${s.key}-${i}`}>
            {i > 0 && (
              <div className='flex items-center gap-2 py-1.5 pl-3 text-12 text-ink-muted'>
                <ArrowDown className='h-3.5 w-3.5 shrink-0' aria-hidden />
                <span className='w-28 shrink-0 tabular-nums'>{pct(s.fromPrevious)} continue</span>
                {/* The wait between steps, drawn to scale against the slowest one. */}
                <span className='h-2 w-40 shrink-0 rounded-sm bg-surface-sunken' aria-hidden>
                  <span
                    className={cn("block h-full rounded-sm", i === slowest ? "bg-danger" : "bg-primary-solid opacity-60")}
                    style={{ width: `${((s.medianMs ?? 0) / maxGap) * 100}%` }}
                  />
                </span>
                <span className={cn("tabular-nums", i === slowest && "font-semibold text-ink-primary")}>
                  median {formatDuration(s.medianMs)} · mean {formatDuration(s.meanMs)}
                </span>
                {i === slowest && result.length > 2 && <span className='rounded-sm bg-surface-sunken px-1.5 font-semibold text-ink-primary'>Slowest step</span>}
              </div>
            )}
            <div className='flex items-center gap-3'>
              <span className='w-6 shrink-0 text-right text-13 font-semibold tabular-nums text-ink-muted'>{i + 1}</span>
              <button
                data-track='analytics.funnel-step'
                type='button'
                disabled={!onPick}
                onClick={() => onPick?.(s.key)}
                title={onPick ? "See how long people wait after this step and what they do next" : undefined}
                className='relative h-9 flex-1 overflow-hidden rounded-md bg-surface-sunken text-left enabled:hover:ring-1 enabled:hover:ring-line-strong focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus'
              >
                <div className='absolute inset-y-0 left-0 bg-primary-solid opacity-30' style={{ width: pct(s.fromStart) }} />
                <div className='relative flex h-full items-center justify-between gap-3 px-3 text-13'>
                  <span className={cn("truncate font-mono", isAuto(s.key) && "text-ink-muted")}>{s.key}</span>
                  <span className='shrink-0 tabular-nums'>
                    {s.reached} · {pct(s.fromStart)}
                  </span>
                </div>
              </button>
              <Button
                data-track='analytics.funnel-remove-step'
                size='icon-sm'
                variant='ghost'
                aria-label={`Remove step ${i + 1}`}
                onClick={() => save(steps.filter((_, j) => j !== i))}
              >
                <X className='h-4 w-4' aria-hidden />
              </Button>
            </div>
          </li>
        ))}
      </ol>

      <div className='mt-4 flex flex-wrap items-center gap-2'>
        <select
          data-track='analytics.funnel-pick-step'
          aria-label='Step to add'
          className={cn(selectClass, "max-w-full flex-1 sm:max-w-md")}
          value={adding}
          onChange={(e) => setAdding(e.target.value)}
        >
          <option value=''>Add a step…</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <Button
          data-track='analytics.funnel-add-step'
          size='sm'
          disabled={!adding}
          onClick={() => {
            save([...steps, adding]);
            setAdding("");
          }}
        >
          <Plus className='h-4 w-4' aria-hidden /> Add step
        </Button>
      </div>
    </section>
  );
}

function TopActions({ counts }: { counts: { key: string; count: number; sessions: number; workspace: string }[] }) {
  const max = counts[0]?.count ?? 1;
  return (
    <section data-track-view='analytics.actions' className={card} aria-labelledby='actions-h'>
      <h2 id='actions-h' className='mb-3 font-display text-20 font-semibold'>
        Most used
      </h2>
      <table className='w-full text-13'>
        <thead className='text-left text-12 text-ink-muted'>
          <tr>
            <th className='pb-2 font-medium'>Action</th>
            <th className='pb-2 font-medium'>Workspace</th>
            <th className='pb-2 text-right font-medium'>Count</th>
            <th className='pb-2 text-right font-medium'>Sessions</th>
          </tr>
        </thead>
        <tbody>
          {counts.map((c) => (
            <tr key={c.key} className='border-t border-line-subtle'>
              <td className='py-1.5 pr-2'>
                <div className='relative'>
                  <div className='absolute inset-y-0 left-0 rounded-sm bg-primary-solid opacity-15' style={{ width: `${(c.count / max) * 100}%` }} />
                  <span className={cn("relative block truncate font-mono", isAuto(c.key) && "text-ink-muted")}>{c.key}</span>
                </div>
              </td>
              <td className='py-1.5 pr-2 text-ink-muted'>{c.workspace}</td>
              <td className='py-1.5 text-right tabular-nums'>{c.count}</td>
              <td className='py-1.5 text-right tabular-nums'>{c.sessions}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Transitions({ pairs }: { pairs: { from: string; to: string; count: number; medianMs: number | null }[] }) {
  return (
    <section data-track-view='analytics.next' className={card} aria-labelledby='next-h'>
      <h2 id='next-h' className='mb-3 font-display text-20 font-semibold'>
        What comes next
      </h2>
      <table className='w-full table-fixed text-13'>
        <thead className='text-left text-12 text-ink-muted'>
          <tr>
            <th className='pb-2 font-medium'>From → to</th>
            <th className='w-16 pb-2 text-right font-medium'>Times</th>
            <th className='w-20 pb-2 text-right font-medium'>Median gap</th>
          </tr>
        </thead>
        <tbody>
          {pairs.map((p) => (
            <tr key={`${p.from}→${p.to}`} className='border-t border-line-subtle align-top'>
              <td className='py-1.5 pr-2 font-mono'>
                <span className='block truncate'>{p.from}</span>
                <span className='block truncate text-ink-muted'>→ {p.to}</span>
              </td>
              <td className='py-1.5 text-right tabular-nums'>{p.count}</td>
              <td className='py-1.5 text-right tabular-nums'>{formatDuration(p.medianMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function IntentTable({ rows }: { rows: IntentSummary[] }) {
  const max = Math.max(1, ...rows.map((r) => r.totalMs));
  return (
    <section data-track-view='analytics.intent' className={card} aria-labelledby='intent-h'>
      <div className='mb-3 flex items-center gap-2'>
        <h2 id='intent-h' className='font-display text-20 font-semibold'>
          Time by intention
        </h2>
        <InfoPopover label='Time by intention'>
          Each visit runs from arriving at an intention until the next one starts. Longest total time first, so a slow sign in shows up at the top.
        </InfoPopover>
      </div>
      <div className='overflow-x-auto'>
        <table className='w-full min-w-[40rem] text-13'>
          <thead className='text-left text-12 text-ink-muted'>
            <tr>
              <th className='pb-2 font-medium'>Intention</th>
              <th className='pb-2 text-right font-medium'>Visits</th>
              <th className='pb-2 text-right font-medium'>Median time</th>
              <th className='pb-2 text-right font-medium'>Total time</th>
              <th className='pb-2 text-right font-medium'>First click</th>
              <th className='pb-2 text-right font-medium'>Clicks</th>
              <th className='pb-2 text-right font-medium'>Left app</th>
              <th className='pb-2 pl-3 font-medium'>Usually next</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.intent} className='border-t border-line-subtle'>
                <td className='py-1.5 pr-2'>
                  <div className='relative'>
                    <div className='absolute inset-y-0 left-0 rounded-sm bg-primary-solid opacity-15' style={{ width: `${(r.totalMs / max) * 100}%` }} />
                    <span className='relative block truncate font-medium'>{r.intent}</span>
                  </div>
                </td>
                <td className='py-1.5 text-right tabular-nums'>{r.visits}</td>
                <td className='py-1.5 text-right tabular-nums'>{formatDuration(r.medianMs)}</td>
                <td className='py-1.5 text-right tabular-nums'>{formatDuration(r.totalMs)}</td>
                <td className='py-1.5 text-right tabular-nums'>{formatDuration(r.firstClickMs)}</td>
                <td className='py-1.5 text-right tabular-nums'>{r.medianClicks ?? "–"}</td>
                <td className='py-1.5 text-right tabular-nums'>{pct(r.exitRate)}</td>
                <td className='py-1.5 pl-3 text-ink-muted'>{r.topNext ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function IntentPaths({ paths }: { paths: IntentPath[] }) {
  return (
    <section data-track-view='analytics.paths' className={card} aria-labelledby='paths-h'>
      <div className='mb-3 flex items-center gap-2'>
        <h2 id='paths-h' className='font-display text-20 font-semibold'>
          Common journeys
        </h2>
        <InfoPopover label='Common journeys'>Whole sessions by intention, with the median time spent at each stop.</InfoPopover>
      </div>
      <ol className='flex flex-col divide-y divide-line-subtle'>
        {paths.map((p) => (
          <li key={p.path.join(">")} className='flex items-start justify-between gap-3 py-2 text-13'>
            <span className='flex flex-wrap items-center gap-1'>
              {p.path.map((step, i) => (
                <span key={i} className='flex items-center gap-1'>
                  {i > 0 && <ChevronRight className='h-3.5 w-3.5 text-ink-muted' aria-hidden />}
                  <span className='rounded-sm bg-surface-sunken px-1.5 py-0.5'>
                    {step} <span className='tabular-nums text-ink-muted'>{formatDuration(p.medianMs[i])}</span>
                  </span>
                </span>
              ))}
            </span>
            <span className='shrink-0 tabular-nums text-ink-muted'>
              {p.sessions} {p.sessions === 1 ? "session" : "sessions"}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function PageTimeTable({ rows }: { rows: PageTime[] }) {
  const max = Math.max(1, ...rows.map((r) => r.totalMs));
  return (
    <section data-track-view='analytics.page-time' className={card} aria-labelledby='page-time-h'>
      <div className='mb-3 flex items-center gap-2'>
        <h2 id='page-time-h' className='font-display text-20 font-semibold'>
          Time by page view
        </h2>
        <InfoPopover label='Time by page view'>
          How long each page view lasted: until the next page in the same visit, or until the visit&apos;s last click when it was the last page. A view with nothing after it can&apos;t be timed and counts as a bounce. Pages with an id in the path, like a song, add up as one. Most total time first.
        </InfoPopover>
      </div>
      {!rows.length ? (
        <p className='text-13 text-ink-muted'>No page views in this range.</p>
      ) : (
        <div className='overflow-x-auto'>
          <table className='w-full min-w-[44rem] text-13'>
            <thead className='text-left text-12 text-ink-muted'>
              <tr>
                <th className='pb-2 font-medium'>Page</th>
                <th className='pb-2 text-right font-medium'>Views</th>
                <th className='pb-2 text-right font-medium'>Median</th>
                <th className='pb-2 text-right font-medium'>Mean</th>
                <th className='pb-2 text-right font-medium'>90th %</th>
                <th className='pb-2 text-right font-medium'>Total</th>
                <th className='pb-2 text-right font-medium'>Bounces</th>
                <th className='pb-2 text-right font-medium'>Clicks / view</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.page} className='border-t border-line-subtle'>
                  <td className='py-1.5 pr-2'>
                    <div className='relative'>
                      <div className='absolute inset-y-0 left-0 rounded-sm bg-primary-solid opacity-15' style={{ width: `${(r.totalMs / max) * 100}%` }} />
                      <span className='relative block truncate font-mono'>{r.page}</span>
                    </div>
                    <span className='text-12 text-ink-muted'>{r.workspace}</span>
                  </td>
                  <td className='py-1.5 text-right tabular-nums'>{r.views}</td>
                  <td className='py-1.5 text-right tabular-nums'>{formatDuration(r.medianMs)}</td>
                  <td className='py-1.5 text-right tabular-nums'>{formatDuration(r.meanMs)}</td>
                  <td className='py-1.5 text-right tabular-nums'>{formatDuration(r.p90Ms)}</td>
                  <td className='py-1.5 text-right tabular-nums'>{formatDuration(r.totalMs)}</td>
                  <td className='py-1.5 text-right tabular-nums'>{r.views ? pct(r.bounces / r.views) : "–"}</td>
                  <td className='py-1.5 text-right tabular-nums'>{r.medianClicks ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
