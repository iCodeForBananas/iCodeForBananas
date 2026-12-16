import { workspaceMetadata, workspaceViewport } from "@/app/lib/workspaceManifest";

/** The Workout workspace: its own installable app (see app/lib/workspaces.ts). */
export const metadata = workspaceMetadata("workout");
export const viewport = workspaceViewport("workout");

export default function WorkoutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
