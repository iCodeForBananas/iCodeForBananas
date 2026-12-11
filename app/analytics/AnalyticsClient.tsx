"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useAuth } from "@/app/hooks/useAuth";
import BentoPageLayout from "@/app/components/BentoPageLayout";
import PageLoading from "@/app/components/PageLoading";
import { Bento } from "@/app/components/ui/bento";
import { Button } from "@/app/components/ui/button";
import type { AnalyticsTab } from "./_lib/tabs";

// The events live in localStorage, so there is nothing to render on the server.
// Loaded only once someone is signed in, so signed-out visitors never get the code.
const AnalyticsContent = dynamic(() => import("./_components/AnalyticsContent"), { ssr: false });

/** Analytics is for signed-in people only. */
export default function AnalyticsClient({ tab }: { tab: AnalyticsTab }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoading />;
  if (!user) {
    return (
      <BentoPageLayout title='User Journeys'>
        <Bento className='mx-auto max-w-md text-center'>
          <p className='text-15 font-semibold text-ink-primary'>Sign in to see analytics</p>
          <p className='mt-2 text-13 text-ink-muted'>User journeys are only shown to signed-in accounts.</p>
          <div className='mt-4 flex justify-center'>
            <Button asChild variant='primary'>
              <Link data-track='analytics.sign-in' href='/login?returnTo=/analytics'>
                Sign in
              </Link>
            </Button>
          </div>
        </Bento>
      </BentoPageLayout>
    );
  }
  return <AnalyticsContent tab={tab} />;
}
