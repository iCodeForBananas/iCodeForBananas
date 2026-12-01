"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Compass, ListMusic, Mic, PenLine, Search, Waves } from "lucide-react";
import { useAuth } from "@/app/hooks/useAuth";
import { LINKS } from "./components/Header";
import { Button } from "@/app/components/ui/button";
import { track } from "@/app/lib/analytics";
import { cn } from "@/app/lib/utils";

type Tool = { href: string; title: string; blurb: string; icon: LucideIcon };

const FEATURED: (Tool & { points: string[] })[] = [
  {
    href: "/songwriter",
    title: "Songwriter",
    blurb: "Write lead sheets in ChordPro, play them back with a drum machine, and share or print them in one click.",
    icon: PenLine,
    points: ["Chords over lyrics, aligned", "Drums, drone and tap tempo", "Share, print, perform"],
  },
  {
    href: "/recorder",
    title: "Recorder",
    blurb: "Record both inputs of a USB audio interface straight to WAV files, right in the browser.",
    icon: Mic,
    points: ["Two channels at once", "Lossless WAV takes", "No install, no account"],
  },
];

const GUITAR: Tool[] = [
  {
    href: "/guitar/progressions",
    title: "Progressions",
    blurb: "Chord progressions by feeling, in your key and on your tuning.",
    icon: ListMusic,
  },
  {
    href: "/guitar/chord-finder",
    title: "Chord Finder",
    blurb: "Click notes on the fretboard and see every chord they spell.",
    icon: Search,
  },
  {
    href: "/guitar/scale-tool",
    title: "Scale Tool",
    blurb: "Any scale across the whole fretboard, with CAGED positions.",
    icon: Waves,
  },
  {
    href: "/guitar/circle-of-fifths",
    title: "Circle of Fifths",
    blurb: "The circle of fifths, with a chord diagram for every key.",
    icon: Compass,
  },
];

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const cardBase =
  "group relative flex flex-col rounded-lg border border-line-subtle bg-surface-raised transition-colors duration-120 ease-ui motion-reduce:transition-none hover:border-line-strong hover:bg-surface-overlay";

function trackTool(href: string) {
  track("select_content", { content_type: "tool", item_id: href });
}

/**
 * A G major chord on six strings and four frets: the hero's one picture. It
 * is drawn in currentColor and the primary token so it follows the theme.
 */
function FretboardMotif() {
  const strings = 6;
  const frets = 4;
  const w = 220;
  const h = 260;
  const x0 = 30;
  const y0 = 40;
  const sx = (w - x0 * 2) / (strings - 1);
  const fy = (h - y0 - 20) / frets;
  // [string index from low E, fret]
  const dots: [number, number][] = [
    [0, 3],
    [1, 2],
    [5, 3],
  ];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className='h-full w-full' aria-hidden='true'>
      <line x1={x0} x2={w - x0} y1={y0} y2={y0} className='stroke-ink-primary' strokeWidth={5} strokeLinecap='round' />
      {Array.from({ length: frets }).map((_, i) => (
        <line
          key={`f${i}`}
          x1={x0}
          x2={w - x0}
          y1={y0 + fy * (i + 1)}
          y2={y0 + fy * (i + 1)}
          className='stroke-line-strong'
          strokeWidth={2}
        />
      ))}
      {Array.from({ length: strings }).map((_, i) => (
        <line
          key={`s${i}`}
          x1={x0 + sx * i}
          x2={x0 + sx * i}
          y1={y0}
          y2={h - 20}
          className='stroke-ink-muted'
          strokeWidth={1 + (strings - i) * 0.35}
        />
      ))}
      {[2, 3, 4].map((s) => (
        <circle key={`o${s}`} cx={x0 + sx * s} cy={y0 - 16} r={7} fill='none' className='stroke-ink-muted' strokeWidth={2} />
      ))}
      {dots.map(([s, f]) => (
        <circle key={`d${s}`} cx={x0 + sx * s} cy={y0 + fy * (f - 0.5)} r={12} className='fill-primary-solid' />
      ))}
    </svg>
  );
}

