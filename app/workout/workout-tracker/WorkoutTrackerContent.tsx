"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import ClientOnly from "@/app/lib/ClientOnly";
import { createClient } from "@/utils/backend/client";
import { useAuth } from "@/app/hooks/useAuth";
import BentoPageLayout from "@/app/components/BentoPageLayout";
import { Bento } from "@/app/components/ui/bento";
import { Flex, Select, Text, TextField } from "@radix-ui/themes";
import { Button } from "@/app/components/ui/button";
import { X } from "lucide-react";
import Link from "next/link";
import { PERCENTILE_LIFTS, latestWeights, percentileBand, populationPercentile } from "./percentile";
import { liftCoverage } from "./coverage";
import { loadCachedLogs, saveCachedLogs } from "./logCache";

// Recharts is most of this page's JavaScript and the chart only shows once
// there are logs, so it loads then.
const WeightChart = dynamic(() => import("./WeightChart"), { ssr: false });

interface LogEntry {
  id: string;
  user_id: string;
  exercise: string;
  date: string;
  weight?: number | null;
}

/**
 * What can be logged: the five lifts of a 5x5 program, in program order.
 *   A: Squat, Bench Press, Barbell Row
 *   B: Squat, Overhead Press, Deadlift
 */
const LIFTS = ["Squat", "Bench Press", "Barbell Row", "Overhead Press", "Deadlift"];

const localDateStr = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = () => localDateStr(new Date());
// noon avoids DST edges shifting a day across a boundary
const dayMs = (d: string) => new Date(d + "T12:00:00").getTime();
const DAY_MS = 86400000;

/**
 * One colour per exercise on the chart: identity, not ranking, which is what
 * color.track is for. There are six and the assignment wraps, exactly as
 * tokens/README says to use them.
 */
const COLORS = [
  "var(--ds-color-track-1)",
  "var(--ds-color-track-2)",
  "var(--ds-color-track-3)",
  "var(--ds-color-track-4)",
  "var(--ds-color-track-5)",
  "var(--ds-color-track-6)",
];

