import type { Metadata } from "next";
import Home from "./page-client";
import { SITE_NAME, SITE_URL } from "./lib/site";
import { jsonLdString } from "./songwriter/seo";
import { PUBLISHER, TOOL_PAGES } from "./lib/seo";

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

/** Every tool, so each one is reachable and named from the front page's data. */
const TOOLS_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: `${SITE_NAME} tools`,
  itemListElement: TOOL_PAGES.filter((t) => !t.personal).map((t, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: t.name,
    description: t.description,
    url: SITE_URL + t.path,
  })),
};

export default function Page() {
  return (
    <>
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: jsonLdString([WEBSITE_JSON_LD, ORG_JSON_LD, TOOLS_JSON_LD]) }} />
      <Home />
    </>
  );
}
