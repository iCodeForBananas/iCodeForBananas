/**
 * What a route shows while the server renders it. Every route whose page is
 * rendered per request (or, for a song, on its first request) has a
 * loading.tsx that returns this, so the router can prefetch it and switch on
 * the click instead of after a server round trip. Also what a static page
 * that needs to know who is signed in shows until it does.
 */
export default function PageLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className='flex flex-1 items-center justify-center bg-surface-base p-8 text-14 text-ink-muted' role='status' aria-live='polite'>
      {label}
    </div>
  );
}
