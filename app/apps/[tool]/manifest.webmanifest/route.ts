import { toolApps, toolApp, toolManifest } from "@/app/lib/toolApps";

export const dynamicParams = false;
export const generateStaticParams = () => toolApps().map((a) => ({ tool: a.slug }));

export async function GET(_request: Request, { params }: { params: Promise<{ tool: string }> }) {
  const app = toolApp((await params).tool);
  if (!app) return new Response("Not found", { status: 404 });
  return toolManifest(app);
}
