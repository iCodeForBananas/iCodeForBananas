import { progressionKeyMode, type KeyMode, type ProgressionDef, type ProgressionGroup } from "./chordProgressions";
import { MORE_PROGRESSIONS } from "./progressionCatalogMore";

// ── Progressions by feeling ─────────────────────────────────────────────────
//
// The catalog is filed by what a song feels like, not by what it is called:
// you come here knowing "I want something heartbroken but driving" and the
// progressions for it should be in one place. Every progression carries one
// feeling, an energy (how hard it pushes at a typical tempo and arrangement —
// the same chords can be played softer or harder, so this is where it sits
// most naturally) and a style it evokes, so a feeling can be narrowed to the
// energy of the song being written.
//
// Names are unique across the whole catalog because a progression is selected
// by name. Patterns are not: the same four chords can mean different things
// filed under different feelings, and that is the point of the list.

export const ENERGY_LEVELS = ["low", "medium", "high"] as const;
export type Energy = (typeof ENERGY_LEVELS)[number];

export const ENERGY_LABEL: Record<Energy, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const FEELINGS = [
  { id: "happy", label: "Happy", blurb: "Bright major chords that resolve home. Feel-good choruses, sunshine and play." },
  { id: "hopeful", label: "Hopeful", blurb: "Looking up and getting bigger. Anthems, gospel lifts and film-score swells." },
  { id: "romantic", label: "Romantic", blurb: "Soft, warm and close. Love songs, first dances and late-night slow jams." },
  { id: "calm", label: "Calm", blurb: "Very little harmonic pull. Lullabies, mornings and dreamy stillness." },
  { id: "sad", label: "Sad", blurb: "Minor colour that sits with the feeling. Nostalgia, longing and heartbreak." },
  { id: "dark", label: "Dark", blurb: "Modal, tense and unresolved. Mystery, suspense and brooding minor." },
  { id: "angry", label: "Angry", blurb: "Minor power and flat-seven attitude. Built for distortion and defiance." },
  { id: "energetic", label: "Energetic", blurb: "Few chords, all rhythm. Funk vamps, blues shuffles and dance-floor loops." },
] as const;

/**
 * The finer shades the catalog is written in. Each folds into one of the
 * basic feelings above, which is all the app shows.
 */
const SHADES = {
  joyful: "happy",
  triumphant: "hopeful",
  hopeful: "hopeful",
  carefree: "happy",
  playful: "happy",
  romantic: "romantic",
  warm: "romantic",
  peaceful: "calm",
  dreamy: "calm",
  nostalgic: "sad",
  longing: "sad",
  melancholy: "sad",
  heartbroken: "sad",
  mysterious: "dark",
  sultry: "romantic",
  tense: "dark",
  restless: "dark",
  dark: "dark",
  angry: "angry",
  rebellious: "angry",
  groovy: "energetic",
  bluesy: "energetic",
  driving: "energetic",
  epic: "hopeful",
  spiritual: "hopeful",
  sophisticated: "romantic",
} as const satisfies Record<string, (typeof FEELINGS)[number]["id"]>;

export type Shade = keyof typeof SHADES;

/** The basic feeling for an id, including a shade saved before they were folded together. */
export const basicFeeling = (id: string): FeelingId | null =>
  FEELINGS.some((f) => f.id === id) ? (id as FeelingId) : id in SHADES ? SHADES[id as Shade] : null;

export type Feeling = (typeof FEELINGS)[number];
export type FeelingId = Feeling["id"];

export const feelingById = (id: FeelingId): Feeling => FEELINGS.find((f) => f.id === id)!;

export interface FeelingProgression extends ProgressionDef {
  /** The feeling it is listed under. */
  feeling: FeelingId;
  /** Every feeling it suits, `feeling` first: the same chords can serve several. */
  feelings: FeelingId[];
  energy: Energy;
  /** A well-known style or genre this progression evokes. */
  style: string;
  /** Every style it was filed with, `style` first. */
  styles: string[];
  /** One of the progressions that carry the most of popular music. */
  popular?: boolean;
}

type Entry = Omit<FeelingProgression, "feeling" | "feelings" | "styles">;

// genre/songs on the popular ten: sourced from Hooktheory's TheoryTab database
// (corpus analysis of ~40k songs) where the exact pattern or a close rotation
// appears there; a few (12-bar blues, ii-V-I, the Andalusian cadence) are
// long-standing genre-pedagogy consensus instead, since that database skews
// contemporary pop/rock. Minor Axis has no song example because a real one
// couldn't be confirmed. Song titles only — never lyrics.
//
// themes: which of Michael's short-form songwriting themes (see THEME_TAGS)
// each popular progression suits. Craft judgment, not research.

