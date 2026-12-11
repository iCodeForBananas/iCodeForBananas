"use client";

import { useRef, useState } from "react";
import { Dialog, Flex } from "@radix-ui/themes";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { completeLabel, labelsOf, normalizeLabels, parseLabels, suggestLabels } from "./labels";
import { useSongbookPortal } from "./portal";
import type { LeadSheet } from "./shared";

/** One label, drawn the same in the library and in this dialog's preview. */
export function LabelChip({ label }: { label: string }) {
  return (
    <span data-testid='song-label' className='rounded-sm border border-line-subtle px-1.5 py-0.5 text-12 font-medium text-ink-primary'>
      {label}
    </span>
  );
}

/**
 * Edit a song's labels as one comma-separated line. What is typed is shown
 * back as the labels it will become, and saved in that clean form. Labels
 * already used on other songs are offered as you type, so one status keeps
 * one spelling.
 */
export default function LabelsDialog({
  sheet,
  suggestions = [],
  onSave,
  onClose,
}: {
  sheet: LeadSheet;
  /** Every label in the library, to pick from instead of retyping. */
  suggestions?: string[];
  onSave: (labels: string) => void;
  onClose: () => void;
}) {
  const portal = useSongbookPortal();
  // Existing labels end in a comma, so the line is ready for the next one
  // and the labels in use elsewhere are offered straight away.
  const [text, setText] = useState(() => labelsOf(sheet.metadata).map((label) => `${label}, `).join(""));
  const labels = parseLabels(text);
  const offered = suggestLabels(text, suggestions);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Content data-track-view='songwriter.labels-dialog.labels' container={portal} maxWidth='28rem'>
        <Dialog.Title size='3'>Labels for {sheet.title || "Untitled"}</Dialog.Title>
        <Dialog.Description size='2' color='gray' mb='3'>
          Where this song stands, separated by commas.
        </Dialog.Description>
        <form
          data-track-view='songwriter.labels-dialog.form'
          onSubmit={(e) => {
            e.preventDefault();
            onSave(normalizeLabels(text));
            onClose();
          }}
        >
          <Input
            size='3'
            autoFocus
            ref={inputRef}
            autoComplete='off'
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder='demo recorded, needs bridge'
            aria-label='Labels, separated by commas'
            data-testid='labels-input'
          />
          <div className='mt-3 flex min-h-6 flex-wrap gap-1.5' data-testid='labels-preview'>
            {labels.map((label) => (
              <LabelChip key={label.toLowerCase()} label={label} />
            ))}
          </div>
          {offered.length > 0 && (
            <div className='mt-3' data-testid='labels-suggestions'>
              <p className='mb-1.5 text-12 text-ink-muted'>Already in use</p>
              <div className='flex flex-wrap gap-1.5'>
                {offered.map((label) => (
                  <button
                    data-track='songwriter.labels-dialog.pick-label'
                    key={label.toLowerCase()}
                    type='button'
                    onClick={() => {
                      setText(completeLabel(text, label));
                      inputRef.current?.focus();
                    }}
                    className='min-h-8 rounded-sm border border-dashed border-line-strong px-2 text-13 text-ink-primary hover:bg-surface-overlay focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus'
                  >
                    + {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Flex justify='end' gap='2' mt='4'>
            <Button data-track='songwriter.labels-dialog.cancel' type='button' variant='ghost' size='lg' onClick={onClose}>
              Cancel
            </Button>
            <Button data-track='songwriter.labels-dialog.save' type='submit' variant='primary' size='lg' data-testid='labels-save'>
              Save
            </Button>
          </Flex>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}
