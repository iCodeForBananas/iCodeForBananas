import type { Metadata } from "next";
import Home from "./page-client";
import { SITE_NAME, SITE_URL } from "./lib/site";
import { jsonLdString } from "./songwriter/seo";

// What search results show for the site. The root page's title is not run
// through the layout's "%s | iCodeForBananas" template, so it names the site itself.
const TITLE = `${SITE_NAME}: Free Songwriting, Chord & Guitar Tools`;
const DESCRIPTION =
  "Free music tools in your browser: write songs and chord charts, record takes, find chords and scales, and learn the guitar fretboard. Includes an MCP server for AI assistants.";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  title: { absolute: TITLE },
  description: DESCRIPTION,
  keywords: ["songwriting", "chord charts", "lead sheets", "recorder", "music theory", "guitar", "chord finder", "chord progressions"],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    url: "/",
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
};

export default function Page() {
  return (
    <>
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: jsonLdString(WEBSITE_JSON_LD) }} />
      <Home />
    </>
  );
}