const CATALOG: { feeling: Shade; items: Entry[] }[] = [
  {
    feeling: "joyful",
    items: [
      { name: "Four Chords", pattern: "I–V–vi–IV", energy: "high", style: "Pop", popular: true, songs: ["Let It Be", "Don't Stop Believin'"], themes: ["Self-Worth"], description: "Behind more hits than any other progression. Bright and fully resolved, with the vi keeping it off the sugar — an audience feels it land before it can name it." },
      { name: "Radio Pop", pattern: "I–V–vi–IV", energy: "high", style: "Pop", description: "The default chorus of modern pop. Bright, resolved, impossible not to sing over." },
      { name: "The Lift", pattern: "IV–I–V–vi", energy: "high", style: "Pop", description: "Starts on the IV for an immediate uplifted feeling." },
      { name: "House Piano", pattern: "I–V–vi–iii", energy: "high", style: "House", description: "Bright piano stabs that never fully settle, so the joy keeps bouncing." },
      { name: "Street Party", pattern: "i–iv–VII–III", energy: "high", style: "Afrobeats / Latin Pop", description: "Minor key, but every bar climbs toward the major III. Joy with some heat in it." },
      { name: "Climbing Up", pattern: "I–ii–iii–IV–V", energy: "medium", style: "Power Pop", description: "Walks straight up the scale one chord at a time. Each bar is a step higher, so the song sounds like it's getting happier." },
      { name: "Bright Side", pattern: "I–V–ii–IV", energy: "medium", style: "Pop", description: "The four-chord loop with the vi swapped for a ii. Same motion, no sadness at all." },
      { name: "Sunlit Room", pattern: "I–ii–I–IV", energy: "low", style: "Acoustic Pop", description: "A gentle sway out to a neighbouring chord and back. Content rather than ecstatic." },
    ],
  },
  {
    feeling: "triumphant",
    items: [
      { name: "The Anthem", pattern: "I–V–vi–IV", energy: "high", style: "Pop Rock", description: "The most-used pop progression ever. Bright, resolved, universally singable." },
      { name: "Arena Rock", pattern: "I–V–IV–I", energy: "high", style: "Arena Rock", description: "Big open chords and a falling IV. Built for a stadium singalong." },
      { name: "Stadium Stomp", pattern: "I–IV–bVII–IV", energy: "high", style: "Rock", description: "Two chords of lift and one of grit, on a loop." },
      { name: "Festival Drop", pattern: "vi–IV–I–V", energy: "high", style: "EDM", description: "The euphoric big-room build. Hands in the air." },
      { name: "Minor Axis", pattern: "i–VI–III–VII", energy: "high", style: "Rock (minor-key anthem)", popular: true, themes: ["Anxiety"], description: "The four-chord loop moved into minor. Dark without being sad: it builds rather than mourns, which is why anthems live here." },
      { name: "Minor Anthem", pattern: "i–VI–VII–i", energy: "high", style: "Minor Rock", description: "Climbs VI–VII straight into the tonic. Circular dark energy that ends every bar on its feet." },
      { name: "Modal Mix", pattern: "I–bVI–bVII–I", energy: "high", style: "Rock", description: "Borrowed chords from the parallel minor march up to the tonic. Rock grandeur." },
      { name: "Sea Shanty", pattern: "i–VII–i–V", energy: "high", style: "Folk", description: "Minor with a strong major V. Built for stomping, fists on tables and everybody singing." },
      { name: "Hands Together", pattern: "I–V–vi–V", energy: "medium", style: "Rock Anthem", description: "The vi steps back up to V instead of falling to IV, so the loop keeps lifting." },
      { name: "Victory Lap", pattern: "bVI–bVII–I", energy: "medium", style: "Rock / Video Game Score", description: "Flat six, flat seven, home. The sound of finishing the level." },
      { name: "Banner Raised", pattern: "VI–VII–i", energy: "medium", style: "Power Metal / Trailer", description: "Two major chords climb into a minor tonic. Defiant arrival rather than a happy one." },
      { name: "The March", pattern: "I–IV–I–V–I", energy: "medium", style: "March / Hymn", description: "Simple and majestic. Stately and powerful." },
      { name: "Hard-Won", pattern: "IV–V–I", energy: "low", style: "Power Ballad", description: "Leaning in from the IV and V makes the tonic sound earned. Slow it down for the quiet victory." },
    ],
  },
  {
    feeling: "hopeful",
    items: [
      { name: "Chorus Lift", pattern: "IV–I–V–vi", energy: "high", style: "Pop", description: "Starts on the IV so the chorus feels like it is already rising." },
      { name: "Euphoric Trance", pattern: "i–VI–III–VII", energy: "high", style: "Trance", description: "Minor and soaring. The classic trance breakdown, where the build promises the drop." },
      { name: "Rise Again", pattern: "vi–IV–V–I", energy: "high", style: "Pop Rock / Worship", description: "Starts on the relative minor and climbs through IV and V to land home. A comeback in four chords." },
      { name: "Canon Sequence", pattern: "I–V–vi–iii–IV–I–IV–V", energy: "medium", style: "Pop", popular: true, songs: ["Don't Look Back in Anger", "Basket Case"], themes: ["Coming of Age"], description: "Pachelbel by way of a thousand pop songs. A bassline walking down under eight bars that never stop moving forward." },
      { name: "The Canon", pattern: "I–V–vi–iii–IV–I–IV–V", energy: "medium", style: "Classical / Pop", description: "Pachelbel's DNA. Timeless forward motion." },
      { name: "Pre-Chorus Climb", pattern: "ii–iii–IV–V", energy: "medium", style: "Pop", description: "A stepwise climb that hands off to the chorus on the V." },
      { name: "Sunday Morning", pattern: "I–iii–IV–V", energy: "medium", style: "Pop Rock", description: "Warm and slightly wistful. Classic pop/rock verse feel." },
      { name: "Soul Lift", pattern: "I–iii–IV–V", energy: "medium", style: "Soul", description: "Warm and climbing, with room for big vocal runs." },
      { name: "Silver Lining", pattern: "i–III–VII–IV", energy: "medium", style: "Indie Rock", description: "Each chord brighter than the last, ending on a major IV a minor key isn't supposed to have." },
      { name: "The Staircase", pattern: "I–ii–IV–V", energy: "low", style: "Singer-Songwriter", description: "Gentle climb, folk and singer-songwriter staple." },
      { name: "First Light", pattern: "vi–V–IV–I", energy: "low", style: "Indie Folk", description: "Starts in the minor and steps down until it reaches home. Letting hope in slowly." },
      { name: "Picardy Light", pattern: "i–iv–V–I", energy: "low", style: "Classical / Choral", description: "A minor song that ends on a major tonic. The old church trick for light at the end." },
    ],
  },
  {
    feeling: "carefree",
    items: [
      { name: "Three Chords", pattern: "I–IV–V", energy: "high", style: "Rock / Country / Folk", popular: true, songs: ["Twist and Shout", "Johnny B. Goode"], themes: ["Friday Night", "Hometown"], description: "Rock, blues, country, folk, punk and most campfires. Nothing withheld and nothing surprising — everyone already knows where it goes, and that is the appeal." },
      { name: "Pop Punk Power", pattern: "I–V–vi–IV", energy: "high", style: "Pop Punk", description: "Four chords, fast downstrokes, and a gang vocal on top." },
      { name: "Skate Park", pattern: "I–IV–vi–V", energy: "high", style: "Pop Punk", description: "Bright and hooky, with the vi giving the chorus its ache." },
      { name: "Honky-Tonk", pattern: "I–IV–V–I", energy: "high", style: "Country", description: "The bar-band backbone. Simple changes, room for the story." },
      { name: "Road Song", pattern: "I–V–IV–I", energy: "medium", style: "Folk", description: "Out to the V and back down through the IV. Plain and honest." },
      { name: "Indie Jangle", pattern: "I–IV–ii–V", energy: "medium", style: "Indie", description: "Bright chiming changes for clean, chorus-soaked guitars." },
      { name: "Island Skank", pattern: "I–IV–V–IV", energy: "medium", style: "Reggae", description: "Off-beat chops over the simplest changes." },
      { name: "Boardwalk", pattern: "i–IV–VII–IV", energy: "medium", style: "Surf / Latin Rock", description: "A minor tonic with two major chords borrowed from Dorian. Sun on a minor key." },
      { name: "Rocksteady", pattern: "I–vi–IV–V", energy: "low", style: "Rocksteady", description: "Doo-wop changes slowed down and laid back." },
      { name: "Sunshine Vamp", pattern: "I–IV", energy: "low", style: "Reggae", description: "Two chords forever. All the feel is in the rhythm." },
      { name: "Lazy Afternoon", pattern: "I–vi–IV–I", energy: "low", style: "Yacht Rock / Acoustic", description: "Drifts through the soft minor and comes straight home without bothering with a V." },
    ],
  },
  {
    feeling: "playful",
    items: [
      { name: "Rhythm Changes", pattern: "I–VI–ii–V–I–IV–#iv°–I", energy: "high", style: "Bebop / Swing", description: "Gershwin-derived. Upbeat jazz, quick and grinning." },
      { name: "Ragtime Bounce", pattern: "I–VI–II–V", energy: "high", style: "Ragtime", description: "Every chord is a major dominant pushing to the next. The piano-roll strut." },
      { name: "Freygish Dance", pattern: "I–bII–iv–I", energy: "high", style: "Klezmer", description: "A major tonic over a flat two — the Phrygian-dominant sound. Wild, whirling, a little sly." },
      { name: "Bubblegum", pattern: "I–V–I–IV", energy: "high", style: "Bubblegum Pop", description: "Bounces off the tonic on every other bar. Too simple to take seriously, which is the charm." },
      { name: "Two-Step", pattern: "I–I–IV–V", energy: "medium", style: "Country", description: "Two bars of home before the lift. Made for dancing." },
      { name: "The Surprise", pattern: "I–bIII–IV–I", energy: "medium", style: "Rock & Soul", description: "Major with a flat-three punch. A wink in the middle of a happy song." },
      { name: "Vaudeville", pattern: "I–#i°–ii–V", energy: "medium", style: "Music Hall / Vaudeville", description: "A chromatic diminished passing chord slides up to the ii. Old-time, cheeky, theatrical." },
      { name: "Creeping Up", pattern: "i–ii°–III–iv", energy: "medium", style: "Novelty / Soundtrack", description: "Tiptoes up the minor scale one chord at a time. The cartoon sneak." },
      { name: "Ukulele Strum", pattern: "I–III–IV–I", energy: "low", style: "Ukulele Pop", description: "The major III is borrowed from another key — a cheeky lift before the IV." },
    ],
  },
  {
    feeling: "romantic",
    items: [
      { name: "Head Over Heels", pattern: "I–IV–V–vi", energy: "high", style: "Pop Rock", description: "Climbs to the V and falls into the relative minor instead of home. Giddy and a little helpless." },
      { name: "Nashville Ballad", pattern: "I–V–vi–IV", energy: "medium", style: "Country", description: "Modern country radio's go-to love-song chorus." },
      { name: "Devotion", pattern: "I–V–vi–V–IV", energy: "medium", style: "Soul Ballad", description: "Lingers on the V before stepping down. Room for a held note and a promise." },
      { name: "Swoon", pattern: "I–III–vi–IV", energy: "medium", style: "Pop Ballad", description: "The major III pulls hard into the vi — the catch in the throat of a love song." },
      { name: "Bachata", pattern: "i–iv–V–i", energy: "medium", style: "Bachata", description: "Romantic minor changes with a pull to the major V." },
      { name: "First Dance", pattern: "I–vi–iii–IV", energy: "low", style: "Wedding Ballad", description: "Settles through two soft minors before opening onto the IV. Tender and unhurried." },
      { name: "Country Waltz", pattern: "I–IV–I–V–I", energy: "low", style: "Country", description: "Three-quarter-time changes for a slow dance." },
      { name: "Candlelight", pattern: "ii–V–I–IV", energy: "low", style: "Jazz Ballad", description: "A jazz cadence that drifts on to the IV. Play it with major sevenths." },
      { name: "Serenade", pattern: "i–iv–VII–III–VI–ii°–V–i", energy: "low", style: "Bolero / Latin Ballad", description: "The full circle of fifths in minor. Every chord leans on the next, like a serenade under a window." },
      { name: "Moonlit", pattern: "i–III–iv–V", energy: "low", style: "Latin Ballad", description: "A minor love song: the III warms it, the major V aches back toward the start." },
    ],
  },
  {
    feeling: "warm",
    items: [
      { name: "Barn Dance", pattern: "I–V–I–IV–I–V–I", energy: "high", style: "Bluegrass", description: "Always back home within a bar. Fiddles, stomping boots, everybody welcome." },
      { name: "Folk Strum", pattern: "I–IV–I–V", energy: "medium", style: "Folk", description: "Two chords of home and one of leaving. Every campfire knows it." },
      { name: "The Campfire", pattern: "I–IV–V–I", energy: "medium", style: "Folk / Country", description: "Root of blues, rock, and country. Feels like coming home." },
      { name: "Kitchen Table", pattern: "I–V–IV–vi", energy: "medium", style: "Folk Pop", description: "The three chords everyone knows, with the relative minor as the way out." },
      { name: "Sunday Drive", pattern: "I–IV–ii–V–I–IV–V–I", energy: "medium", style: "Country Pop", description: "Eight bars of plain diatonic motion. Nothing surprising, which is the point." },
      { name: "Front Porch", pattern: "I–vi–IV–V", energy: "low", style: "Folk", description: "Gentle and familiar, with a soft minor in the middle." },
      { name: "Back Road", pattern: "I–ii–IV–I", energy: "low", style: "Country", description: "A gentle step up through the ii and back home." },
      { name: "Porch Light", pattern: "I–IV–vi–iii", energy: "low", style: "Americana", description: "Familiar folk opening that drifts to the minor side and stays there." },
      { name: "Old Friend", pattern: "I–iii–ii–V", energy: "low", style: "Soft Rock", description: "Stepwise walk down through the middle degrees." },
      { name: "Fireside", pattern: "i–VII–III–VII", energy: "low", style: "Celtic Folk", description: "Minor, but leaning on its two major neighbours. A warm room on a cold night." },
    ],
  },
  {
    feeling: "peaceful",
    items: [
      { name: "Morning Walk", pattern: "I–IV–ii–I", energy: "medium", style: "Acoustic", description: "Never touches the V, so nothing pulls. Steady steps and open air." },
      { name: "Fingerpicked Folk", pattern: "I–iii–IV–I", energy: "low", style: "Folk", description: "The iii adds a wistful step on the way to the IV." },
      { name: "Slow Drift", pattern: "I–iii–IV–iii", energy: "low", style: "Ambient", description: "Rocks between two neighbours. Almost no harmonic motion, which is the whole effect." },
      { name: "The Long Exhale", pattern: "I–V–vi–iii–IV–I–ii–V", energy: "low", style: "Ambient Pop", description: "Canon motion rerouted through ii, so it lands softer than Pachelbel does." },
      { name: "Lo-fi Loop", pattern: "ii–V–I–vi", energy: "low", style: "Lo-fi", description: "Jazzy and dusty. Add 7ths and let it loop forever." },
      { name: "Still Water", pattern: "I–vi", energy: "low", style: "Ambient / Acoustic", description: "Two chords that share two notes. Barely moves, like breathing." },
      { name: "Meadow", pattern: "IV–I", energy: "low", style: "Folk / Hymn", description: "The plagal sway, IV to I and back. Resolution without any effort." },
      { name: "Lullaby", pattern: "I–vi–IV–I", energy: "low", style: "Lullaby", description: "Down to the soft minor and gently home. Rocking-chair tempo." },
      { name: "Tidepool", pattern: "i–ii", energy: "low", style: "Modal Jazz / Ambient", description: "Dorian minor rocking to its ii. Cool, still, endlessly patient." },
    ],
  },
  {
    feeling: "dreamy",
    items: [
      { name: "Wall of Reverb", pattern: "I–III–IV–iv", energy: "high", style: "Shoegaze", description: "A bright major III then a borrowed minor iv. Big, blurred and euphoric." },
      { name: "Dream Pop", pattern: "I–II–IV–I", energy: "medium", style: "Dream Pop", description: "The major II lifts the floor out. Hazy and shimmering." },
      { name: "Weightless", pattern: "I–II–vi–IV", energy: "medium", style: "Indie Pop", description: "The major II is borrowed from Lydian — raises the 4th and takes the floor out." },
      { name: "Half-Light", pattern: "I–iii–bVII–IV", energy: "medium", style: "Psych Pop", description: "Major third-degree against a flat-seven. Warm and slightly out of focus." },
      { name: "Night Swim", pattern: "i–VI–III–iv", energy: "medium", style: "Chillwave", description: "Minor that floats up through two major chords and sinks back. Warm water in the dark." },
      { name: "Bedroom Indie", pattern: "I–iii–vi–IV", energy: "low", style: "Bedroom Pop", description: "Soft and floaty. The iii keeps it from sounding like radio pop." },
      { name: "The Daydream", pattern: "I–iii–vi–IV", energy: "low", style: "Indie Pop", description: "The iii softens the step out of the tonic, so it floats where I–V–vi–IV lands." },
      { name: "Cloudbank", pattern: "vi–iii–IV–I", energy: "low", style: "Dream Pop", description: "Opens unresolved and only sinks into the tonic at the last moment." },
      { name: "Lydian Float", pattern: "I–II–I–II", energy: "low", style: "Film / Dream Pop", description: "Lydian raised-4th feel. Dreamy and floating." },
      { name: "Moon Pool", pattern: "i–VII–VI–III", energy: "low", style: "Dream Pop", description: "Drifts down into the relative major and stops there. Hazy, never quite waking." },
    ],
  },
  {
    feeling: "nostalgic",
    items: [
      { name: "Mixtape", pattern: "IV–V–vi–I", energy: "high", style: "80s Pop", description: "Climbs past the deceptive vi before finding home. Sunny with a lump in the throat." },
      { name: "Fifties Changes", pattern: "I–vi–IV–V", energy: "medium", style: "Doo-Wop / Pop", popular: true, songs: ["Stand By Me", "Baby"], themes: ["Nostalgia"], description: "Doo-wop, and every slow dance since. Sweet and unguarded, and the V pulls hard back to the top of the loop." },
      { name: "Doo-Wop", pattern: "I–vi–IV–V", energy: "medium", style: "Doo-Wop", description: "1950s staple. Sweet, innocent, yearning." },
      { name: "The Oldies Loop", pattern: "I–VI–IV–V", energy: "medium", style: "Oldies", description: "Slightly brighter variation of doo-wop." },
      { name: "Bittersweet", pattern: "vi–IV–I–V", energy: "medium", style: "Pop", description: "Minor-start variation on the pop loop. Emotional without being dark." },
      { name: "Yearbook", pattern: "I–iii–vi–V", energy: "medium", style: "Indie Pop", description: "Drifts through two minors and stops on the V without coming home. Remembering, not returning." },
      { name: "The Turnaround", pattern: "I–vi–ii–V", energy: "low", style: "Jazz Standards", description: "Jazz-inflected nostalgia. Smooth resolution." },
      { name: "The Verse", pattern: "I–IV–I–V", energy: "low", style: "Early Rock / Folk", description: "Simple, reliable, folk and early rock." },
      { name: "Chillhop", pattern: "IV–iii–vi–V", energy: "low", style: "Chillhop", description: "Soft and nostalgic. Study-beats territory." },
      { name: "Something Left", pattern: "I–iii–IV–iv–I", energy: "low", style: "60s Pop", description: "The IV turns minor underneath a melody note that doesn't move." },
      { name: "Old Photographs", pattern: "i–iv–VII–III–VI", energy: "low", style: "Chamber Pop", description: "A minor chain of fifths that settles on the major VI. Warm memories in a sad key." },
    ],
  },
  {
    feeling: "longing",
    items: [
      { name: "Reaching", pattern: "IV–V–vi", energy: "high", style: "Emo / Pop Rock", description: "IV and V set up the tonic, then it lands on the minor vi. Reaching for home and missing." },
      { name: "Sensitive Loop", pattern: "vi–IV–I–V", energy: "medium", style: "Pop", popular: true, songs: ["Apologize"], themes: ["Situationship"], description: "The same four chords started on the minor. Opens wounded and only reaches the tonic halfway through, which is why it reads as confession." },
      { name: "Midwest Emo", pattern: "I–iii–IV–iv", energy: "medium", style: "Midwest Emo", description: "Ends on the borrowed minor iv. Wistful and twinkly." },
      { name: "The Ache", pattern: "vi–IV–I–iii", energy: "medium", style: "Indie Pop", description: "The pop loop with the V withheld, so it never gets its resolution." },
      { name: "Still Here", pattern: "vi–V–IV–V", energy: "medium", style: "Pop Rock", description: "Falls, then pulls back up short. Circular and unfinished." },
      { name: "The Long Way Home", pattern: "I–V–vi–iii–IV–iv–I–V", energy: "medium", style: "Power Ballad", description: "Canon opening that darkens at the iv before it resolves. Eight bars to say one thing." },
      { name: "Across the Water", pattern: "i–VI–VII–V", energy: "medium", style: "Celtic Pop", description: "Climbs toward the tonic and stops on the major V instead. Always looking at the far shore." },
      { name: "Unsent Letter", pattern: "I–iii–vi–iv", energy: "low", style: "Singer-Songwriter", description: "Ends on the borrowed minor iv — the didn't-say-it chord." },
      { name: "Held Breath", pattern: "IV–iii–ii–I", energy: "low", style: "Ballad", description: "Stepwise descent onto the tonic. Resigned rather than triumphant." },
      { name: "Window Seat", pattern: "i–III–VII–VI", energy: "low", style: "Indie Folk", description: "Rises to the relative major, then drifts down and never returns. Watching something leave." },
    ],
  },
  {
    feeling: "melancholy",
    items: [
      { name: "Storm Sad", pattern: "i–VI–iv–VII", energy: "high", style: "Emo / Alt Rock", description: "Minor and pounding, ending on the VII so it never finds rest. Sadness played loud." },
      { name: "The Lament", pattern: "i–VII–VI–VII", energy: "medium", style: "Celtic Folk", description: "Circular mourning. Celtic and classical folk." },
      { name: "Minor Canon", pattern: "i–v–VI–III–VII–i", energy: "medium", style: "Baroque", description: "Minor version of canon. Deeply melancholic." },
      { name: "Descending Tears", pattern: "i–VII–VI–v", energy: "medium", style: "Baroque / Chamber Pop", description: "The lament bass walking down to a minor v, which has no pull home. Grief that just keeps going." },
      { name: "Last Light", pattern: "vi–iii–ii–V", energy: "medium", style: "Soft Rock", description: "Three minor chords in a row in a major key. The sun going down on something." },
      { name: "Minor Waltz", pattern: "i–iv–v–i", energy: "low", style: "Folk Waltz", description: "Pure natural minor. Aching and bare." },
      { name: "The Rain", pattern: "i–iv–i–v", energy: "low", style: "Sparse Indie", description: "Stripped-down minor. Sparse, lonely." },
      { name: "Empty Room", pattern: "i–VI–iv–i", energy: "low", style: "Piano Ballad", description: "Out to the VI, down to the iv and straight back to the minor tonic. Nowhere to go." },
      { name: "Grey Morning", pattern: "vi–ii–IV–I", energy: "low", style: "Piano Ballad", description: "A major key that opens on two minors. It gets home, but it takes the long, quiet way." },
    ],
  },
  {
    feeling: "heartbroken",
    items: [
      { name: "Breakup Bridge", pattern: "i–VII–VI–VII", energy: "high", style: "Pop Punk", description: "A minor bridge that keeps circling instead of resolving." },
      { name: "Shattered", pattern: "i–VII–VI–iv", energy: "high", style: "Emo / Alt Rock", description: "Falls three steps and lands on the minor iv. A crash, not a landing." },
      { name: "The Drop", pattern: "I–I–IV–iv", energy: "medium", style: "Ballad", description: "Major to minor IV. Emotional gut punch mid-progression." },
      { name: "Last Call", pattern: "I–V–vi–IV–iv", energy: "medium", style: "Country Ballad", description: "The hit-song loop, then the IV turns minor at the end. The lyric's twist, in harmony." },
      { name: "Ghosted", pattern: "vi–IV–V–iii", energy: "medium", style: "Pop", description: "Reaches the V and slips to the iii instead of home. The reply that never came." },
      { name: "Pop Ballad Loop", pattern: "vi–IV–I–V", energy: "low", style: "Pop Ballad", description: "The same four chords started on the minor. Verse-friendly and a little wounded." },
      { name: "The Heartbreak", pattern: "vi–IV–I–V", energy: "low", style: "Piano Ballad", description: "Same as Bittersweet but played slower — the slower feel brings more sadness." },
      { name: "Torch Song", pattern: "ii°–V–i–VI", energy: "low", style: "Torch Song / Jazz Ballad", description: "A minor jazz cadence that lands, then drifts to the VI. Singing to an empty bar." },
      { name: "Ring Off", pattern: "IV–iv–I", energy: "low", style: "Soul Ballad", description: "The IV darkens to minor before home. One chord that says it's over." },
    ],
  },
  {
    feeling: "mysterious",
    items: [
      { name: "Ritual", pattern: "i–bII", energy: "high", style: "Dark World / Phrygian", description: "A minor tonic and the chord a half-step above it. Drums and torchlight." },
      { name: "Dorian", pattern: "i–II–i–II", energy: "medium", style: "Medieval / Modal", description: "Modal and ancient-sounding. Medieval epic." },
      { name: "Phrygian Veil", pattern: "i–bII–VII–i", energy: "medium", style: "Desert Rock", description: "The flat two gives it a Middle-Eastern shade; the VII pulls you back in." },
      { name: "Strange Sky", pattern: "I–bVI–I–bVI", energy: "medium", style: "Sci-Fi Score", description: "Two major chords a third apart that share almost nothing. Wonder with something wrong in it." },
      { name: "Old World", pattern: "i–III–VII–i", energy: "low", style: "Folk", description: "Modal and ancient-sounding. Celtic and Appalachian roots." },
      { name: "Dark Holler", pattern: "i–VII–i–VI", energy: "low", style: "Country", description: "Minor-key mountain music. Lonesome and a little haunted." },
      { name: "Dub Minor", pattern: "i–iv–i–v", energy: "low", style: "Dub", description: "Minor and spacious. Leaves room for echo and bass." },
      { name: "Smoke", pattern: "i–VI–ii°–V", energy: "low", style: "Film Noir", description: "The diminished ii pulling into V is the noir sound." },
      { name: "Fog Bank", pattern: "i–VI–bII–i", energy: "low", style: "Film Score", description: "Drifts from the VI to the strange flat two and back. You can't see where it's going." },
    ],
  },
  {
    feeling: "sultry",
    items: [
      { name: "Heat", pattern: "i–iv–VI–VII", energy: "high", style: "Latin Pop", description: "Climbs from the minor iv up through two major chords. A dance floor with the lights down." },
      { name: "Minor R&B", pattern: "i–VI–iv–V", energy: "medium", style: "R&B", description: "Moody minor that pulls hard into the V." },
      { name: "Tango", pattern: "i–V–i–iv", energy: "medium", style: "Tango", description: "Dramatic minor push and pull." },
      { name: "Slow Burn", pattern: "i–iv–VI–V", energy: "medium", style: "R&B", description: "Builds pressure onto the V and just sits there." },
      { name: "Neon", pattern: "vi–ii–V–I", energy: "medium", style: "City Pop", description: "Jazz turnaround entered from the relative minor. Lands late." },
      { name: "Slow Jam", pattern: "IV–iii–ii–I", energy: "low", style: "R&B", description: "Walks down to the tonic. Smooth and late-night." },
      { name: "After Hours", pattern: "i–iv–VII–III", energy: "low", style: "Smoky Jazz Pop", description: "Minor with a major III release. Smoky and in no hurry." },
      { name: "Velvet", pattern: "ii–V–iii–vi", energy: "low", style: "Neo-Soul", description: "Two cadences chained so the loop never actually reaches I." },
    ],
  },
  {
    feeling: "tense",
    items: [
      { name: "Andalusian Cadence", pattern: "i–VII–VI–V", energy: "high", style: "Flamenco", description: "Flamenco-rooted, exotic, urgent." },
      { name: "Harmonic Minor Metal", pattern: "i–VI–V–i", energy: "high", style: "Neoclassical Metal", description: "The major V gives it a neoclassical, sinister bite." },
      { name: "Pursuit", pattern: "i–bII–V–i", energy: "high", style: "Action Score", description: "The flat two and the major V crowd the tonic from both sides. Running, looking back." },
      { name: "Andalusian Descent", pattern: "i–VII–VI–V", energy: "medium", style: "Flamenco / Latin", popular: true, songs: ["Hit the Road Jack"], themes: ["Yearning"], description: "A four-step walk down onto a V that never resolves. Flamenco by birth and instantly dramatic in any genre." },
      { name: "The Spy", pattern: "i–ii°–V–i", energy: "medium", style: "Spy Jazz", description: "Tense jazz minor. Suspenseful." },
      { name: "Two-Chord Trap", pattern: "i–VI", energy: "medium", style: "Trap", description: "Minimal and menacing. Built to rap over." },
      { name: "Standoff", pattern: "i–#iv°–V–i", energy: "medium", style: "Western / Thriller Score", description: "A diminished chord a tritone from home tightens into the V. Two people, one street." },
      { name: "Suspicion", pattern: "I–iv–bVI–V", energy: "medium", style: "Film Score", description: "A major key that borrows its minor iv and flat six, then hangs on the V. Something isn't right." },
      { name: "Hitchcock", pattern: "I–bII–I", energy: "low", style: "Film Score", description: "One-step chromatic jolt. Unsettling." },
    ],
  },
  {
    feeling: "restless",
    items: [
      { name: "Warped Tour", pattern: "vi–IV–I–V", energy: "high", style: "Pop Punk", description: "Starts on the minor for the angsty verse, same chords as the chorus." },
      { name: "Can't Sit Still", pattern: "vi–III–IV–I", energy: "high", style: "Pop Rock", description: "The major III is the jolt; everything after it is recovery." },
      { name: "Post-Punk", pattern: "i–iv–VII–III", energy: "medium", style: "Punk", description: "Cold minor motion that lands on a brighter III." },
      { name: "Second Thoughts", pattern: "i–III–VII–iv", energy: "medium", style: "Alt Rock", description: "Major III against a minor iv — can't decide which mode it lives in." },
      { name: "Loose Thread", pattern: "I–bIII–bVII–IV", energy: "medium", style: "Britpop", description: "Three borrowed chords in a row. Familiar shape, wrong colours." },
      { name: "Pacing", pattern: "i–VI–iv–v", energy: "low", style: "Indie", description: "The minor v instead of V removes the resolution entirely." },
      { name: "Insomnia", pattern: "i–iv–ii°–V", energy: "low", style: "Indie / Lo-fi", description: "Ends every pass on a V that wants to resolve and starts over in the dark instead." },
    ],
  },
  {
    feeling: "dark",
    items: [
      { name: "Witching Hour", pattern: "i–bII–VI–V", energy: "high", style: "Gothic Metal", description: "The flat two, the VI and a major V, all crowding a minor tonic. Pure menace." },
      { name: "Dark Pop", pattern: "i–VI–III–VII", energy: "medium", style: "Dark Pop", description: "The four-chord loop in minor. Moody but still built for a hook." },
      { name: "Alt Minor", pattern: "i–VII–III–VI", energy: "medium", style: "Alt Rock", description: "Falls without ever resolving. Brooding and hypnotic." },
      { name: "Boom Bap Minor", pattern: "i–iv–i–v", energy: "medium", style: "Boom Bap", description: "Dark minor sample-loop changes." },
      { name: "Trap Minor", pattern: "i–VI–VII–VI", energy: "medium", style: "Trap", description: "Brooding minor loop under heavy 808s." },
      { name: "Eclipse", pattern: "I–bVI–iv–I", energy: "medium", style: "Gothic Rock", description: "A major key that borrows the darkest chords of its minor. Sunlight going out." },
      { name: "Phrygian Doom", pattern: "i–bII–i–VII", energy: "low", style: "Doom Metal", description: "The half-step flat-two is the darkest sound in metal." },
      { name: "Murder Ballad", pattern: "i–VII–VI–VII", energy: "low", style: "Folk", description: "Old-world minor that circles like a story being retold." },
      { name: "Undertow", pattern: "i–v–VI–iv", energy: "low", style: "Darkwave", description: "All minor colour, no V to pull it anywhere. It just drags you down." },
    ],
  },
  {
    feeling: "angry",
    items: [
      { name: "Hard Rock Minor", pattern: "i–VI–VII–i", energy: "high", style: "Hard Rock", description: "Climbs up to the tonic in two steps. The minor-key rock workhorse." },
      { name: "Riff Rock Minor", pattern: "i–VII–iv–i", energy: "high", style: "Rock", description: "Falls a step, drops to the iv, and slams back on the root." },
      { name: "Pop Punk Minor", pattern: "i–VI–III–VII", energy: "high", style: "Pop Punk", description: "The minor-key anthem loop, played twice as fast." },
      { name: "Hardcore Minor", pattern: "i–VI–VII–VII", energy: "high", style: "Punk", description: "Minor, aggressive, and hammering the VII into the turnaround." },
      { name: "Grunge Shift", pattern: "i–III–IV–VI", energy: "high", style: "Grunge", description: "A minor tonic with a major IV. Heavy but strangely bright." },
      { name: "Gallop", pattern: "i–VI–VII–i", energy: "high", style: "Metal", description: "Heavy minor climb. Made for galloping palm-muted riffs." },
      { name: "Spite", pattern: "I–bIII–bVI–bVII", energy: "high", style: "Alt Rock", description: "A major tonic surrounded by minor-key power chords. Smiling through clenched teeth." },
      { name: "Fight Back", pattern: "i–VII–VI–VI", energy: "medium", style: "Hard Rock", description: "Falls two steps and plants its feet on the VI. Digging in." },
      { name: "Seething", pattern: "i–i–VI–VII", energy: "medium", style: "Nu-Metal", description: "Two bars stuck on the minor root before it lurches up. Anger held under the surface." },
    ],
  },
  {
    feeling: "rebellious",
    items: [
      { name: "Mixolydian Rock", pattern: "I–bVII–IV", energy: "high", style: "Rock", popular: true, songs: ["Sweet Home Alabama"], themes: ["Self-Worth"], description: "A flat-seven borrowed from the parallel minor. Swaggering and faintly ancient — the home key of riff rock." },
      { name: "Classic Rock", pattern: "I–bVII–IV–I", energy: "high", style: "Classic Rock", description: "The flat-seven swagger of riff rock, landing back home every bar." },
      { name: "Power Chord Drive", pattern: "I–bIII–IV–I", energy: "high", style: "Hard Rock", description: "A borrowed flat-three punch. Sounds great with distortion and palm muting." },
      { name: "Three-Chord Punk", pattern: "I–IV–V–IV", energy: "high", style: "Punk", description: "Everything you need to start a band. Loud, simple, and fast." },
      { name: "Garage Punk", pattern: "I–bVII–IV–V", energy: "high", style: "Punk", description: "Raw flat-seven grit before snapping to the V." },
      { name: "Street Punk", pattern: "I–IV–I–V", energy: "high", style: "Punk", description: "Chant-along changes that never leave home for long." },
      { name: "Hair Metal", pattern: "I–IV–bVII–I", energy: "high", style: "Hair Metal", description: "Major-key party metal with a flat-seven strut." },
      { name: "Riot Minor", pattern: "i–III–IV–i", energy: "high", style: "Punk", description: "Minor tonic, but the major III and IV keep it shouting rather than sulking." },
      { name: "Outlaw", pattern: "I–bVII–I–IV", energy: "medium", style: "Outlaw Country", description: "The flat seven again, at a walking pace. Boots, dust and no apologies." },
      { name: "Protest Song", pattern: "I–IV–V–V", energy: "low", style: "Folk Protest", description: "Three chords and a held V, so the words can land. All the rebellion is in the lyric." },
    ],
  },
  {
    feeling: "groovy",
    items: [
      { name: "The Funk Loop", pattern: "I–IV–bVII–IV", energy: "high", style: "Funk Rock", description: "Modal rock/funk swagger. One-chord-vamp energy." },
      { name: "Salsa Montuno", pattern: "I–IV–V–IV", energy: "high", style: "Salsa", description: "The montuno vamp. Repeats while the band takes off." },
      { name: "Dorian Bounce", pattern: "i–IV–i–IV", energy: "high", style: "Funk / Latin", description: "A minor tonic against a major IV — the Dorian vamp. The happiest-sounding minor there is." },
      { name: "Disco Strut", pattern: "ii–V–ii–V", energy: "high", style: "Disco", description: "Never resolves to I, so the floor never stops. Four on the floor and octave bass." },
      { name: "Classic Soul", pattern: "I–vi–IV–V", energy: "medium", style: "Motown", description: "Motown-era changes. Sweet and danceable." },
      { name: "Soul Changes", pattern: "I–IV–vi–V", energy: "medium", style: "Soul", description: "Soul and R&B flavored. Smooth with a lift." },
      { name: "Minor Groove", pattern: "i–iv–i–iv", energy: "medium", style: "Funk / R&B", description: "Two-chord minor vamp. All about the rhythm section." },
      { name: "Roots Minor", pattern: "i–VII–i–VII", energy: "low", style: "Roots Reggae", description: "Minor two-chord roots groove. Deep and steady." },
    ],
  },
  {
    feeling: "bluesy",
    items: [
      { name: "Blues Shuffle", pattern: "I–I–I–I–IV–IV–I–I–V–IV–I–V", energy: "high", style: "Blues Shuffle", description: "12-bar blues with a swing. The foundation of groove." },
      { name: "Twelve-Bar Blues", pattern: "I–I–I–I–IV–IV–I–I–V–IV–I–V", energy: "medium", style: "Blues", popular: true, songs: ["Sweet Home Chicago"], themes: ["Friday Night", "Family"], description: "The oldest form still on the radio. Its hold is repetition — by the third pass the room is a bar ahead of the band." },
      { name: "Quick-Change Blues", pattern: "I–IV–I–I–IV–IV–I–I–V–IV–I–V", energy: "medium", style: "Blues", description: "Twelve-bar blues with the IV visited in bar two." },
      { name: "Blues Turnaround", pattern: "I–IV–I–V", energy: "medium", style: "Blues", description: "The last four bars of a blues, looped." },
      { name: "Minor Blues Vamp", pattern: "i–iv–i–V", energy: "medium", style: "Blues", description: "A short minor-blues loop to solo over." },
      { name: "Swamp Stomp", pattern: "i–i–iv–i", energy: "medium", style: "Swamp Blues", description: "Stays on the minor root and only visits the iv. Mud on the boots." },
      { name: "Eight-Bar Blues", pattern: "I–V–IV–IV–I–V–I–V", energy: "low", style: "Blues", description: "A shorter blues form. Gospel-tinged and compact." },
      { name: "Minor Blues", pattern: "i–i–i–i–iv–iv–i–i–V–iv–i–V", energy: "low", style: "Blues", description: "Twelve bars in minor. Slow, heavy, and moody." },
      { name: "Delta Drone", pattern: "I–IV–I–I", energy: "low", style: "Delta Blues", description: "Barely leaves the tonic. One guitar, a slide and a porch." },
    ],
  },
  {
    feeling: "driving",
    items: [
      { name: "Synth Pop Minor", pattern: "i–VII–VI–VII", energy: "high", style: "Synth Pop", description: "Rocks between two major chords under a minor tonic. Cold and pulsing." },
      { name: "Basement Show", pattern: "I–V–IV–V", energy: "high", style: "Pop Punk", description: "Never sits on the IV. Pure forward momentum." },
      { name: "Dark Techno", pattern: "i–VI", energy: "high", style: "Techno", description: "Two chords and a kick drum. Hypnotic by design." },
      { name: "Reggaeton", pattern: "i–VI–III–VII", energy: "high", style: "Reggaeton", description: "The dembow loop. Minor, rhythmic, and catchy." },
      { name: "The Chase", pattern: "i–iv–VII–VI", energy: "high", style: "Dance", description: "Every chord falls. Relentless under a steady kick." },
      { name: "Hands Up", pattern: "IV–V–iii–vi", energy: "high", style: "J-Pop / Anime", description: "Starts mid-lift on the IV and lands on the relative minor." },
      { name: "The Runner", pattern: "I–V–IV–V", energy: "high", style: "Power Pop", description: "Never settles on the IV — keeps handing back to the V." },
      { name: "Deep House Minor", pattern: "i–iv–VII–III", energy: "medium", style: "Deep House", description: "Smooth minor movement for a late-night groove." },
      { name: "Night Drive", pattern: "i–VII–III–VI", energy: "medium", style: "Synthwave", description: "Continuous descent with no resolution. Built to repeat." },
      { name: "Bassline", pattern: "i–v–iv–VII", energy: "medium", style: "Electro", description: "All minor until the VII cracks it open." },
      { name: "Cruise Control", pattern: "vi–I–V–IV", energy: "low", style: "Chillwave", description: "Circles without leaning on anything. Highway lights at a steady speed." },
    ],
  },
  {
    feeling: "epic",
    items: [
      { name: "Power Metal", pattern: "i–VI–III–VII", energy: "high", style: "Power Metal", description: "Epic minor loop. Fast, soaring, and triumphant." },
      { name: "The Descent", pattern: "I–bVII–bVI–V", energy: "high", style: "Classic Rock", description: "Descending bassline, cinematic tension. Think classic rock anthems." },
      { name: "The Hero", pattern: "I–V–VI–III–IV", energy: "high", style: "Film Score", description: "Sweeping, triumphant. Film score energy." },
      { name: "Epic Climb", pattern: "i–VI–VII–III", energy: "high", style: "Trailer Music", description: "Climbs VI–VII and breaks into the relative major. The shot where the army crests the hill." },
      { name: "The Build", pattern: "i–VI–III–VII", energy: "medium", style: "Trailer Music", description: "Dark epic feel. Trailer music DNA." },
      { name: "The Journey", pattern: "I–bVII–IV–I", energy: "medium", style: "Rock", description: "Rock modal. Open, wandering, vast." },
      { name: "The Pivot", pattern: "I–IV–bVII–bVI", energy: "medium", style: "Cinematic Rock", description: "Unexpected flat-six landing. Cinematic twist." },
      { name: "Vast Horizon", pattern: "I–bVI–bIII–IV", energy: "medium", style: "Film Score", description: "Two borrowed major chords open the frame wide before the IV. Landscapes and long journeys." },
      { name: "Before the Storm", pattern: "i–VI–III–v", energy: "low", style: "Film Score", description: "The epic minor loop with the VII swapped for a minor v. Grand, but holding its breath." },
    ],
  },
  {
    feeling: "spiritual",
    items: [
      { name: "Gospel Walk-Up", pattern: "I–iii–IV–#iv°–V", energy: "high", style: "Gospel", description: "A chromatic climb through a diminished passing chord to the V." },
      { name: "Revival", pattern: "I–iii–vi–IV–V–I", energy: "high", style: "Gospel / Revival", description: "Six chords that keep gathering until the whole choir lands on the tonic." },
      { name: "Church Turnaround", pattern: "I–IV–I–V", energy: "medium", style: "Gospel", description: "The Sunday-morning backbone. Rooted and joyful." },
      { name: "Praise Loop", pattern: "IV–V–iii–vi", energy: "medium", style: "Worship", description: "Rising worship changes that build toward the chorus." },
      { name: "Choral Lament", pattern: "i–VII–VI–V–i", energy: "medium", style: "Spiritual / Choral", description: "The Andalusian descent with its resolution: sorrow that gets an answer." },
      { name: "Amen Cadence", pattern: "I–IV–I", energy: "low", style: "Hymn", description: "The plagal 'amen' close. Peaceful and final." },
      { name: "Minor Hymn", pattern: "i–iv–V–i", energy: "low", style: "Hymn", description: "A solemn minor hymn with a strong major V." },
      { name: "Old Hymn", pattern: "I–IV–I–V–vi–IV–V–I", energy: "low", style: "Hymn", description: "Eight bars of four-part-harmony motion. Pews, an organ and a congregation." },
    ],
  },
  {
    feeling: "sophisticated",
    items: [
      { name: "Bebop Run", pattern: "iii–vi–ii–V", energy: "high", style: "Bebop", description: "Four chords chained by fifths, never touching home. Fast hands, all motion." },
      { name: "Jazz Cadence", pattern: "ii–V–I", energy: "medium", style: "Jazz", popular: true, songs: ["Autumn Leaves", "All The Things You Are"], description: "The strongest resolution in tonal music. Two chords of leaning and one of arrival — sophisticated, but what it delivers is plain relief." },
      { name: "ii–V–I Major", pattern: "ii–V–I", energy: "medium", style: "Jazz", description: "The bread and butter of jazz. Tension and release." },
      { name: "The Groove", pattern: "ii–V–I", energy: "medium", style: "Jazz", description: "Jazz resolution. Forward-pushing, sophisticated." },
      { name: "Jazz Turnaround", pattern: "I–VI–ii–V", energy: "medium", style: "Jazz", description: "Standard jazz loop. Elegant motion." },
      { name: "The Cycle", pattern: "IV–VII–III–VI–II–V–I", energy: "medium", style: "Jazz", description: "Circle of fifths sequence. Maximum resolution." },
      { name: "Tritone Sub", pattern: "ii–bII–I", energy: "medium", style: "Jazz", description: "The V swapped for the chord a tritone away. The bass slides down by half-steps into home." },
      { name: "ii–V–i Minor", pattern: "ii°–V–i", energy: "low", style: "Minor Jazz", description: "Minor jazz cadence. Dark sophistication." },
      { name: "Neo-Soul Loop", pattern: "ii–V–iii–vi", energy: "low", style: "Neo-Soul", description: "Jazz movement that never quite lands. Add 7ths for the full sound." },
      { name: "Bossa Turnaround", pattern: "I–VI–ii–V", energy: "low", style: "Bossa Nova", description: "Gentle bossa nova motion. Smooth and swaying." },
    ],
  },
];

