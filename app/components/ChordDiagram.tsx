"use client";

import { sharpNotes, flatNotes, type ChordShape } from "../lib/chordShapes";
import { useFavoriteChords, type FavoriteChord } from "../lib/FavoriteChordsContext";
import { STANDARD_TUNING, type GuitarTuning } from "../lib/tunings";
import { strum } from "@/app/lib/strum";

interface ChordDiagramProps {
  shape: ChordShape;
  label?: string;
  useFlats?: boolean;
  dotColor?: string;
  /** What the strings are tuned to, which decides the note each dot is named. */
  tuning?: GuitarTuning;
  /**
   * When given, tapping the diagram plays the chord, and favoriting moves to
   * the heart beside its name.
   */
  onPlay?: () => void;
  /**
   * Keep the diagram at its compact native size at every screen width. Off by
   * default: the diagram grows on wider screens so it doesn't sit tiny in a
   * wide layout. Callers that size around the native box (zoom-to-fit, print)
   * turn it on.
   */
  fixedSize?: boolean;
  /**
   * Size the diagram to the width of its container (the nearest element with
   * `container-type: inline-size`) instead of to the screen, so it always
   * fits whole in a card, from 1px up to 1.75px a unit.
   */
  fit?: boolean;
}

/** Native geometry is in diagram units; one unit is 1px on phones, more on wider screens. */
const u = (n: number) => `calc(var(--cd-u) * ${n})`;
/** Text never drops below 12px, however small the unit. */
const uText = (n: number) => `max(12px, ${u(n)})`;

const STRING_ORDINALS = ["6th", "5th", "4th", "3rd", "2nd", "1st"];

/** "low E (6th string)" through "high e (1st string)", for whatever the strings are tuned to. */
const nameStrings = (notes: string[]) =>
  notes.map((note, i) => {
    if (i === 0) return `low ${note} (6th string)`;
    if (i === notes.length - 1) return `high ${note.toLowerCase()} (1st string)`;
    return `${note} (${STRING_ORDINALS[i]} string)`;
  });

