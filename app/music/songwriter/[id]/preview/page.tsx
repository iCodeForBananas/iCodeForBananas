import type { Metadata } from "next";
import PreviewLeadSheet from "./page-client";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: "Preview Lead Sheet",
  description: "Preview and print your lead sheet. Share a public link or copy the text for use anywhere.",
  keywords: ["lead sheet", "preview", "print", "share", "ChordPro", "sheet music"],
  openGraph: {
    title: "Preview Lead Sheet",
    description: "Preview and print your lead sheet. Share a public link or copy the text for use anywhere.",
    type: "website",
  },
};

// The page is the same for every song (the song itself is read in the
// browser), so each one is rendered once on its first request and then served
// from the cache like a static page, instead of rendered again per request.
// These two only take effect on a server component, which is why the page
// below wraps the client one rather than exporting it directly.
export const dynamic = "force-static";
export const generateStaticParams = () => [];

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <PreviewLeadSheet params={params} />;
}
