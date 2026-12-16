import { workspaceMetadata, workspaceViewport } from "@/app/lib/workspaceManifest";

/** The Music workspace: its own installable app (see app/lib/workspaces.ts). */
export const metadata = workspaceMetadata("music");
export const viewport = workspaceViewport("music");

export default function MusicLayout({ children }: { children: React.ReactNode }) {
  return children;
}
