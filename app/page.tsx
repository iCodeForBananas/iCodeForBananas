import type { Metadata } from "next";
import Home from "./page-client";
import { SITE_NAME, SITE_URL } from "./lib/site";
import { jsonLdString } from "./songwriter/seo";
import { PUBLISHER } from "./lib/seo";

// What search results show for the site. The root page's title is not run
// through the layout's "%s | iCodeForBananas" template, so it names the site itself.
const TITLE = `${SITE_NAME}: Fast Online Store Setup for Small Businesses`;
const DESCRIPTION =
  "Freelance online store building for local businesses, artists and small businesses. Set up fast, handed over so you can run it yourself, with hourly consultation afterward.";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  title: { absolute: TITLE },
  description: DESCRIPTION,
  keywords: ["online store setup", "ecommerce freelancer", "small business store", "store building", "local business website", "artist store"],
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

/** What the front page offers. */
const SERVICE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: `${SITE_NAME} store building`,
  description: DESCRIPTION,
  url: SITE_URL + "/",
  provider: { "@id": SITE_URL + "/#org" },
  serviceType: "Online store setup",
};

export default function Page() {
  return (
    <>
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: jsonLdString([WEBSITE_JSON_LD, ORG_JSON_LD, SERVICE_JSON_LD]) }} />
      <Home />
    </>
  );
}
