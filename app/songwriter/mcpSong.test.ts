import { describe, expect, it } from "vitest";
import { songDetail, songSummary, withLabel } from "./mcpSong";

const ROW = {
  id: "s1",
  user_id: "u1",
  title: "Empty Road",
  artist: null,
  key: "G",
  tempo: 92,
  capo: 2,
  time_signature: "4/4",
  general_notes: "Fingerpicked",
  sections: [],
  chordpro: "{title: Empty Road}\n[G]Down the empty road",
  metadata: { favorite: true, labels: "demo recorded,  needs bridge", drums: { pattern: "rock" } },
  visibility: "private",
  forked_from_id: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

describe("songSummary", () => {
  it("carries everything stored but the song's text and its owner", () => {
    expect(songSummary(ROW)).toEqual({
      id: "s1",
      title: "Empty Road",
      artist: null,
      key: "G",
      tempo: 92,
      capo: 2,
      time_signature: "4/4",
      general_notes: "Fingerpicked",
      labels: "demo recorded, needs bridge",
      favorite: true,
      finished: false,
      metadata: ROW.metadata,
      visibility: "private",
      forked_from_id: null,
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    });
  });

  it("includes a column it has never heard of", () => {
    expect(songSummary({ ...ROW, mood: "wistful" })).toMatchObject({ mood: "wistful" });
  });

  it("reads a row with no metadata as unlabelled", () => {
    expect(songSummary({ ...ROW, metadata: null })).toMatchObject({ labels: "", favorite: false, finished: false });
  });
});

describe("songDetail", () => {
  it("returns every stored column but the owner, with the status on top", () => {
    const detail = songDetail(ROW);
    expect(detail).not.toHaveProperty("user_id");
    expect(detail).toMatchObject({
      labels: "demo recorded, needs bridge",
      favorite: true,
      finished: false,
      chordpro: ROW.chordpro,
      general_notes: "Fingerpicked",
      metadata: ROW.metadata,
      capo: 2,
    });
    expect(Object.keys(detail).sort()).toEqual(
      [...Object.keys(ROW).filter((k) => k !== "user_id"), "labels", "favorite", "finished"].sort()
    );
  });
});

describe("withLabel", () => {
  const rows = [ROW, { ...ROW, id: "s2", metadata: { labels: "pitching" } }, { ...ROW, id: "s3", metadata: {} }];

  it("keeps the songs carrying the label, whatever its case", () => {
    expect(withLabel(rows, "Needs Bridge").map((r) => r.id)).toEqual(["s1"]);
    expect(withLabel(rows, "pitching").map((r) => r.id)).toEqual(["s2"]);
  });

  it("keeps everything when no label is asked for", () => {
    expect(withLabel(rows, undefined)).toHaveLength(3);
    expect(withLabel(rows, "  ")).toHaveLength(3);
  });
});
