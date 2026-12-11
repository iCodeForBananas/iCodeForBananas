"use client";

import { useRef, useState } from "react";
import { Popover } from "@radix-ui/themes";
import { Check, Copy, Link2, Printer, Share2 } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { useSongbookPortal } from "./portal";
import styles from "./songwriter.module.css";

/**
 * The song's Share button and what it opens: the share link, in a field to
 * read or select and with a button to copy it, then the song's other ways out
 * — its text, and a PDF through the print dialog.
 *
 * A private song's link opens for nobody, so copying it (by the button or out
 * of the field) is what makes the song unlisted. Opening the menu alone
 * changes nothing.
 */
export default function ShareMenu({
  url,
  isPrivate,
  onLinkCopied,
  onCopyText,
  onPrint,
}: {
  url: string;
  isPrivate: boolean;
  /** The link left the page: make the song openable by it. */
  onLinkCopied: () => void;
  onCopyText: () => Promise<void>;
  onPrint: () => void;
}) {
  const portal = useSongbookPortal();
  const [copied, setCopied] = useState<"link" | "text" | null>(null);
  const field = useRef<HTMLInputElement>(null);

  const flash = (what: "link" | "text") => {
    setCopied(what);
    setTimeout(() => setCopied((c) => (c === what ? null : c)), 2000);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // The clipboard refused (no permission, or the page isn't focused):
      // select the link instead, so a Ctrl+C copies it.
      field.current?.focus();
      field.current?.select();
      return;
    }
    onLinkCopied();
    flash("link");
  };

  return (
    <Popover.Root onOpenChange={(open) => !open && setCopied(null)}>
      <Popover.Trigger>
        <Button data-track='songwriter.share-menu.share' variant='secondary' size='lg' aria-label='Share' title='Share' data-testid='share-song'>
          <Share2 className='w-5 h-5' />
          <span className={styles.hideSm}>Share</span>
        </Button>
      </Popover.Trigger>
      <Popover.Content data-track-view='songwriter.share-menu.popover' container={portal} align='end' width='22rem' maxWidth='calc(100vw - 2rem)' data-testid='share-menu'>
        <p className='text-14 font-semibold text-ink-primary'>Share this song</p>
        <p className='mt-1 text-13 text-ink-muted'>
          {isPrivate
            ? "It's private now. Copying the link lets anyone with it open the song."
            : "Anyone with the link can open the song."}
        </p>

        <div className='mt-3 flex gap-2'>
          <Input
            size='2'
            ref={field}
            readOnly
            value={url}
            aria-label='Share link'
            className='min-w-0 flex-1'
            onFocus={(e) => e.currentTarget.select()}
            onCopy={onLinkCopied}
            data-testid='share-url'
          />
          <Button data-track='songwriter.share-menu.copy-link' variant='primary' onClick={() => void copyLink()} data-testid='share-copy-link'>
            {copied === "link" ? <Check className='w-4 h-4' /> : <Link2 className='w-4 h-4' />}
            {copied === "link" ? "Copied" : "Copy link"}
          </Button>
        </div>

        <div className='mt-3 flex flex-col gap-1 border-t border-line-subtle pt-3'>
          <Button
            data-track='songwriter.share-menu.then'
            variant='ghost'
            className='justify-start'
            onClick={() => void onCopyText().then(() => flash("text"), () => {})}
            data-testid='share-copy-text'
          >
            {copied === "text" ? <Check className='w-4 h-4' /> : <Copy className='w-4 h-4' />}
            {copied === "text" ? "Text copied" : "Copy text"}
          </Button>
          <Popover.Close>
            <Button
              data-track='songwriter.share-menu.opens-the-print-dialog-choose'
              variant='ghost'
              className='justify-start'
              onClick={onPrint}
              title='Opens the print dialog: choose "Save as PDF" for a lead sheet with chord diagrams'
              data-testid='share-print'
            >
              <Printer className='w-4 h-4' />
              Export PDF / Print
            </Button>
          </Popover.Close>
        </div>
      </Popover.Content>
    </Popover.Root>
  );
}
