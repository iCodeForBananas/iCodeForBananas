"use client";

import { usePathname } from "next/navigation";
import FavoriteChordsBar from "./FavoriteChordsBar";

const MUSIC_ROUTES = [
  "/chord-progressions", "/chord-diagrams",
  "/music/chord-voicings", "/music/chord-inversions",
  "/music/progressions", "/music/circle-of-fifths", "/music/chord-chart", "/music/chord-finder", "/music/scale-tool", "/music/tuner", "/music/voice-range",
  "/fretboard-explorer", "/blues-practice", "/music/inversion-picker",
];

export default function MusicFavoritesBar() {
  const pathname = usePathname();
  if (!MUSIC_ROUTES.some((r) => pathname.startsWith(r))) return null;
  return <FavoriteChordsBar />;
}
