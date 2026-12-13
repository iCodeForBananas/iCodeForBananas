import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, AudioLines, CircleDot, Grid3x3, Guitar, Mic, Music2, Search, Target, Waves } from "lucide-react";
import { TOOL_PAGES } from "@/app/lib/seo";
import { cn } from "@/app/lib/utils";

/*
 * The front page: the music tools, led by the two that a song starts with.
 * Progressions finds the chords; Songwriter writes them down as a chord
 * chart. Everything else is listed underneath as the rest of the kit.
 */

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const ctaPrimary = cn(
  "inline-flex items-center justify-center gap-2 rounded-md bg-primary-solid px-6 py-3.5 text-base font-semibold text-ink-on-primary transition-opacity duration-120 ease-ui hover:opacity-90 motion-reduce:transition-none",
  focusRing,
);
const ctaSecondary = cn(
  "inline-flex items-center justify-center gap-2 rounded-md border border-line-strong px-6 py-3.5 text-base font-semibold text-ink-primary transition-colors duration-120 ease-ui hover:bg-surface-overlay motion-reduce:transition-none",
  focusRing,
);

/** A tool's one-line pitch, from the same list search results use, so the two can't drift. */
const describe = (path: string) => TOOL_PAGES.find((t) => t.path === path)?.description ?? "";

const PROGRESSION = [
  { chord: "C", numeral: "I" },
  { chord: "G", numeral: "V" },
  { chord: "Am", numeral: "vi" },
  { chord: "F", numeral: "IV" },
];

const MOODS = ["Hopeful", "Bittersweet", "Driving", "Dreamy", "Dark", "Triumphant"];

/** A few lines of chart, chords over the syllable they land on. Monospaced so they line up. */
const CHART = [
  { chords: "C              G", lyric: "Porch light on and the screen door hums," },
  { chords: "Am             F", lyric: "your coffee cup still on the sill," },
  { chords: "C              G", lyric: "I keep the radio low in case it comes," },
  { chords: "F         G    C", lyric: "the song you left me singing still." },
];

const KIT: { path: string; icon: LucideIcon }[] = [
  { path: "/chord-chart", icon: Grid3x3 },
  { path: "/chord-practice", icon: Target },
  { path: "/chord-finder", icon: Search },
  { path: "/circle-of-fifths", icon: CircleDot },
  { path: "/scale-tool", icon: Waves },
  { path: "/tuner", icon: Guitar },
  { path: "/recorder", icon: Mic },
  { path: "/voice-range", icon: AudioLines },
];

