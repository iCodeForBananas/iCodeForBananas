"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, Mic } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { listTakesForSong, takeFileExtension, type Take } from "@/app/music/recorder/takesStore";
import { formatDuration, safeFileName } from "@/app/music/recorder/wav";
import { timeAgo } from "@/app/lib/timeAgo";

/**
 * The takes recorded for this song, under the sheet. Takes live in this
 * browser's IndexedDB, so these are this device's; nothing shows when there
 * are none.
 */
export function SongTakes({ songId }: { songId: string }) {
  const [takes, setTakes] = useState<Take[]>([]);

  useEffect(() => {
    let cancelled = false;
    listTakesForSong(songId)
      .then((t) => !cancelled && setTakes(t))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [songId]);

  if (takes.length === 0) return null;

  return (
    <section data-track-view='songwriter.song-takes.song-takes' aria-labelledby='song-takes' className='mx-auto w-full max-w-3xl px-6 pb-10 sm:px-8' data-testid='song-takes'>
      <div className='flex items-center justify-between gap-3 border-t border-line-subtle pt-6 pb-3'>
        <h2 id='song-takes' className='text-15 font-semibold'>
          Takes <span className='text-ink-muted'>{takes.length}</span>
        </h2>
        <Button asChild variant='secondary' size='lg'>
          <Link data-track='songwriter.song-takes.record-another' href={`/music/recorder?song=${songId}`}>
            <Mic className='h-4 w-4' />
            Record another
          </Link>
        </Button>
      </div>
      <ul className='flex flex-col divide-y divide-line-subtle'>
        {takes.map((take) => (
          <TakeItem key={take.id} take={take} />
        ))}
      </ul>
    </section>
  );
}

function TakeItem({ take }: { take: Take }) {
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    const made = take.files.map((f) => URL.createObjectURL(f.blob));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URLs are made here so they can be revoked on unmount
    setUrls(made);
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, [take.files]);

  return (
    <li className='flex flex-col gap-2 py-3'>
      <div className='flex flex-wrap items-baseline justify-between gap-x-3'>
        <span className='font-medium'>{take.name}</span>
        <span className='text-12 text-ink-muted tabular-nums'>
          {formatDuration(take.durationSec)} · {timeAgo(take.createdAt)}
        </span>
      </div>
      {take.files.map((f, i) => (
        <div key={f.label} className='flex items-center gap-2'>
          {take.files.length > 1 && <span className='w-16 shrink-0 text-13 text-ink-muted'>{f.label}</span>}
          <audio controls preload='metadata' src={urls[i]} className='h-11 min-w-0 flex-1' aria-label={`Play ${take.name}${take.files.length > 1 ? `, ${f.label}` : ""}`} />
          <Button asChild variant='ghost' size='icon-lg' className='h-11 w-11 shrink-0'>
            <a
              data-track='songwriter.song-takes.download'
              href={urls[i]}
              download={`${safeFileName(take.name)}${take.files.length > 1 ? ` - ${f.label}` : ""}.${takeFileExtension(f.blob)}`}
              aria-label={`Download ${take.name}${take.files.length > 1 ? `, ${f.label}` : ""}`}
            >
              <Download className='h-4 w-4' />
            </a>
          </Button>
        </div>
      ))}
    </li>
  );
}
