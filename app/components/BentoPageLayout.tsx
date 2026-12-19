"use client";

import { Heading } from "@radix-ui/themes";
import { Breadcrumbs, type BreadcrumbItem } from "./Breadcrumbs";
import { slug } from "@/packages/ui-tracker/src";

interface BentoPageLayoutProps {
  title: string;
  /** Keep the title for screen readers only, and drop the header row it sits in. */
  hideTitle?: boolean;
  maxWidth?: string;
  boxClassName?: string;
  titleClassName?: string;
  /** The path back up to this page, e.g. Lead Sheets > My Song. Omit for a top-level page. */
  breadcrumbs?: BreadcrumbItem[];
  /** Sits inline right after the title — a status badge, not an action. */
  titleAdornment?: React.ReactNode;
  /** Page-level actions (buttons, links), pinned to the header row's far side. */
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export default function BentoPageLayout({
  title,
  hideTitle = false,
  maxWidth,
  boxClassName,
  titleClassName,
  breadcrumbs,
  titleAdornment,
  headerActions,
  children,
}: BentoPageLayoutProps) {
  return (
    <div className='flex flex-col flex-1 min-h-0'>
      <main data-track-view={`page.${slug(title)}`} className='flex flex-col flex-1 min-h-0'>
        <div
          className={`flex flex-col flex-1 min-h-0 rounded-none border-none bg-surface-base overflow-hidden${maxWidth ? ` ${maxWidth} mx-auto` : ""}${boxClassName ? ` ${boxClassName}` : ""}`}
        >
          {/* The page's name is in the header's top-left corner, so here it is
              for screen readers only; the row stays for breadcrumbs and actions. */}
          {(hideTitle || (!breadcrumbs?.length && !headerActions && !titleAdornment)) ? (
            <h1 className='sr-only'>{title}</h1>
          ) : (
          <div className='shrink-0'>
            <div
              className={
                headerActions
                  ? "flex flex-col gap-3 px-4 pt-2 pb-2 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pt-3 sm:pb-3"
                  : "px-4 pt-2 pb-2 sm:px-6 sm:pt-3 sm:pb-3"
              }
            >
              <div className='flex flex-col gap-1 min-w-0'>
                {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} className='-ml-2' />}
                <div className='flex items-center gap-3'>
                  <Heading as='h1' size={{ initial: "5", sm: "6" }} weight='bold' className={`sr-only ${titleClassName ?? ""}`}>
                    {title}
                  </Heading>
                  {titleAdornment}
                </div>
              </div>
              {headerActions && <div className='flex items-center gap-2'>{headerActions}</div>}
            </div>
          </div>
          )}
          <div className='flex-1 overflow-auto p-4 sm:p-6 flex flex-col'>{children}</div>
        </div>
      </main>
    </div>
  );
}