export default function WorkoutTrackerContent() {
  const { user, loading: authLoading } = useAuth();
  const dbRef = useRef<ReturnType<typeof createClient> | null>(null);
  const getDb = () => {
    if (!dbRef.current) dbRef.current = createClient();
    return dbRef.current;
  };
  const [date, setDate] = useState(today);
  // Explicit rather than LIFTS[0] — that coupled the log form's
  // default to whatever happened to sort first in the array, and silently
  // changed to "Barbell Row" the moment it was added at the top of the list.
  const [selected, setSelected] = useState("Bench Press");
  // What's been typed into the weight field; null until something is, and
  // again after a submit or a new lift, when the field shows that lift's
  // last logged weight (weightValue below).
  const [typedWeight, setTypedWeight] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 10;
  // Each account sees and changes only its own log: filtered here, and
  // enforced by the workout_logs RLS policies.
  const userId = user?.id ?? null;
  // Stale-while-revalidate: last session's log paints at once (userId is
  // null through hydration, so this only reads storage on the client), then
  // the database's answer replaces it.
  const cachedLogs = useMemo(() => (userId ? loadCachedLogs<LogEntry>(userId) : null), [userId]);
  const [fetchedLogs, setLogs] = useState<LogEntry[] | null>(null);
  const logs = useMemo(() => fetchedLogs ?? cachedLogs ?? [], [fetchedLogs, cachedLogs]);
  // False until this account's log is known, from the cache or the database,
  // so the empty state doesn't flash before either has answered.
  const logsKnown = fetchedLogs !== null || cachedLogs !== null;
  const reload = useCallback(async () => {
    const sb = getDb();
    if (!sb || !userId) return;
    const { data, error } = await sb.from("workout_logs").select("id, user_id, exercise, date, weight").eq("user_id", userId);
    // A failed fetch (offline) keeps whatever the cache showed.
    if (error || !data) return;
    setLogs(data as LogEntry[]);
    saveCachedLogs(userId, data as LogEntry[]);
  }, [userId]);
  useEffect(() => {
    reload();
  }, [reload]);

  // Changes show at once; the reload that follows swaps the temporary row for
  // the stored one, or puts back what a failed write took out.
  const submit = async () => {
    const sb = getDb();
    if (!sb || !user) return;
    const entry = { user_id: user.id, exercise: selected, date, weight: +weightValue || 0 };
    setLogs((prev) => [...(prev ?? cachedLogs ?? []), { ...entry, id: `pending-${Date.now()}` }]);
    setTypedWeight(null);
    setPage(0);
    await sb.from("workout_logs").insert(entry);
    reload();
  };

  const remove = async (id: string) => {
    const sb = getDb();
    if (!sb || !user) return;
    setLogs((prev) => (prev ?? cachedLogs ?? []).filter((l) => l.id !== id));
    setPage((p) => Math.max(0, p));
    await sb.from("workout_logs").delete().eq("id", id).eq("user_id", user.id);
    reload();
  };

  // chart data: logged exercises over the last three months (weight defaults to 0)
  const chartLogs = useMemo(() => {
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setMonth(cutoff.getMonth() - 3);
    const min = cutoff.getTime();
    return logs.filter((l) => dayMs(l.date) >= min);
  }, [logs]);

  const exercisesWithLogs = useMemo(() => {
    // From the logs rather than LIFTS, so exercises logged before the 5x5
    // list still chart.
    return [...new Set(chartLogs.map((l) => l.exercise))].sort().map((name) => ({ name }));
  }, [chartLogs]);

  const chartData = useMemo(() => {
    const dates = [...new Set(chartLogs.map((l) => l.date))].sort();
    return dates.map((d) => {
      // numeric timestamp: spaces points by real elapsed time, not by index
      const row: Record<string, string | number> = { date: d, t: dayMs(d) };
      for (const ex of exercisesWithLogs) {
        const entry = chartLogs.find((l) => l.exercise === ex.name && l.date === d);
        if (entry) row[ex.name] = entry.weight ?? 0;
      }
      return row;
    });
  }, [chartLogs, exercisesWithLogs]);

  // One tick per week, or per month once the span gets long, so the gaps
  // between sessions stay readable rather than collapsing to even spacing.
  const chartTicks = useMemo(() => {
    if (chartData.length === 0) return [];
    const first = chartData[0].t as number;
    const last = chartData[chartData.length - 1].t as number;
    const spanDays = (last - first) / DAY_MS;
    const ticks: number[] = [];
    const cur = new Date(first);
    if (spanDays > 180) {
      cur.setDate(1);
      while (cur.getTime() <= last) {
        if (cur.getTime() >= first) ticks.push(cur.getTime());
        cur.setMonth(cur.getMonth() + 1);
      }
    } else {
      const step = spanDays > 70 ? 14 : 7;
      while (cur.getTime() <= last) {
        ticks.push(cur.getTime());
        cur.setDate(cur.getDate() + step);
      }
    }
    if (ticks[ticks.length - 1] !== last) ticks.push(last);
    return ticks;
  }, [chartData]);

  const [focusedExercise, setFocusedExercise] = useState<string | null>(null);

  // The most recent entry per exercise, which is what the population
  // percentiles below are measured on.
  const latest = useMemo(() => latestWeights(logs), [logs]);

  // Until something is typed, the weight field holds the selected lift's last
  // logged weight: on load, after picking another lift, and after a submit,
  // so a lift that's always the same number never needs retyping.
  // Bodyweight exercises are typically logged with no weight at all, so a
  // last value of 0 leaves the field empty rather than a literal "0" that
  // would read as a real number instead of "bodyweight only".
  const lastWeight = latest.get(selected)?.weight;
  const weightValue = typedWeight ?? (lastWeight ? String(lastWeight) : "");
  const selectExercise = (name: string) => {
    setSelected(name);
    setTypedWeight(null);
  };

  // Axis text is sized down on a narrow chart. Measuring the chart's own rendered width (rather than the viewport) means
  // this tracks a resized sidebar or split view too, not just a phone.
  //
  // A callback ref rather than useRef+useEffect: the chart's div only exists
  // once logs have loaded and exercisesWithLogs is non-empty, so an effect
  // with an empty dependency array would run before that div is ever mounted
  // and never find it. A callback ref fires exactly when the node attaches.
  const [chartWidth, setChartWidth] = useState(0);
  const chartObserverRef = useRef<ResizeObserver | null>(null);
  const chartRef = useCallback((el: HTMLDivElement | null) => {
    chartObserverRef.current?.disconnect();
    if (!el) return;
    // Measured directly rather than waiting on the observer's own first
    // callback, so the very first paint already has a real width instead of
    // one render at the 0-width (non-narrow) default.
    setChartWidth(el.getBoundingClientRect().width);
    const ro = new ResizeObserver(([entry]) => setChartWidth(entry.contentRect.width));
    ro.observe(el);
    chartObserverRef.current = ro;
  }, []);
  const narrowChart = chartWidth > 0 && chartWidth < 480;

  // Each 5x5 lift over the last 14 days against the program
  const coverage = useMemo(() => liftCoverage(logs, today()), [logs]);

  // ── Bento panel contents ──────────────────────────────────────────────────

  // Lift names get the same color they have on the chart, and a fixed color
  // for the ones that haven't been logged in the chart's window.
  const liftColor = (name: string) => {
    const i = exercisesWithLogs.findIndex((ex) => ex.name === name);
    return i >= 0 ? COLORS[i % COLORS.length] : "var(--ds-color-primary-solid)";
  };

  const progressContent = (
    <div className='space-y-4'>
      {PERCENTILE_LIFTS.map((name) => {
          const entry = latest.get(name);
          const pct = entry ? populationPercentile(name, entry.weight) : null;
          const band = entry ? percentileBand(name, entry.weight) : null;
          return (
            <div key={name}>
              <div className='flex items-baseline justify-between gap-2 mb-2'>
                <span className='text-sm font-medium'>
                  {name}
                  {entry && entry.weight > 0 && (
                    <span className='ml-2 text-xs font-normal text-ink-muted'>{entry.weight} lbs</span>
                  )}
                </span>
                <span className='text-xs text-ink-muted'>
                  {band != null ? (
                    <>
                      <span className='text-ink-primary font-medium'>{band}</span> percentile
                    </>
                  ) : (
                    "Not logged yet"
                  )}
                </span>
              </div>
              <div
                className='relative h-2.5 rounded-full bg-surface-overlay'
                role='meter'
                aria-label={`${name}: percentile against the general adult male population, estimated`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct != null ? Math.round(pct) : 0}
              >
                <div
                  className='absolute inset-y-0 left-0 rounded-full'
                  style={{ width: `${pct ?? 0}%`, backgroundColor: liftColor(name) }}
                />
                {/* Quartile notches; the median is the middle one. */}
                {[25, 50, 75].map((q) => (
                  <div key={q} className='absolute inset-y-0 w-0.5 bg-surface-base' style={{ left: `${q}%` }} />
                ))}
              </div>
              <div className='relative h-4 text-10 text-ink-muted mt-1'>
                <span className='absolute left-0'>0</span>
                <span className='absolute left-1/2 -translate-x-1/2'>Median</span>
                <span className='absolute right-0'>100</span>
              </div>
            </div>
          );
      })}
    </div>
  );

  const coverageContent = (() => {
    return (
      <div>
        <div className='space-y-3'>
          {coverage.map(({ exercise, days, target, remaining }) => (
            <div key={exercise} className='flex items-center gap-3'>
              <div className={`text-sm w-32 shrink-0 ${days === 0 ? "text-danger" : ""}`}>{exercise}</div>
              <div
                className='flex-1 h-2 rounded-full bg-surface-sunken overflow-hidden'
                role='meter'
                aria-label={`${exercise}: ${days} of ${target}`}
                aria-valuenow={days}
                aria-valuemin={0}
                aria-valuemax={target}
              >
                {days > 0 && (
                  <div
                    className='h-full rounded-full'
                    style={{
                      width: `${Math.min(1, days / target) * 100}%`,
                      backgroundColor: remaining === 0 ? "var(--ds-color-success)" : "var(--ds-color-primary-solid)",
                    }}
                  />
                )}
              </div>
              <div className='text-sm tabular-nums w-10 text-right shrink-0'>
                {days}/{target}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  })();

  const allEntriesContent = (() => {
    if (logs.length === 0) {
      if (!logsKnown) return <p className='text-sm text-ink-muted'>Loading…</p>;
      return (
        <p className='text-sm text-ink-muted'>
          {user ? "No entries yet. Log a workout above to get started." : "No entries yet."}
        </p>
      );
    }
    const sorted = [...logs].sort(
      (a, b) => b.date.localeCompare(a.date) || a.exercise.localeCompare(b.exercise),
    );
    const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
    const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    return (
      <>
        <div className='text-xs text-ink-muted mb-3'>{sorted.length} total</div>
        <div className='space-y-1'>
          {paged.map((l) => (
            <div
              key={l.id}
              className='flex items-center justify-between gap-2 py-3 border-b border-line-strong last:border-0'
            >
              <div className='text-sm min-w-0'>
                <span className='text-ink-muted mr-2 text-xs shrink-0'>
                  {new Date(l.date + "T12:00:00").toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
                <span className='font-medium'>{l.exercise}</span>
                {l.weight != null && l.weight > 0 && (
                  <span className='text-ink-muted ml-1 text-xs'>@ {l.weight} lbs</span>
                )}
              </div>
              {user?.id === l.user_id && (
                <Button data-track='workout-tracker.delete' size='icon-lg' variant='danger' onClick={() => remove(l.id)} aria-label='Delete' className='shrink-0'>
                  <X className='h-4 w-4' />
                </Button>
              )}
            </div>
          ))}
        </div>
        {totalPages > 1 && (
          <Flex align='center' justify='center' gap='3' mt='4'>
            <Button data-track='workout-tracker.prev' size='lg' variant='secondary' onClick={() => setPage((p) => p - 1)} disabled={page === 0}>
              ← Prev
            </Button>
            <Text size='2' color='gray'>
              {page + 1} / {totalPages}
            </Text>
            <Button data-track='workout-tracker.next' size='lg' variant='secondary' onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages - 1}>
              Next →
            </Button>
          </Flex>
        )}
      </>
    );
  })();

  if (!authLoading && !user) {
    return (
      <BentoPageLayout title="Workout Tracker">
        <Bento className='max-w-md mx-auto text-center'>
          <p className='text-15 font-semibold text-ink-primary'>Sign in to track your workouts</p>
          <p className='mt-2 text-13 text-ink-muted'>Your log is private to your account.</p>
          <div className='mt-4 flex justify-center gap-2'>
            <Button asChild variant='primary'>
              <Link data-track='workout-tracker.sign-in' href='/login?returnTo=/workout/workout-tracker'>Sign in</Link>
            </Button>
            <Button asChild variant='secondary'>
              <Link data-track='workout-tracker.create-account' href='/register?returnTo=/workout/workout-tracker'>Create account</Link>
            </Button>
          </div>
        </Bento>
      </BentoPageLayout>
    );
  }

  return (
    <BentoPageLayout title="Workout Tracker">
      {/* Log form */}
      {user && (
        <Bento className='mb-4'>
          <div className='flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:items-end max-w-3xl mx-auto'>
            <TextField.Root
              type='date'
              size='3'
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label='Date'
              className='w-full sm:w-auto'
            />
            <Select.Root size='3' value={selected} onValueChange={selectExercise}>
              <Select.Trigger aria-label='Exercise' className='w-full sm:flex-1 sm:min-w-[140px]' />
              <Select.Content position='popper'>
                {LIFTS.map((name) => (
                  <Select.Item key={name} value={name}>{name}</Select.Item>
                ))}
              </Select.Content>
            </Select.Root>
            <TextField.Root
              type='number'
              size='3'
              min={0}
              step={5}
              value={weightValue}
              placeholder='lbs'
              aria-label='Weight in pounds'
              onChange={(e) => setTypedWeight(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              className='w-full sm:w-24'
            />
            <Button data-track='workout-tracker.submit' variant="primary" size='lg' onClick={submit} className='w-full sm:w-auto'>
              Submit
            </Button>
          </div>
        </Bento>
      )}

      {/* First under the form: what the last two weeks are short of. */}
      <Bento
        title='Workout Coverage'
        tooltip='Each StrongLifts 5x5 lift in the last 14 days against the program: it alternates Workout A (Squat, Bench Press, Barbell Row) and B (Squat, Overhead Press, Deadlift), three a week, so two weeks is 6 squat days and 3 of each other lift.'
        className='mb-4'
      >
        {coverageContent}
      </Bento>

      {/* Weight progress chart */}
      {exercisesWithLogs.length > 0 && chartData.length > 0 && (
        <Bento
          title='Weight Progress'
          className='mb-4'
        >
          <div ref={chartRef} className='h-[300px] sm:h-[480px]'>
            <ClientOnly>
              <WeightChart
                data={chartData}
                ticks={chartTicks}
                narrow={narrowChart}
                exercises={exercisesWithLogs.map((ex, i) => ({ name: ex.name, color: COLORS[i % COLORS.length] }))}
                focused={focusedExercise}
                onToggle={(name) => setFocusedExercise((prev) => (prev === name ? null : name))}
              />
            </ClientOnly>
          </div>
        </Bento>
      )}

      {/* Strength vs the general adult male population, per
          lift. "Male, Est." in the title rather than leaving that assumption
          silent — the source table is user-supplied, not a cited dataset,
          and doesn't cover women or account for age. */}
      <Bento title='Strength Percentile (Male, Est.)' className='mb-4'>
        {progressContent}
      </Bento>

      <Bento
        title='All Entries'
        tooltip={user ? "Every workout you've logged, sorted newest first. Tap × to delete an entry." : "Every workout logged, sorted newest first."}
      >
        {allEntriesContent}
      </Bento>
    </BentoPageLayout>
  );
}
