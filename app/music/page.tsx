import type { Metadata } from "next";
import { SITE_NAME } from "@/app/lib/site";
import { WORKSPACES } from "@/app/lib/workspaces";
import SignedInRedirect from "@/app/components/workspace/SignedInRedirect";
import MusicHome from "./MusicHome";

const TITLE = `Songwriting Tool for Chord Charts & Progressions | ${SITE_NAME} Music`;
const DESCRIPTION =
  "The most advanced songwriting tool on the internet, and the easiest to use. Chord charts, progressions by feeling, voice mode, transpose, play mode and more. Free.";

export const metadata: Metadata = {
  alternates: { canonical: "/music" },
  title: { absolute: TITLE },
  description: DESCRIPTION,
  keywords: ["chord progressions", "chord chart maker", "songwriting tools", "lead sheet maker", "guitar chords", "progressions by mood"],
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", url: "/music", siteName: SITE_NAME, locale: "en_US" },
};

/** The Music workspace's front page. Signed in, straight to the songs. */
export default function MusicPage() {
  return (
    <>
      <SignedInRedirect to={WORKSPACES.music.mainView} />
      <MusicHome />
    </>
  );
}
