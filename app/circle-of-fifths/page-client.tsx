"use client";

import { flatToSharp, sharpToFlat } from "@/app/lib/chordShapes";
import { updateGuitarSettings, useGuitarSettings } from "@/app/lib/guitarSettings";
import CircleOfFifths from "@/app/components/CircleOfFifths";
import GuitarToolView from "@/app/components/guitar/GuitarToolView";
import KeyChords from "./KeyChords";

export default function CircleOfFifthsTool() {
  const { rootNote, chordType, useFlats, tuning } = useGuitarSettings();

  // A key clicked on the wheel comes back spelled however the wheel spells it,
  // so re-spell it the way the settings are showing notes.
  const handleSelect = (note: string) => {
    const asSharp = flatToSharp[note] ?? note;
    updateGuitarSettings({ rootNote: useFlats ? sharpToFlat[asSharp] ?? asSharp : asSharp });
  };

  return (
    <GuitarToolView
      title="Circle of Fifths"
      tooltip="Keys close together on the wheel share the most notes and sound natural played in sequence. Your Root Note is marked wherever it appears, and clicking any key makes it the new root for every tool."
    >
      {/* On a touch screen the key's chords sit beside the wheel (below it
          in portrait) instead of in a hover preview a finger cannot use. */}
      <div className="pointer-coarse:lg:grid pointer-coarse:lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] pointer-coarse:lg:items-center pointer-coarse:lg:gap-6">
        <div className="mx-auto w-full max-w-[640px]">
          <CircleOfFifths activeNote={rootNote} onSelectNote={handleSelect} tuning={tuning} />
        </div>
        <div className="hidden pointer-coarse:block">
          <KeyChords rootNote={rootNote} chordType={chordType} useFlats={useFlats} tuning={tuning} />
        </div>
      </div>
    </GuitarToolView>
  );
}
