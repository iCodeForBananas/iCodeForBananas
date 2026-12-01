"use client";

import { useSearchParams } from "next/navigation";
import RecorderContent from "./RecorderContent";

/** The Recorder, with the song from ?song= when Songwriter sent one. */
export default function RecorderRoute() {
  const song = useSearchParams().get("song");
  return <RecorderContent key={song ?? ""} songId={song || undefined} />;
}
