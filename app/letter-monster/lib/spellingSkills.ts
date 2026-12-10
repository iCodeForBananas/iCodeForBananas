// Every Letter Monster skill, easiest first. This order IS the
// spaced-repetition ladder: the scheduler in ../../space-math/lib/
// spaceMathSchedule.ts unlocks the next few rungs as earlier ones are
// mastered, so a learner starts on two-letter words and climbs, a skill at a
// time, to the long words of grade 3.
//
// `focus` marks the letters a skill is about (the "ai" in "rain", the "ck" in
// "duck"); the missing letter is taken from inside it. Without one, any
// letter of the word can go missing.

export type GradeId = "k" | "g1" | "g2" | "g3";

export const GRADES: { id: GradeId; label: string; description: string }[] = [
  { id: "k", label: "Kindergarten", description: "Two-letter words, short vowels, first sight words" },
  { id: "g1", label: "First Grade", description: "Digraphs, blends, silent e, more sight words" },
  { id: "g2", label: "Second Grade", description: "Vowel teams, r-controlled vowels, endings" },
  { id: "g3", label: "Third Grade", description: "Prefixes, suffixes, spelling changes, long words" },
];

export interface SpellingSkill {
  key: string; // stable id, stored in saves. Never reused.
  name: string; // parent-friendly label
  subject: GradeId;
  standard: string; // Common Core code, best effort
  focus?: RegExp;
  words: readonly string[];
}

