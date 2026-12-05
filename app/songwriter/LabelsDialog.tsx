"use client";

import { useState } from "react";
import { Dialog, Flex } from "@radix-ui/themes";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { labelsOf, normalizeLabels, parseLabels } from "./labels";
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
 * back as the labels it will become, and saved in that clean form.
 */
export default function LabelsDialog({
  sheet,
  onSave,
  onClose,
}: {
  sheet: LeadSheet;
  onSave: (labels: string) => void;
  onClose: () => void;
}) {
  const portal = useSongbookPortal();
  const [text, setText] = useState(() => labelsOf(sheet.metadata).join(", "));
  const labels = parseLabels(text);

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Content container={portal} maxWidth='28rem'>
        <Dialog.Title size='3'>Labels for {sheet.title || "Untitled"}</Dialog.Title>
        <Dialog.Description size='2' color='gray' mb='3'>
          Where this song stands, separated by commas.
        </Dialog.Description>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave(normalizeLabels(text));
            onClose();
          }}
        >
          <Input
            size='3'
            autoFocus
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
          <Flex justify='end' gap='2' mt='4'>
            <Button type='button' variant='ghost' size='lg' onClick={onClose}>
              Cancel
            </Button>
            <Button type='submit' variant='primary' size='lg' data-testid='labels-save'>
              Save
            </Button>
          </Flex>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}
