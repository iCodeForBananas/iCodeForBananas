"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Music,
  Pencil,
  Copy,
  Check,
  Link2,
  Star,
  Download,
  Search,
  List,
  LayoutGrid,
  MoreHorizontal,
  Lock,
  Globe,
  Tag,
} from "lucide-react";
import type { LeadSheet } from "./shared";
import { getPlainText, OfflineBadge } from "./shared";
import { useLeadSheetLibrary } from "./useLibrary";
import { goTo, warmSong } from "./offlineNav";
import { useCommands } from "@/app/components/ui/command-palette";
import DeletedToast from "./DeletedToast";
import { Button } from "@/app/components/ui/button";
import { DropdownMenu, Select } from "@radix-ui/themes";
import { type SortOrder } from "./library";
import { VISIBILITIES, type Visibility } from "./sharing";
import { timeAgo } from "@/app/lib/timeAgo";
import { SongAttribution } from "./SongAttribution";
import { useSongbookPortal } from "./portal";
import { track } from "@/app/lib/analytics";
import { labelsOf } from "./labels";
import LabelsDialog, { LabelChip } from "./LabelsDialog";

/**
 * The full-page library, reached from the header link and from "Back to
 * songs" on a song. This is where the per-song management actions live:
 * favorite, labels, copy text, visibility, share, delete.
 */
