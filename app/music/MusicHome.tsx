import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  ArrowUpDown,
  Drum,
  Guitar,
  ListMusic,
  Mic,
  MonitorPlay,
  Music2,
  Replace,
  Share2,
  Sparkles,
  Target,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import ToolCards from "@/app/components/workspace/ToolCards";
import { workspaceTools } from "@/app/components/workspace/WorkspaceLanding";

/*
 * The Music workspace's front page: one line on why, then the list of what it does.
 */

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const ctaPrimary = cn(
  "inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary-solid px-6 py-3.5 sm:w-auto text-base font-semibold text-ink-on-primary transition-opacity duration-120 ease-ui hover:opacity-90 motion-reduce:transition-none",
  focusRing,
);
const ctaSecondary = cn(
  "inline-flex w-full items-center justify-center gap-2 rounded-md border border-line-strong px-6 py-3.5 sm:w-auto text-base font-semibold text-ink-primary transition-colors duration-120 ease-ui hover:bg-surface-overlay motion-reduce:transition-none",
  focusRing,
);

const FEATURES: { icon: LucideIcon; name: string; text: string; href: string }[] = [
  { icon: ListMusic, name: "Chord charts", text: "Chords sit right over the words they change on.", href: "/music/songwriter" },
  { icon: Music2, name: "Progressions by feeling", text: "Search hopeful, dark or driving and hear it in your key.", href: "/music/progressions" },
  { icon: Mic, name: "Voice mode", text: "Talk your lyrics and they land in the song.", href: "/music/songwriter" },
  { icon: Sparkles, name: "One-tap feedback", text: "A short, honest read on what to fix.", href: "/music/songwriter" },
  { icon: ArrowUpDown, name: "Transpose", text: "Any key, for any singer, in one tap.", href: "/music/songwriter" },
  { icon: Replace, name: "Replace chords", text: "Swap a chord everywhere it appears.", href: "/music/songwriter" },
  { icon: MonitorPlay, name: "Play mode", text: "Big, clean charts to play from a tablet.", href: "/music/songwriter" },
  { icon: Drum, name: "Drum machine", text: "A beat to write and practice against.", href: "/music/songwriter" },
  { icon: Share2, name: "Print and share", text: "Print it or send it with a single link.", href: "/music/songwriter" },
  { icon: Target, name: "Chord practice", text: "Learn every chord shape, a few frets at a time.", href: "/music/chord-practice" },
  { icon: Guitar, name: "Guitar tools", text: "Chord finder, scales, tuner and recorder.", href: "/music/chord-finder" },
];

export default function MusicHome() {
  return (
    <main data-track-view='music-home.page' className='flex-1 bg-surface-base'>
      <section data-track-view='music-home.hero' className='border-b border-line-subtle bg-surface-sunken'>
        <div className='mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 sm:gap-6 sm:px-6 sm:py-24'>
          <h1 className='max-w-4xl text-balance font-display text-[2rem] font-semibold leading-[1.15] sm:text-6xl sm:leading-tight'>
            The most advanced songwriting tool on the internet. And the easiest to use.
          </h1>
          <p className='max-w-2xl text-base text-ink-muted sm:text-xl'>
            Find the chords, write the words, and finish the song in one place. Free, right in your browser.
          </p>
          <div className='flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap'>
            <Link data-track='music-home.hero-songwriter' href='/music/songwriter' className={ctaPrimary}>
              Start writing <ArrowRight className='h-4 w-4' aria-hidden />
            </Link>
            <Link data-track='music-home.hero-progressions' href='/music/progressions' className={ctaSecondary}>
              Browse progressions
            </Link>
          </div>
        </div>
      </section>

      <section
        data-track-view='music-home.tools'
        aria-labelledby='tools-heading'
        className='mx-auto flex max-w-6xl flex-col gap-5 px-5 pt-10 sm:gap-8 sm:px-6 sm:pt-20'
      >
        <h2 id='tools-heading' className='font-display text-2xl font-semibold sm:text-4xl'>
          The tools
        </h2>
        <ToolCards tools={workspaceTools("music")} track='music-home.tool' />
      </section>

      <section
        data-track-view='music-home.features'
        aria-labelledby='features-heading'
        className='mx-auto flex max-w-6xl flex-col gap-5 px-5 py-10 sm:gap-8 sm:px-6 sm:py-20'
      >
        <h2 id='features-heading' className='font-display text-2xl font-semibold sm:text-4xl'>
          Everything it does
        </h2>
        <ul className='grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3'>
          {FEATURES.map(({ icon: Icon, name, text, href }) => (
            <li key={name}>
              <Link
                data-track='music-home.feature'
                href={href}
                className={cn(
                  "flex h-full items-start gap-3 rounded-lg border border-line-subtle bg-surface-raised p-4 transition-colors sm:gap-4 sm:p-5 hover:border-line-strong",
                  focusRing,
                )}
              >
                <Icon className='mt-0.5 h-5 w-5 shrink-0 text-primary-text sm:h-6 sm:w-6' aria-hidden />
                <span className='flex flex-col gap-0.5 sm:gap-1'>
                  <span className='text-base font-semibold sm:text-lg'>{name}</span>
                  <span className='text-sm text-ink-muted'>{text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