export default function ChordDiagram({
  shape,
  label,
  useFlats = false,
  dotColor = "var(--ds-color-primary-solid)",
  tuning = STANDARD_TUNING,
  onPlay,
  fixedSize = false,
  fit = false,
}: ChordDiagramProps) {
  const { toggle, isFavorite } = useFavoriteChords();
  const noteNames = useFlats ? flatNotes : sharpNotes;
  const stringNames = nameStrings(tuning.notes);
  const getNoteAtFret = (openNote: string, fret: number) => {
    const idx = sharpNotes.indexOf(openNote);
    return noteNames[(idx + fret) % 12];
  };

  const id = `${label || "chord"}-${shape.frets.join(",")}`;
  const favorited = isFavorite(id);

  const handleClick = () => {
    const chord: FavoriteChord = { id, label: label || "Chord", shape, tuningId: tuning.id };
    toggle(chord);
  };

  // Where the diagram plays (onPlay), a dot sounds its own note and the rest of
  // the diagram strums the chord.
  const playNote = (string: number, fret: number) =>
    onPlay
      ? (e: React.MouseEvent) => {
          e.stopPropagation();
          strum([tuning.midi[string] + fret]);
        }
      : undefined;

  const playedFrets = shape.frets.filter((f) => f > 0);
  const minFret = playedFrets.length > 0 ? Math.min(...playedFrets) : 1;
  const maxFret = playedFrets.length > 0 ? Math.max(...playedFrets) : 1;
  const startFret = minFret > 2 || maxFret > 5 ? minFret : 1;
  const displayFrets = 5;
  const stringSpacing = 22;
  const fretSpacing = 24;
  const diagramWidth = stringSpacing * 5 + 20;
  const diagramHeight = fretSpacing * displayFrets + 40;

  const diagramTitle = label
    ? `Click to ${favorited ? "remove" : "add"} "${label}" ${favorited ? "from" : "to"} your progression`
    : "Click to add this chord to your progression";

  return (
    <div
      data-track='chord-diagram.fr'
      className={`flex flex-col items-center cursor-pointer group ${fit ? "[--cd-u:clamp(1px,calc(100cqw/160),1.75px)]" : fixedSize ? "[--cd-u:1px]" : "[--cd-u:1px] md:[--cd-u:1.25px] xl:[--cd-u:1.5px]"}${onPlay ? " select-none transition-transform active:scale-[0.97] motion-reduce:transition-none" : ""}`}
      onClick={onPlay ?? handleClick}
      title={onPlay ? `Tap to hear ${label ?? "this chord"}` : diagramTitle}
      role={onPlay ? "button" : undefined}
      aria-label={onPlay ? `Play ${label ?? "chord"}` : undefined}
      tabIndex={onPlay ? 0 : undefined}
      onKeyDown={
        onPlay
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onPlay();
              }
            }
          : undefined
      }
    >
      {label && (
        <h6 className="text-center mb-1 font-semibold text-sm flex items-center gap-1" style={{ color: "var(--chord-ink)" }}>
          {label}{" "}
          {onPlay ? (
            <button
              data-track='chord-diagram.toggle-favorite'
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleClick();
              }}
              onKeyDown={(e) => e.stopPropagation()}
              aria-label={favorited ? `Remove ${label} from favorites` : `Add ${label} to favorites`}
              aria-pressed={favorited}
              title={diagramTitle}
              className={`-my-2 flex h-8 w-8 pointer-coarse:-my-3 pointer-coarse:h-10 pointer-coarse:w-10 items-center justify-center rounded-full text-sm ${favorited ? "text-primary-text" : "text-ink-muted/60 hover:text-primary-text/70"}`}
            >
              ♥
            </button>
          ) : (
            <span
              className={`text-12 ${favorited ? "text-primary-text" : "text-transparent group-hover:text-primary-text/50"}`}
            >
              ♥
            </span>
          )}
        </h6>
      )}
      <div className="relative" style={{ width: u(diagramWidth), height: u(diagramHeight) }}>
        {favorited && <div className="absolute -top-1 -right-1 z-10 h-4 w-4 text-12 text-primary-text">♥</div>}
        <div className="relative" style={{ height: u(16), marginBottom: u(2) }}>
          {shape.frets.map((fret, i) => (
            <span
              key={i}
              className="absolute text-center text-xs font-medium"
              title={fret === -1 ? `Don't play the ${stringNames[i]} — mute this string` : undefined}
              style={{ left: u(i * stringSpacing + 10), fontSize: uText(12), transform: "translateX(-50%)", color: fret === -1 ? "var(--chord-ink)" : "transparent" }}>
              {fret === -1 ? "✕" : ""}
            </span>
          ))}
        </div>
        {startFret > 1 && (
          <span
            className="absolute text-xs font-medium"
            title={`This chord shape starts at fret ${startFret} — slide your fretting hand up the neck to this position`}
            style={{ left: u(diagramWidth + 2), top: u(24), fontSize: uText(12), color: "var(--ds-color-text-muted)" }}
          >
            {startFret}fr
          </span>
        )}
        {[0, 1, 2, 3, 4, 5].map((si) => (
          <div key={si} className="absolute" style={{ left: u(si * stringSpacing + 10), top: u(20), width: "1px", height: u(fretSpacing * displayFrets), zIndex: 1, backgroundColor: "color-mix(in srgb, var(--chord-ink) 40%, transparent)" }} />
        ))}
        {Array.from({ length: displayFrets + 1 }, (_, i) => i).map((f) => (
          <div key={f} className="absolute"
            style={{ left: u(6), top: u(20 + f * fretSpacing), width: u(stringSpacing * 5 + 8), height: f === 0 && startFret <= 1 ? "3px" : "1px", zIndex: 1, backgroundColor: f === 0 && startFret <= 1 ? "var(--chord-ink)" : "color-mix(in srgb, var(--chord-ink) 40%, transparent)" }} />
        ))}
        {shape.frets.map((fretNum, si) => {
          if (fretNum === -1) return null;
          const note = getNoteAtFret(tuning.notes[si], fretNum);
          const dotSize = 20;
          if (fretNum === 0) {
            return (
              <div
                data-track='chord-diagram.play'
                key={si}
                className="absolute rounded-full flex items-center justify-center font-bold"
                onClick={playNote(si, fretNum)}
                title={`Play the ${stringNames[si]} open (no frets pressed) — sounds the note ${note}`}
                style={{ left: u(si * stringSpacing + 10 - dotSize / 2), top: u(20 - dotSize - 1), width: u(dotSize), height: u(dotSize), fontSize: uText(10), zIndex: 2, backgroundColor: dotColor, color: "var(--ds-color-text-on-primary)" }}
              >
                {note}
              </div>
            );
          }
          const displayPos = fretNum - startFret;
          return (
            <div
              data-track='chord-diagram.press'
              key={si}
              className="absolute rounded-full flex items-center justify-center font-bold"
              onClick={playNote(si, fretNum)}
              title={`Press the ${stringNames[si]} at fret ${fretNum} — plays the note ${note}`}
              style={{ left: u(si * stringSpacing + 10 - dotSize / 2), top: u(20 + displayPos * fretSpacing + fretSpacing / 2 - dotSize / 2), width: u(dotSize), height: u(dotSize), fontSize: uText(10), zIndex: 2, backgroundColor: dotColor, color: "var(--ds-color-text-on-primary)" }}
            >
              {note}
            </div>
          );
        })}
      </div>
    </div>
  );
}
