"use client";

import { Text } from "@radix-ui/themes";

/**
 * A labelled control row. Every one sits on the same four columns — label,
 * step down, value, step up — so down the whole sidebar the labels, the
 * buttons and the values each line up and the column reads at a glance.
 * Children fill columns two to four; a control that isn't a stepper spans them.
 */
export function ControlRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className='grid grid-cols-[4.5rem_2.5rem_minmax(0,1fr)_2.5rem] items-center gap-x-2 px-3 py-2 print:hidden'>
      <Text size='2' weight='medium' className='select-none'>
        {label}
      </Text>
      {children}
    </div>
  );
}
