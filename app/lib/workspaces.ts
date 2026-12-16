/**
 * The site's workspaces. Each lives under its own path prefix (/music,
 * /workout, ...), has its own web app manifest scoped to that prefix, and its
 * own Radix Themes look, so each can be installed as a separate app and none
 * of them overlaps another.
 */
export type WorkspaceId = "music" | "workout" | "trading" | "education";

export interface Workspace {
  id: WorkspaceId;
  name: string;
  /** Short name for the installed app's icon label. */
  shortName: string;
  description: string;
  /** Where a signed-in visitor to the workspace's home goes. */
  mainView: string;
  /** Radix Themes props for the workspace's look. */
  theme: {
    accentColor: "amber" | "grass" | "blue" | "violet";
    grayColor: "sand" | "olive" | "slate" | "mauve";
    radius: "none" | "small" | "medium" | "large" | "full";
  };
  /** The installed app's colors: its icon tile, and its gray-1 (splash, title bar) dark and light. */
  appColors: { icon: string; background: string; light: string };
}

export const WORKSPACES: Record<WorkspaceId, Workspace> = {
  music: {
    id: "music",
    name: "iCFB Music",
    shortName: "Music",
    description: "Write songs, record takes and explore chords, scales and progressions.",
    mainView: "/music/songwriter",
    theme: { accentColor: "amber", grayColor: "sand", radius: "medium" },
    appColors: { icon: "#ffc53d", background: "#111110", light: "#fdfdfc" },
  },
  workout: {
    id: "workout",
    name: "iCFB Workout",
    shortName: "Workout",
    description: "Log your lifts, see your strength grow, and time your rests.",
    mainView: "/workout/workout-tracker",
    theme: { accentColor: "grass", grayColor: "olive", radius: "large" },
    appColors: { icon: "#46a758", background: "#111210", light: "#fcfdfc" },
  },
  trading: {
    id: "trading",
    name: "iCFB Trading",
    shortName: "Trading",
    description: "Backtest strategies and follow the live paper-trading leaderboard.",
    mainView: "/trading/trading-leaderboard",
    theme: { accentColor: "blue", grayColor: "slate", radius: "none" },
    appColors: { icon: "#0090ff", background: "#111113", light: "#fcfcfd" },
  },
  education: {
    id: "education",
    name: "iCFB Education",
    shortName: "Education",
    description: "Learning games for kids: math, spelling and reasoning, with progress tracking.",
    mainView: "/education/tools",
    theme: { accentColor: "violet", grayColor: "mauve", radius: "full" },
    appColors: { icon: "#6e56cf", background: "#121113", light: "#fdfcfd" },
  },
};

export const WORKSPACE_PREFIXES: string[] = Object.keys(WORKSPACES);

/** The workspace a path belongs to, if any. */
export function workspaceOf(pathname: string): Workspace | null {
  const first = pathname.split("/").filter(Boolean)[0];
  return first && first in WORKSPACES ? WORKSPACES[first as WorkspaceId] : null;
}
