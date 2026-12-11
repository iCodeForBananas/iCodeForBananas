"use client";

import { Popover } from "@radix-ui/themes";
import { Info } from "lucide-react";
import { Button } from "@/app/components/ui/button";

/**
 * A section's explanation, one click away beside its heading, so the
 * Analytics view shows headings and numbers rather than paragraphs.
 */
export default function InfoPopover({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger>
        <Button data-track='analytics.info' variant='ghost' size='icon-sm' aria-label={`About ${label}`} title={`About ${label}`}>
          <Info className='h-4 w-4' aria-hidden />
        </Button>
      </Popover.Trigger>
      <Popover.Content data-track-view='analytics.info' align='start' width='22rem' maxWidth='calc(100vw - 2rem)'>
        <div className='text-13 text-ink-primary'>{children}</div>
      </Popover.Content>
    </Popover.Root>
  );
}
