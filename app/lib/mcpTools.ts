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
  version: "1.3.0",
  description: "Read public songs with chords and lyrics, workout logs and live paper-trading strategy stats.",
  protocolVersion: "2025-03-26",
  /** Sent to the model on connect: what is here and which tool to reach for. */
  instructions:
    "Read-only data from icodeforbananas.com, no login. get_songs lists the public songs (lead sheets); " +
    "get_song returns one song's chords and lyrics as ChordPro. get_workouts returns the owner's strength " +
    "training log. get_trading_stats returns statistics for the owner's live paper-trading strategies; " +
    "get_trading_review_data returns everything about them for a review (settings, fills, backtests, the " +
    "strategy catalog). The owner's trading agent also has token-gated tools: send_trading_review, and " +
    "deploy_paper_strategy, pause_paper_strategy and remove_paper_strategy, which change paper trading only. " +
    "A song's web page is https://www.icodeforbananas.com/music/songwriter/share/<id>.",
} as const;

import { REVIEW_FILL_DAYS_DEFAULT, REVIEW_FILL_DAYS_MAX } from "./tradingReview";
import { REVIEW_BODY_MAX, REVIEW_SUBJECT_MAX } from "./tradingReviewEmailContent";

const TOKEN_PROP = { type: "string", description: "The trading agent token (TRADING_AGENT_TOKEN on the server)." } as const;
const REASON_PROP = {
  type: "string",
  description: "Why, with the numbers behind it (live vs backtest, trades, drawdown). Kept with the deployment.",
  minLength: 10,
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
  {
    name: "get_trading_review_data",
    description:
      "Everything about the live paper-trading strategies, for reviewing them and deciding what to cut, change or " +
      "try next. Per deployment (paused and removing ones too): status, strategy id and a link to its source, " +
      "symbol, interval, exact parameters, long/short, risk settings (position size, daily loss and drawdown " +
      "limits), its last run (action, reason, error), the backtest result it was deployed from, live statistics " +
      "(as get_trading_stats, with daily equity) and every fill in the window (time, side, shares, price, entry, " +
      "trade P&L, equity after, reason). Also portfolio totals, notes on how figures are measured, and the strategy " +
      "catalog: full parameter definitions for strategies in use and every other strategy available to try. " +
      "Same JSON as GET https://www.icodeforbananas.com/api/trading/review.",
    inputSchema: {
      type: "object",
      properties: {
        fill_days: {
          type: "integer",
          description: `Days of fills to include (default ${REVIEW_FILL_DAYS_DEFAULT}, max ${REVIEW_FILL_DAYS_MAX}).`,
          minimum: 1,
          maximum: REVIEW_FILL_DAYS_MAX,
        },
        deployment: {
          type: "string",
          description: 'Only deployments whose id, symbol or strategy id contains this, case-insensitive.',
        },
      },
      additionalProperties: false,
    },
    annotations: { title: "Trading review data", readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "send_trading_review",
    description:
      "Email a finished trading strategy review to the site owner through Amazon SES. It only ever sends to the " +
      "owner, and needs the review token the owner set on the server. body is Markdown (headings, bullets, " +
      "**bold**, `code`), sent as both plain text and HTML.",
    inputSchema: {
      type: "object",
      properties: {
        token: { type: "string", description: "The review email token (TRADING_REVIEW_EMAIL_TOKEN)." },
        subject: { type: "string", description: "Subject line.", maxLength: REVIEW_SUBJECT_MAX },
        body: { type: "string", description: "The review, in Markdown.", maxLength: REVIEW_BODY_MAX },
      },
      required: ["token", "body"],
      additionalProperties: false,
    },
    annotations: { title: "Email trading review", readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  },
  {
    name: "deploy_paper_strategy",
    description:
      "Start paper-trading a strategy on Tradier's sandbox (never real money): writes a deployment the dispatcher " +
      "picks up on its next 5-minute tick. Risk settings are the dispatcher's defaults ($10,000 paper equity, 100% " +
      "position, 2% daily loss limit, 25% drawdown pause of 20 bars); warmup bars and history are worked out from " +
      "the strategy. Refused when the symbol already has an enabled deployment (one position per symbol) or too " +
      "many are enabled. Deploying the exact same settings again resumes that deployment. Needs the agent token.",
    inputSchema: {
      type: "object",
      properties: {
        token: TOKEN_PROP,
        strategy_id: { type: "string", description: "A strategy id from get_trading_review_data's catalog." },
        symbol: { type: "string", description: 'Ticker, e.g. "AVGO".' },
        interval: { type: "string", enum: ["5min", "15min", "30min", "1h", "1d"] },
        params: { type: "object", description: "Parameter values by key; omitted keys take the strategy's defaults." },
        enable_shorts: { type: "boolean", description: "Trade short as well as long (default false)." },
        reason: REASON_PROP,
        backtest: { type: "object", description: "The backtest result behind the choice (scripts/backtest.ts output for these params)." },
      },
      required: ["token", "strategy_id", "symbol", "interval", "reason"],
      additionalProperties: false,
    },
    annotations: { title: "Deploy a paper strategy", readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  },
  {
    name: "pause_paper_strategy",
    description:
      "Stop a paper deployment trading, keeping any open position and its state, so it can be resumed by deploying " +
      "the same settings. Needs the agent token.",
    inputSchema: {
      type: "object",
      properties: { token: TOKEN_PROP, id: { type: "string", description: "The deployment id." }, reason: REASON_PROP },
      required: ["token", "id", "reason"],
      additionalProperties: false,
    },
    annotations: { title: "Pause a paper strategy", readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  },
  {
    name: "remove_paper_strategy",
    description:
      "Cut a paper deployment: the dispatcher closes its position at market on its next tick while the market is " +
      "open, then deletes it. Its fills and equity history stay. Needs the agent token.",
    inputSchema: {
      type: "object",
      properties: { token: TOKEN_PROP, id: { type: "string", description: "The deployment id." }, reason: REASON_PROP },
      required: ["token", "id", "reason"],
      additionalProperties: false,
    },
    annotations: { title: "Remove a paper strategy", readOnlyHint: false, destructiveHint: true, openWorldHint: true },
  },
];