export const SPELLING_SKILLS: SpellingSkill[] = [
  // ── Kindergarten ──
  {
    key: "k-two-letter",
    name: "Two-letter words",
    subject: "k",
    standard: "RF.K.3.c",
    words: ["at", "in", "on", "up", "it", "is", "an", "am", "as", "us", "go", "no", "so", "do", "to", "me", "we", "he", "be", "my", "by", "of", "if", "or", "ox"],
  },
  {
    key: "k-short-a",
    name: "Short a (cat, map)",
    subject: "k",
    standard: "RF.K.2.d",
    words: ["cat", "hat", "bat", "mat", "sat", "rat", "can", "man", "pan", "fan", "van", "map", "cap", "tap", "nap", "bag", "rag", "wag", "dad", "had", "sad", "jam", "ham", "ran"],
  },
  {
    key: "k-short-i",
    name: "Short i (pig, sit)",
    subject: "k",
    standard: "RF.K.2.d",
    words: ["pig", "dig", "big", "wig", "sit", "hit", "fit", "kit", "pin", "win", "fin", "bin", "lip", "hip", "zip", "rip", "him", "lid", "kid", "six", "fix", "mix"],
  },
  {
    key: "k-short-o",
    name: "Short o (dog, hot)",
    subject: "k",
    standard: "RF.K.2.d",
    words: ["dog", "log", "fog", "hog", "hot", "pot", "dot", "not", "top", "mop", "hop", "pop", "box", "fox", "rod", "nod", "job", "mom", "rob", "sob"],
  },
  {
    key: "k-short-u-e",
    name: "Short u and e (bug, bed)",
    subject: "k",
    standard: "RF.K.2.d",
    words: ["bug", "rug", "hug", "mug", "jug", "sun", "run", "fun", "bun", "cup", "pup", "nut", "hut", "tub", "bus", "bed", "fed", "ten", "hen", "pen", "men", "net", "wet", "pet", "jet", "leg", "web"],
  },
  {
    key: "k-sight",
    name: "Kindergarten sight words",
    subject: "k",
    standard: "RF.K.3.c",
    words: ["the", "and", "see", "you", "was", "are", "for", "she", "her", "his", "but", "all", "yes", "red", "one", "two", "get", "say", "new", "now"],
  },
  // ── First grade ──
  {
    key: "g1-digraphs",
    name: "sh, ch, th, wh",
    subject: "g1",
    standard: "RF.1.3.a",
    focus: /sh|ch|th|wh/,
    words: ["ship", "shop", "fish", "dish", "wish", "shed", "shut", "chin", "chip", "chop", "much", "such", "rich", "math", "bath", "path", "that", "this", "then", "them", "with", "moth", "when", "whip"],
  },
  {
    key: "g1-ck-ng-nk",
    name: "ck, ng, nk (duck, sing)",
    subject: "g1",
    standard: "L.1.2.d",
    focus: /ck|ng|nk/,
    words: ["duck", "back", "sock", "kick", "neck", "pick", "lock", "rock", "sing", "ring", "king", "long", "song", "hang", "bang", "pink", "sink", "bank", "wink", "honk", "junk"],
  },
  {
    key: "g1-blends",
    name: "Blends (stop, frog, jump)",
    subject: "g1",
    standard: "RF.1.2.b",
    focus: /^(st|fr|fl|cr|dr|cl|pl|sl|sp|sw|tr|gr|sn|sk|gl)|(nd|mp|lk|st|nt)$/,
    words: ["stop", "frog", "flag", "crab", "drum", "clap", "plug", "slip", "spot", "swim", "trip", "grab", "step", "snap", "skip", "spin", "flat", "glad", "hand", "jump", "milk", "best", "tent", "fast", "lamp", "nest"],
  },
  {
    key: "g1-silent-e",
    name: "Silent e (cake, bike)",
    subject: "g1",
    standard: "RF.1.3.c",
    focus: /[aeiou][^aeiou]e$/,
    words: ["cake", "game", "make", "name", "lake", "tape", "bike", "kite", "ride", "time", "five", "nine", "home", "rope", "bone", "nose", "note", "cute", "mule", "tube", "cube"],
  },
  {
    key: "g1-sight",
    name: "First grade sight words",
    subject: "g1",
    standard: "RF.1.3.g",
    words: ["have", "said", "they", "were", "from", "come", "some", "like", "look", "your", "here", "many", "very", "give", "does", "once", "love", "what", "goes", "want"],
  },
  // ── Second grade ──
  {
    key: "g2-vowel-teams",
    name: "Vowel teams (rain, boat)",
    subject: "g2",
    standard: "RF.2.3.b",
    focus: /ai|ay|ee|ea|oa|ow/,
    words: ["rain", "tail", "mail", "paint", "play", "stay", "tray", "tree", "feet", "seed", "sheep", "read", "seat", "team", "beach", "boat", "road", "coat", "soap", "snow", "grow", "show", "bowl"],
  },
  {
    key: "g2-r-controlled",
    name: "ar, or, er, ir, ur",
    subject: "g2",
    standard: "RF.2.3.b",
    focus: /ar|or|er|ir|ur/,
    words: ["car", "star", "farm", "park", "card", "corn", "fork", "horn", "storm", "sport", "fern", "herd", "bird", "girl", "shirt", "first", "turn", "hurt", "burn", "nurse"],
  },
  {
    key: "g2-diphthongs",
    name: "oi, oy, ou, ow, oo, aw",
    subject: "g2",
    standard: "RF.2.3.b",
    focus: /oi|oy|ou|ow|oo|aw/,
    words: ["coin", "soil", "point", "boy", "toy", "joy", "out", "loud", "house", "cloud", "cow", "town", "down", "owl", "moon", "food", "spoon", "book", "foot", "cook", "saw", "draw", "paw", "lawn"],
  },
  {
    key: "g2-tricky-letters",
    name: "igh, kn, wr, mb (night, knee)",
    subject: "g2",
    standard: "L.2.2.d",
    focus: /igh|kn|wr|mb/,
    words: ["night", "light", "right", "high", "sight", "bright", "knee", "know", "knot", "knife", "write", "wrap", "wrong", "wrist", "lamb", "thumb", "comb", "climb"],
  },
  {
    key: "g2-endings",
    name: "Endings -s, -es, -ed, -ing",
    subject: "g2",
    standard: "L.2.2.d",
    focus: /(es|s|ed|ing)$/,
    words: ["jumps", "jumped", "jumping", "played", "playing", "helped", "helping", "boxes", "wishes", "looked", "asked", "kicks", "dishes", "rained", "reading"],
  },
  {
    key: "g2-sight",
    name: "Second grade sight words",
    subject: "g2",
    standard: "RF.2.3.f",
    words: ["about", "again", "always", "because", "before", "could", "would", "should", "their", "every", "pretty", "around", "found", "these", "those", "which", "where", "there"],
  },
  // ── Third grade ──
  {
    key: "g3-doubling",
    name: "Doubling (running, hopped)",
    subject: "g3",
    standard: "L.3.2.e",
    focus: /([bdglmnprt])\1/,
    words: ["running", "hopped", "sitting", "stopped", "bigger", "biggest", "swimming", "clapped", "digging", "hottest", "shopping", "planned", "batted", "spotted"],
  },
  {
    key: "g3-drop-e",
    name: "Dropping e (making, hoped)",
    subject: "g3",
    standard: "L.3.2.e",
    words: ["making", "baking", "hoping", "riding", "smiled", "named", "liked", "taking", "shining", "writing", "closed", "used", "hiking", "skated"],
  },
  {
    key: "g3-prefixes",
    name: "Prefixes un-, re-, pre-",
    subject: "g3",
    standard: "L.3.4.b",
    focus: /^(un|re|pre)/,
    words: ["undo", "unlock", "unpack", "unhappy", "untie", "unfair", "redo", "reread", "replay", "retell", "rewrite", "preview", "preheat", "prepay"],
  },
  {
    key: "g3-suffixes",
    name: "Suffixes -ful, -less, -ly, -ness",
    subject: "g3",
    standard: "L.3.4.b",
    focus: /(ful|less|ly|ness)$/,
    words: ["helpful", "careful", "thankful", "painful", "hopeless", "careless", "useless", "sadly", "slowly", "quickly", "kindly", "darkness", "sadness", "kindness"],
  },
  {
    key: "g3-sight",
    name: "Third grade tricky words",
    subject: "g3",
    standard: "L.3.2.f",
    words: ["friend", "school", "people", "animal", "little", "through", "thought", "enough", "laugh", "answer", "brought", "caught", "become", "against", "busy", "earth"],
  },
  {
    key: "g3-long-words",
    name: "Long words (beautiful, tomorrow)",
    subject: "g3",
    standard: "L.3.2.f",
    words: ["important", "beautiful", "remember", "tomorrow", "yesterday", "favorite", "surprise", "hospital", "vacation", "adventure", "dinosaur", "elephant", "butterfly", "chocolate", "different", "together", "children"],
  },
];

export function findSpellingSkill(key: string): SpellingSkill | undefined {
  return SPELLING_SKILLS.find((s) => s.key === key);
}

/** Every word in the game, for telling whether a letter makes some other word. */
export const ALL_WORDS: ReadonlySet<string> = new Set(SPELLING_SKILLS.flatMap((s) => s.words));
