"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GripHorizontal, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { InToolWindow } from "./tools";

type Box = { x: number; y: number; w: number; h: number | null };

const MARGIN = 8;
/** How much of the title bar has to stay on screen, so the window can always be dragged back. */
const KEEP = 96;
const MIN_W = 280;
const MIN_H = 160;

const storageKey = (id: string) => `tool-window:${id}`;

function readBox(id: string): Box | null {
  try {
    const raw = localStorage.getItem(storageKey(id));
    if (!raw) return null;
    const b = JSON.parse(raw) as Partial<Box>;
    if (typeof b.x !== "number" || typeof b.y !== "number" || typeof b.w !== "number") return null;
    return { x: b.x, y: b.y, w: b.w, h: typeof b.h === "number" ? b.h : null };
  } catch {
    return null;
  }
}

function saveBox(id: string, box: Box) {
  try {
    localStorage.setItem(storageKey(id), JSON.stringify(box));
  } catch {}
}

/** Kept on screen: no wider than the window, and the title bar always in reach. */
function clampBox(b: Box): Box {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.max(Math.min(MIN_W, vw - 2 * MARGIN), Math.min(b.w, vw - 2 * MARGIN));
  const h = b.h === null ? null : Math.max(MIN_H, Math.min(b.h, vh - 2 * MARGIN));
  return {
    w,
    h,
    x: Math.min(Math.max(b.x, KEEP - w), vw - KEEP),
    y: Math.min(Math.max(b.y, MARGIN), vh - 48),
  };
}

/**
 * A tool in a window of its own, floating over the page: drag it by its title
 * bar, size it from the corner, scroll inside it. The page underneath keeps
 * working. Where it was left, and at what size, is remembered per tool.
 */
export default function ToolWindow({
  id,
  title,
  width,
  order,
  z,
  onFocus,
  onClose,
  children,
}: {
  id: string;
  title: string;
  /** The width it opens at, the first time. */
  width: number;
  /** How many windows were open before it, so a new one doesn't land square on another. */
  order: number;
  /** Its place in the stack: higher is in front. */
  z: number;
  onFocus: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const [box, setBox] = useState<Box | null>(null);
  const boxRef = useRef<Box | null>(null);
  boxRef.current = box;
  const panelRef = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);

  // Placed before paint: where it was last time, or near the top in the middle.
  useLayoutEffect(() => {
    setHost(document.querySelector<HTMLElement>(".radix-themes") ?? document.body);
    const saved = readBox(id);
    const w = Math.min(width, window.innerWidth - 2 * MARGIN);
    const fresh = { x: (window.innerWidth - w) / 2 + order * 28, y: 64 + order * 28, w, h: null };
    setBox(clampBox(saved ?? fresh));
  }, [id, width, order]);

  // A smaller window (a phone turned, a browser narrowed) pulls it back in.
  useEffect(() => {
    const onResize = () => setBox((b) => (b ? clampBox(b) : b));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Focus goes in when it opens, so Escape and the keyboard reach it.
  useEffect(() => {
    if (box) panelRef.current?.focus({ preventScroll: true });
    // Once, when it is first placed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box === null]);

  /** Follows the pointer from a press, changing the box as `apply` says, and saves where it ends. */
  const track = (e: React.PointerEvent, apply: (start: Box, dx: number, dy: number) => Box) => {
    const start = boxRef.current;
    if (!start || e.button !== 0) return;
    e.preventDefault();
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    const from = { x: e.clientX, y: e.clientY };
    const move = (ev: PointerEvent) => setBox(clampBox(apply(start, ev.clientX - from.x, ev.clientY - from.y)));
    const end = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", end);
      target.removeEventListener("pointercancel", end);
      if (boxRef.current) saveBox(id, boxRef.current);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", end);
    target.addEventListener("pointercancel", end);
  };

  if (!box || !host) return null;

  return createPortal(
    <div
      ref={panelRef}
      role='dialog'
      aria-modal='false'
      aria-label={title}
      tabIndex={-1}
      data-track-view={`tool-window.${id}`}
      data-testid={`tool-window-${id}`}
      onPointerDownCapture={onFocus}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        // Closes this window only: the page under it (a song in fullscreen, say) keeps its own Escape.
        e.stopPropagation();
        onClose();
      }}
      className='fixed flex flex-col overflow-hidden rounded-lg border border-line-subtle bg-surface-raised text-ink-primary shadow-overlay outline-none'
      style={{
        left: box.x,
        top: box.y,
        width: box.w,
        height: box.h ?? undefined,
        maxHeight: `calc(100dvh - ${box.y + MARGIN}px)`,
        zIndex: 60 + z,
      }}
    >
      <div
        data-track='tool-window.drag-to-move'
        className='flex shrink-0 cursor-grab touch-none select-none items-center gap-2 border-b border-line-subtle bg-surface-sunken py-1 pl-3 pr-1 active:cursor-grabbing'
        onPointerDown={(e) => {
          if ((e.target as Element).closest("button, a")) return;
          track(e, (s, dx, dy) => ({ ...s, x: s.x + dx, y: s.y + dy }));
        }}
        title='Drag to move'
      >
        <GripHorizontal className='h-4 w-4 shrink-0 text-ink-muted' aria-hidden />
        <h2 className='min-w-0 flex-1 truncate text-14 font-semibold'>{title}</h2>
        <Button data-track='tool-window.close' variant='ghost' size='icon' aria-label={`Close ${title}`} title='Close' onClick={onClose}>
          <X className='h-4 w-4' />
        </Button>
      </div>
      <div className='min-h-0 flex-1 overflow-y-auto overflow-x-hidden'>
        <InToolWindow.Provider value={true}>{children}</InToolWindow.Provider>
      </div>
      {/* The corner it's sized from. */}
      <div
        data-track='tool-window.drag-to-resize'
        aria-hidden
        title='Drag to resize'
        className='absolute bottom-0 right-0 h-4 w-4 cursor-nwse-resize touch-none'
        style={{ background: "linear-gradient(135deg, transparent 50%, var(--ds-color-border-strong, currentColor) 50%)", opacity: 0.5 }}
        onPointerDown={(e) => {
          const rect = panelRef.current?.getBoundingClientRect();
          track(e, (s, dx, dy) => ({ ...s, w: Math.max(MIN_W, s.w + dx), h: Math.max(MIN_H, (s.h ?? rect?.height ?? MIN_H) + dy) }));
        }}
      />
    </div>,
    host,
  );
}