/**
 * Every progression, once per chord pattern, in feeling order: this file's
 * entries, then the longer list in progressionCatalogMore.ts.
 *
 * The lists file the same pattern under several feelings and names (I–V–vi–IV
 * is happy, hopeful and romantic). Those are one progression, so the
 * entries merge: the shortlist entry if there is one, otherwise the first
 * filed, keeps its name, energy and description, and picks up the other
 * entries' feelings and styles so filtering by any of them still finds it.
 * Rotations (vi–IV–I–V against I–V–vi–IV) stay separate: starting on another
 * chord changes where the loop feels at home.
 */
export const PROGRESSIONS: FeelingProgression[] = (() => {
  const filed = CATALOG.flatMap((g) =>
    [...g.items, ...MORE_PROGRESSIONS[g.feeling]].map((p) => ({ ...p, feeling: SHADES[g.feeling] as FeelingId }))
  );
  const byPattern = new Map<string, (typeof filed)[number][]>();
  for (const p of filed) byPattern.set(p.pattern, [...(byPattern.get(p.pattern) ?? []), p]);
  const merged = new Map<string, FeelingProgression>();
  for (const [pattern, entries] of byPattern) {
    const lead = entries.find((p) => p.popular) ?? entries[0];
    const rest = entries.filter((p) => p !== lead);
    merged.set(pattern, {
      ...lead,
      feelings: [...new Set([lead.feeling, ...rest.map((p) => p.feeling)])],
      styles: [...new Set([lead.style, ...rest.map((p) => p.style)])],
    });
  }
  // Listed where its lead entry was filed, in filing order.
  return filed.filter((p) => merged.get(p.pattern)!.name === p.name).map((p) => merged.get(p.pattern)!);
})();

