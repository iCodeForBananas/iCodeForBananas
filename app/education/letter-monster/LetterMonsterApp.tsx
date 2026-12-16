"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronRight, Sparkles, BarChart3, Volume2 } from "lucide-react";
import Monster from "./Monster";
import { Button } from "@/app/education/space-math/Button";
import {
  AnswerFeedback,
  CONFETTI,
  CONFETTI_COLORS,
  OPTION_COLORS,
  SESSION_GOAL,
  SessionProgressBar,
  SpaceBackground,
  StarBank,
  newSessionId,
  playSound,
} from "@/app/education/space-math/GameChrome";
import ProgressScreen from "@/app/education/space-math/ProgressScreen";
import styles from "@/app/education/space-math/space-math.module.css";
import { loadProgress, recordAnswer, saveProgress } from "@/app/education/space-math/lib/progressStore";
import {
  type TopicRecord,
  DEFAULT_RECORD,
  advanceRecord,
  nextMomentum,
  normalizeRecords,
  selectFromLadder,
  tickTopics,
} from "@/app/education/space-math/lib/spaceMathSchedule";
import { SPELLING_SKILLS, type SpellingSkill } from "./lib/spellingSkills";
import { type SpellingProblem, buildSpellingProblem } from "./lib/spellingGenerator";
import { SPELLING_CATALOG, SPELLING_PROGRESS_KEY, SPELLING_SAVE_KEY } from "./lib/spellingProgress";

// Letter Monster: Space Math's game with words. The same scheduler picks the
// skill (spaced repetition over a ladder that runs from two-letter words to
// grade 3, with in-round momentum deciding how far up the ladder a question
// may reach), and the same on-device store records each answer for the
// Progress screen and /learning-progress. Only the questions differ: a word
// is read aloud and shown with a letter missing, and the learner picks the
// letter from four.

function recordQuestionProgress(skillKey: string, correct: boolean, records: Record<string, TopicRecord>, sessionId: string) {
  const mastered = records[skillKey]?.learned ?? false;
  saveProgress(
    recordAnswer(loadProgress(SPELLING_PROGRESS_KEY), { skillId: skillKey, sessionId, correct, mastered }, new Date(), SPELLING_CATALOG),
    SPELLING_PROGRESS_KEY,
  );
}

/** Read the word out, so the learner knows which word they are spelling. */
function speak(word: string) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(word);
    u.lang = "en-US";
    u.rate = 0.8;
    synth.speak(u);
  } catch {
    // No speech on this device: the word still shows, minus one letter.
  }
}

function readSave() {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem(SPELLING_SAVE_KEY) ?? "null");
  } catch {
    return null;
  }
}

/** Letter tiles for the word, sized so the longest grade 3 words still fit on a phone. */
function WordTiles({ problem, revealed, correct }: { problem: SpellingProblem; revealed: string | null; correct: boolean | null }) {
  const n = problem.word.length;
  const size =
    n <= 3
      ? "w-16 h-20 sm:w-24 sm:h-28 text-5xl sm:text-7xl"
      : n <= 5
        ? "w-12 h-16 sm:w-20 sm:h-24 text-4xl sm:text-6xl"
        : n <= 7
          ? "w-9 h-12 sm:w-16 sm:h-20 text-2xl sm:text-5xl"
          : "w-7 h-10 sm:w-12 sm:h-16 text-xl sm:text-4xl";
  return (
    <div className='flex justify-center gap-1 sm:gap-2' aria-label={`The word, with a letter missing`}>
      {[...problem.word].map((ch, i) => {
        const blank = i >= problem.start && i < problem.start + problem.length;
        const shown = blank ? (revealed ?? "") : ch;
        const tone = !blank
          ? "bg-surface-base border-line-strong text-ink-primary"
          : revealed === null
            ? "bg-surface-sunken border-primary-solid border-dashed text-primary-text"
            : correct
              ? "bg-success border-success text-ink-on-primary"
              : `bg-danger border-danger text-ink-on-primary ${styles.shake}`;
        return (
          <span key={i} className={`${size} ${tone} flex items-center justify-center rounded-md border-2 font-black lowercase`}>
            {shown || (revealed === null ? "?" : "")}
          </span>
        );
      })}
    </div>
  );
}

