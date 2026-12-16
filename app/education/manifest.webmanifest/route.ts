import { workspaceManifest } from "@/app/lib/workspaceManifest";

export const dynamic = "force-static";

export function GET() {
  return workspaceManifest("education");
}