export default function Home() {
  const { user } = useAuth();
  const featuredHrefs = new Set([...FEATURED, ...GUITAR].map((t) => t.href));
  const more = LINKS.filter((l) => (!l.auth || !!user) && !featuredHrefs.has(l.href));

  return (
    <main className='flex-1 bg-surface-base'>
      {/* Hero */}
      <section className='border-b border-line-subtle bg-surface-sunken'>
        <div className='mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-[1fr_auto] lg:py-20'>
          <div className='flex flex-col gap-5'>
            <p className='font-display text-12 font-semibold uppercase tracking-[0.18em] text-primary-text'>
              Music tools for the browser
            </p>
            <h1 className='font-display text-32 font-semibold leading-tight tracking-tight sm:text-48'>
              Write it, record it,
              <br />
              <span className='text-primary-text'>learn the neck.</span>
            </h1>
            <p className='max-w-xl text-16 text-ink-muted sm:text-17'>
              A songwriting notebook, a two-track recorder, and a set of guitar theory tools. Free, fast, and nothing to
              install.
            </p>
            <div className='flex flex-wrap gap-3 pt-1'>
              <Button asChild variant='primary' size='lg'>
                <Link href='/songwriter' onClick={() => trackTool("/songwriter")}>
                  Start a song
                  <ArrowRight className='h-4 w-4' />
                </Link>
              </Button>
              <Button asChild variant='secondary' size='lg'>
                <Link href='/recorder' onClick={() => trackTool("/recorder")}>
                  <Mic className='h-4 w-4' />
                  Open the recorder
                </Link>
              </Button>
            </div>
          </div>
          <div className='hidden h-64 w-52 text-ink-primary md:block lg:h-72 lg:w-60'>
            <FretboardMotif />
          </div>
        </div>
      </section>

      <div className='mx-auto flex max-w-6xl flex-col gap-14 px-4 py-12 sm:px-6 sm:py-16'>
        {/* Featured */}
        <section aria-labelledby='make-heading' className='flex flex-col gap-5'>
          <SectionHeading id='make-heading' eyebrow='Make music' title='Write and record' />
          <div className='grid gap-4 md:grid-cols-2'>
            {FEATURED.map(({ href, title, blurb, icon: Icon, points }) => (
              <Link
                key={href}
                href={href}
                onClick={() => trackTool(href)}
                className={cn(cardBase, "gap-4 p-6 sm:p-8", focusRing)}
              >
                <span className='flex h-12 w-12 items-center justify-center rounded-md bg-primary-solid text-ink-on-primary'>
                  <Icon className='h-6 w-6' />
                </span>
                <div className='flex flex-col gap-2'>
                  <h3 className='font-display text-24 font-semibold'>{title}</h3>
                  <p className='text-15 text-ink-muted'>{blurb}</p>
                </div>
                <ul className='flex flex-col gap-1.5 text-13 text-ink-muted'>
                  {points.map((p) => (
                    <li key={p} className='flex items-center gap-2'>
                      <span className='h-1.5 w-1.5 rounded-full bg-primary-solid' aria-hidden='true' />
                      {p}
                    </li>
                  ))}
                </ul>
                <span className='mt-auto flex items-center gap-1.5 pt-2 text-13 font-medium text-primary-text'>
                  Open {title}
                  <ArrowRight className='h-4 w-4 transition-transform duration-120 ease-ui group-hover:translate-x-0.5 motion-reduce:transition-none' />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Guitar */}
        <section aria-labelledby='guitar-heading' className='flex flex-col gap-5'>
          <SectionHeading id='guitar-heading' eyebrow='Learn the guitar' title='Theory on the fretboard' />
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            {GUITAR.map(({ href, title, blurb, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => trackTool(href)}
                className={cn(cardBase, "gap-3 p-5", focusRing)}
              >
                <Icon className='h-5 w-5 text-primary-text' />
                <h3 className='font-display text-17 font-semibold'>{title}</h3>
                <p className='text-13 text-ink-muted'>{blurb}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* Everything else stays one click away. */}
        {more.length > 0 && (
          <section aria-labelledby='more-heading' className='flex flex-col gap-3 border-t border-line-subtle pt-8'>
            <h2 id='more-heading' className='text-12 font-semibold uppercase tracking-[0.14em] text-ink-muted'>
              Also on the site
            </h2>
            <div className='flex flex-wrap gap-2'>
              {more.map(({ href, text }) => (
                <Button key={href} asChild variant='ghost' size='sm'>
                  <Link href={href} onClick={() => trackTool(href)}>
                    {text}
                  </Link>
                </Button>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function SectionHeading({ id, eyebrow, title }: { id: string; eyebrow: string; title: string }) {
  return (
    <div className='flex flex-col gap-1'>
      <p className='text-12 font-semibold uppercase tracking-[0.14em] text-primary-text'>{eyebrow}</p>
      <h2 id={id} className='font-display text-24 font-semibold sm:text-32'>
        {title}
      </h2>
    </div>
  );
}
