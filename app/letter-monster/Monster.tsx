// The Letter Monster: a round green blob with one big eye, two horns and a
// wide mouth that the right letter goes into. `mood` swaps the mouth: a grin
// while waiting, wide open and chomping on a right answer, a wobbly frown on
// a miss. Colors come from the game's own palette (space-math.module.css).

export type MonsterMood = "waiting" | "yum" | "oops";

export default function Monster({ size = 96, mood = "waiting", className = "" }: { size?: number; mood?: MonsterMood; className?: string }) {
  const body = "var(--ds-color-track-5)";
  const shade = "color-mix(in oklab, var(--ds-color-track-5) 70%, black)";
  const ink = "oklch(0.2 0.02 260)";
  return (
    <svg width={size} height={size} viewBox='0 0 100 100' className={className} aria-hidden='true'>
      {/* horns */}
      <path d='M27 24 L20 4 L37 18 Z' fill='var(--ds-color-track-2)' stroke={ink} strokeWidth='3' strokeLinejoin='round' />
      <path d='M73 24 L80 4 L63 18 Z' fill='var(--ds-color-track-2)' stroke={ink} strokeWidth='3' strokeLinejoin='round' />
      {/* feet */}
      <ellipse cx='32' cy='92' rx='11' ry='6' fill={shade} stroke={ink} strokeWidth='3' />
      <ellipse cx='68' cy='92' rx='11' ry='6' fill={shade} stroke={ink} strokeWidth='3' />
      {/* body */}
      <path d='M50 12 C80 12 92 34 92 58 C92 80 74 92 50 92 C26 92 8 80 8 58 C8 34 20 12 50 12 Z' fill={body} stroke={ink} strokeWidth='3.5' />
      {/* belly spots */}
      <circle cx='24' cy='66' r='4' fill={shade} />
      <circle cx='78' cy='70' r='3' fill={shade} />
      {/* eye */}
      <circle cx='50' cy='38' r='16' fill='white' stroke={ink} strokeWidth='3' />
      {mood === "oops" ? (
        <path d='M42 38 Q50 32 58 38' fill='none' stroke={ink} strokeWidth='4' strokeLinecap='round' />
      ) : (
        <>
          <circle cx={mood === "yum" ? 50 : 53} cy={mood === "yum" ? 36 : 40} r='7' fill={ink} />
          <circle cx={mood === "yum" ? 52 : 55} cy={mood === "yum" ? 33 : 37} r='2.5' fill='white' />
        </>
      )}
      {/* mouth */}
      {mood === "yum" ? (
        <>
          <ellipse cx='50' cy='70' rx='22' ry='14' fill={ink} />
          <ellipse cx='50' cy='76' rx='11' ry='6' fill='var(--ds-color-track-3)' />
          <path d='M36 59 L40 66 L44 59 Z M56 59 L60 66 L64 59 Z' fill='white' />
        </>
      ) : mood === "oops" ? (
        <path d='M34 76 Q42 68 50 74 Q58 80 66 72' fill='none' stroke={ink} strokeWidth='4' strokeLinecap='round' />
      ) : (
        <>
          <path d='M28 62 Q50 84 72 62 Z' fill={ink} stroke={ink} strokeWidth='3' strokeLinejoin='round' />
          <path d='M38 63 L42 70 L46 64 Z M54 64 L58 70 L62 63 Z' fill='white' />
        </>
      )}
    </svg>
  );
}