export default function Home() {
  return (
    <main data-track-view='home.page' className='flex-1 bg-surface-base'>
      <section data-track-view='home.hero' className='border-b border-line-subtle bg-surface-sunken'>
        <div className='mx-auto flex max-w-6xl flex-col gap-6 px-4 py-16 sm:px-6 sm:py-24'>
          <p className='flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-primary-text'>
            <Music2 className='h-4 w-4' aria-hidden /> Free songwriting tools
          </p>
          <h1 className='max-w-4xl font-display text-4xl font-semibold leading-tight sm:text-6xl'>
            Find the chords. Write the song.
          </h1>
          <p className='max-w-2xl text-lg text-ink-muted sm:text-xl'>
            Pick a chord progression by the feeling you&apos;re after, hear it in your key, and turn it into a chord chart you can sing from, print, and share. Free, right in the browser.
          </p>
          <div className='flex flex-wrap gap-3 pt-2'>
            <Link data-track='home.hero-progressions' href='/progressions' className={ctaPrimary}>
              Browse progressions <ArrowRight className='h-4 w-4' aria-hidden />
            </Link>
            <Link data-track='home.hero-songwriter' href='/songwriter' className={ctaSecondary}>
              Write a chord chart
            </Link>
          </div>
        </div>
      </section>

      <div className='mx-auto flex max-w-6xl flex-col gap-20 px-4 py-16 sm:px-6 sm:py-24'>
        <section data-track-view='home.progressions' aria-labelledby='progressions-heading' className='grid items-center gap-10 md:grid-cols-2'>
          <div className='flex flex-col gap-4'>
            <p className='text-sm font-semibold uppercase tracking-wider text-ink-muted'>Step 1 · Progressions</p>
            <h2 id='progressions-heading' className='font-display text-3xl font-semibold sm:text-4xl'>
              Start from a feeling, not a blank page.
            </h2>
            <p className='text-lg text-ink-muted'>{describe("/progressions")}</p>
            <ul className='flex flex-col gap-2 text-base'>
              <li>Filter by mood and energy, from hopeful to dark.</li>
              <li>Every progression shown in your key, with the chord shapes to play it.</li>
              <li>Tap any chord to hear it, or open Play mode to play along from a tablet.</li>
              <li>Send it straight to Songwriter to start the song.</li>
            </ul>
            <div>
              <Link data-track='home.try-progressions' href='/progressions' className={ctaPrimary}>
                Find a progression <ArrowRight className='h-4 w-4' aria-hidden />
              </Link>
            </div>
          </div>
          <Link
            data-track='home.progressions-preview'
            href='/progressions'
            aria-label='Open Progressions'
            className={cn('flex flex-col gap-5 rounded-xl border border-line-subtle bg-surface-raised p-6 transition-colors hover:border-line-strong sm:p-8', focusRing)}
          >
            <div className='flex flex-wrap gap-2'>
              {MOODS.map((m, i) => (
                <span
                  key={m}
                  className={cn(
                    "rounded-full px-3 py-1 text-sm",
                    i === 0 ? "bg-primary-solid text-ink-on-primary" : "border border-line-subtle text-ink-muted",
                  )}
                >
                  {m}
                </span>
              ))}
            </div>
            <div>
              <p className='text-xl font-semibold'>Four Chords</p>
              <p className='text-sm text-ink-muted'>Pop · High energy · Key of C</p>
            </div>
            <div className='grid grid-cols-4 gap-3'>
              {PROGRESSION.map((p) => (
                <div key={p.numeral} className='flex flex-col items-center gap-1 rounded-lg bg-surface-sunken py-5'>
                  <span className='font-display text-3xl font-semibold sm:text-4xl'>{p.chord}</span>
                  <span className='text-sm text-ink-muted'>{p.numeral}</span>
                </div>
              ))}
            </div>
          </Link>
        </section>

        <section data-track-view='home.songwriter' aria-labelledby='songwriter-heading' className='grid items-center gap-10 md:grid-cols-2'>
          <Link
            data-track='home.songwriter-preview'
            href='/songwriter'
            aria-label='Open Songwriter'
            className={cn('order-last flex flex-col gap-4 rounded-xl border border-line-subtle bg-surface-raised p-6 transition-colors hover:border-line-strong sm:p-8 md:order-first', focusRing)}
          >
            <div className='flex items-baseline justify-between'>
              <p className='text-xl font-semibold'>Screen Door</p>
              <p className='text-sm text-ink-muted'>Key of C · 92 bpm</p>
            </div>
            <p className='text-sm font-semibold uppercase tracking-wider text-ink-muted'>Verse 1</p>
            <pre className='overflow-x-auto font-mono text-sm leading-relaxed sm:text-base'>
              {CHART.map((l) => (
                <span key={l.lyric} className='block'>
                  <span className='block font-semibold text-primary-text'>{l.chords}</span>
                  <span className='block'>{l.lyric}</span>
                </span>
              ))}
            </pre>
          </Link>
          <div className='flex flex-col gap-4'>
            <p className='text-sm font-semibold uppercase tracking-wider text-ink-muted'>Step 2 · Songwriter</p>
            <h2 id='songwriter-heading' className='font-display text-3xl font-semibold sm:text-4xl'>
              Chord charts you can actually play from.
            </h2>
            <p className='text-lg text-ink-muted'>{describe("/songwriter")}</p>
            <ul className='flex flex-col gap-2 text-base'>
              <li>Chords sit right over the words they change on.</li>
              <li>Transpose to any key in one tap, for any singer.</li>
              <li>Play along with a built-in drum machine.</li>
              <li>Print it, or share it with a single link. A free account keeps your songs.</li>
            </ul>
            <div>
              <Link data-track='home.try-songwriter' href='/songwriter' className={ctaPrimary}>
                Start a chord chart <ArrowRight className='h-4 w-4' aria-hidden />
              </Link>
            </div>
          </div>
        </section>

        <section data-track-view='home.kit' aria-labelledby='kit-heading' className='flex flex-col gap-6'>
          <div className='flex flex-col gap-2'>
            <h2 id='kit-heading' className='font-display text-3xl font-semibold sm:text-4xl'>
              The rest of the kit
            </h2>
            <p className='text-lg text-ink-muted'>The guitar and recording tools I use every day while writing.</p>
          </div>
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            {KIT.map(({ path, icon: Icon }) => {
              const tool = TOOL_PAGES.find((t) => t.path === path);
              if (!tool) return null;
              return (
                <Link
                  data-track='home.kit-tool'
                  key={path}
                  href={path}
                  className={cn('flex flex-col gap-3 rounded-lg border border-line-subtle bg-surface-raised p-5 transition-colors hover:border-line-strong', focusRing)}
                >
                  <Icon className='h-6 w-6 text-primary-text' aria-hidden />
                  <span className='text-lg font-semibold'>{tool.name}</span>
                  <span className='text-sm text-ink-muted'>{tool.description}</span>
                </Link>
              );
            })}
          </div>
        </section>

        <section data-track-view='home.closing' aria-labelledby='closing-heading' className='flex flex-col items-start gap-5 rounded-xl border border-line-subtle bg-surface-sunken p-8 sm:p-12'>
          <h2 id='closing-heading' className='font-display text-3xl font-semibold sm:text-4xl'>
            Your next song is four chords away.
          </h2>
          <div className='flex flex-wrap gap-3'>
            <Link data-track='home.closing-progressions' href='/progressions' className={ctaPrimary}>
              Browse progressions <ArrowRight className='h-4 w-4' aria-hidden />
            </Link>
            <Link data-track='home.closing-songwriter' href='/songwriter' className={ctaSecondary}>
              Open Songwriter
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
