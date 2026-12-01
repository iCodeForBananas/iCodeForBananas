"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, FileMusic, Mic } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { useAuth } from "@/app/hooks/useAuth";
import { getCachedSheetList } from "@/app/songwriter/offlineCache";
import { listTakes } from "@/app/recorder/takesStore";
import { formatDuration, timeAgo } from "@/app/lib/timeAgo";
import { cn } from "@/app/lib/utils";

const SONG_LIMIT = 4;
const TAKE_LIMIT = 4;

type SongRow = { id: string; title: string; artist?: string | null; updated_at: string };
type TakeRow = { id: string; name: string; createdAt: number; durationSec: number };

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

/**
 * The signed-in visitor's latest songs and takes, at the top of the home
 * page. Songs come from Supabase (or the offline copy when that fails);
 * takes live only in this browser's IndexedDB, so they are this device's.
 */
export default function RecentWork() {
  const { user } = useAuth();
  const [songs, setSongs] = useState<SongRow[] | null>(null);
  const [takes, setTakes] = useState<TakeRow[] | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    (async () => {
      let rows: SongRow[] = [];
      try {
        const { data, error } = await createClient()!
          .from("lead_sheets")
          .select("id, title, artist, updated_at")
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(SONG_LIMIT);
        if (error) throw error;
        rows = data ?? [];
      } catch {
        rows = ((await getCachedSheetList().catch(() => null)) ?? []).slice(0, SONG_LIMIT);
      }
      if (!cancelled) setSongs(rows);
    })();

    listTakes()
      .then((all) => all.slice(0, TAKE_LIMIT))
      .catch(() => [])
      .then((rows) => !cancelled && setTakes(rows));

    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!user) return null;

  return (
    <section aria-labelledby='recent-heading' className='flex flex-col gap-5'>
      <div className='flex flex-col gap-1'>
        <p className='text-12 font-semibold uppercase tracking-[0.14em] text-primary-text'>Welcome back</p>
        <h2 id='recent-heading' className='font-display text-24 font-semibold sm:text-32'>
          Pick up where you left off
        </h2>
      </div>
      <div className='grid gap-4 md:grid-cols-2'>
        <Panel title='Recent songs' href='/songwriter' linkText='All songs'>
          {songs === null ? (
            <Loading />
          ) : songs.length === 0 ? (
            <Empty href='/songwriter' text='No songs yet.' cta='Start one' />
          ) : (
            songs.map((s) => (
              <Row
                key={s.id}
                href={`/songwriter/${s.id}/preview`}
                icon={<FileMusic className='h-4 w-4' />}
                title={s.title || "Untitled"}
                detail={s.artist || undefined}
                when={timeAgo(s.updated_at)}
              />
            ))
          )}
        </Panel>
        <Panel title='Recent takes' href='/recorder' linkText='Recorder'>
          {takes === null ? (
            <Loading />
          ) : takes.length === 0 ? (
            <Empty href='/recorder' text='No takes on this device.' cta='Record one' />
          ) : (
            takes.map((t) => (
              <Row
                key={t.id}
                href='/recorder'
                icon={<Mic className='h-4 w-4' />}
                title={t.name}
                detail={formatDuration(t.durationSec)}
                when={timeAgo(t.createdAt)}
              />
            ))
          )}
        </Panel>
      </div>
    </section>
  );
}

function Panel({
  title,
  href,
  linkText,
  children,
}: {
  title: string;
  href: string;
  linkText: string;
  children: React.ReactNode;
}) {
  return (
    <div className='flex min-w-0 flex-col rounded-lg border border-line-subtle bg-surface-raised'>
      <div className='flex items-center justify-between border-b border-line-subtle px-5 py-3'>
        <h3 className='text-15 font-semibold'>{title}</h3>
        <Link
          href={href}
          className={cn("flex items-center gap-1 rounded-sm text-13 font-medium text-primary-text", focusRing)}
        >
          {linkText}
          <ArrowRight className='h-3.5 w-3.5' />
        </Link>
      </div>
      <ul className='flex flex-col p-2'>{children}</ul>
    </div>
  );
}

function Row({
  href,
  icon,
  title,
  detail,
  when,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  detail?: string;
  when: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className={cn(
          "flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors duration-120 ease-ui hover:bg-surface-overlay motion-reduce:transition-none",
          focusRing
        )}
      >
        <span className='text-ink-muted'>{icon}</span>
        <span className='flex min-w-0 flex-1 flex-col'>
          <span className='truncate text-15 font-medium'>{title}</span>
          {detail && <span className='truncate text-12 text-ink-muted'>{detail}</span>}
        </span>
        <span className='shrink-0 text-12 text-ink-muted'>{when}</span>
      </Link>
    </li>
  );
}

function Loading() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <li key={i} className='px-3 py-2.5' aria-hidden='true'>
          <div className='h-5 w-2/3 animate-pulse rounded-sm bg-surface-overlay motion-reduce:animate-none' />
        </li>
      ))}
    </>
  );
}

function Empty({ href, text, cta }: { href: string; text: string; cta: string }) {
  return (
    <li className='px-3 py-4 text-13 text-ink-muted'>
      {text}{" "}
      <Link href={href} className={cn("rounded-sm font-medium text-primary-text", focusRing)}>
        {cta}
      </Link>
    </li>
  );
}
