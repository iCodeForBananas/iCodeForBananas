"use client";

import { Dialog } from "@radix-ui/themes";
import { X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import Tuner from "@/app/tuner/page-client";

/**
 * The tuner over whatever page is open, so tuning up mid-song doesn't mean
 * leaving the song. Loaded the first time it is opened (see Header). Closing
 * unmounts the tuner, which lets go of the microphone.
 */
export default function TunerDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Content data-track-view='tuner-dialog.tuner' maxWidth='34rem' aria-describedby={undefined} data-testid='tuner-dialog'>
        <div className='flex items-center justify-between'>
          <Dialog.Title size='3' mb='0'>
            Tuner
          </Dialog.Title>
          <Dialog.Close>
            <Button data-track='tuner-dialog.close-tuner' variant='ghost' size='icon' aria-label='Close tuner'>
              <X className='h-5 w-5' />
            </Button>
          </Dialog.Close>
        </div>
        <Tuner embedded />
      </Dialog.Content>
    </Dialog.Root>
  );
}
