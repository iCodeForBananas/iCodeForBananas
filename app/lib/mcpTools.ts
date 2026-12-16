/**
 * The tools the MCP server at /api/mcp offers. Shared by the route, which
 * answers tools/list with it, and the public /mcp page, which documents it,
 * so the page can't drift from what the server does.
 */

/** Where MCP clients connect. */
export const MCP_PATH = "/api/mcp";

/**
 * How the server names itself: in `initialize`, in its server card
 * (/api/mcp/server-card) and in server.json for the MCP Registry. `name` is
 * the registry name, so it has to match server.json exactly; the description
 * is capped at 100 characters by both schemas.
 */
export const MCP_SERVER = {
  name: "io.github.iCodeForBananas/icodeforbananas",
  title: "iCodeForBananas",
  version: "1.1.0",
  description: "Read public songs with chords and lyrics, workout logs and live paper-trading strategy stats.",
  protocolVersion: "2025-03-26",
  /** Sent to the model on connect: what is here and which tool to reach for. */
  instructions:
    "Read-only data from icodeforbananas.com, no login. get_songs lists the public songs (lead sheets); " +
    "get_song returns one song's chords and lyrics as ChordPro. get_workouts returns the owner's strength " +
    "training log. get_trading_stats returns statistics for the owner's live paper-trading strategies. " +
    "A song's web page is https://www.icodeforbananas.com/music/songwriter/share/<id>.",
} as const;

export const WORKOUT_DEFAULT_LIMIT = 50;
export const WORKOUT_MAX_LIMIT = 500;

export const MCP_TOOLS = [
  {
    name: "get_songs",
    description:
      "List the public songs (lead sheets) with everything stored about each except its lyrics and chords: id, title, " +
      "artist, key, tempo, capo, time signature, notes, labels, favorite, finished, visibility, the full metadata " +
      "object (playback and drum kit settings, plus the raw labels, favorite and finished), where it was duplicated " +
      "from, created_at and updated_at. labels is a comma-separated string of status tags the owner puts on a song " +
      '(e.g. "demo recorded, needs bridge"), empty when there are none: read it to see what state a song is in and ' +
      "what is being done with it. Use get_song for the lyrics and chords.",
    inputSchema: {
      type: "object",
      properties: {
        label: {
          type: "string",
          description: 'Only songs carrying this label, e.g. "needs bridge". Case-insensitive exact match.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_song",
    description:
      "Get everything stored for a public song (lead sheet) by id: title, artist, key, tempo, capo, time signature, " +
      "labels (comma-separated status tags set by the owner, the song's current state), favorite, finished, " +
      "visibility, notes, the full text as ChordPro (chordpro; null on older songs, whose text is in sections), " +
      "playback settings (metadata), where it was duplicated from, created_at and updated_at.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "The lead sheet id" } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "get_workouts",
    description:
      "List logged workouts, most recent first. Each entry has the exercise name, the date it was performed " +
      "(YYYY-MM-DD), the weight lifted in pounds (null or 0 for bodyweight exercises like Pull-ups and Push-ups), " +
      "and created_at, the timestamp the entry was logged.",
    inputSchema: {
      type: "object",
      properties: {
        limit: {
          type: "integer",
          description: `How many entries to return, newest first (default ${WORKOUT_DEFAULT_LIMIT}, max ${WORKOUT_MAX_LIMIT}).`,
          minimum: 1,
          maximum: WORKOUT_MAX_LIMIT,
        },
        exercise: {
          type: "string",
          description: 'Only return entries for this exercise, e.g. "Bench Press". Case-insensitive exact match.',
        },
        since: {
          type: "string",
          description: 'Only return entries performed on or after this date, as YYYY-MM-DD.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_trading_stats",
    description:
      "Statistics on every live paper-trading strategy (AWS Lambdas trading Tradier's sandbox), for analyzing how " +
      "they are doing. Per deployment: what it trades (strategy, description, symbol, bar interval, exact " +
      "parameters, long only or long and short), when it started reporting, equity, return %, max and current " +
      "drawdown %, open position, trades closed, wins, losses, win rate, and daily-return statistics (mean, " +
      "standard deviation, best and worst day, share of up days, annualized Sharpe). Also portfolio totals and " +
      "notes on how the figures are measured. Returns count from each deployment's first report, so a young " +
      "deployment has few days and trades: weigh sample size before drawing conclusions.",
    inputSchema: {
      type: "object",
      properties: {
        deployment: {
          type: "string",
          description:
            'Only deployments whose id, symbol or strategy id contains this, case-insensitive, e.g. "AVGO" or "ibs".',
        },
        include_equity_curve: {
          type: "boolean",
          description: "Also return each deployment's daily equity, one value per trading day (default false).",
        },
      },
      additionalProperties: false,
    },
    annotations: { title: "Live trading statistics", readOnlyHint: true, openWorldHint: false },
  },
];