// ── Browsing ────────────────────────────────────────────────────────────────

/** "popular" picks out the shortlist, whatever feeling it is filed under. */
export type FeelingFilter = FeelingId | "popular" | null;

export interface ProgressionFilter {
  mode?: KeyMode;
  feeling?: FeelingFilter;
  energy?: Energy | null;
  /** Matched against name, style, feeling, description and numerals. */
  query?: string;
}

const ENERGY_ORDER: Record<Energy, number> = { low: 0, medium: 1, high: 2 };

/**
 * The words people reach for when they describe a feeling, never shown, only
 * searched: typing "uplifting", "depression" or "mad" finds the progressions
 * filed under that feeling. Each is a word stem, so "hope", "hopeful" and
 * "hopefulness" all land on it.
 */
const FEELING_WORDS: Record<FeelingId, string[]> = {
  happy: ["happ", "joy", "cheer", "glad", "bright", "sunny", "sunshine", "upbeat", "fun", "carefree", "playful", "celebrat", "party", "positiv", "delight", "elat", "feelgood", "summer", "bounc"],
  hopeful: ["hope", "uplift", "inspir", "triumph", "anthem", "epic", "gospel", "worship", "spirit", "faith", "church", "hymn", "victor", "optimis", "soar", "heroic", "empower", "motivat", "encourag", "grand", "majest", "redempt", "praise"],
  romantic: ["roman", "love", "tender", "warm", "intima", "sensual", "sultry", "sexy", "sweet", "wedding", "crush", "passion", "affection", "smooth", "devot"],
  calm: ["calm", "peace", "relax", "chill", "mellow", "dream", "gentle", "quiet", "serene", "still", "sooth", "lullab", "ambient", "meditat", "lazy", "lofi", "lo-fi", "tranquil", "float"],
  sad: ["sad", "depress", "melanchol", "heartbr", "heartache", "grief", "griev", "mourn", "lonel", "alone", "longing", "nostalg", "cry", "tear", "loss", "sorrow", "miss", "regret", "gloom", "hurt", "pain", "breakup", "bittersweet", "wistful", "somber", "sombre", "unhapp", "despair", "empty"],
  dark: ["dark", "myster", "tense", "tension", "ominous", "eerie", "creep", "haunt", "sinister", "brood", "suspense", "spook", "scary", "fear", "anxi", "restless", "horror", "menac", "evil", "villain", "noir", "moody", "gothic"],
  angry: ["angr", "anger", "mad", "rage", "fury", "furious", "aggress", "rebel", "defian", "hate", "frustrat", "heavy", "fight", "reveng", "bitter", "pissed", "annoy", "violent"],
  energetic: ["energ", "drive", "driving", "groov", "danc", "pump", "hype", "fast", "workout", "shuffle", "excit", "power", "lively", "intense"],
};

