import type { Metadata } from "next";
import Link from "next/link";
import { listPublicSongs } from "@/utils/backend/public";
import { jsonLdString, songPath, songTitle, songUrl } from "@/app/music/songwriter/seo";
import { SITE_URL } from "@/app/lib/site";
import { pageMetadata } from "@/app/lib/seo";

// Rebuilt at most every ten minutes: new public songs show up without a deploy.
export const revalidate = 600;

const DESCRIPTION =
  "Free chord charts and lyrics shared by songwriters on iCodeForBananas. Open any song, print it, or copy it into your own library.";

export const metadata: Metadata = pageMetadata({
  path: "/music/songs",
  title: "Song Chords & Lyrics",
  description: DESCRIPTION,
  keywords: ["chord charts", "song chords", "lyrics with chords", "lead sheets", "guitar chords", "songbook"],
});

/** Every public song, linked, so crawlers find each one from a page as well as the sitemap. */
export default async function SongsPage() {
  const songs = await listPublicSongs();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Song Chords & Lyrics",
    url: SITE_URL + "/music/songs",
    description: DESCRIPTION,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: songs.length,
      itemListElement: songs.slice(0, 100).map((s, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: songUrl(s.id),
        name: songTitle(s),
      })),
    },
  };

  return (
    <main data-track-view='songs.song-chords-amp-lyrics' className='mx-auto w-full max-w-3xl px-6 py-10'>
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <h1 className='text-3xl font-bold text-ink-primary mb-2'>Song Chords &amp; Lyrics</h1>
      <p className='text-ink-muted mb-8'>{DESCRIPTION}</p>
      {songs.length === 0 ? (
        <p className='text-ink-muted'>
          No public songs yet.{" "}
          <Link data-track='songs.write-one' href='/music/songwriter' className='underline underline-offset-2'>
            Write one
          </Link>{" "}
          and set it to Public to list it here.
        </p>
      ) : (
        <ul className='divide-y divide-line-subtle border-y border-line-subtle'>
          {songs.map((s) => (
            <li key={s.id}>
              <Link
                data-track='songs.key'
                href={songPath(s.id)}
                className='flex items-baseline justify-between gap-4 py-3 hover:bg-surface-overlay px-2 -mx-2 rounded'
              >
                <span>
                  <span className='font-medium text-ink-primary'>{songTitle(s)}</span>
                  {s.artist && <span className='text-ink-muted'> · {s.artist}</span>}
                </span>
                {s.key && <span className='text-xs text-ink-muted shrink-0'>Key of {s.key}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
