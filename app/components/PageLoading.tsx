/**
 * What a route shows while the server renders it. Every route whose page is
 * rendered per request has a loading.tsx that returns this, so the router can
 * prefetch it and switch on the click instead of after a server round trip.
 */
export default function PageLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className='flex flex-1 items-center justify-center bg-surface-base p-8 text-14 text-ink-muted' role='status' aria-live='polite'>
      {label}
    </div>
  );
}
