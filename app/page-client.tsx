"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Compass, Gauge, ListMusic, Mic, MicVocal, PenLine, Search, Waves } from "lucide-react";
import HomeHero from "./components/songPath/HomeHero";
import { track } from "@/app/lib/analytics";
import { cn } from "@/app/lib/utils";

type Tool = { href: string; title: string; blurb: string; icon: LucideIcon };

const FEATURED: (Tool & { points: string[] })[] = [
  {
    href: "/songwriter",
    title: "Songwriter",
    blurb: "Write lead sheets in ChordPro, play them back with a drum machine, and share or print them in one click.",
    icon: PenLine,
    points: ["Chords over lyrics, aligned", "Drums and tap tempo", "Share, print, perform"],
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
    href: "/progressions",
    title: "Progressions",
    blurb: "Chord progressions by feeling, in your key and on your tuning.",
    icon: ListMusic,
  },
  {
    href: "/chord-finder",
    title: "Chord Finder",
    blurb: "Click notes on the fretboard and see every chord they spell.",
    icon: Search,
  },
  {
    href: "/scale-tool",
    title: "Scales",
    blurb: "Any scale across the whole fretboard, with CAGED positions.",
    icon: Waves,
  },
  {
    href: "/circle-of-fifths",
    title: "Circle of Fifths",
    blurb: "The circle of fifths, with a chord diagram for every key.",
    icon: Compass,
  },
  {
    href: "/tuner",
    title: "Tuner",
    blurb: "Play a string and see how sharp or flat it is, in any tuning.",
    icon: Gauge,
  },
  {
    href: "/voice-range",
    title: "Voice Range",
    blurb: "Four short tests find your vocal range and the keys your songs should be in.",
    icon: MicVocal,
  },
];

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const cardBase =
  "group relative flex flex-col rounded-lg border border-line-subtle bg-surface-raised transition-colors duration-120 ease-ui motion-reduce:transition-none hover:border-line-strong hover:bg-surface-overlay";

function trackTool(href: string) {
  track("select_content", { content_type: "tool", item_id: href });
}

export default function Home() {
  return (
    <main data-track-view='home.page' className='flex-1 bg-surface-base'>
      {/* The songwriting path for a first visit, the pipeline for a returning one. */}
      <section data-track-view='home.section' className='border-b border-line-subtle bg-surface-sunken'>
        <div className='mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12'>
          <HomeHero />
        </div>
      </section>

      <div className='mx-auto flex max-w-6xl flex-col gap-14 px-4 py-12 sm:px-6 sm:py-16'>
        {/* Featured */}
        <section data-track-view='home.make' aria-labelledby='make-heading' className='flex flex-col gap-5'>
          <SectionHeading id='make-heading' eyebrow='Make music' title='Write and record' />
          <div className='grid gap-4 md:grid-cols-2'>
            {FEATURED.map(({ href, title, blurb, icon: Icon, points }) => (
              <Link
                data-track='home.featured-tool'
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
        <section data-track-view='home.guitar' aria-labelledby='guitar-heading' className='flex flex-col gap-5'>
          <SectionHeading id='guitar-heading' eyebrow='Learn the guitar' title='Theory on the fretboard' />
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-5'>
            {GUITAR.map(({ href, title, blurb, icon: Icon }) => (
              <Link
                data-track='home.guitar-tool'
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

        {/* For AI assistants: says plainly that the site has an MCP server. */}
        <section data-track-view='home.mcp' aria-labelledby='mcp-heading' className='flex flex-col gap-3'>
          <SectionHeading id='mcp-heading' eyebrow='For AI assistants' title='MCP server' />
          <p className='text-15 text-ink-muted'>
            Connect Claude, Claude Code or Cursor to read public songs, workouts and trading stats.{" "}
            <Link data-track='home.how-to-connect' href='/mcp' className='underline underline-offset-2 text-ink-primary'>
              How to connect
            </Link>
          </p>
        </section>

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
