// The drum machine's settings, pattern library and text form: everything a
// song page needs to read, write or show a song's drums without the synthesis
// and scheduler in DrumMachine.tsx, which only load where the drums play.

import { DEFAULT_ACCENT, accentNameFrom, isAccentName } from "./accents";

// ── Patterns ────────────────────────────────────────────────────────────────
// 16 steps of 16th notes. 1 = hit, 0 = rest.

interface Pattern {
  name: string;
  kick: number[];
  snare: number[];
  hihat: number[];
}

export const DRUM_PATTERNS: Pattern[] = [
  // ── Core indie / folk ──────────────────────────────────────────────────────
  {
    name: "Folk Stomp",
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
  },
  {
    name: "Indie Kick",
    kick:  [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  {
    name: "Half-time",
    kick:  [1,0,0,0, 0,0,0,0, 0,1,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
  },
  {
    name: "Stomp & Brush",
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0],
    snare: [0,0,1,0, 1,0,0,1, 0,0,1,0, 1,0,0,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  {
    name: "Shuffle",
    kick:  [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,1,0,0],
    snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,1],
    hihat: [1,0,1,0, 0,1,0,0, 1,0,1,0, 0,1,0,0],
  },
  // ── Grooves ───────────────────────────────────────────────────────────────
  {
    name: "4 on the Floor",
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [0,1,0,1, 0,1,0,1, 0,1,0,1, 0,1,0,1],
  },
  {
    name: "Swing Beat",
    // Kick 1+3, snare 2+4, hi-hat on swung 8ths (triplet feel: beat + skip + late)
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [1,0,0,1, 1,0,0,1, 1,0,0,1, 1,0,0,1],
  },
  {
    name: "Sexy Beat",
    // Kick 1 + 3 with a pickup on the "and" of 4 that leans into the next bar,
    // snare 2 + 4, straight 8th hats for the sultry R&B push-and-pull.
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
  },
  {
    name: "Boom-Chick",
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,1,0, 0,0,0,0, 1,0,1,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  // ── More roots & folk ─────────────────────────────────────────────────────
  //
  // Acoustic indie folk, in the same vein as Folk Stomp and Indie Kick: stomps
  // and claps, a light snare, and a couple of 6/8 and 3/4 feels that use 12 of
  // the 16 steps the way Waltz Feel does.
  {
    name: "Barn Stomp",
    // Folk Stomp with the second stomp answered on the "and" of 3 and a snare
    // pickup on the "a" of 4 — the same beat, but leaning forward.
    kick:  [1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
  },
  {
    name: "Campfire Clap",
    // Everyone joins in on 2 and 4. No hats, stomp pushing off the "and" of 2,
    // and the clap doubling on the "a" of 4 to hand the bar back.
    kick:  [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  {
    name: "Big Chorus",
    // The last-chorus lift: kick on all four, snare on the backbeat and its
    // "and", hats stuttering into the bar line.
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,1,0, 0,0,0,0, 1,0,1,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1],
  },
  {
    name: "Banjo Roll",
    // Rolling 16th hats under a kick that keeps moving — drive for a picked
    // banjo or a strummed 8th-note guitar part.
    kick:  [1,0,1,0, 0,0,1,0, 1,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
  },
  {
    name: "Train Beat",
    // Country/bluegrass chug: snare running 8ths and 16ths the whole bar with
    // the kick only marking 1 and 3.
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,1,0, 1,1,1,1, 0,0,1,0, 1,1,1,1],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  {
    name: "Brush Shuffle",
    // Triplet lean: hats on the beat and the "a", snare answering just ahead of
    // each backbeat. The porch version of Shuffle.
    kick:  [1,0,0,0, 0,0,0,1, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,1, 1,0,0,0, 0,0,0,1, 1,0,0,1],
    hihat: [1,0,0,1, 1,0,0,1, 1,0,0,1, 1,0,0,1],
  },
  {
    name: "Floor Tom",
    // No hats, no backbeat until 3 — the big open tom pulse a song builds on
    // before the kit comes in.
    kick:  [1,0,1,0, 0,0,1,0, 1,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  {
    name: "Porch Sway",
    // 6/8 across 12 of the 16 steps: kick on 1 and the last eighth so the bar
    // rocks back, snare on the 6/8 backbeat.
    kick:  [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,0,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 0,0,0,0],
  },
  {
    name: "Sea Shanty",
    // 6/8 stomp with no hats at all — two stomps and two claps a bar, the beat
    // a room full of people can keep without being taught it.
    kick:  [1,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,1,0, 0,0,0,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  {
    name: "Mountain Waltz",
    // 3/4 over 12 steps like Waltz Feel, but oom-pah-pah: kick on 1 and 3,
    // snare on 2, hats swung so the turn of the bar lilts.
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0],
    hihat: [1,0,0,1, 1,0,0,1, 1,0,0,1, 0,0,0,0],
  },
  {
    name: "Reggae One Drop",
    kick:  [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
  },
  {
    name: "Bossa Nova",
    kick:  [1,0,0,1, 0,0,1,0, 0,1,0,0, 1,0,0,0],
    snare: [0,0,1,0, 0,1,0,0, 0,0,1,0, 0,1,0,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  {
    name: "Slow Groove",
    kick:  [1,0,0,0, 0,0,0,1, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
  },
  {
    name: "March",
    kick:  [1,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    snare: [0,0,1,0, 0,0,1,0, 1,0,1,0, 0,0,1,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
  },
  {
    name: "Waltz Feel",
    // 3 beats mapped to 12 of 16 steps (last 4 silent, loop still 16)
    kick:  [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,1,0,0, 0,0,0,0],
    hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 0,0,0,0],
  },
  // ── Sparse / simple ───────────────────────────────────────────────────────
  {
    name: "Kick Only",
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  {
    name: "1 & 4",
    // Kick on beat 1, snare on beats 2, 3, 4
    kick:  [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  {
    name: "Pulse",
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  // ── Dance floor ───────────────────────────────────────────────────────────
  {
    name: "Disco Floor",
    // Four on the floor with driving 16th hats instead of offbeat 8ths —
    // busier and more forward than the plain "4 on the Floor" above.
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
  },
  {
    name: "Two-Step",
    // UK garage skip: kick pulled off the downbeat, snare with a 16th push on
    // the "a" of 2, offbeat hats closing with a stutter into the next bar.
    kick:  [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0],
    hihat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,1],
  },
  {
    name: "Stomp Clap",
    // Arena chant: stomp, stomp, clap, rest. No hats — the space is the hook.
    kick:  [1,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  // ── Hip-hop, funk & R&B ───────────────────────────────────────────────────
  {
    name: "Boom Bap",
    // Kick on 1 with the classic "and of 2" / "and of 3" answer, hard backbeat.
    kick:  [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
  },
  {
    name: "Funk Break",
    // Breakbeat syncopation — kick on the "a" of 1, snare answering off the
    // grid, hats stuttering into 2 and 4.
    kick:  [1,0,0,1, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,1,0],
    hihat: [1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,1],
  },
  {
    name: "Second Line",
    // New Orleans street beat: the shuffle-adjacent parade groove that funk
    // grew out of. Kick and snare trade syncopations all bar.
    kick:  [1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 0,0,1,0, 0,0,1,1, 0,0,0,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
  },
  // ── Latin & global ────────────────────────────────────────────────────────
  {
    name: "Tresillo Pop",
    // The 3+3+2 kick that runs under a huge slice of modern pop.
    kick:  [1,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
  },
  {
    name: "Dembow",
    // Reggaeton's engine: kick on 1 and 3, snare on the "a"/"and" pairs that
    // give it the boom-ch-boom-chick lurch.
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,1, 0,0,1,0, 0,0,0,1, 0,0,1,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
  },
  {
    name: "Afrobeats",
    // Kick pushing off the "and" of 2 and into the bar line, clap landing late
    // on 4, shaker-style 16th fills between.
    kick:  [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,1, 1,0,0,0],
    hihat: [1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,0],
  },
  {
    name: "Samba Step",
    // Surdo on the "a" of each half bar, tamborim-style snare cutting across
    // it, constant 16ths underneath.
    kick:  [1,0,0,1, 0,0,0,0, 1,0,0,1, 0,0,0,0],
    snare: [0,0,1,0, 0,0,1,0, 0,0,0,1, 0,0,1,0],
    hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
  },
  // ── Airy & emotional ──────────────────────────────────────────────────────
  {
    name: "Heartbeat",
    // Lub-dub twice a bar, nothing else. Pairs with the dance grooves as the
    // drop-out section.
    kick:  [1,0,1,0, 0,0,0,0, 1,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  {
    name: "Floating",
    // One kick a bar, hats breathing on the quarter and the "and" of 2 — open
    // enough to leave the melody all the room.
    kick:  [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hihat: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0],
  },
  {
    name: "Rainfall",
    // Scattered offbeat 16ths over a kick that lands late — unsettled, no
    // backbeat to lock onto.
    kick:  [1,0,0,0, 0,0,0,0, 0,0,0,1, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hihat: [0,0,1,0, 0,1,0,0, 0,0,1,0, 0,1,0,1],
  },
  {
    name: "6/8 Ballad",
    // Two dotted-quarter pulses across 12 of the 16 steps, like Waltz Feel —
    // the slow-dance feel.
    kick:  [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,0,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 0,0,0,0],
  },
  // ── Slow & sultry ─────────────────────────────────────────────────────────
  //
  // Slow-dance R&B for an acoustic track: soft snare and folk kick, mostly in
  // the 65–95 bpm range where a half-time backbeat still moves.
  {
    name: "Neo Soul",
    // Half-time — one backbeat on 3, so the bar breathes twice as slow as the
    // hats. Kick answers itself on the "a" of 1 and the "and" of 3.
    kick:  [1,0,0,1, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    hihat: [1,0,1,0, 1,1,1,0, 1,0,1,0, 1,1,1,0],
  },
  {
    name: "Slow Jam",
    // 90s quiet-storm backbeat: kick on 1 and the "and" of 2 and 3, with a
    // 16th pickup on the "a" of 4 that pulls the bar over.
    kick:  [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,1],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [1,0,1,0, 1,0,1,1, 1,0,1,0, 1,1,1,0],
  },
  {
    name: "Quiet Storm",
    // The sparest of the set. Kick on 1 and the "and" of 3, snare on 3 alone,
    // hats only on the quarters with a whisper on the "a" before 3 and 1.
    kick:  [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    hihat: [1,0,0,0, 1,0,0,1, 1,0,0,0, 1,0,0,1],
  },
  {
    name: "Body Roll",
    // Tresillo kick (1, "and" of 2, 4) under a straight backbeat, offbeat hats
    // on the "and" of every beat — the one that gets hips going at a crawl.
    kick:  [1,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,1],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,1, 1,0,0,0],
    hihat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
  },
  {
    name: "Silk Shuffle",
    // Swung 16ths: hats on the beat and the "a", so every pair leans late.
    // Kick lands on the "a" of 2 and the "and" of 3 and 4.
    kick:  [1,0,0,0, 0,0,0,1, 0,0,1,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [1,0,0,1, 1,0,0,1, 1,0,0,1, 1,0,1,1],
  },
  {
    name: "Steppers",
    // Grown-folks two-step: four on the floor slowed way down, snare answering
    // on the "and" of 3 as well as the backbeats. Danceable without rushing.
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,1],
    snare: [0,0,0,0, 1,0,0,0, 0,0,1,0, 1,0,0,0],
    hihat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,1,1,0],
  },
  {
    name: "Slow Wine",
    // Dancehall grind at half speed — kick on 1 and 3 with an "a" of 3 double,
    // snare hitting the syncopations, hats staying off the downbeat.
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0],
    snare: [0,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,1,0],
    hihat: [0,0,1,0, 1,0,1,0, 0,0,1,0, 1,0,1,0],
  },
  {
    name: "Velvet Rope",
    // Snaps and space: backbeat on 2 and 4, syncopated kick, no hats at all.
    // Turn the claps layer on and this is the whole groove.
    kick:  [1,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  },
  {
    name: "Late Night",
    // Drunk-feel lean: the snare sits on the "e" of 2 and 4 instead of the
    // beat, so the backbeat drags behind the hats all bar.
    kick:  [1,0,0,1, 0,0,0,0, 0,1,0,0, 0,0,1,0],
    snare: [0,0,0,0, 0,1,0,0, 0,0,0,0, 0,1,0,0],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,1, 1,0,1,0],
  },
  {
    name: "Last Dance",
    // Half-time close: one kick, one backbeat on 3, and a 16th snare and hat
    // flourish across beat 4 to turn the bar over.
    kick:  [1,0,0,0, 0,0,0,0, 0,0,0,1, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,1],
    hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,1,1,1],
  },
];

// ── Dropdown grouping ────────────────────────────────────────────────────────
//
// Presentation only — the scheduler still works off DRUM_PATTERNS order, and a
// pattern missing from every group still shows up under "More", so adding one
// can never make it vanish from the picker.

const PATTERN_GROUP_NAMES: { label: string; names: string[] }[] = [
  { label: "Backbeat & rock",     names: ["Half-time", "Slow Groove", "March", "Stomp Clap"] },
  { label: "Roots & folk",        names: [
    "Folk Stomp", "Indie Kick", "Barn Stomp", "Campfire Clap", "Big Chorus", "Banjo Roll",
    "Train Beat", "Brush Shuffle", "Stomp & Brush", "Boom-Chick", "Floor Tom",
    "Porch Sway", "Sea Shanty", "Mountain Waltz",
  ] },
  { label: "Dance floor",         names: ["4 on the Floor", "Disco Floor", "Two-Step"] },
  { label: "Hip-hop, funk & R&B", names: ["Sexy Beat", "Boom Bap", "Funk Break", "Second Line"] },
  { label: "Slow & sultry",       names: ["Neo Soul", "Slow Jam", "Quiet Storm", "Body Roll", "Silk Shuffle", "Steppers", "Slow Wine", "Velvet Rope", "Late Night", "Last Dance"] },
  { label: "Latin & global",      names: ["Tresillo Pop", "Dembow", "Afrobeats", "Samba Step", "Bossa Nova", "Reggae One Drop"] },
  { label: "Jazz & swing",        names: ["Shuffle", "Swing Beat"] },
  { label: "Airy & emotional",    names: ["Heartbeat", "Floating", "Rainfall", "6/8 Ballad", "Waltz Feel"] },
  { label: "Sparse",              names: ["Kick Only", "1 & 4", "Pulse"] },
];

export const PATTERN_GROUPS: { label: string; items: { name: string; index: number }[] }[] = (() => {
  const indexOf = new Map(DRUM_PATTERNS.map((p, i) => [p.name, i]));
  const grouped = PATTERN_GROUP_NAMES.map(({ label, names }) => ({
    label,
    items: names
      .filter((name) => indexOf.has(name))
      .map((name) => ({ name, index: indexOf.get(name)! })),
  })).filter((g) => g.items.length > 0);

  const placed = new Set(grouped.flatMap((g) => g.items.map((i) => i.name)));
  const rest = DRUM_PATTERNS.map((p, i) => ({ name: p.name, index: i })).filter((p) => !placed.has(p.name));
  return rest.length ? [...grouped, { label: "More", items: rest }] : grouped;
})();

// ── The grid ─────────────────────────────────────────────────────────────────
//
// A pattern from the library is stored as its name. A pattern somebody edited
// is stored as its steps, because there is no name to look it up by — that is
// the whole difference between picking a beat and writing one.

export const STEPS_PER_BAR = 16;

/**
 * The tracks a beat is written on, in the order they stack on screen. The
 * first four are the original kit; the last four were added with the drum
 * editor and read as silence in any song written before them.
 */
export const GRID_LANES = ["kick", "snare", "clap", "hihat", "ohat", "rim", "tom", "shaker"] as const;
export type GridLane = (typeof GRID_LANES)[number];

export const LANE_LABELS: Record<GridLane, string> = {
  kick: "Kick",
  snare: "Snare",
  clap: "Clap",
  hihat: "Closed hat",
  ohat: "Open hat",
  rim: "Rim",
  tom: "Tom",
  shaker: "Shaker",
};

/** A step's value: 0 is silent, 1 a hit, 2 a soft hit. */
export const CELL_OFF = 0;
export const CELL_HIT = 1;
export const CELL_SOFT = 2;
export const SOFT_GAIN = 0.45;

export type DrumGrid = Record<GridLane, number[]>;

/** The name a pattern takes once it has been edited away from the library. */
export const CUSTOM_PATTERN = "Custom";

export function emptyGrid(): DrumGrid {
  return Object.fromEntries(GRID_LANES.map((lane) => [lane, Array(STEPS_PER_BAR).fill(CELL_OFF)])) as DrumGrid;
}

/** Sixteen cells, however short, long or nonsensical the input was. */
function normalizeLane(raw: unknown): number[] {
  const lane = Array(STEPS_PER_BAR).fill(CELL_OFF);
  if (!Array.isArray(raw)) return lane;
  for (let i = 0; i < STEPS_PER_BAR; i++) {
    const v = raw[i];
    lane[i] = v === CELL_SOFT ? CELL_SOFT : v ? CELL_HIT : CELL_OFF;
  }
  return lane;
}

export function normalizeGrid(raw: unknown): DrumGrid | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const grid = emptyGrid();
  let any = false;
  for (const lane of GRID_LANES) {
    if (r[lane] !== undefined) any = true;
    grid[lane] = normalizeLane(r[lane]);
  }
  return any ? grid : null;
}

/**
 * A library pattern as an editable grid. The clap lane starts on beats 2 and 4,
 * which is where the claps layer has always put them, so opening a pattern in
 * the editor shows what it already sounds like rather than an empty lane.
 */
export function gridFromPattern(name: string): DrumGrid {
  const pat = DRUM_PATTERNS[patternIndex(name)];
  const grid = emptyGrid();
  grid.kick = [...pat.kick];
  grid.snare = [...pat.snare];
  grid.hihat = [...pat.hihat];
  grid.clap[4] = CELL_HIT;
  grid.clap[12] = CELL_HIT;
  return grid;
}

export function gridsEqual(a: DrumGrid, b: DrumGrid): boolean {
  return GRID_LANES.every((lane) => a[lane].every((v, i) => v === b[lane][i]));
}

/** The steps actually played: what was edited, or the pattern that was picked. */
export function effectiveGrid(s: DrumSettings): DrumGrid {
  return s.steps ?? gridFromPattern(s.pattern);
}

// ── Settings ─────────────────────────────────────────────────────────────────

export type KickStyle  = "folk" | "808";

/** What the drum machine remembers per song — stored on the sheet's metadata. */
export interface DrumSettings {
  /** Pattern name rather than index, so reordering DRUM_PATTERNS can't reassign it. */
  pattern: string;
  /**
   * The edited steps, or null to play the named pattern as the library has it.
   *
   * Both are kept: `pattern` stays the name the edit started from, so the
   * designer can say what was changed and offer to put it back, and a song
   * saved before the grid existed simply has null here and sounds the same.
   */
  steps: DrumGrid | null;
  kick: KickStyle;
  /** Which accent part the Shimmer layer plays; see ACCENT_VARIATIONS. */
  shimmer: string;
  volume: number;
  /**
   * How far each track is pushed off the beat, 0 to MAX_SWING. Off-beat
   * sixteenths only, the way the drum editor's Groove control writes it.
   */
  swing: number;
  /** Per-track level, 0 to 1. A track not in here plays at full level. */
  levels: Partial<Record<GridLane, number>>;
}

export const MAX_SWING = 0.667;

export const DEFAULT_DRUM_SETTINGS: DrumSettings = {
  pattern: DRUM_PATTERNS[0].name,
  steps: null,
  kick: "folk",
  shimmer: DEFAULT_ACCENT,
  volume: 0.8,
  swing: 0,
  levels: {},
};

function normalizeLevels(raw: unknown): Partial<Record<GridLane, number>> {
  if (!raw || typeof raw !== "object") return {};
  const out: Partial<Record<GridLane, number>> = {};
  for (const lane of GRID_LANES) {
    const v = (raw as Record<string, unknown>)[lane];
    if (typeof v === "number" && isFinite(v)) out[lane] = Math.min(1, Math.max(0, v));
  }
  return out;
}

/** The level a track plays at: its own, or full. */
export function laneLevel(s: DrumSettings, lane: GridLane): number {
  return s.levels[lane] ?? 1;
}

/**
 * Coerce whatever came back from the database into usable settings.
 *
 * A row saved while the snare had a choice of voice still carries `snare`
 * ("regular" or "brush"). It is not read: there is one snare now.
 */
export function normalizeDrumSettings(raw: unknown): DrumSettings {
  if (!raw || typeof raw !== "object") return DEFAULT_DRUM_SETTINGS;
  const r = raw as Record<string, unknown>;
  const known = DRUM_PATTERNS.some((p) => p.name === r.pattern);
  const volume = typeof r.volume === "number" && isFinite(r.volume) ? r.volume : DEFAULT_DRUM_SETTINGS.volume;
  return {
    pattern: known ? (r.pattern as string) : DEFAULT_DRUM_SETTINGS.pattern,
    steps:   normalizeGrid(r.steps),
    kick:    r.kick === "808" ? "808" : "folk",
    shimmer: isAccentName(r.shimmer) ? r.shimmer : DEFAULT_DRUM_SETTINGS.shimmer,
    volume:  Math.min(1, Math.max(0, volume)),
    swing:   typeof r.swing === "number" && isFinite(r.swing) ? Math.min(MAX_SWING, Math.max(0, r.swing)) : 0,
    levels:  normalizeLevels(r.levels),
  };
}

/** Index of a pattern by name; falls back to the first pattern. */
export function patternIndex(name: string): number {
  const i = DRUM_PATTERNS.findIndex((p) => p.name === name);
  return i === -1 ? 0 : i;
}

export function isDefaultDrumSettings(s: DrumSettings): boolean {
  return (
    s.pattern === DEFAULT_DRUM_SETTINGS.pattern &&
    s.steps === null &&
    s.kick === DEFAULT_DRUM_SETTINGS.kick &&
    s.shimmer === DEFAULT_DRUM_SETTINGS.shimmer &&
    s.volume === DEFAULT_DRUM_SETTINGS.volume &&
    s.swing === 0 &&
    GRID_LANES.every((lane) => laneLevel(s, lane) === 1)
  );
}

// ── Text form ────────────────────────────────────────────────────────────────
//
// The settings also live in the song text as a preamble line, alongside Key and
// Tempo, so they can be read and edited by hand:
//
//   Drums: Folk Stomp, folk kick, Tambourine, 80%
//
// No pattern or accent name contains a comma, so comma-separated fields parse
// cleanly. A song written while the snare had a choice of voice may also say
// "regular snare" or "brush snare"; that field is read and ignored.

const DRUMS_LINE_RE = /\bDrums:\s*([^\n|]*)/i;

/**
 * One lane as sixteen characters — `x` for a hit, `-` for a rest, written as
 * `k=x---x---x---x---`. Four of those are the whole beat, and they stay
 * readable and editable in the song text, which a JSON array would not be.
 */
const LANE_KEYS: Record<GridLane, string> = {
  kick: "k",
  snare: "s",
  clap: "c",
  hihat: "h",
  ohat: "o",
  rim: "r",
  tom: "t",
  shaker: "z",
};

/** `x` for a hit, `o` for a soft hit, `-` for a rest. */
function encodeLane(lane: number[]): string {
  return lane.map((v) => (v === CELL_SOFT ? "o" : v ? "x" : "-")).join("");
}

function decodeLane(text: string): number[] {
  const lane = Array(STEPS_PER_BAR).fill(CELL_OFF);
  for (let i = 0; i < Math.min(STEPS_PER_BAR, text.length); i++) {
    const c = text[i];
    lane[i] = c === "x" || c === "X" || c === "1" ? CELL_HIT : c === "o" || c === "O" || c === "2" ? CELL_SOFT : CELL_OFF;
  }
  return lane;
}

const LANE_FIELD_RE = /^([kschortz])\s*=\s*([-xXoO012 ]{1,16})$/i;

/** The `Drums: …` line as written into the song text. */
export function formatDrumSettings(s: DrumSettings): string {
  const parts = [s.pattern, `${s.kick} kick`];
  // Only worth naming when it isn't the shimmer the layer has always played.
  if (s.shimmer !== DEFAULT_DRUM_SETTINGS.shimmer) parts.push(s.shimmer);
  parts.push(`${Math.round(s.volume * 100)}%`);
  // An edited beat writes its steps out; a library pattern is fully described
  // by its name, and spelling its steps out would just be noise that goes stale
  // the moment the library pattern is revised.
  if (s.steps) {
    for (const lane of GRID_LANES) parts.push(`${LANE_KEYS[lane]}=${encodeLane(s.steps[lane])}`);
  }
  return `Drums: ${parts.join(", ")}`;
}

/**
 * Reads a `Drums: …` line, in whatever order the fields were typed. Returns
 * null when the line isn't there at all — which is different from a line that's
 * present but garbled, where the defaults stand in for the unreadable parts.
 */
export function parseDrumSettingsLine(line: string): DrumSettings | null {
  const m = line.match(DRUMS_LINE_RE);
  if (!m) return null;

  const fields = m[1].split(",").map((f) => f.trim()).filter(Boolean);
  const settings = { ...DEFAULT_DRUM_SETTINGS };

  for (const field of fields) {
    const lower = field.toLowerCase();
    const pattern = DRUM_PATTERNS.find((p) => p.name.toLowerCase() === lower);
    const accent = accentNameFrom(field);
    const lane = field.match(LANE_FIELD_RE);
    if (lane) {
      // A lane field means the beat was written rather than picked, so the
      // grid is built up field by field from whichever lanes are present.
      const key = lane[1].toLowerCase();
      const laneName = GRID_LANES.find((n) => LANE_KEYS[n] === key)!;
      settings.steps = { ...(settings.steps ?? emptyGrid()), [laneName]: decodeLane(lane[2].replace(/\s/g, "")) };
    } else if (lower === CUSTOM_PATTERN.toLowerCase()) {
      settings.pattern = CUSTOM_PATTERN;
    } else if (pattern) {
      settings.pattern = pattern.name;
    } else if (accent) {
      settings.shimmer = accent;
    } else if (/\bfolk\b/.test(lower) && /kick/.test(lower)) {
      settings.kick = "folk";
    } else if (/\b808\b/.test(lower)) {
      settings.kick = "808";
    } else if (/\b(brush(ed)?|regular|snare)\b/.test(lower)) {
      // The snare's voice, from when it had a choice of one. There is only
      // the one snare now, so the field is accepted and does nothing.
    } else {
      const pct = lower.match(/^(\d{1,3})\s*%$/);
      if (pct) settings.volume = Math.min(1, Math.max(0, parseInt(pct[1], 10) / 100));
    }
  }

  return settings;
}

/** Strips the `Drums: …` line's text so it never shows up as a performance note. */
export function stripDrumSettings(line: string): string {
  return line.replace(DRUMS_LINE_RE, "").trim();
}

export function hasDrumSettingsLine(line: string): boolean {
  return DRUMS_LINE_RE.test(line);
}
