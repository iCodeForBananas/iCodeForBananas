import { workspaceMetadata, workspaceViewport } from "@/app/lib/workspaceManifest";

/** The Trading workspace: its own installable app (see app/lib/workspaces.ts). */
export const metadata = workspaceMetadata("trading");
export const viewport = workspaceViewport("trading");

export default function TradingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
