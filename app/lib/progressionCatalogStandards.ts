import type { FeelingProgression, Shade } from "./progressionCatalog";

// Common-practice standards: the two-chord vamps, cadences, turnarounds and
// long blues and jazz forms every songwriter meets sooner or later, many of
// them too short or too long for the lists in progressionCatalog.ts and
// progressionCatalogMore.ts. Sevenths, inversions and extensions are left to
// the Chord Type setting, so each is written as its plain triads: a jazz ii7–V7
// is listed as ii–V, and an m7b5 as a diminished °.

type Entry = Omit<FeelingProgression, "feeling" | "feelings" | "styles">;

export const STANDARD_PROGRESSIONS: Partial<Record<Shade, Entry[]>> = {
  joyful: [
    { name: "Tonic and Dominant", pattern: "I–V", energy: "high", style: "Pop", description: "Home and away, nothing else. The simplest loop there is, and a whole song can ride on it." },
    { name: "Step Up and Home", pattern: "IV–V–I–vi", energy: "high", style: "Pop", description: "Climbs into the I right away, then slips to the vi so the climb can start again." },
    { name: "Three-Chord Shout", pattern: "I–V–ii", energy: "medium", style: "Pop", description: "Out to V and over to ii, which leaves the loop hanging just enough to want I again." },
    { name: "Major Two Lift", pattern: "I–II", energy: "medium", style: "Rock", description: "The II is a major chord from outside the key. Two bars that sound like they're always rising." },
    { name: "Major Three Shine", pattern: "I–III", energy: "high", style: "Rock", description: "A major III right next door to home. Bright, bold and a little bit surprising." },
    { name: "Bright Return", pattern: "V–IV–I", energy: "high", style: "Rock", description: "Backs down from V through IV to home, the classic rock way of landing a phrase." },
  ],
  triumphant: [
    { name: "Classic Rock Climb", pattern: "I–V–bVII–IV", energy: "high", style: "Rock", description: "Up to V, then the flat seven and IV fall back home like a stadium singalong." },
    { name: "Long Way Home", pattern: "bVI–bIII–bVII–IV–I", energy: "high", style: "Arena Rock", description: "Four borrowed and plagal steps in a row before it finally lands. Each one feels bigger." },
    { name: "Borrowed Rise", pattern: "bIII–V–I", energy: "high", style: "Film Score", description: "The flat three darkens the room for a moment so the V–I can open it right up." },
    { name: "Mixolydian Cadence", pattern: "bVII–V", energy: "high", style: "Rock", description: "Flat seven to the dominant: a heavy two-chord push into whatever comes next." },
  ],
  hopeful: [
    { name: "Climb to the Five", pattern: "I–ii–iii–V", energy: "medium", style: "Pop", description: "Walks up the scale and skips the IV, landing on V with a hand still out." },
    { name: "Turnaround Step", pattern: "ii–IV–V", energy: "medium", style: "Pop", description: "A pre-chorus in three chords. Every one leans harder toward home." },
    { name: "Rise and Land", pattern: "vi–V–I", energy: "medium", style: "Pop", description: "Starts in the shade of the vi and climbs straight into daylight." },
    { name: "Authentic Cadence", pattern: "V–I", energy: "medium", style: "Classical", description: "The strongest move in tonal music: the dominant falling home. Every other cadence is measured against it." },
    { name: "Passing Diminished", pattern: "IV–#iv°–I", energy: "medium", style: "Gospel", description: "A diminished chord slides up a half step between IV and home. A churchy little lift." },
    { name: "Gospel Walk", pattern: "IV–#iv°–I–I–IV–#iv°–I–I–IV–#iv°–I–VI–II–V–I", energy: "medium", style: "Gospel", description: "The passing diminished lift three times over, then a chain of dominants walks it home." },
  ],
  carefree: [
    { name: "Easy Sway", pattern: "I–iii", energy: "low", style: "Acoustic Pop", description: "Two chords that share two notes, so it barely moves. Hammock music." },
    { name: "Major Two Bounce", pattern: "I–II–ii", energy: "medium", style: "Indie Pop", description: "A bright borrowed II that softens to its minor before heading home." },
    { name: "Doo-Wop Sidestep", pattern: "I–vi–IV–ii", energy: "medium", style: "Doo-Wop", description: "The fifties loop with ii in place of V, so it shuffles instead of pushing." },
  ],
  playful: [
    { name: "Major Three Bounce", pattern: "I–III–IV", energy: "medium", style: "Pop", description: "The major III leads up into IV like a wink. Vaudeville charm in three chords." },
    { name: "Rhythm Changes Bridge", pattern: "III–VI–II–V", energy: "medium", style: "Jazz", description: "Four dominants falling in fifths. Each one points at the next, so it never stops moving." },
    { name: "Ragtime Circle", pattern: "I–II–ii–V", energy: "medium", style: "Jazz", description: "A major II borrowed for a beat, then the familiar ii–V brings it round." },
    { name: "Sixteen-Bar Shuffle", pattern: "I–I–I–I–IV–IV–I–I–V–IV–V–IV–V–IV–I–I", energy: "high", style: "Rock and Roll", description: "The twelve-bar blues with an extra line that rocks between V and IV before it lands." },
    { name: "Short Blues", pattern: "I–I–IV–IV–I–V–I–IV–I–V", energy: "high", style: "Blues", description: "A compact blues: two bars each of I and IV, then a quick back-and-forth turnaround." },
  ],
  romantic: [
    { name: "Circle Turnaround", pattern: "iii–VI–ii–V", energy: "low", style: "Jazz", description: "Down in fifths from iii, with the VI made major so it pulls into ii." },
    { name: "Major Six Turnaround", pattern: "I–IV–II–V", energy: "medium", style: "Jazz", description: "The II is major here, a secondary dominant that leans hard into V." },
    { name: "Tritone Turnaround", pattern: "vi–II–bvi–bII–I", energy: "low", style: "Jazz", description: "Two ii–V pairs, the second a half step down, so the bass slides chromatically home." },
    { name: "Diminished Climb", pattern: "I–#i°–ii–#ii°–iii–VI", energy: "low", style: "Jazz", description: "Every chord a half step above the last, with diminished chords filling the gaps." },
    { name: "Ladder to the Two", pattern: "I–#i°–ii–V", energy: "low", style: "Jazz", description: "A diminished chord bridges I and ii, so the bass climbs by half steps into the turnaround." },
    { name: "Coltrane Cycle", pattern: "I–bIII–bVI–VII–III–V–I", energy: "medium", style: "Jazz", description: "Jumps between three keys a major third apart before coming home. Sounds like a door opening on another door." },
  ],
  warm: [
    { name: "Sunday Loop", pattern: "I–iii–IV", energy: "low", style: "Soul", description: "The iii shares two notes with I, so the move to IV feels like settling into a chair." },
    { name: "Soft Landing", pattern: "vi–IV–I", energy: "low", style: "Pop", description: "From the vi, down through IV, home. A gentle three-chord exhale." },
    { name: "Evening Step", pattern: "I–ii–IV", energy: "low", style: "Acoustic", description: "Steps up to ii and on to IV with nothing urgent about it." },
    { name: "Cadence and Breath", pattern: "ii–I–V–I", energy: "low", style: "Classical", description: "A dressed-up cadence: the ii hands over to a passing I before the V settles it." },
  ],
  peaceful: [
    { name: "Dorian Two-Chord", pattern: "i–IV", energy: "low", style: "Modal Jazz", description: "A minor chord and the bright major IV of the Dorian mode. One vamp can carry a whole solo." },
    { name: "Phrygian Major Vamp", pattern: "I–bII", energy: "low", style: "Flamenco / Latin", description: "A major tonic with a half step above it. Exotic, warm and suspended." },
    { name: "Half-Step Minor Vamp", pattern: "i–bii", energy: "low", style: "Modal Jazz", description: "Two minor chords a half step apart. Cool, floating and never resolving." },
  ],
  dreamy: [
    { name: "Major to Mediant", pattern: "I–bIII", energy: "low", style: "Indie Rock", description: "The flat three swings in like a cloud over the sun, then clears." },
    { name: "Floating Three", pattern: "I–vi–iii–V", energy: "low", style: "Dream Pop", description: "Down a third, down again, then up to V. Drifting rather than driving." },
    { name: "Chromatic Daydream", pattern: "I–bIII–bVI–bII", energy: "low", style: "Jazz", description: "Every chord a major third or tritone from the last. Lush and weightless." },
  ],
  nostalgic: [
    { name: "Sixties Swing", pattern: "I–IV–iv", energy: "low", style: "Pop", description: "IV turns minor under a held note. The oldest tear-jerker in the book." },
    { name: "Minor Four Return", pattern: "iv–I", energy: "low", style: "Pop", description: "The borrowed minor iv falling home. A plagal cadence with a lump in its throat." },
    { name: "Five-to-Six Turn", pattern: "IV–V–vi", energy: "medium", style: "Pop", description: "Builds toward home and swerves into the vi instead. Bittersweet." },
    { name: "Deceptive Cadence", pattern: "V–vi", energy: "low", style: "Classical", description: "The V promises home and lands on the vi instead. The ear's favourite letdown." },
    { name: "Plagal Cadence", pattern: "IV–I", energy: "low", style: "Gospel", description: "The amen at the end of a hymn: IV settling home without any tension." },
    { name: "Half Cadence", pattern: "IV–V", energy: "medium", style: "Classical", description: "A phrase that stops on V and waits. The comma of harmony." },
    { name: "Rhythm Changes A", pattern: "I–vi–ii–V–I–vi–ii–V–I–I–IV–iv–I–V–I", energy: "medium", style: "Jazz", description: "The turnaround twice, a trip to IV and its minor, then home. The frame of a hundred bebop tunes." },
    { name: "Ten-Chord Cascade", pattern: "I–IV–vii°–iii–vi–ii–V–I", energy: "medium", style: "Jazz", description: "Every chord in the key falling in fifths, from home back home. A full lap of the circle." },
  ],
  longing: [
    { name: "Two-Chord Ache", pattern: "vi–IV", energy: "low", style: "Indie", description: "The vi and IV rocking back and forth, never resolving. All question, no answer." },
    { name: "Inverted Descent", pattern: "I–V–vi–I", energy: "low", style: "Singer-Songwriter", description: "With V over the seventh and I over the fifth, the bass walks straight down a scale." },
    { name: "Minor Two Lean", pattern: "ii–iii–V–vi", energy: "low", style: "Pop", description: "Climbs from ii all the way to vi without ever touching home." },
    { name: "Natural Minor Climb", pattern: "i–VI–VII", energy: "medium", style: "Rock", description: "Up from the minor tonic through VI and VII, ready to start the climb again." },
  ],
  melancholy: [
    { name: "Minor Vamp", pattern: "i–iv", energy: "low", style: "Folk", description: "The minor tonic and its minor four, back and forth. Sad without saying much." },
    { name: "Natural Minor Cadence", pattern: "i–iv–v", energy: "low", style: "Folk", description: "All three main chords of natural minor, the v left minor so nothing quite resolves." },
    { name: "Minor Ladder", pattern: "i–III–iv–v", energy: "low", style: "Folk", description: "Climbs through natural minor one chord at a time, never reaching a major V." },
    { name: "Minor Pendulum", pattern: "i–v–iv", energy: "low", style: "Indie", description: "Out to the minor v and back through iv. Soft, sighing and unresolved." },
    { name: "Turnaround Descent", pattern: "i–V–i–IV–VI–V", energy: "low", style: "Classical", description: "With inversions in the bass it walks straight down a scale, then lands on the dominant." },
    { name: "Mixed Mode Sway", pattern: "I–i", energy: "low", style: "Indie Rock", description: "Major to minor on the same root. The ground drops out from under the song." },
    { name: "Minor Five Turn", pattern: "I–v", energy: "low", style: "Indie Rock", description: "A major tonic and a minor v from Mixolydian. Wistful rather than resolved." },
  ],
  heartbroken: [
    { name: "Harmonic Cadence", pattern: "i–iv–V", energy: "medium", style: "Classical", description: "The minor key's three main chords with a major V from harmonic minor. A sob that resolves." },
    { name: "Minor Plagal Swell", pattern: "i–iv–III–VI", energy: "low", style: "Ballad", description: "Settles lower with each chord, the VI at the bottom like a long sigh." },
    { name: "Picardy Close", pattern: "i–iv–V–I", energy: "medium", style: "Classical", description: "A minor cadence that ends on a major I. Grief turning into something gentler." },
    { name: "Minor Blues Swing", pattern: "i–i–i–i–iv–iv–i–i–VI–V–i–V", energy: "medium", style: "Blues", description: "Twelve bars in minor, with VI stepping down to V for the turnaround." },
    { name: "Minor Turnaround", pattern: "iv–VII–III–VI–ii°–V–i", energy: "low", style: "Jazz", description: "The whole minor circle of fifths ending on a minor ii–V–i. Autumn in seven chords." },
  ],
  mysterious: [
    { name: "Phrygian Step", pattern: "i–bII–III", energy: "low", style: "Flamenco / Latin", description: "The half step above the tonic is the Phrygian sound. Spanish, ancient and a little ominous." },
    { name: "Dorian Rise", pattern: "i–III–IV", energy: "medium", style: "Rock", description: "The major IV gives away the Dorian mode: minor, but with a raised sixth glinting through." },
    { name: "Minor Seven Loop", pattern: "i–VII–v–VI", energy: "low", style: "Film Score", description: "Natural minor through a minor v. Never pulls hard toward anything." },
    { name: "Half-Step Turnaround", pattern: "I–II–ii–bII", energy: "low", style: "Jazz", description: "A tritone substitute takes the place of V, so the bass slides down by half steps home." },
    { name: "Chromatic Cadence", pattern: "I–bII–V–I", energy: "low", style: "Classical", description: "The Neapolitan flat two before the V. A dark, rich detour on the way home." },
    { name: "Minor Neapolitan", pattern: "i–bII–V–i", energy: "low", style: "Classical", description: "The flat two in a minor key, a half step above home, before the dominant brings it back." },
  ],
  sultry: [
    { name: "Minor-Major Jazz", pattern: "I–i–IV–VII–bvii–III–VI", energy: "low", style: "Jazz", description: "Major turns minor on the same root, then two ii–V pairs step down a whole tone each." },
    { name: "Soul Descent", pattern: "IV–III–vi–v–I", energy: "low", style: "Soul", description: "Major III pulls into vi, then a minor v leads to I like a ii–V into the next key." },
    { name: "Soul Minor Turn", pattern: "vii°–III–vi", energy: "low", style: "R&B", description: "A minor ii–V–i aimed at the vi. Silky, with a hint of heartbreak." },
    { name: "Jazz Blues", pattern: "I–IV–I–I–IV–#iv°–I–VI–ii–V–I–V", energy: "medium", style: "Jazz Blues", description: "Twelve bars with a passing diminished chord and a ii–V turnaround in place of the plain V–IV." },
    { name: "Bird Blues", pattern: "I–vii°–III–vi–II–v–I–IV–iv–bVII–iii–VI–biii–bVI–ii–V–I–VI–ii–V", energy: "medium", style: "Bebop", description: "A blues rebuilt from ii–V pairs stepping down every bar. Dense, fast and full of motion." },
    { name: "Swing Blues", pattern: "I–IV–I–v–I–IV–#iv°–I–iii–VI–ii–V–I–VI–ii–V", energy: "medium", style: "Swing / Jazz", description: "A jazz twelve-bar with a quick ii–V into IV and a passing diminished chord before the turnaround." },
  ],
  tense: [
    { name: "Minor Five Dark", pattern: "i–VI–V", energy: "medium", style: "Metal", description: "The VI falls a half step onto the major V. Tension you can feel in your chest." },
    { name: "Minor Rise to Five", pattern: "i–III–VI–V", energy: "medium", style: "Film Score", description: "Climbs through natural minor and lands on a major V that won't let go." },
    { name: "Minor Dominant Vamp", pattern: "i–V", energy: "medium", style: "Flamenco / Latin", description: "Minor home and major dominant, back and forth, with the raised note pulling every time." },
    { name: "Baroque Ground", pattern: "i–V–i–VII–III–VII–i–V", energy: "medium", style: "Baroque", description: "A repeating bass pattern from old Iberian dances. Composers built hundreds of variations over it." },
    { name: "Minor Variation Ground", pattern: "III–VII–i–V–III–VII–i–V–i", energy: "medium", style: "Baroque", description: "The old ground started on III, swinging between relative major and minor before it closes." },
    { name: "Long Minor Walk", pattern: "i–V–VII–IV–VI–III–iv–V", energy: "medium", style: "Film Score", description: "Visits nearly every chord minor has to offer before landing on the dominant." },
    { name: "Ragtime Dominants", pattern: "V–bVII–ii–bVII–V–I", energy: "medium", style: "Ragtime", description: "Dominant and flat seven trade places around the ii before finally cadencing home." },
    { name: "Minor Six Cadence", pattern: "VI–V–i", energy: "medium", style: "Classical", description: "Down a half step from VI to V, then home to minor. The phrase that ends a tragedy." },
    { name: "Minor Plagal Half", pattern: "iv–V", energy: "medium", style: "Classical", description: "The minor iv rises to V and stops, a phrase left hanging on the dominant." },
  ],
  restless: [
    { name: "Natural Minor Rock", pattern: "i–VII", energy: "medium", style: "Rock", description: "A minor chord and the whole step below it. Endless forward motion." },
    { name: "Minor Seven Loop Back", pattern: "i–VII–iv", energy: "medium", style: "Rock", description: "Down a step, then back to the minor iv. Brooding and circular." },
    { name: "Dorian Swing", pattern: "i–VII–IV", energy: "medium", style: "Rock", description: "Minor tonic with a bright major IV at the end. Dorian swagger." },
    { name: "Minor Three-Step", pattern: "i–iv–VII", energy: "medium", style: "Rock", description: "Climbs to VII and drops back to start. A riff in three chords." },
  ],
  dark: [
    { name: "Mixolydian Minor Five", pattern: "I–v–IV", energy: "medium", style: "Psychedelic Rock", description: "The minor v gives a major key a shadow. Sixties psych in three chords." },
  ],
  rebellious: [
    { name: "Mixolydian Rock Loop", pattern: "I–v–bVII–IV", energy: "high", style: "Rock", description: "A minor v and the flat seven: every chord from the Mixolydian mode, all attitude." },
    { name: "Minor Two Rock", pattern: "I–v–ii", energy: "medium", style: "Rock", description: "A minor v and the ii, so the major key sounds tougher than it is." },
    { name: "Power Flat Three", pattern: "I–bIII–IV", energy: "high", style: "Hard Rock", description: "Three chords stomping up in minor thirds and steps. Pure riff rock." },
    { name: "Flat Seven Vamp", pattern: "I–bVII", energy: "high", style: "Rock", description: "Major home and the whole step below. Two chords, all swagger." },
  ],
  groovy: [
    { name: "Major Three Groove", pattern: "I–III–IV", energy: "medium", style: "Funk", description: "The major III pushes into IV. A funky little lift in three chords." },
  ],
  bluesy: [
    { name: "Long Twelve", pattern: "I–I–I–I–IV–IV–I–I–V–IV–I–I", energy: "medium", style: "Blues", description: "The basic twelve-bar blues ending on home, with no turnaround to the V." },
    { name: "Slow Sixteen", pattern: "I–I–I–I–I–I–I–I–IV–IV–I–I–V–IV–I–I", energy: "medium", style: "Blues", description: "Eight bars on the tonic before the IV comes in. A slow blues with room to breathe." },
    { name: "Sixties Rock Minor Five", pattern: "I–IV–v–IV", energy: "medium", style: "Blues Rock", description: "The minor v takes the shine off the V. Garage-band blues." },
  ],
  sophisticated: [
    { name: "Two-Five", pattern: "ii–V", energy: "medium", style: "Jazz", description: "The jazz cadence without its landing. Tunes string these together to move from key to key." },
  ],
};
