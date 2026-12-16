import { ImageResponse } from "next/og";
import { getSharedSong } from "@/utils/backend/public";
import { clip, songChordNames, songLyricLines, songTitle } from "../../seo";
import { SITE_NAME } from "@/app/lib/site";

export const alt = "Song chords and lyrics";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * The link preview for a shared song: its title, artist, key and opening
 * lines. A song the server can't read (private) gets the plain site card
 * rather than anything about the song.
 */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const song = await getSharedSong(id);
  const title = song ? songTitle(song) : "Lead Sheet";
  const facts = song
    ? [song.artist?.trim(), song.key?.trim() && `Key of ${song.key.trim()}`, song.tempo && `${song.tempo} BPM`].filter(Boolean)
    : [];
  const lines = song ? songLyricLines(song).slice(0, 3) : [];
  const chords = song ? songChordNames(song, 8) : [];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: 72,
          background: "#0f1114",
          color: "#f4f1ea",
        }}
      >
        <div style={{ fontSize: 30, color: "#f5b335" }}>{`${SITE_NAME} · Chords & Lyrics`}</div>
        <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.05, marginTop: 28 }}>{clip(title, 48)}</div>
        {facts.length > 0 && (
          <div style={{ fontSize: 38, marginTop: 16, color: "#a8a39a" }}>{facts.join("  ·  ")}</div>
        )}
        <div style={{ display: "flex", flexDirection: "column", marginTop: 36, fontSize: 34, color: "#d9d4ca" }}>
          {lines.map((l, i) => (
            <div key={i} style={{ display: "flex" }}>
              {clip(l, 60)}
            </div>
          ))}
        </div>
        {chords.length > 0 && (
          <div style={{ display: "flex", gap: 14, marginTop: "auto" }}>
            {chords.map((c) => (
              <div
                key={c}
                style={{
                  display: "flex",
                  fontSize: 30,
                  padding: "6px 18px",
                  borderRadius: 10,
                  background: "#2a2d33",
                  color: "#f5b335",
                }}
              >
                {c}
              </div>
            ))}
          </div>
        )}
      </div>
    ),
    size,
  );
}
