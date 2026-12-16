"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Dialog, TextArea } from "@radix-ui/themes";
import { Check, MessageSquare, MessageSquarePlus, RotateCcw, Trash2 } from "lucide-react";
import type { AppUser } from "@/utils/backend/auth";
import { Button } from "@/app/components/ui/button";
import { Separator } from "@/app/components/ui/separator";
import {
  anchorFor,
  canManage,
  cleanQuote,
  isResolved,
  layoutComments,
  lineKey,
  lyricOf,
  type CommentLayout,
  type Placement,
  type PlacedComment,
} from "./commentAnchors";
import type { CommentStore } from "./useSongComments";
import type { Section } from "./shared";
import { useSongbookPortal } from "./portal";

const when = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

const sectionName = (section: Section | undefined) => (section ? section.label || section.type : "");

// ─── One comment ─────────────────────────────────────────────────────────────

function CommentCard({
  placed,
  userId,
  ownerId,
  store,
  context,
}: {
  placed: PlacedComment;
  userId: string | null;
  ownerId: string | null;
  store: CommentStore;
  /** Shown above the comment: where in the song it is, for a list away from the song. */
  context?: React.ReactNode;
}) {
  const { comment, placement } = placed;
  const [busy, setBusy] = useState(false);
  const resolved = isResolved(comment);
  const manage = canManage(comment, userId, ownerId);
  const run = async (work: () => Promise<boolean>) => {
    setBusy(true);
    await work();
    setBusy(false);
  };

  return (
    <li
      data-testid='song-comment'
      data-resolved={resolved || undefined}
      className={`rounded-md border border-line-subtle bg-surface-raised px-3 py-2 ${resolved ? "opacity-70" : ""}`}
    >
      {context}
      {comment.quote && (
        <p className='mb-1 border-l-2 border-primary-solid pl-2 text-12 italic text-ink-muted'>“{comment.quote}”</p>
      )}
      {placement.kind === "line" && placement.changed && (
        <p className='mb-1 text-12 text-ink-muted'>This line has changed since.</p>
      )}
      {placement.kind === "general" && placement.orphaned && (
        <p className='mb-1 text-12 text-ink-muted'>
          The line this was about is gone{comment.line_text ? `: “${lyricOf(comment.line_text)}”` : "."}
        </p>
      )}
      <p className='whitespace-pre-wrap text-13 text-ink-primary'>{comment.body}</p>
      <div className='mt-1 flex flex-wrap items-center gap-x-2 text-12 text-ink-muted'>
        <span>
          {comment.author_name ?? "Someone"} · {when(comment.created_at)}
          {resolved && ` · resolved ${when(comment.resolved_at!)}`}
        </span>
        {manage && (
          <span className='ml-auto flex gap-1'>
            <Button
              data-track='songwriter.line-comments.run'
              variant='ghost'
              size='sm'
              disabled={busy}
              onClick={() => void run(() => store.setResolved(comment.id, !resolved))}
            >
              {resolved ? <RotateCcw className='h-3.5 w-3.5' /> : <Check className='h-3.5 w-3.5' />}
              {resolved ? "Reopen" : "Resolve"}
            </Button>
            <Button
              data-track='songwriter.line-comments.delete-comment'
              variant='ghost'
              size='icon-sm'
              disabled={busy}
              aria-label='Delete comment'
              title='Delete comment'
              onClick={() => void run(() => store.remove(comment.id))}
            >
              <Trash2 className='h-3.5 w-3.5' />
            </Button>
          </span>
        )}
      </div>
    </li>
  );
}

