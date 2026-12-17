import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { WORKSPACES } from "./lib/workspaces";
import { SITE_NAME, SITE_URL } from "./lib/site";
import { jsonLdString } from "./music/songwriter/seo";
import { PUBLISHER } from "./lib/seo";

// What search results show for the site. The root page's title is not run
// through the layout's "%s | iCodeForBananas" template, so it names the site itself.
const TITLE = `${SITE_NAME}: Music, Workout, Trading and Learning Tools`;
const DESCRIPTION =
  "Free tools in the browser, in four workspaces you can each install as their own app: songwriting and guitar, workouts, trading backtests, and learning games for kids.";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  title: { absolute: TITLE },
  description: DESCRIPTION,
  keywords: ["songwriting tools", "chord progressions", "workout tracker", "strategy backtester", "kids learning games"],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    locale: "en_US",
  },
};

/** Tells Google the site's name, so results say "iCodeForBananas" rather than the bare domain. */
const WEBSITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  alternateName: ["iCFB", "icodeforbananas.com"],
  url: SITE_URL + "/",
  description: DESCRIPTION,
  publisher: { "@id": SITE_URL + "/#org" },
};

/** Who runs it, and the other places it lives, so they are tied to one name. */
const ORG_JSON_LD = {
  "@context": "https://schema.org",
  ...PUBLISHER,
  "@id": SITE_URL + "/#org",
  logo: SITE_URL + "/icons/icon-512.png",
  sameAs: ["https://github.com/iCodeForBananas"],
};

/**
 * The front page: the four workspaces, each its own installable app with its
 * own look. Each workspace has its own front page too (app/<workspace>/page.tsx).
 */
export default function Page() {
  return (
    <>
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: jsonLdString([WEBSITE_JSON_LD, ORG_JSON_LD]) }} />
      <main data-track-view='home.page' className='flex-1 bg-surface-base'>
        <section data-track-view='home.hero' className='border-b border-line-subtle bg-surface-sunken'>
          <div className='mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 sm:gap-6 sm:px-6 sm:py-20'>
            <h1 className='max-w-4xl text-balance font-display text-[2rem] font-semibold leading-[1.15] sm:text-6xl sm:leading-tight'>
              Four workspaces. One for each thing you do.
            </h1>
            <p className='max-w-2xl text-base text-ink-muted sm:text-xl'>
              Free tools in your browser. Install any of them as its own app, with its own icon and its own look.
            </p>
          </div>
        </section>
        <section data-track-view='home.workspaces' aria-label='Workspaces' className='mx-auto max-w-6xl px-5 py-10 sm:px-6 sm:py-16'>
          <ul className='grid gap-4 sm:grid-cols-2'>
            {Object.values(WORKSPACES).map((ws) => (
              <li key={ws.id}>
                <Link
                  data-track='home.workspace'
                  href={`/${ws.id}`}
                  className='group flex h-full items-start gap-4 rounded-lg border border-line-subtle bg-surface-raised p-5 transition-colors hover:border-line-strong focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:p-6'
                >
                  <Image src={`/icons/${ws.id}-192.png`} alt='' width={56} height={56} className='h-14 w-14 shrink-0' />
                  <span className='flex flex-col gap-1'>
                    <span className='flex items-center gap-2 text-lg font-semibold sm:text-xl'>
                      {ws.shortName}
                      <ArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-0.5' aria-hidden />
                    </span>
                    <span className='text-sm text-ink-muted sm:text-base'>{ws.description}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
