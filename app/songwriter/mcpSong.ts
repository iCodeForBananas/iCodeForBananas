import { hasLabel, labelsOf } from "./labels";

/**
 * A song as the MCP server (app/api/mcp) hands it to an assistant: the stored
 * row, with the status kept inside `metadata` lifted to the top where it can
 * be read without knowing the app's storage.
 */

type Row = Record<string, unknown>;

/** What a song's metadata says about where it stands. */
function status(row: Row) {
  const metadata = (row.metadata ?? {}) as { favorite?: unknown; finished?: unknown };
  return {
    // Comma-separated, exactly as typed in the library ("" when there are none).
    labels: labelsOf(metadata).join(", "),
    favorite: metadata.favorite === true,
    finished: metadata.finished === true,
  };
}

/** One line of the song list: what it is and where it stands, without its text. */
export function songSummary(row: Row) {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist ?? null,
    key: row.key,
    tempo: row.tempo ?? null,
    capo: row.capo ?? null,
    time_signature: row.time_signature ?? null,
    ...status(row),
    visibility: row.visibility,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** Everything stored for one song, minus whose account it is on. */
export function songDetail(row: Row) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { user_id, ...rest } = row;
  const { id, title, artist, ...others } = rest;
  return { id, title, artist: artist ?? null, ...status(row), ...others };
}

/** The rows carrying a label (any case); every row when no label is asked for. */
export const withLabel = <T extends Row>(rows: T[], label: string | undefined): T[] =>
  label?.trim() ? rows.filter((row) => hasLabel(row.metadata, label)) : rows;
