"use client";

import { useState, useEffect, use, useSyncExternalStore } from "react";
import { Minus, Plus, Printer } from "lucide-react";
import { Text } from "@radix-ui/themes";
import { Button } from "@/app/components/ui/button";
import { createClient } from "@/utils/backend/client";
import {
  type LeadSheet,
  type Section,
  migrateSection,
  ChordLyricLine,
  printSong,
  useSongDocumentTitle,
} from "../../shared";
import { DuplicateButton } from "../../DuplicateButton";
import { SongAttribution } from "../../SongAttribution";
import { useAuth } from "@/app/hooks/useAuth";
import { useSongComments } from "../../useSongComments";
import { CommentableSong, CommentLine, GeneralComments, LineCommentsProvider } from "../../LineComments";

const FONT_SCALE_KEY = "lead-sheet-print-font-scale";
const MIN_SCALE = 70;
const MAX_SCALE = 160;
const SCALE_STEP = 10;

const noSubscription = () => () => {};

function loadFontScale(): number {
  if (typeof window === "undefined") return 100;
  try {
    const saved = localStorage.getItem(FONT_SCALE_KEY);
    const parsed = saved ? parseInt(saved) : NaN;
    if (!isNaN(parsed)) return Math.min(MAX_SCALE, Math.max(MIN_SCALE, parsed));
  } catch {}
  return 100;
}

