import { permanentRedirect } from "next/navigation";

/** The game's first name. */
export default function SpaceSpellingPage() {
  permanentRedirect("/education/letter-monster");
}
