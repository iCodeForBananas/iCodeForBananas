import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/app/lib/utils";

export interface ToolCard {
  href: string;
  name: string;
  description: string;
}

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** A grid of tools, each a card that opens it. */
export default function ToolCards({ tools, track }: { tools: ToolCard[]; track: string }) {
  return (
    <ul className='grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3'>
      {tools.map(({ href, name, description }) => (
        <li key={href}>
          <Link
            data-track={track}
            href={href}
            className={cn(
              "group flex h-full flex-col gap-1.5 rounded-lg border border-line-subtle bg-surface-raised p-4 transition-colors sm:p-5 hover:border-line-strong",
              focusRing,
            )}
          >
            <span className='flex items-center justify-between gap-2 text-base font-semibold sm:text-lg'>
              {name}
              <ArrowRight className='h-4 w-4 shrink-0 text-primary-text transition-transform group-hover:translate-x-0.5' aria-hidden />
            </span>
            <span className='text-sm text-ink-muted'>{description}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
