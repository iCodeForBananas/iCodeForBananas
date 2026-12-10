"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const TITLES: Record<string, string> = {
  "/":                                   "iCodeForBananas",
  "/algo-backtest":                       "Algo Backtest | iCodeForBananas",
  "/ascii-player":                        "ASCII Player | iCodeForBananas",
  "/brainy-bloom":                        "Brainy Bloom | iCodeForBananas",
  "/chord-diagrams":                      "Chord Diagrams | iCodeForBananas",
  "/chord-inversions":                    "Chord Inversions | iCodeForBananas",
  "/chord-progressions":                  "Chord Progressions | iCodeForBananas",
  "/chord-voicings":                      "Chord Voicings | iCodeForBananas",
  "/fretboard-architect":                 "Fretboard Architect | iCodeForBananas",
  "/fretboard-explorer":                  "Fretboard Explorer | iCodeForBananas",
  "/login":                               "Sign In | iCodeForBananas",
  "/register":                            "Create Account | iCodeForBananas",
  "/reset-password":                      "Reset Password | iCodeForBananas",
  "/inversion-picker":                     "Inversion Picker | iCodeForBananas",
  "/settings":                            "Settings | iCodeForBananas",
  "/songwriter":                          "Songwriter | iCodeForBananas",
  "/space-math":                          "Space Math | iCodeForBananas",
  "/letter-monster":                      "Letter Monster | iCodeForBananas",
  "/learning-progress":                    "Learning Progress | iCodeForBananas",
  "/spelling-bee":                        "Spelling Bee | iCodeForBananas",
  "/timer":                               "Rest Timer | iCodeForBananas",
  "/trading-leaderboard":                 "Trading Leaderboard | iCodeForBananas",
  "/workout-tracker":                     "Workout Tracker | iCodeForBananas",
};

export default function PathnameTitleSync() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname.startsWith("/songwriter/") && pathname.endsWith("/edit")) {
      document.title = "Edit Lead Sheet | iCodeForBananas";
      return;
    }
    if (pathname.startsWith("/songwriter/") && pathname.endsWith("/preview")) {
      document.title = "Preview Lead Sheet | iCodeForBananas";
      return;
    }
    const title = TITLES[pathname];
    if (title) document.title = title;
  }, [pathname]);

  return null;
}
