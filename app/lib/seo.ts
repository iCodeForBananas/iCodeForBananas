import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "./site";
import { toolAppMetadata } from "./toolApps";

/**
 * Every public tool page: what search results, link previews, the sitemap,
 * /llms.txt and structured data say about it. One list, so none of those can
 * drift from the others. Account pages and private editors are not here.
 */
export interface ToolPage {
  path: string;
  /** Short name, as the header and breadcrumbs show it. */
  name: string;
  /** The search result title, before " | iCodeForBananas". Leads with the words people search. */
  title: string;
  /** Meta description: 70 to 160 characters. */
  description: string;
  keywords: string[];
  /** schema.org applicationCategory. */
  category: "MusicApplication" | "EducationalApplication" | "GameApplication" | "HealthApplication" | "FinanceApplication" | "EntertainmentApplication";
  /** Signed-in data only: titled and described, but not offered as a free public app in structured data. */
  personal?: boolean;
}

export const TOOL_PAGES: ToolPage[] = [
  {
    path: "/music/songwriter",
    name: "Songwriter",
    title: "Songwriter: Lead Sheet & Chord Chart Maker",
    description:
      "Write songs as lead sheets with chords over lyrics in ChordPro. Transpose, play along with a drum machine, print, and share with one link. Free.",
    keywords: ["lead sheet maker", "chord chart maker", "ChordPro editor", "songwriting app", "lyrics and chords", "song transposer", "free songwriting tool"],
    category: "MusicApplication",
  },
  {
    path: "/music/recorder",
    name: "Recorder",
    title: "Online Audio Recorder for USB Interfaces",
    description:
      "Record both inputs of a USB audio interface like the Focusrite Scarlett 2i2 straight to lossless WAV files in the browser. No install, no account.",
    keywords: ["online audio recorder", "record guitar online", "record vocals in browser", "Scarlett 2i2 recorder", "WAV recorder", "two channel recorder"],
    category: "MusicApplication",
  },
  {
    path: "/music/progressions",
    name: "Progressions",
    title: "Chord Progressions by Mood",
    description:
      "Browse chord progressions by feeling, shown in your key with guitar chord diagrams for your tuning. Free, in the browser.",
    keywords: ["chord progressions", "chord progression generator", "sad chord progressions", "guitar chord progressions", "songwriting chords", "progressions by mood"],
    category: "MusicApplication",
  },
  {
    path: "/music/chord-finder",
    name: "Chord Finder",
    title: "Guitar Chord Finder & Identifier",
    description:
      "Click notes on a guitar fretboard and see every chord they spell. A free reverse chord finder that names what you are playing, in any tuning.",
    keywords: ["chord finder", "chord identifier", "reverse chord finder", "what chord is this", "guitar chord namer", "fretboard chord finder"],
    category: "MusicApplication",
  },
  {
    path: "/music/scale-tool",
    name: "Scales",
    title: "Guitar Scale Finder: Every Note on the Neck",
    description:
      "See any scale or mode across the whole guitar fretboard. Pick a root and a scale and learn where every note sits. Free.",
    keywords: ["guitar scales", "guitar scale finder", "fretboard scales", "pentatonic scale guitar", "guitar modes"],
    category: "MusicApplication",
  },
  {
    path: "/music/circle-of-fifths",
    name: "Circle of Fifths",
    title: "Interactive Circle of Fifths",
    description:
      "An interactive circle of fifths with a guitar chord diagram for every key. See the chords in a key and how keys relate. Free, in the browser.",
    keywords: ["circle of fifths", "interactive circle of fifths", "chords in a key", "key signatures", "music theory", "guitar chords by key"],
    category: "MusicApplication",
  },
  {
    path: "/music/chord-voicings",
    name: "Chord Voicings",
    title: "Guitar Chord Voicings",
    description:
      "Guitar chord voicings for any root note. See standard open-position, E-shape barre, and A-shape barre chord diagrams across every chord quality.",
    keywords: ["chord voicings", "guitar chords", "barre chords", "E-shape", "A-shape", "chord diagrams", "guitar voicings", "open chords"],
    category: "MusicApplication",
  },
  {
    path: "/music/chord-inversions",
    name: "Chord Inversions",
    title: "Guitar Chord Inversions",
    description:
      "Guitar chord inversions for major and minor triads: root position, first inversion, and second inversion shapes on every three-string set, for any root.",
    keywords: ["chord inversions", "guitar inversions", "triad inversions", "root position", "first inversion", "second inversion", "guitar triads"],
    category: "MusicApplication",
  },
  {
    path: "/music/chord-practice",
    name: "Chord Practice",
    title: "Guitar Chord Quiz: Master the First Frets",
    description:
      "A 20-question guitar chord quiz for the frets you choose. Start with every chord in the first 3 frets, name each grip and find each shape, then move up.",
    keywords: ["guitar chord quiz", "chord practice", "learn guitar chords", "open chords quiz", "chord shapes", "fretboard practice"],
    category: "MusicApplication",
  },
  {
    path: "/music/inversion-picker",
    name: "Inversion Picker",
    title: "Triad Inversion Picker for Guitar",
    description:
      "Pick guitar chord inversions for major and minor triads. Root position, first and second inversion shapes on string sets 5-4-3, 4-3-2, and 3-2-1.",
    keywords: ["inversion picker", "guitar triads", "triad shapes", "chord inversions", "string sets", "guitar inversions"],
    category: "MusicApplication",
  },
  {
    path: "/music/fretboard-architect",
    name: "Fretboard Architect",
    title: "Fretboard Architect: CAGED & 3NPS Guitar Map",
    description:
      "An interactive 24-fret guitar fretboard with CAGED, three-notes-per-string, Nashville Number System, and voicing tools. Every scale, mode, and chord shape.",
    keywords: ["fretboard", "guitar fretboard map", "CAGED system", "3NPS", "Nashville Number System", "guitar scales", "chord voicings"],
    category: "MusicApplication",
  },
  {
    path: "/music/chord-chart",
    name: "Chord Chart",
    title: "Guitar Chord Chart: Every Voicing",
    description:
      "A guitar chord chart with every common voicing of a chord, from the open shape up the neck. Type a chord like Cmaj7 or pick a root and type, and tap to hear it.",
    keywords: ["guitar chord chart", "chord voicings", "how to play cmaj7", "guitar chord shapes", "barre chords", "open chords"],
    category: "MusicApplication",
  },
  {
    path: "/music/tuner",
    name: "Tuner",
    title: "Online Guitar Tuner",
    description:
      "A free guitar tuner in the browser. Play a string into your microphone and see how sharp or flat it is, in standard, drop D, and open tunings.",
    keywords: ["guitar tuner", "online guitar tuner", "free tuner", "drop D tuner", "open G tuning", "chromatic tuner", "microphone tuner"],
    category: "MusicApplication",
  },
  {
    path: "/music/voice-range",
    name: "Voice Range",
    title: "Vocal Range Test",
    description:
      "Find your vocal range in the browser. Four short microphone tests give your lowest and highest notes, your comfortable range, and the keys that suit you.",
    keywords: ["vocal range test", "voice range finder", "what key should I sing in", "find my vocal range", "singing range"],
    category: "MusicApplication",
  },
  {
    path: "/education/space-math",
    name: "Space Math",
    title: "Space Math: Math Game for Grades K-3",
    description:
      "A space-themed math game for kids in kindergarten through grade 3. Spaced repetition picks what to practice next. No ads, no accounts, no tracking.",
    keywords: ["math game", "kids math game", "kindergarten math", "first grade math", "second grade math", "third grade math", "spaced repetition"],
    category: "EducationalApplication",
  },
  {
    path: "/education/letter-monster",
    name: "Letter Monster",
    title: "Letter Monster: Spelling Game for K-3",
    description:
      "Feed the Letter Monster the missing letter. A spelling game for kids in K-3 that starts on two-letter words and climbs as each skill is mastered. No ads.",
    keywords: ["spelling game", "kids spelling game", "kindergarten spelling", "first grade spelling", "second grade spelling", "third grade spelling", "phonics", "spaced repetition"],
    category: "EducationalApplication",
  },
  {
    path: "/education/brainy-bloom",
    name: "Brainy Bloom",
    title: "Brainy Bloom: Reasoning Game for Kids",
    description:
      "A learning game for K-5 kids covering verbal, quantitative, and spatial reasoning at five depth-of-knowledge levels. Free, in the browser.",
    keywords: ["kids learning game", "cognitive skills", "DOK levels", "verbal reasoning", "spatial reasoning", "elementary education", "gifted learners"],
    category: "EducationalApplication",
  },
  {
    path: "/workout/workout-tracker",
    name: "Workout Tracker",
    title: "Workout Tracker for Strength Training",
    description:
      "Track your lifts and bodyweight exercises over time. Log each session, see your strength gains charted, and know which lift is due next.",
    keywords: ["workout tracker", "strength training log", "lifting tracker", "exercise log", "progressive overload"],
    category: "HealthApplication",
  },
  {
    path: "/workout/timer",
    name: "Rest Timer",
    title: "Rest Timer for Workouts",
    description:
      "A full-screen countdown for rest between sets, with 2:00, 1:30, 1:00 and 0:30 presets. Free, in the browser, nothing to install.",
    keywords: ["rest timer", "workout timer", "rest between sets", "2 minute timer", "gym timer"],
    category: "HealthApplication",
  },
  {
    path: "/ascii-player",
    name: "ASCII Player",
    title: "ASCII Movie Player",
    description:
      "Watch ASCII art movies in your browser: Rick Astley's Never Gonna Give You Up and Star Wars Episode IV, rendered entirely in animated text characters.",
    keywords: ["ASCII art", "ASCII movie", "Rick Roll ASCII", "Star Wars ASCII", "text animation", "terminal art"],
    category: "EntertainmentApplication",
  },
  {
    path: "/trading/algo-backtest",
    name: "Algo Backtest",
    title: "Algo Trading Strategy Backtester",
    description:
      "Backtest algorithmic trading strategies against real historical market data. Compare momentum, moving average, and custom strategies side by side.",
    keywords: ["algorithmic trading", "backtesting", "strategy backtester", "trading strategies", "momentum strategy", "moving average crossover"],
    category: "FinanceApplication",
  },
  {
    path: "/trading/trading-leaderboard",
    name: "Trading Leaderboard",
    title: "Trading Strategy Leaderboard",
    description:
      "Live paper-trading strategies ranked by return, each indexed to $10,000, with equity curves, drawdown, and how each one is set to run.",
    keywords: ["paper trading", "trading strategy leaderboard", "equity curve", "algo trading results", "strategy comparison"],
    category: "FinanceApplication",
    personal: true,
  },
];

