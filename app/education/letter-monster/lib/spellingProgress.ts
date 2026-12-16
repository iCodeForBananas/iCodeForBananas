import type { Catalog } from "@/app/education/space-math/lib/progressStore";
import { GRADES, SPELLING_SKILLS } from "./spellingSkills";

/** On-device answer history, read by the in-game Progress screen and /learning-progress. */
// The keys keep the game's first name, Space Spelling, so saves from then
// carry over.
export const SPELLING_PROGRESS_KEY = "space-spelling-progress";

/** The scheduler's records and the star count. */
export const SPELLING_SAVE_KEY = "space-spelling-save";

export const SPELLING_CATALOG: Catalog = { skills: SPELLING_SKILLS, subjects: GRADES };