function Composer({
  quote,
  placeholder,
  onSubmit,
  onCancel,
  autoFocus,
}: {
  quote?: string | null;
  placeholder: string;
  onSubmit: (body: string) => Promise<boolean>;
  onCancel?: () => void;
  autoFocus?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const post = async () => {
    if (!draft.trim()) return;
    setBusy(true);
    setError(false);
    const ok = await onSubmit(draft);
    setBusy(false);
    if (ok) setDraft("");
    else setError(true);
  };
  return (
    <div className='flex flex-col gap-2' data-testid='comment-composer'>
      {quote && <p className='border-l-2 border-primary-solid pl-2 text-12 italic text-ink-muted'>“{quote}”</p>}
      <TextArea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void post();
          if (e.key === "Escape") onCancel?.();
        }}
        rows={3}
        maxLength={4000}
        resize='vertical'
        placeholder={placeholder}
        aria-label='Write a comment'
        autoFocus={autoFocus}
      />
      {error && <p className='text-12 text-danger'>That did not save. Try again.</p>}
      <div className='flex gap-2'>
        <Button data-track='songwriter.line-comments.post' variant='primary' size='sm' onClick={() => void post()} disabled={busy || draft.trim() === ""}>
          {busy ? "Posting" : "Comment"}
        </Button>
        {onCancel && (
          <Button data-track='songwriter.line-comments.cancel' variant='ghost' size='sm' onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}

// ─── Comments laid over the song ─────────────────────────────────────────────

interface Composing {
  sectionIndex: number;
  lineIndex: number;
  quote: string | null;
}

interface LineCommentsValue {
  store: CommentStore;
  sections: Section[];
  userId: string | null;
  ownerId: string | null;
  layout: CommentLayout;
  showResolved: boolean;
  setShowResolved: (show: boolean) => void;
  openLine: string | null;
  setOpenLine: (key: string | null) => void;
  composing: Composing | null;
  setComposing: (c: Composing | null) => void;
}

const LineCommentsContext = createContext<LineCommentsValue | null>(null);

/**
 * Comments on the lines of a song, for the song as a reader sees it (the share
 * view). Wraps the song: each line inside is a `CommentLine`, and selecting
 * words in one offers to comment on it, as does the button that shows beside a
 * line on hover. Only a signed-in reader is offered either; anyone can read.
 */
export function LineCommentsProvider({
  store,
  sections,
  user,
  ownerId,
  children,
}: {
  store: CommentStore;
  sections: Section[];
  user: AppUser | null;
  ownerId: string | null;
  children: React.ReactNode;
}) {
  const [showResolved, setShowResolved] = useState(false);
  const [openLine, setOpenLine] = useState<string | null>(null);
  const [composing, setComposing] = useState<Composing | null>(null);
  const layout = useMemo(
    () => layoutComments(store.comments, sections, { showResolved }),
    [store.comments, sections, showResolved],
  );
  const value: LineCommentsValue = {
    store,
    sections,
    userId: user?.id ?? null,
    ownerId,
    layout,
    showResolved,
    setShowResolved,
    openLine,
    setOpenLine,
    composing,
    setComposing,
  };
  return <LineCommentsContext.Provider value={value}>{children}</LineCommentsContext.Provider>;
}

const useLineComments = () => useContext(LineCommentsContext);

interface Pending extends Composing {
  top: number;
  left: number;
}

/** The text of a selection without the chord names drawn into the line. */
function selectedWords(range: Range): string {
  const copy = range.cloneContents();
  copy.querySelectorAll(".leadsheet-chord").forEach((chord) => chord.remove());
  return copy.textContent ?? "";
}

/**
 * Around the song's lines: watches for a selection inside one and puts an
 * "Add comment" button beside it.
 */
export function CommentableSong({ children }: { children: React.ReactNode }) {
  const ctx = useLineComments();
  const root = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const canComment = !!ctx?.userId;

  useEffect(() => {
    if (!canComment) return;
    const check = () => {
      const el = root.current;
      const sel = window.getSelection();
      if (!el || !sel || sel.isCollapsed || sel.rangeCount === 0) return setPending(null);
      const range = sel.getRangeAt(0);
      const node = range.startContainer;
      const start = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>("[data-comment-line]");
      if (!start || !el.contains(start)) return setPending(null);
      const quote = cleanQuote(selectedWords(range));
      if (!quote) return setPending(null);
      const [sectionIndex, lineIndex] = start.dataset.commentLine!.split(":").map(Number);
      const rect = range.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      setPending({
        sectionIndex,
        lineIndex,
        quote,
        top: rect.bottom - box.top + 6,
        left: Math.min(Math.max(rect.left - box.left, 0), Math.max(box.width - 140, 0)),
      });
    };
    // On release rather than on every change, so the button doesn't chase a
    // drag; a selection that collapses takes it away at once.
    const settle = () => setTimeout(check, 0);
    const cleared = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) setPending(null);
    };
    document.addEventListener("pointerup", settle);
    document.addEventListener("keyup", settle);
    document.addEventListener("selectionchange", cleared);
    return () => {
      document.removeEventListener("pointerup", settle);
      document.removeEventListener("keyup", settle);
      document.removeEventListener("selectionchange", cleared);
    };
  }, [canComment]);

  return (
    <div ref={root} className='relative'>
      {children}
      {pending && ctx && (
        <div className='absolute z-30 print:hidden' style={{ top: pending.top, left: pending.left }}>
          <Button
            data-track='songwriter.line-comments.add-comment'
            variant='primary'
            size='sm'
            data-testid='add-comment-on-selection'
            // Keep the selection while the button is pressed.
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              ctx.setComposing({ sectionIndex: pending.sectionIndex, lineIndex: pending.lineIndex, quote: pending.quote });
              ctx.setOpenLine(lineKey(pending.sectionIndex, pending.lineIndex));
              setPending(null);
              window.getSelection()?.removeAllRanges();
            }}
          >
            <MessageSquarePlus className='h-3.5 w-3.5' />
            Add comment
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * One line of the song, marked when it has comments, with its thread below it
 * when opened. Outside a LineCommentsProvider it is the line and nothing else.
 */
export function CommentLine({
  sectionIndex,
  lineIndex,
  children,
}: {
  sectionIndex: number;
  lineIndex: number;
  children: React.ReactNode;
}) {
  const ctx = useLineComments();
  if (!ctx) return <>{children}</>;
  const key = lineKey(sectionIndex, lineIndex);
  const thread = ctx.layout.byLine.get(key) ?? [];
  const openCount = thread.filter((p) => !isResolved(p.comment)).length;
  const composingHere = ctx.composing?.sectionIndex === sectionIndex && ctx.composing.lineIndex === lineIndex;
  const open = ctx.openLine === key || composingHere;
  const marked = openCount > 0;

  return (
    <div className='group/line relative' data-testid='comment-line-wrap'>
      <div
        data-comment-line={key}
        data-commented={marked || undefined}
        className={`rounded-md pr-10 transition-colors ${
          marked ? "bg-primary-solid/10 shadow-[inset_3px_0_0_0_var(--ds-color-primary-solid)] pl-2 -ml-2" : ""
        }`}
      >
        {children}
      </div>
      <div className='absolute right-0 top-0 print:hidden'>
        {thread.length > 0 ? (
          <Button
            data-track='songwriter.line-comments.open-line'
            variant={open ? "primary" : "secondary"}
            size='sm'
            data-testid='line-comment-marker'
            aria-label={`${thread.length} comment${thread.length === 1 ? "" : "s"} on this line`}
            aria-expanded={open}
            onClick={() => {
              ctx.setOpenLine(open ? null : key);
              if (open && composingHere) ctx.setComposing(null);
            }}
          >
            <MessageSquare className='h-3.5 w-3.5' />
            {thread.length}
          </Button>
        ) : (
          ctx.userId && (
            <Button
              data-track='songwriter.line-comments.comment-on-this-line'
              variant='ghost'
              size='icon-sm'
              aria-label='Comment on this line'
              title='Comment on this line'
              data-testid='line-comment-add'
              className='opacity-0 transition-opacity focus-visible:opacity-100 group-hover/line:opacity-100'
              onClick={() => {
                ctx.setComposing({ sectionIndex, lineIndex, quote: null });
                ctx.setOpenLine(key);
              }}
            >
              <MessageSquarePlus className='h-3.5 w-3.5' />
            </Button>
          )
        )}
      </div>
      {open && (
        <div className='my-2 ml-2 border-l-2 border-line-subtle pl-3 text-[1rem] print:hidden' data-testid='line-thread'>
          {thread.length > 0 && (
            <ul className='mb-2 flex flex-col gap-2'>
              {thread.map((placed) => (
                <CommentCard
                  key={placed.comment.id}
                  placed={placed}
                  userId={ctx.userId}
                  ownerId={ctx.ownerId}
                  store={ctx.store}
                />
              ))}
            </ul>
          )}
          {ctx.userId ? (
            composingHere ? (
              <Composer
                autoFocus
                quote={ctx.composing?.quote}
                placeholder='What about this line?'
                onCancel={() => {
                  ctx.setComposing(null);
                  if (thread.length === 0) ctx.setOpenLine(null);
                }}
                onSubmit={async (body) => {
                  const ok = await ctx.store.add(
                    anchorFor(ctx.sections, sectionIndex, lineIndex, ctx.composing?.quote ?? null),
                    body,
                  );
                  if (ok) ctx.setComposing(null);
                  return ok;
                }}
              />
            ) : (
              <Button data-track='songwriter.line-comments.reply-on-this-line' variant='ghost' size='sm' onClick={() => ctx.setComposing({ sectionIndex, lineIndex, quote: null })}>
                <MessageSquarePlus className='h-3.5 w-3.5' />
                Reply on this line
              </Button>
            )
          ) : (
            <p className='text-12 text-ink-muted'>Sign in to comment.</p>
          )}
        </div>
      )}
    </div>
  );
}

function ResolvedToggle({ layout, showResolved, onChange }: { layout: CommentLayout; showResolved: boolean; onChange: (show: boolean) => void }) {
  if (layout.resolved === 0) return null;
  return (
    <Button data-track='songwriter.line-comments.change' variant='ghost' size='sm' onClick={() => onChange(!showResolved)} data-testid='toggle-resolved'>
      {showResolved ? "Hide resolved" : `Show resolved (${layout.resolved})`}
    </Button>
  );
}

/**
 * Under the song: comments on the song as a whole (and those whose line is
 * gone), the way to add one, and the switch for resolved comments.
 */
export function GeneralComments() {
  const ctx = useLineComments();
  if (!ctx) return null;
  const { layout } = ctx;
  const onLines = layout.open - layout.general.filter((p) => !isResolved(p.comment)).length;
  return (
    <section data-track-view='songwriter.line-comments.comments' className='mt-8' data-testid='comments'>
      <div className='mb-2 flex items-center gap-2'>
        <h2 className='text-13 font-semibold text-ink-primary'>
          Comments{layout.open > 0 && ` (${layout.open} open)`}
        </h2>
        <span className='ml-auto'>
          <ResolvedToggle layout={layout} showResolved={ctx.showResolved} onChange={ctx.setShowResolved} />
        </span>
      </div>
      <Separator />
      <p className='my-3 text-12 text-ink-muted'>
        {onLines > 0
          ? `${onLines} on lines of the song, marked beside them. `
          : ""}
        {ctx.userId ? "Select words in the song, or hover a line, to comment on that line." : ""}
      </p>
      <ul className='my-3 flex flex-col gap-2'>
        {layout.general.map((placed) => (
          <CommentCard
            key={placed.comment.id}
            placed={placed}
            userId={ctx.userId}
            ownerId={ctx.ownerId}
            store={ctx.store}
          />
        ))}
      </ul>
      {ctx.userId ? (
        <Composer placeholder='Say something about the whole song' onSubmit={(body) => ctx.store.add(null, body)} />
      ) : (
        <p className='text-13 text-ink-muted'>Sign in to leave a comment.</p>
      )}
    </section>
  );
}

// ─── The owner's review ──────────────────────────────────────────────────────

function lineContext(placement: Placement, comment: PlacedComment["comment"], sections: Section[]) {
  if (placement.kind === "line") {
    const section = sections[placement.sectionIndex];
    const line = (section?.content ?? "").split("\n")[placement.lineIndex] ?? "";
    return { section: sectionName(section), line: lyricOf(line) || line.trim() };
  }
  if (placement.orphaned) return { section: "Removed line", line: lyricOf(comment.line_text ?? "") };
  return { section: "Whole song", line: "" };
}

/**
 * The song's comments in one list, in song order, for its owner to go through
 * and resolve: a button with the open count, and a dialog.
 */
export function CommentsReview({
  store,
  sections,
  user,
  ownerId,
}: {
  store: CommentStore;
  sections: Section[];
  user: AppUser | null;
  ownerId: string | null;
}) {
  const portal = useSongbookPortal();
  const [showResolved, setShowResolved] = useState(false);
  const layout = useMemo(
    () => layoutComments(store.comments, sections, { showResolved }),
    [store.comments, sections, showResolved],
  );
  if (store.comments.length === 0) return null;

  // Song order: by section and line, then the general ones.
  const onLines = [...layout.byLine.values()]
    .flat()
    .sort((a, b) =>
      a.placement.kind === "line" && b.placement.kind === "line"
        ? a.placement.sectionIndex - b.placement.sectionIndex || a.placement.lineIndex - b.placement.lineIndex
        : 0,
    );
  const all = [...onLines, ...layout.general];

  return (
    <Dialog.Root>
      <Dialog.Trigger>
        <Button
          data-track='songwriter.line-comments.comments'
          variant='secondary'
          size='lg'
          aria-label={`Comments, ${layout.open} open`}
          title='Comments'
          data-testid='review-comments'
        >
          <MessageSquare className='h-4 w-4' />
          {layout.open > 0 && <span className='text-13 font-semibold'>{layout.open}</span>}
        </Button>
      </Dialog.Trigger>
      <Dialog.Content data-track-view='songwriter.line-comments.comments-2' container={portal} maxWidth='36rem'>
        <div className='flex items-center gap-2'>
          <Dialog.Title size='3' mb='0'>
            Comments
          </Dialog.Title>
          <span className='ml-auto'>
            <ResolvedToggle layout={layout} showResolved={showResolved} onChange={setShowResolved} />
          </span>
        </div>
        <Dialog.Description size='2' color='gray' mb='3'>
          {layout.open === 0
            ? "Everything is resolved."
            : `${layout.open} open. Resolve one when it's dealt with; it stays here, hidden.`}
        </Dialog.Description>
        <ul className='flex flex-col gap-2' data-testid='review-list'>
          {all.map((placed) => {
            const where = lineContext(placed.placement, placed.comment, sections);
            return (
              <CommentCard
                key={placed.comment.id}
                placed={placed}
                userId={user?.id ?? null}
                ownerId={ownerId}
                store={store}
                context={
                  <p className='mb-1 text-12'>
                    <span className='font-semibold uppercase tracking-wider text-ink-muted'>{where.section}</span>
                    {where.line && <span className='ml-2 text-ink-primary'>{where.line}</span>}
                  </p>
                }
              />
            );
          })}
        </ul>
        <div className='mt-4 flex justify-end'>
          <Dialog.Close>
            <Button data-track='songwriter.line-comments.done' variant='secondary'>Done</Button>
          </Dialog.Close>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  );
}