/** The feelings a search word points at, by its stem: "uplifting" → hopeful. */
export const feelingsForWord = (word: string): FeelingId[] => {
  const w = word.toLowerCase();
  if (w.length < 3) return [];
  return (Object.keys(FEELING_WORDS) as FeelingId[]).filter((id) =>
    FEELING_WORDS[id].some((stem) => w.startsWith(stem) || (w.length >= 4 && stem.startsWith(w))),
  );
};

export const matchesProgression = (p: FeelingProgression, f: ProgressionFilter): boolean => {
  if (f.mode && progressionKeyMode(p.pattern) !== f.mode) return false;
  if (f.feeling === "popular" ? !p.popular : f.feeling && !p.feelings.includes(f.feeling)) return false;
  if (f.energy && p.energy !== f.energy) return false;
  const q = f.query?.trim().toLowerCase();
  if (q) {
    const haystack = [p.name, ...p.styles, ...p.feelings.map((id) => feelingById(id).label), p.description, p.pattern]
      .join(" ")
      .toLowerCase();
    // Each word has to be in the text, or be a way of saying one of its feelings.
    const fits = (word: string) => haystack.includes(word) || feelingsForWord(word).some((id) => p.feelings.includes(id));
    if (!q.split(/\s+/).every(fits)) return false;
  }
  return true;
};

