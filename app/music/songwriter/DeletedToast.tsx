"use client";

import { useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { clearDeleteError, deleteState, serverDeleteState, subscribeDeletes, undoDelete } from "./deleteLater";

/**
 * The library's way back from a delete: the newest song waiting to be deleted,
 * with Undo, until its delete is sent (deleteLater.ts). If that delete fails,
 * the song is back in the list and this says so instead.
 */
export default function DeletedToast() {
  const { pending, error } = useSyncExternalStore(subscribeDeletes, deleteState, serverDeleteState);
  const latest = pending[pending.length - 1];
  if (!latest && !error) return null;

  return (
    <div
      data-track-view='songwriter.deleted-toast'
      role='status'
      aria-live='polite'
      className='fixed bottom-6 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full bg-surface-overlay py-2 pl-4 pr-2 shadow-lg ring-1 ring-line-subtle print:hidden'
    >
      {latest ? (
        <>
          <span className='truncate text-sm text-ink-primary'>
            Deleted &ldquo;{latest.title || "Untitled"}&rdquo;
            {pending.length > 1 && <span className='text-ink-muted'> and {pending.length - 1} more</span>}
          </span>
          <Button
            data-track='songwriter.deleted-toast.undo'
            variant='primary'
            type='button'
            size='sm'
            className='shrink-0 rounded-full'
            onClick={() => undoDelete(latest.id)}
          >
            Undo
          </Button>
        </>
      ) : (
        <>
          <span className='text-sm font-medium text-danger'>{error}</span>
          <Button
            data-track='songwriter.deleted-toast.dismiss'
            variant='ghost'
            type='button'
            size='icon-sm'
            aria-label='Dismiss'
            className='shrink-0 rounded-full'
            onClick={clearDeleteError}
          >
            <X className='h-4 w-4' />
          </Button>
        </>
      )}
    </div>
  );
}