const BY_PATH = new Map(TOOL_PAGES.map((t) => [t.path, t]));

export function toolPage(path: string): ToolPage {
  const tool = BY_PATH.get(path);
  if (!tool) throw new Error(`No tool page registered for ${path}`);
  return tool;
}

/** The site-wide link preview, drawn by app/opengraph-image.tsx. */
export const DEFAULT_OG_IMAGE = "/opengraph-image";

/**
 * A page's metadata. A page that sets `openGraph` replaces the layout's whole
 * object rather than merging with it, so the site name and locale are
 * repeated here, and so is the image: without them a link preview loses the
 * site's name and shows no picture at all.
 */
export function pageMetadata(page: {
  path: string;
  title: string;
  description: string;
  keywords?: string[];
  /** The link preview image. Defaults to the site-wide one. */
  image?: string;
}): Metadata {
  const image = { url: page.image ?? DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: page.title };
  return {
    title: page.title,
    description: page.description,
    keywords: page.keywords,
    alternates: { canonical: page.path },
    openGraph: {
      title: page.title,
      description: page.description,
      url: page.path,
      siteName: SITE_NAME,
      locale: "en_US",
      type: "website",
      images: [image],
    },
    twitter: { card: "summary_large_image", title: page.title, description: page.description, images: [image] },
  };
}

