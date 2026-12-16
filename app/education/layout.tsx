import { workspaceMetadata, workspaceViewport } from "@/app/lib/workspaceManifest";

/** The Education workspace: its own installable app (see app/lib/workspaces.ts). */
export const metadata = workspaceMetadata("education");
export const viewport = workspaceViewport("education");

export default function EducationLayout({ children }: { children: React.ReactNode }) {
  return children;
}