export const filterProgressions = (list: FeelingProgression[], f: ProgressionFilter): FeelingProgression[] =>
  list.filter((p) => matchesProgression(p, f));

export interface FeelingGroup {
  feeling: Feeling;
  items: FeelingProgression[];
}

/**
 * One group per feeling, in the order of FEELINGS, each running low energy to
 * high so the list reads as a dial within the feeling. Empty feelings drop out.
 * Each progression is listed once, under its own feeling, or under `focus`
 * (the feeling being filtered by) when it suits that one too.
 */
export const groupByFeeling = (list: FeelingProgression[], focus?: FeelingId | null): FeelingGroup[] =>
  FEELINGS.map((feeling) => ({
    feeling,
    items: list
      .filter((p) => (focus && p.feelings.includes(focus) ? focus : p.feeling) === feeling.id)
      .sort((a, b) => ENERGY_ORDER[a.energy] - ENERGY_ORDER[b.energy]),
  })).filter((g) => g.items.length > 0);

/**
 * How many progressions each feeling chip would show under the rest of the
 * filter — so a chip can say "nothing here in minor at high energy" before
 * it is clicked.
 */
export const feelingCounts = (
  list: FeelingProgression[],
  f: Omit<ProgressionFilter, "feeling">
): Record<FeelingId | "popular", number> => {
  const counts = Object.fromEntries([...FEELINGS.map((x) => [x.id, 0]), ["popular", 0]]) as Record<
    FeelingId | "popular",
    number
  >;
  for (const p of filterProgressions(list, f)) {
    for (const id of p.feelings) counts[id]++;
    if (p.popular) counts.popular++;
  }
  return counts;
};

/** The catalog as label/items groups, for code that only needs ProgressionGroup. */
export const PROGRESSION_GROUPS: ProgressionGroup[] = groupByFeeling(PROGRESSIONS).map((g) => ({
  label: g.feeling.label,
  items: g.items,
}));