export default function LeadSheetList() {
  const portal = useSongbookPortal();
  const {
    user,
    authLoading,
    listReady,
    sheets,
    sortedSheets,
    visibleSheets,
    offline,
    cachedIds,
    favoriteError,
    query,
    setQuery,
    libraryLabels,
    labelFilter,
    setLabelFilter,
    density,
    setDensity,
    sortOrder,
    setSortOrder,
    createSheet,
    setVisibility,
    toggleFavorite,
    setLabels,
    deleteSheet,
  } = useLeadSheetLibrary();
  const [labelingId, setLabelingId] = useState<string | null>(null);
  const labeling = labelingId ? sheets.find((s) => s.id === labelingId) : undefined;
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sharedId, setSharedId] = useState<string | null>(null);
  const router = useRouter();

  // The songs on screen when the library opens get their pages fetched
  // while you look, so the first tap opens one at once; the rest warm on
  // hover or touch (onWarm below).
  const firstIds = visibleSheets.slice(0, 9).map((s) => s.id).join(",");
  useEffect(() => {
    if (!firstIds) return;
    const run = () => firstIds.split(",").forEach((id) => warmSong(router, id));
    if (typeof requestIdleCallback === "function") {
      const handle = requestIdleCallback(run, { timeout: 2000 });
      return () => cancelIdleCallback(handle);
    }
    const timer = setTimeout(run, 500);
    return () => clearTimeout(timer);
  }, [firstIds, router]);

  const handleCreateSheet = useCallback(async () => {
    const id = await createSheet();
    if (id) router.push(`/music/songwriter/${id}/edit`);
  }, [createSheet, router]);

  // Every song by name, plus the one thing you do when none of them is what
  // you wanted. Rebuilt whenever the library or the create action changes —
  // handleCreateSheet is a fresh closure each render, so this recomputes
  // every render too; the list is short and off the hot path, so that's fine.
  const commands = useMemo(
    () => [
      {
        id: "song:new",
        label: "Create song",
        group: "Library",
        keywords: "new add write",
        run: (): void => void handleCreateSheet(),
      },
      ...sortedSheets.map((sheet) => ({
        id: `song:${sheet.id}`,
        label: sheet.title || "Untitled",
        group: "Songs",
        hint: [sheet.key, sheet.tempo ? `${sheet.tempo} bpm` : null].filter(Boolean).join("  "),
        run: (): void => goTo(router, `/music/songwriter/${sheet.id}/preview`),
      })),
    ],
    [sortedSheets, router, handleCreateSheet]
  );
  useCommands("library", commands);

  async function handleCopyText(sheet: LeadSheet) {
    await navigator.clipboard.writeText(getPlainText(sheet));
    setCopiedId(sheet.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleShare(sheet: LeadSheet) {
    // A private song's share link opens for nobody, so sharing it is what
    // makes it unlisted — the visibility picker is there for dialing it back,
    // not for remembering to open it up first.
    // The copy comes first, while the tap still counts as the reason for it;
    // the visibility change shows at once and saves behind it.
    await navigator.clipboard.writeText(`${window.location.origin}/music/songwriter/share/${sheet.id}`);
    if ((sheet.visibility ?? "private") === "private") void setVisibility(sheet, "unlisted");
    track("share", { method: "link", content_type: "song", item_id: sheet.id });
    setSharedId(sheet.id);
    setTimeout(() => setSharedId(null), 2000);
  }

  if (authLoading) {
    return (
      <div className='flex flex-col flex-1 min-h-0'>
        <div className='flex-1 flex items-center justify-center text-ink-muted'>Loading...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className='flex flex-col flex-1 min-h-0'>
        <div className='flex-1 flex flex-col items-center justify-center text-center'>
          <p className='text-ink-muted mb-6'>Sign in to create and manage your lead sheets.</p>
          <Link
            data-track='songwriter.sign-in'
            href='/login?returnTo=%2Fsongwriter'
            className='inline-block rounded-md bg-surface-base px-6 py-2 text-sm font-medium text-primary-text'
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const gridView = density === "comfortable";

  return (
    <div data-track-view='songwriter.songs' className='flex flex-col flex-1 min-h-0'>
      {/* No scroll box of its own: #main-content (app/layout.tsx) scrolls the
          page, and a second one here showed two scrollbars side by side. */}
      <div className='flex-1'>
        {/* Laid out for a tablet held either way: two columns of cards in
            portrait, three in landscape, every control at least 44px tall,
            and nothing that only appears on hover. */}
        <div className='sticky top-0 z-10 border-b border-line-subtle bg-surface-base/95 backdrop-blur-sm'>
          <div className='flex w-full flex-col gap-3 px-4 py-4 sm:px-6'>
            <div className='flex items-center justify-between gap-3'>
              <div className='flex min-w-0 items-baseline gap-2'>
                <h1 className='font-display text-24 font-semibold text-ink-primary'>Songs</h1>
                {listReady && <span className='text-15 text-ink-muted'>{sheets.length}</span>}
                {offline && <OfflineBadge />}
              </div>
              <Button data-track='songwriter.new-song' variant='primary' size='lg' onClick={handleCreateSheet}>
                <Plus className='h-5 w-5' />
                New song
              </Button>
            </div>
            <div className='flex items-center gap-2'>
              <div className='relative min-w-0 flex-1'>
                <Search className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted' />
                <input
                  data-track='songwriter.search-by-title-artist'
                  type='search'
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder='Search by title, artist or label'
                  aria-label='Search by title, artist or label'
                  data-testid='library-search'
                  className='h-11 w-full rounded-md border border-line-subtle bg-surface-raised pl-9 pr-3 text-16 text-ink-primary placeholder:text-ink-muted focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus'
                />
              </div>
              <Select.Root value={sortOrder} onValueChange={(v) => setSortOrder(v as SortOrder)}>
                <Select.Trigger
                  aria-label='Sort songs'
                  title='Favorites stay at the top either way'
                  data-testid='library-sort'
                  className='h-11 min-w-32'
                />
                <Select.Content container={portal} position='popper' sideOffset={4}>
                  <Select.Item value='alphabetical'>A–Z</Select.Item>
                  <Select.Item value='recent'>Recently updated</Select.Item>
                </Select.Content>
              </Select.Root>
              <div
                role='group'
                aria-label='View'
                data-testid='library-density'
                className='flex h-11 shrink-0 rounded-md border border-line-subtle bg-surface-raised p-0.5'
              >
                {(
                  [
                    { value: "comfortable", label: "Cards", Icon: LayoutGrid },
                    { value: "compact", label: "List", Icon: List },
                  ] as const
                ).map(({ value, label, Icon }) => (
                  <button
                    data-track='songwriter.density'
                    key={value}
                    type='button'
                    aria-pressed={density === value}
                    onClick={() => setDensity(value)}
                    className={`flex items-center gap-1.5 rounded-sm px-3 text-15 font-medium transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus ${
                      density === value
                        ? "bg-surface-overlay text-ink-primary"
                        : "text-ink-muted hover:text-ink-primary"
                    }`}
                  >
                    <Icon className='h-4 w-4' />
                    <span className='hidden sm:inline'>{label}</span>
                    <span className='sr-only sm:hidden'>{label}</span>
                  </button>
                ))}
              </div>
            </div>
            {libraryLabels.length > 0 && (
              <div role='group' aria-label='Filter by label' data-testid='label-filter' className='flex flex-wrap gap-1.5'>
                {libraryLabels.map((label) => {
                  const on = labelFilter?.toLowerCase() === label.toLowerCase();
                  return (
                    <button
                      data-track='songwriter.label-filter'
                      key={label.toLowerCase()}
                      type='button'
                      aria-pressed={on}
                      onClick={() => setLabelFilter(on ? null : label)}
                      className={`min-h-9 rounded-full border px-3 text-13 font-medium transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus ${
                        on
                          ? "border-transparent bg-primary-solid text-ink-on-primary"
                          : "border-line-subtle bg-surface-raised text-ink-primary hover:border-line-strong"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
            {favoriteError && <p className='text-sm font-medium text-danger'>{favoriteError}</p>}
            <DeletedToast />
          </div>
        </div>

        <div className='w-full px-4 py-4 sm:px-6 sm:py-6'>
          {!listReady ? (
            // Only until this device's saved copy is read (a few milliseconds),
            // so "No songs yet" never flashes over a full library.
            <div className='py-24' aria-busy='true' />
          ) : sheets.length === 0 ? (
            <div className='flex flex-col items-center justify-center gap-4 py-24 text-center text-ink-muted'>
              <Music className='h-12 w-12 opacity-40' />
              <p className='text-16'>No songs yet.</p>
              <Button data-track='songwriter.write-your-first-song' variant='primary' size='lg' onClick={handleCreateSheet}>
                <Plus className='h-5 w-5' />
                Write your first song
              </Button>
            </div>
          ) : visibleSheets.length === 0 ? (
            <p className='py-16 text-center text-15 text-ink-muted'>
              No songs match &ldquo;{query}&rdquo;{labelFilter ? ` with the label ${labelFilter}` : ""}.
            </p>
          ) : (
            <ul
              className={
                gridView
                  ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
                  : "flex flex-col divide-y divide-line-subtle rounded-lg border border-line-subtle bg-surface-raised"
              }
            >
              {visibleSheets.map((sheet) => (
                <SongCard
                  key={sheet.id}
                  sheet={sheet}
                  layout={gridView ? "card" : "row"}
                  offlineReady={!offline && cachedIds.has(sheet.id)}
                  copied={copiedId === sheet.id}
                  shared={sharedId === sheet.id}
                  portal={portal}
                  onOpen={() => goTo(router, `/music/songwriter/${sheet.id}/preview`)}
                  onEdit={() => goTo(router, `/music/songwriter/${sheet.id}/edit`)}
                  onWarm={() => warmSong(router, sheet.id)}
                  onFavorite={() => toggleFavorite(sheet)}
                  onLabels={() => setLabelingId(sheet.id)}
                  onCopy={() => handleCopyText(sheet)}
                  onShare={() => handleShare(sheet)}
                  onVisibility={(next) => void setVisibility(sheet, next)}
                  // No confirm: the delete waits behind an Undo (DeletedToast).
                  onDelete={() => deleteSheet(sheet.id)}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
      {labeling && (
        <LabelsDialog
          sheet={labeling}
          suggestions={libraryLabels}
          onSave={(labels) => void setLabels(labeling, labels)}
          onClose={() => setLabelingId(null)}
        />
      )}
    </div>
  );
}

const VISIBILITY_ICONS = { private: Lock, unlisted: Link2, public: Globe } as const;

function SongCard({
  sheet,
  layout,
  offlineReady,
  copied,
  shared,
  portal,
  onOpen,
  onEdit,
  onWarm,
  onFavorite,
  onLabels,
  onCopy,
  onShare,
  onVisibility,
  onDelete,
}: {
  sheet: LeadSheet;
  layout: "card" | "row";
  offlineReady: boolean;
  copied: boolean;
  shared: boolean;
  portal: HTMLElement | null | undefined;
  onOpen: () => void;
  onEdit: () => void;
  /** A finger or pointer is on the song: get its pages ready before the tap lands. */
  onWarm: () => void;
  onFavorite: () => void;
  onLabels: () => void;
  onCopy: () => void;
  onShare: () => void;
  onVisibility: (next: Visibility) => void;
  onDelete: () => void;
}) {
  const favorite = !!sheet.metadata?.favorite;
  const visibility = sheet.visibility ?? "private";
  const VisIcon = VISIBILITY_ICONS[visibility];
  const visLabel = VISIBILITIES.find((v) => v.value === visibility)?.label;
  const card = layout === "card";
  const labels = labelsOf(sheet.metadata);

  const meta = (
    <div className='flex flex-wrap items-center gap-1.5 text-12 text-ink-muted'>
      {sheet.key && <span className='rounded-sm bg-surface-overlay px-1.5 py-0.5 font-medium text-ink-primary'>{sheet.key}</span>}
      {sheet.tempo && <span className='rounded-sm bg-surface-overlay px-1.5 py-0.5'>{sheet.tempo} BPM</span>}
      {!!sheet.capo && sheet.capo > 0 && (
        <span className='rounded-sm bg-surface-overlay px-1.5 py-0.5' data-testid='song-capo'>
          Capo {sheet.capo}
        </span>
      )}
      <span className='inline-flex items-center gap-1 rounded-sm bg-surface-overlay px-1.5 py-0.5' title={`Visibility: ${visLabel}`}>
        <VisIcon className='h-3 w-3' />
        {visLabel}
      </span>
      {offlineReady && (
        <span className='inline-flex items-center gap-1' title='Offline ready'>
          <Download className='h-3 w-3' />
          <span className='sr-only'>Offline ready</span>
        </span>
      )}
      {labels.map((label) => (
        <LabelChip key={label.toLowerCase()} label={label} />
      ))}
    </div>
  );

  const star = (
    <Button
      data-track='songwriter.favorite'
      size='icon-lg'
      variant='ghost'
      onClick={onFavorite}
      title={favorite ? "Remove from favorites" : "Keep this song at the top"}
      aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
      aria-pressed={favorite}
      className={`h-11 w-11 shrink-0 ${favorite ? "text-primary-text" : ""}`}
    >
      <Star className='h-5 w-5' fill={favorite ? "currentColor" : "none"} />
    </Button>
  );

  const actions = (
    <div className='flex shrink-0 items-center gap-2'>
      <Button data-track='songwriter.edit' variant='secondary' size='lg' onClick={onEdit} className='h-11'>
        <Pencil className='h-4 w-4' />
        Edit
      </Button>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          <Button data-track='songwriter.more' variant='ghost' size='icon-lg' aria-label={`More for ${sheet.title || "this song"}`} className='h-11 w-11'>
            <MoreHorizontal className='h-5 w-5' />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content data-track-view='songwriter.dropdown-menu' container={portal} align='end' size='2' className='min-w-56'>
          <DropdownMenu.Item onSelect={onLabels} className='h-10'>
            <Tag className='h-4 w-4' />
            {labels.length ? "Edit labels" : "Add labels"}
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={onCopy} className='h-10'>
            {copied ? <Check className='h-4 w-4' /> : <Copy className='h-4 w-4' />}
            {copied ? "Copied!" : "Copy text"}
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={onShare} className='h-10'>
            {shared ? <Check className='h-4 w-4' /> : <Link2 className='h-4 w-4' />}
            {shared ? "Link copied!" : "Copy share link"}
          </DropdownMenu.Item>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger className='h-10'>
              <VisIcon className='h-4 w-4' />
              Visibility: {visLabel}
            </DropdownMenu.SubTrigger>
            <DropdownMenu.SubContent container={portal} className='min-w-72'>
              {VISIBILITIES.map((option) => (
                <DropdownMenu.Item key={option.value} onSelect={() => onVisibility(option.value)} className='h-auto py-2'>
                  <span className='flex-1'>
                    <span className='block'>{option.label}</span>
                    <span className='block text-12 opacity-70'>{option.help}</span>
                  </span>
                  {option.value === visibility && <Check className='h-4 w-4' />}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.SubContent>
          </DropdownMenu.Sub>
          <DropdownMenu.Separator />
          <DropdownMenu.Item color='red' onSelect={onDelete} className='h-10'>
            <Trash2 className='h-4 w-4' />
            Delete
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>
  );

  // The title area is one big button: tapping a song opens it.
  const body = (
    <button
      data-track='songwriter.open'
      type='button'
      onClick={onOpen}
      className='flex min-w-0 flex-1 flex-col items-start gap-1.5 rounded-md text-left focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus'
    >
      <span className={`font-semibold text-ink-primary ${card ? "line-clamp-2 text-17" : "truncate text-16"} max-w-full`}>
        {sheet.title || "Untitled"}
      </span>
      {sheet.artist && <span className='max-w-full truncate text-13 text-ink-muted'>{sheet.artist}</span>}
      <SongAttribution song={sheet} />
      {meta}
    </button>
  );

  if (!card) {
    return (
      <li onPointerEnter={onWarm} onTouchStart={onWarm} className='flex items-center gap-2 px-2 py-2 transition-colors hover:bg-surface-overlay active:bg-surface-overlay sm:px-3'>
        {star}
        {body}
        <span className='hidden shrink-0 text-12 text-ink-muted md:inline'>{timeAgo(sheet.updated_at)}</span>
        {actions}
      </li>
    );
  }

  return (
    <li onPointerEnter={onWarm} onTouchStart={onWarm} className='flex flex-col rounded-lg border border-line-subtle bg-surface-raised transition-colors hover:border-line-strong active:bg-surface-overlay'>
      <div className='flex items-start gap-1 p-4 pr-2'>
        {body}
        {star}
      </div>
      <div className='mt-auto flex items-center justify-between gap-2 border-t border-line-subtle px-4 py-2.5'>
        <span className='text-12 text-ink-muted'>Updated {timeAgo(sheet.updated_at)}</span>
        {actions}
      </div>
    </li>
  );
}