/** A tool page's metadata: search and link previews, and the manifest that makes it an app of its own. */
export const toolMetadata = (path: string): Metadata => {
  const tool = toolPage(path);
  return { ...pageMetadata({ ...tool, image: `/og/${tool.path.split("/").pop()}` }), ...toolAppMetadata(path) };
};

export const PUBLISHER = { "@type": "Organization", name: SITE_NAME, url: SITE_URL + "/" };

/**
 * schema.org for a tool page: a free web app, and where it sits in the site.
 * A page showing only the signed-in user's data gets the breadcrumb alone.
 */
export function toolJsonLd(path: string): Record<string, unknown>[] {
  const tool = toolPage(path);
  const url = SITE_URL + tool.path;
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL + "/" },
      { "@type": "ListItem", position: 2, name: tool.name, item: url },
    ],
  };
  if (tool.personal) return [breadcrumb];
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      "@id": url,
      name: tool.name,
      alternateName: tool.title,
      url,
      description: tool.description,
      applicationCategory: tool.category,
      operatingSystem: "Any",
      browserRequirements: "Requires JavaScript. Works in current Chrome, Edge, Safari and Firefox.",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      inLanguage: "en",
      publisher: PUBLISHER,
    },
    breadcrumb,
  ];
}

/** Every indexable path that is not a song: the sitemap's fixed part. */
/** Each workspace's front page, and Education's list of tools. */
const WORKSPACE_PATHS = ["/music", "/workout", "/trading", "/education", "/education/tools"];

export const STATIC_PATHS: string[] = ["/", ...WORKSPACE_PATHS, "/music/songs", "/mcp", ...TOOL_PAGES.map((t) => t.path)];
