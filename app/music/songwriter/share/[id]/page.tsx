import type { Metadata } from "next";
import Link from "next/link";
import ShareLeadSheet from "./page-client";
import { getSharedSong } from "@/utils/backend/public";
import { SITE_NAME } from "@/app/lib/site";
import {
  isIndexable,
  jsonLdString,
  songBreadcrumbJsonLd,
  songDescription,
  songHeadline,
  songJsonLd,
  songKeywords,
  songPath,
  songTitle,
} from "../../seo";

type Props = { params: Promise<{ id: string }> };

const GENERIC: Metadata = {
  title: "Lead Sheet",
  description: "View this shared lead sheet. Created with iCodeForBananas Songwriter.",
  // Private, missing, or unlisted: never in search results.
  robots: { index: false, follow: false },
};

/**
 * A song read as `anon` on the server, so the title, lyrics and chords are in
 * the HTML a crawler gets. Only a public song is indexable; an unlisted one
 * renders the same way for whoever holds the link but tells robots to stay out.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const song = await getSharedSong(id);
  if (!song) return GENERIC;

  const title = songHeadline(song);
  const description = songDescription(song);
  const indexable = isIndexable(song);
  return {
    title,
    description,
    keywords: indexable ? songKeywords(song) : undefined,
    alternates: { canonical: songPath(song.id) },
    robots: indexable
      ? { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" }
      : { index: false, follow: false },
    openGraph: {
      title,
      description,
      type: "music.song",
      url: songPath(song.id),
      siteName: SITE_NAME,
      locale: "en_US",
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function Page(props: Props) {
  const { id } = await props.params;
  const song = await getSharedSong(id);
  const indexable = isIndexable(song);
  return (
    <>
      {song && indexable && (
        <script
          type='application/ld+json'
          dangerouslySetInnerHTML={{ __html: jsonLdString([songJsonLd(song), songBreadcrumbJsonLd(song)]) }}
        />
      )}
      <ShareLeadSheet {...props} initialSheet={song} />
      {song && indexable && (
        <nav data-track-view='songwriter.share.related' aria-label='Related' className='mx-auto max-w-3xl px-6 pb-12 text-sm text-ink-muted print:hidden'>
          <Link data-track='songwriter.share.more-public-songs' href='/music/songs' className='underline underline-offset-2 hover:text-ink-primary'>
            More public songs
          </Link>
          {" · "}
          <Link data-track='songwriter.share.write-your-own-lead-sheet' href='/music/songwriter' className='underline underline-offset-2 hover:text-ink-primary'>
            Write your own lead sheet of &ldquo;{songTitle(song)}&rdquo;
          </Link>
        </nav>
      )}
    </>
  );
}
