import type { Metadata } from "next";
import Link from "next/link";
import { PROTOTYPES } from "./_lib/registry";

export const metadata: Metadata = {
  title: "Prototypes",
  description: "Small working demos with sample data.",
  robots: { index: false, follow: false },
};

export default function PrototypesPage() {
  return (
    <main data-track-view='prototypes.page' className='mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-5 py-8 sm:px-6 sm:py-12'>
      <div className='flex flex-col gap-2'>
        <h1 className='font-display text-24 font-semibold text-ink-primary sm:text-32'>Prototypes</h1>
        <p className='max-w-2xl text-15 text-ink-muted'>Small working demos with sample data. Nothing entered in them is saved.</p>
      </div>
      <ul className='flex flex-col gap-3'>
        {PROTOTYPES.map((p) => (
          <li key={p.slug}>
            <Link
              data-track='prototypes.open'
              href={`/prototypes/${p.slug}`}
              className='flex flex-col gap-1 rounded-lg border border-line-subtle bg-surface-raised px-4 py-4 transition-colors hover:border-line-strong focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
            >
              <span className='font-semibold text-ink-primary'>{p.name}</span>
              <span className='text-sm text-ink-muted'>{p.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