function SheetContent({ sheet }: { sheet: LeadSheet }) {
  return (
    <div>
      <div className='mb-8 border-b-2 border-line-strong border-line-strong pb-6'>
        <h1 className='font-bold leading-tight mb-3 text-[2.25em] text-ink-primary'>
          {sheet.title || "Untitled"}
        </h1>
        <div className='flex flex-wrap gap-6 text-[0.875em]'>
          {sheet.key && (
            <span>
              <span className='uppercase tracking-wider text-[0.75em] text-ink-muted mr-1'>Key</span>
              <span className='font-bold text-ink-primary text-[1em]'>{sheet.key}</span>
            </span>
          )}
          {sheet.tempo && (
            <span>
              <span className='uppercase tracking-wider text-[0.75em] text-ink-muted mr-1'>Tempo</span>
              <span className='font-bold text-ink-primary text-[1em]'>{sheet.tempo} BPM</span>
            </span>
          )}
        </div>
        {sheet.general_notes && (
          <p className='mt-3 italic text-ink-muted text-[0.875em]'>{sheet.general_notes}</p>
        )}
      </div>

      <div className='space-y-8'>
        {sheet.sections.map((section: Section, sectionIndex: number) => {
          const lines = (section.content ?? "").split("\n");
          return (
            <div key={section.id} style={{ breakInside: "avoid" }}>
              <div className='mb-4'>
                <span
                  className='text-[0.75em] font-bold uppercase tracking-widest px-2 py-1 rounded-md'
                  style={{ background: "var(--ds-color-primary-solid)", color: "var(--ds-color-text-on-primary)" }}
                >
                  {section.label || section.type}
                </span>
              </div>
              <div className='space-y-3'>
                {lines.map((line, i) =>
                  line.trim() === "" ? (
                    <div key={i} className='h-3' />
                  ) : (
                    // Outside a LineCommentsProvider (the printed copy) this
                    // is the line alone.
                    <CommentLine key={i} sectionIndex={sectionIndex} lineIndex={i}>
                      <ChordLyricLine line={line} />
                    </CommentLine>
                  ),
                )}
              </div>
              {section.notes && (
                <p className='mt-3 italic text-ink-muted text-[0.875em]'>↳ {section.notes}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SharedSongFooter({ sheet }: { sheet: LeadSheet }) {
  return (
    <div className='mx-auto max-w-3xl px-6 pb-16 print:hidden'>
      <DuplicateButton song={{ ...sheet, author_name: null }} />
      <GeneralComments />
    </div>
  );
}

/**
 * The song on screen with its comments: marked on their lines, and open to a
 * signed-in reader's own, on a line or on the whole song.
 */
function CommentedSong({ sheet, fontScale }: { sheet: LeadSheet & { user_id?: string }; fontScale: number }) {
  const { user } = useAuth();
  const store = useSongComments(sheet.id, user);
  return (
    <LineCommentsProvider store={store} sections={sheet.sections} user={user} ownerId={sheet.user_id ?? null}>
      <div className='max-w-3xl mx-auto px-6 pb-8' style={{ fontSize: `${fontScale}%` }}>
        <SongAttribution song={sheet} className='mb-4' />
        <CommentableSong>
          <SheetContent sheet={sheet} />
        </CommentableSong>
      </div>
      <SharedSongFooter sheet={sheet} />
    </LineCommentsProvider>
  );
}

/** A row as the server read it: sections in whatever shape they were stored. */
const fromRow = (data: { sections?: unknown }): LeadSheet => {
  const row = data as LeadSheet;
  return { ...row, sections: (Array.isArray(row.sections) ? row.sections : []).map(migrateSection) };
};

export default function ShareLeadSheet({
  params,
  initialSheet = null,
}: {
  params: Promise<{ id: string }>;
  /**
   * The song as the server read it (unlisted or public), so it is in the
   * first HTML for crawlers and link previews. Null for a private song, which
   * only its signed-in owner can read, from the browser.
   */
  initialSheet?: { sections?: unknown } | null;
}) {
  const { id } = use(params);
  const [sheet, setSheet] = useState<LeadSheet | null>(() => (initialSheet ? fromRow(initialSheet) : null));
  const [loading, setLoading] = useState(!initialSheet);
  // The server renders at 100, and hydration reads the same before the saved
  // scale takes over, so the server's HTML hydrates cleanly.
  const savedScale = useSyncExternalStore(noSubscription, loadFontScale, () => 100);
  const [chosenScale, setFontScale] = useState<number | null>(null);
  const fontScale = chosenScale ?? savedScale;

  // Printing to PDF should offer the song's name, not "Lead Sheet".
  useSongDocumentTitle(sheet?.title);

  const serverHadIt = Boolean(initialSheet);
  useEffect(() => {
    if (serverHadIt) return;
    async function loadSheet() {
      const client = createClient();
      const { data } = client
        ? await client.from("lead_sheets").select("*").eq("id", id).single()
        : { data: null };
      if (data) setSheet(fromRow(data));
      setLoading(false);
    }
    loadSheet();
  }, [id, serverHadIt]);

  const updateFontScale = (next: number) => {
    const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next));
    setFontScale(clamped);
    try {
      localStorage.setItem(FONT_SCALE_KEY, String(clamped));
    } catch {}
  };

  if (loading) {
    return (
      <div className='min-h-full bg-surface-base flex items-center justify-center'>
        <span className='text-ink-muted text-sm'>Loading...</span>
      </div>
    );
  }

  if (!sheet) {
    return (
      <div className='min-h-full bg-surface-base flex items-center justify-center'>
        <span className='text-ink-muted text-sm'>Sheet not found.</span>
      </div>
    );
  }

  return (
    <>
      {/* Print-only view */}
      <div data-track-view='songwriter.share.page' className='hidden print:block' style={{ background: "#fff", color: "var(--ds-palette-light-foreground)" }}>
        <div className='max-w-3xl mx-auto px-6 py-8' style={{ fontSize: `${fontScale}%` }}>
          <SheetContent sheet={sheet} />
        </div>
      </div>

      {/* Screen view */}
      <div className='print:hidden min-h-full bg-surface-base'>
        <div className='max-w-3xl mx-auto px-6 pt-8'>
          <div className='flex items-center justify-between mb-8'>
            <span className='text-xs text-ink-muted font-medium tracking-wider uppercase'>
              iCodeForBananas
            </span>
            <div className='flex items-center gap-2'>
              <div className='flex items-center gap-1 rounded-md border border-line-subtle'>
                <Button data-track='songwriter.share.decrease-text-size' size="icon"
                  type='button'
                  variant='ghost'
                  onClick={() => updateFontScale(fontScale - SCALE_STEP)}
                  disabled={fontScale <= MIN_SCALE}
                  aria-label='Decrease text size'
                >
                  <Minus className='w-3.5 h-3.5' />
                </Button>
                <Text size='1' weight='medium' color='gray' align='center' className='w-10 select-none'>
                  {fontScale}%
                </Text>
                <Button data-track='songwriter.share.increase-text-size' size="icon"
                  type='button'
                  variant='ghost'
                  onClick={() => updateFontScale(fontScale + SCALE_STEP)}
                  disabled={fontScale >= MAX_SCALE}
                  aria-label='Increase text size'
                >
                  <Plus className='w-3.5 h-3.5' />
                </Button>
              </div>
              <Button data-track='songwriter.share.print' variant='secondary' onClick={() => printSong(sheet.title)}>
                <Printer className='w-4 h-4' /> Print
              </Button>
            </div>
          </div>
        </div>
        <CommentedSong sheet={sheet} fontScale={fontScale} />
      </div>
    </>
  );
}