export default function LetterMonsterApp() {
  const [records, setRecords] = useState<Record<string, TopicRecord>>(() =>
    normalizeRecords(readSave()?.topicRecords, SPELLING_SKILLS),
  );
  const [skill, setSkill] = useState<SpellingSkill | null>(null);
  const [lastSkillKey, setLastSkillKey] = useState<string | null>(null);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [recentWords, setRecentWords] = useState<string[]>([]);
  const [problem, setProblem] = useState<SpellingProblem | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState<number>(() => readSave()?.score ?? 0);
  const [momentum, setMomentum] = useState(0);
  const [gameState, setGameState] = useState<"start" | "playing" | "finale">("start");
  const [sessionId, setSessionId] = useState<string>(() => newSessionId());
  const [showProgress, setShowProgress] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(SPELLING_SAVE_KEY, JSON.stringify({ score, topicRecords: records }));
    } catch {}
  }, [score, records]);

  // Each new word is read out as it appears.
  const problemId = problem?.id;
  const problemWord = problem?.word;
  useEffect(() => {
    if (gameState === "playing" && problemWord) speak(problemWord);
  }, [gameState, problemId, problemWord]);

  const ask = useCallback((next: SpellingSkill, avoid: string[]) => {
    setSkill(next);
    const p = buildSpellingProblem(next, Math.random, avoid);
    setProblem(p);
    setRecentWords((prev) => [...prev.slice(-9), p.signature]);
  }, []);

  const handleAnswer = (answer: string) => {
    if (selectedAnswer !== null || !problem || !skill) return;
    setSelectedAnswer(answer);
    const correct = answer === problem.answer;
    setIsCorrect(correct);
    playSound(correct ? "correct" : "incorrect");

    const updated = advanceRecord(records[skill.key] ?? DEFAULT_RECORD, correct);
    const ticked = tickTopics({ ...records, [skill.key]: updated }, skill.key);
    setRecords(ticked);
    setLastSkillKey(skill.key);
    recordQuestionProgress(skill.key, correct, ticked, sessionId);

    const nextMomentumValue = nextMomentum(momentum, correct);
    setMomentum(nextMomentumValue);
    const nextSessionCorrect = sessionCorrect + (correct ? 1 : 0);
    if (correct) {
      setScore((s) => s + 10);
      setSessionCorrect(nextSessionCorrect);
    }

    const avoid = recentWords;
    const answeredKey = skill.key;
    setTimeout(() => {
      if (nextSessionCorrect >= SESSION_GOAL) {
        playSound("badge");
        setGameState("finale");
      } else {
        ask(selectFromLadder(SPELLING_SKILLS, ticked, answeredKey, nextMomentumValue), avoid);
      }
      setSelectedAnswer(null);
      setIsCorrect(null);
    }, 2000);
  };

  // Number keys 1-4 pick a tile, letter keys pick the matching letter, and the
  // space bar says the word again. Rebound each render for the fresh state.
  useEffect(() => {
    if (gameState !== "playing" || !problem) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName)) && e.key === " ") return;
      if (e.key === " ") {
        e.preventDefault();
        speak(problem.word);
        return;
      }
      const index = /^[1-4]$/.test(e.key) ? Number(e.key) - 1 : problem.options.indexOf(e.key.toLowerCase());
      if (index < 0 || index >= problem.options.length) return;
      e.preventDefault();
      handleAnswer(problem.options[index]);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const startRound = () => {
    // Every round starts from zero momentum, so it opens on review and climbs.
    setSessionCorrect(0);
    setMomentum(0);
    ask(selectFromLadder(SPELLING_SKILLS, records, lastSkillKey, 0), []);
    setGameState("playing");
  };

  const resetGame = () => {
    if (!window.confirm("Start over from the beginning? This resets which words are unlocked.")) return;
    setRecords({});
    setSkill(null);
    setLastSkillKey(null);
    setSessionCorrect(0);
    setMomentum(0);
    setProblem(null);
    setSessionId(newSessionId());
    setGameState("start");
  };

  return (
    <div data-track-view='letter-monster.letter-monster' className={`${styles.root} h-full bg-surface-sunken text-ink-primary relative flex flex-col overflow-hidden`}>
      <SpaceBackground />
      <StarBank score={score} onClear={() => setScore(0)} />
      <main data-track-view='letter-monster.letter-monster-2' className='relative z-10 w-full pt-[26px] sm:pt-[34px] px-[26px] sm:px-[34px] pb-[90px] sm:pb-[106px] flex flex-col items-center flex-1 min-h-0 overflow-hidden'>
        <div className='w-full flex justify-between items-center mb-3 sm:mb-4 shrink-0'>
          <div className='flex items-center gap-3'>
            <Monster size={44} />
            <h1 className='text-lg sm:text-xl font-bold tracking-tight'>Letter Monster</h1>
          </div>
          <div className='flex items-center gap-2'>
            <Button data-track='letter-monster.progress' size='sm' variant='secondary' onClick={() => setShowProgress(true)} className='uppercase'>
              <BarChart3 className='w-4 h-4' /> Progress
            </Button>
            <Button data-track='letter-monster.reset' size='sm' variant='secondary' onClick={resetGame} className='uppercase'>
              Reset
            </Button>
          </div>
        </div>

        <AnimatePresence mode='wait'>
          {gameState === "start" && (
            <motion.div
              key='start'
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className='flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-6 sm:gap-8'
            >
              <div className='relative'>
                <motion.div animate={{ y: [0, -20, 0], rotate: [0, 5, 0] }} transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}>
                  <Monster size={168} className='drop-shadow-lg' />
                </motion.div>
                <motion.div className='absolute -bottom-4 -right-4' animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 2 }}>
                  <Sparkles className='w-10 h-10 sm:w-12 sm:h-12 text-primary-text' />
                </motion.div>
              </div>
              <div>
                <h2 className='text-3xl sm:text-4xl md:text-5xl font-black text-primary-text mb-2'>The Letter Monster is hungry!</h2>
                <p className='text-lg sm:text-xl text-ink-muted'>Feed it the missing letter.</p>
              </div>
              <Button data-track='letter-monster.feed-me' variant='primary' size='xl' onClick={startRound}>
                FEED ME <ChevronRight className='w-5 h-5' />
              </Button>
            </motion.div>
          )}

          {gameState === "playing" && problem && (
            <motion.div
              key='playing'
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className='w-full flex-1 min-h-0 flex flex-col items-center gap-3 sm:gap-4'
            >
              <SessionProgressBar correct={sessionCorrect} />
              <AnswerFeedback shown={selectedAnswer !== null} isCorrect={isCorrect} />
              <div className='w-full flex-1 min-h-0'>
                <div className='w-full h-full bg-surface-raised border border-line-subtle rounded-lg p-4 sm:p-6 relative overflow-hidden flex flex-col'>
                  <div className='text-center mb-3 sm:mb-5 shrink-0 flex flex-col items-center gap-3 sm:gap-4'>
                    <div className='flex items-center gap-3'>
                      <motion.div
                        key={`${problem.id}-${selectedAnswer ?? ""}`}
                        animate={isCorrect ? { scale: [1, 1.25, 1], rotate: [0, -8, 8, 0] } : isCorrect === false ? { x: [0, -6, 6, -4, 0] } : {}}
                        transition={{ duration: 0.6 }}
                      >
                        <Monster size={56} mood={isCorrect === null ? "waiting" : isCorrect ? "yum" : "oops"} />
                      </motion.div>
                      <h2 className='font-black tracking-tight text-xl sm:text-2xl md:text-3xl text-ink-primary'>
                        Which letter is missing?
                      </h2>
                      <Button data-track='letter-monster.hear-the-word' size='md' variant='secondary' onClick={() => speak(problem.word)} aria-label='Hear the word'>
                        <Volume2 className='w-5 h-5' />
                      </Button>
                    </div>
                    <WordTiles key={problem.id} problem={problem} revealed={selectedAnswer === null ? null : problem.answer} correct={isCorrect} />
                  </div>
                  <div className='grid gap-2 sm:gap-3 flex-1 min-h-0 grid-cols-2'>
                    {problem.options.map((opt, i) => {
                      const isSelected = selectedAnswer === opt;
                      const isRevealCorrect = selectedAnswer !== null && !isSelected && opt === problem.answer;
                      const colorClasses = isSelected
                        ? isCorrect
                          ? "bg-success"
                          : `bg-danger ${styles.shake}`
                        : isRevealCorrect
                          ? "bg-success"
                          : `${OPTION_COLORS[i % OPTION_COLORS.length]} hover:brightness-110`;
                      return (
                        <button
                          data-track='letter-monster.answer'
                          key={opt}
                          disabled={selectedAnswer !== null}
                          onClick={() => handleAnswer(opt)}
                          aria-keyshortcuts={`${i + 1} ${opt}`}
                          className={`relative flex items-center justify-center rounded-md text-5xl sm:text-7xl md:text-8xl font-black lowercase text-ink-on-primary transition-all ${colorClasses}`}
                        >
                          <span aria-hidden='true' className='absolute top-1.5 left-2 sm:top-2 sm:left-3 text-sm sm:text-base font-bold opacity-70 leading-none'>
                            {i + 1}
                          </span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {gameState === "finale" && (
            <motion.div
              key='finale'
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className='flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-6 sm:gap-8'
            >
              <div className='relative'>
                <motion.div animate={{ scale: [1, 1.2, 1], rotate: [0, 10, -10, 0] }} transition={{ duration: 2, repeat: Infinity }}>
                  <Monster size={200} mood='yum' className='drop-shadow-lg' />
                </motion.div>
                {CONFETTI.map((p, i) => (
                  <motion.div
                    key={i}
                    className={`absolute top-1/2 left-1/2 w-2 h-2 rounded-full ${CONFETTI_COLORS[i % CONFETTI_COLORS.length]}`}
                    initial={{ x: 0, y: 0 }}
                    animate={{ x: p.x, y: p.y, opacity: 0, scale: 0 }}
                    transition={{ duration: 2, repeat: Infinity, delay: p.delay }}
                  />
                ))}
              </div>
              <div>
                <h2 className='text-4xl sm:text-5xl md:text-6xl font-black mb-3 sm:mb-4 text-primary-text animate-pulse'>YUM! SO FULL!</h2>
                <p className='text-2xl sm:text-3xl text-ink-muted'>
                  You fed the monster <span className='text-ink-primary font-bold'>{SESSION_GOAL}</span> letters!
                </p>
              </div>
              <div className='flex flex-col gap-4 items-center'>
                <Button
                  data-track='letter-monster.keep-going'
                  variant='primary'
                  size='xl'
                  onClick={() => {
                    setSessionId(newSessionId());
                    startRound();
                  }}
                >
                  KEEP GOING
                </Button>
                <Button data-track='letter-monster.start-over' variant='secondary' size='xl' onClick={resetGame}>
                  START OVER
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      {showProgress && (
        <ProgressScreen onClose={() => setShowProgress(false)} catalog={SPELLING_CATALOG} storageKey={SPELLING_PROGRESS_KEY} />
      )}
      <div className='absolute inset-0 overflow-hidden pointer-events-none'>
        <div className='absolute -bottom-20 -left-20 w-64 h-64 bg-track-2/20 rounded-full blur-3xl' />
        <div className='absolute -top-20 -right-20 w-80 h-80 bg-track-4/20 rounded-full blur-3xl' />
      </div>
    </div>
  );
}
