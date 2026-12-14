import type { Metadata } from "next";
import Home from "./page-client";
import { SITE_NAME, SITE_URL } from "./lib/site";
import { jsonLdString } from "./songwriter/seo";
import { PUBLISHER } from "./lib/seo";
import { backendConfigured, LAST_USER_KEY } from "@/utils/backend/config";
import HomeRedirect from "./HomeRedirect";

// What search results show for the site. The root page's title is not run
// through the layout's "%s | iCodeForBananas" template, so it names the site itself.
const TITLE = `${SITE_NAME}: Songwriting Tool for Chord Charts & Progressions`;
const DESCRIPTION =
  "The most advanced songwriting tool on the internet, and the easiest to use. Chord charts, progressions by feeling, voice mode, transpose, play mode and more. Free.";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  title: { absolute: TITLE },
  description: DESCRIPTION,
  keywords: ["chord progressions", "chord chart maker", "songwriting tools", "lead sheet maker", "guitar chords", "progressions by mood"],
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

export default function Page() {
  return (
    <>
      {/* Signed in: straight to the songs, before the front page paints. */}
      {backendConfigured && (
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem(${JSON.stringify(LAST_USER_KEY)}))location.replace("/songwriter")}catch(e){}`,
          }}
        />
      )}
      <HomeRedirect />
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: jsonLdString([WEBSITE_JSON_LD, ORG_JSON_LD]) }} />
      <Home />
    </>
  );
}
