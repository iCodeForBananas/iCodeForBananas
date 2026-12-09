import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Roboto } from "next/font/google";
import Script from "next/script";
import { SITE_NAME, SITE_URL } from "./lib/site";
import { amplifyBackendUrl, backendConfigured } from "@/utils/backend/config";
import "./globals.css";
import "./components/fretboard.css";
import { Theme } from "@radix-ui/themes";
import { ThemeProvider } from "./lib/ThemeContext";
import { FavoriteChordsProvider } from "./lib/FavoriteChordsContext";
import Header from "./components/Header";
import MusicFavoritesBar from "./components/MusicFavoritesBar";
import PathnameTitleSync from "./components/PathnameTitleSync";
import CopyPageHandler from "./components/CopyPageHandler";
import AuthLinkHandler from "./components/AuthLinkHandler";
import InstallPrompt from "./components/InstallPrompt";
import UpdateAvailable from "./components/UpdateAvailable";
import ToolEngagement from "./components/ToolEngagement";

/**
 * Every face on the site — UI chrome, song titles, library headers, all of
 * it — used to split across Geist Sans and Fraunces; both are gone in favor
 * of one family. Loaded as a variable font (no `weight` means the full wght
 * axis, 100-900, ships in one file) so every weight and both styles the app
 * asks for — regular, the 500/600 the design system actually uses, bold if
 * something reaches for it — resolve from one file.
 * `--ds-font-sans` and `--ds-font-display` both point at it in globals.css;
 * see tokens/README.md for why that distinction still exists as a class name
 * even though it no longer names a different family.
 *
 * Geist Mono is not part of this: `.leadsheet-doc` (the lyric and chord
 * pane) depends on every glyph advancing the same width to keep a chord over
 * its syllable, `npm run type:check` proves that alignment holds, and a
 * proportional face would silently break it.
 */
const roboto = Roboto({
  subsets: ["latin"],
  style: "normal",
  variable: "--font-roboto",
  display: "swap",
});

/**
 * Italic is its own file and only a few muted notes use it, so it is not
 * preloaded: --ds-font-sans-italic (globals.css) points `.italic`/`em` at it.
 */
const robotoItalic = Roboto({
  subsets: ["latin"],
  style: "italic",
  variable: "--font-roboto-italic",
  display: "swap",
  preload: false,
});

/**
 * Geist Mono, declared here rather than taken from geist/font/mono so it is
 * not preloaded on every page: only the lead sheet and chord chips use it.
 */
const geistMono = localFont({
  src: "../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

/** The backend's origin, when this build has one and it is not this site. */
const backendOrigin = (() => {
  if (!backendConfigured) return null;
  try {
    const origin = new URL(amplifyBackendUrl).origin;
    return origin === SITE_URL ? null : origin;
  } catch {
    return null;
  }
})();

/**
 * The browser chrome sits on the same plane as the page, so this is
 * color.surface.base in each theme rather than the brand: the Background
 * color of the Light and Dark iTerm schemes. Written as sRGB because the meta
 * tag is read before any stylesheet.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdfcfa" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1114" },
  ],
};

const SITE_DESCRIPTION =
  "Free music tools in the browser: write songs and lead sheets with chords, record takes, and learn the guitar fretboard.";

export const metadata: Metadata = {
  // Relative URLs in every page's metadata (canonical, Open Graph, images)
  // resolve against the production origin.
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: "/icon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "iCodeForBananas",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The font variables go on <html>, not <body>: they are referenced from
    // :root in globals.css, and a custom property whose value points at a
    // variable defined further down the tree computes to nothing at all.
    <html
      lang='en'
      // Dark is what :root carries in app/tokens.css, so it is also what the
      // server renders. The inline script below corrects it before first paint.
      data-theme='dark'
      className={`dark ${roboto.variable} ${robotoItalic.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Inline theme init — runs before paint to prevent flash. data-theme
            is the only switch: app/tokens.css keys the light half of Layer 2
            off [data-theme="light"], and globals.css points Tailwind's `dark:`
            variant at the same attribute. The server renders data-theme="dark"
            below, which is the token default; this corrects it to light before
            the first paint when the operating system is set to light. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var dark=window.matchMedia('(prefers-color-scheme:dark)').matches;var h=document.documentElement;h.setAttribute('data-theme',dark?'dark':'light');h.classList.toggle('dark',dark);h.classList.toggle('light',!dark)}catch(e){}})()`,
          }}
        />
        {/* Chrome offers the install prompt once, early — often before React
            has hydrated — and hands it to the page to fire later. Stash it
            here so InstallPrompt can adopt it whenever it mounts. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{window.__installPromptEvent=null;window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__installPromptEvent=e;window.dispatchEvent(new Event('installpromptready'))});window.addEventListener('appinstalled',function(){window.__installPromptEvent=null})}catch(e){}})()`,
          }}
        />
        {/* The first read of a session or a song goes to the backend's own
            host. Opening that connection while the page's code is still
            loading takes the DNS and TLS round trips off that first read. */}
        {backendOrigin && <link rel='preconnect' href={backendOrigin} crossOrigin='anonymous' />}
        {backendOrigin && <link rel='dns-prefetch' href={backendOrigin} />}
        <Script async src='https://www.googletagmanager.com/gtag/js?id=G-P12WB5Q85R' strategy='lazyOnload' />
        {/* lazyOnload: gtag.js is ~180 KB gzipped and only reports, so it waits
            until the page has loaded instead of competing with hydration. */}
        <Script id='google-analytics' strategy='lazyOnload'>
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-P12WB5Q85R');
          `}
        </Script>
      </head>
      <body className='antialiased'>
        <ThemeProvider>
          {/* Radix Themes for every component in the app. appearance='inherit'
              reads the dark/light class on <html>, which the script above sets
              before paint and ThemeContext keeps in step with data-theme, so
              Radix never renders a theme of its own first. Colors, fonts and
              cursors are bound to the brand tokens in globals.css. */}
          <Theme appearance='inherit' accentColor='amber' grayColor='slate' radius='medium' panelBackground='solid' hasBackground={false}>
            <FavoriteChordsProvider>
              <div id='app-shell' className='flex flex-col h-dvh overflow-hidden bg-surface-base font-sans text-ink-primary'>
                <Header />
                <div id='main-content' className='flex-1 min-w-0 overflow-y-auto flex flex-col bg-surface-base'>
                  <MusicFavoritesBar />
                  {children}
                </div>
              </div>
            </FavoriteChordsProvider>
            {/* Inside Theme: a solid button's fill is Radix's accent color,
                which is only defined under it. */}
            <InstallPrompt />
            <UpdateAvailable />
          </Theme>
        </ThemeProvider>
        <PathnameTitleSync />
        <CopyPageHandler />
        <AuthLinkHandler />
        <ToolEngagement />
      </body>
    </html>
  );
}
