"use client";

import ChordChart from "@/app/components/ChordChart";
import GuitarToolView from "@/app/components/guitar/GuitarToolView";

export default function ChordChartTool() {
  return (
    <GuitarToolView
      title='Chord Chart'
      tooltip='Every common way to play a chord on the guitar, from the open shape up the neck. Pick a root and a type, or type the chord.'
    >
      <div className='mx-auto w-full max-w-3xl'>
        <ChordChart />
      </div>
    </GuitarToolView>
  );
}
