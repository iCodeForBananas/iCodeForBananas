import { toolJsonLd } from "@/app/lib/seo";
import { jsonLdString } from "@/app/music/songwriter/seo";

/** Structured data for a tool page, in the HTML the server sends. */
export default function ToolJsonLd({ path }: { path: string }) {
  return <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: jsonLdString(toolJsonLd(path)) }} />;
}
