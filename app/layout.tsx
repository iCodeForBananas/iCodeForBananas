import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { SITE_NAME, SITE_URL } from "./lib/site";
import { amplifyBackendUrl, backendConfigured } from "@/utils/backend/config";
import "./globals.css";
import "./components/fretboard.css";
import WorkspaceTheme from "./components/WorkspaceTheme";
import { ThemeProvider } from "./lib/ThemeContext";
import { FavoriteChordsProvider } from "./lib/FavoriteChordsContext";
import Header from "./components/Header";
import MusicFavoritesBar from "./components/MusicFavoritesBar";
import CopyPageHandler from "./components/CopyPageHandler";
import AuthLinkHandler from "./components/AuthLinkHandler";
import InstallPrompt from "./components/InstallPrompt";
import UpdateAvailable from "./components/UpdateAvailable";
import ToolEngagement from "./components/ToolEngagement";
import ClickTracker from "./analytics/_components/ClickTracker";
import { CommandPaletteProvider } from "./components/ui/command-palette";
import SiteCommands from "./components/SiteCommands";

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
 * color.surface.base in each theme rather than the brand: Radix's slate-1,
 * light and dark. A workspace's layout sets its own gray-1 instead. Written as
 * sRGB because the meta tag is read before any stylesheet.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfcfd" },
    { media: "(prefers-color-scheme: dark)", color: "#111113" },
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
      className={`dark ${geistMono.variable}`}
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
          {/* Radix Themes, in the look of the page's workspace. */}
          <WorkspaceTheme>
            {/* Cmd/Ctrl+K on every page: the tools from SiteCommands, plus
                whatever the open page adds (a song's actions, the library's
                songs). Inside the theme, since the palette is a Radix dialog. */}
            <CommandPaletteProvider>
              <FavoriteChordsProvider>
                <div id='app-shell' className='flex flex-col h-dvh overflow-hidden bg-surface-base font-sans text-ink-primary'>
                  <Header />
                  <div id='main-content' className='flex-1 min-w-0 overflow-y-auto flex flex-col bg-surface-base'>
                    <MusicFavoritesBar />
                    {children}
                  </div>
                </div>
              </FavoriteChordsProvider>
              <SiteCommands />
            </CommandPaletteProvider>
            {/* Inside Theme: a solid button's fill is Radix's accent color,
                which is only defined under it. */}
            <InstallPrompt />
            <UpdateAvailable />
          </WorkspaceTheme>
        </ThemeProvider>
        <CopyPageHandler />
        <AuthLinkHandler />
        <ToolEngagement />
        <ClickTracker />
      </body>
    </html>
  );
}
