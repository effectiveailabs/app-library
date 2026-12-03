import { useEffect, useState } from 'react';
import { NewSubmissionDialog } from '@/components/new-submission';
import { Shell } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { problemText, ready, start, useDesk } from '@/lib/desk';
import { go, useRoute } from '@/lib/router';
import { ProgramPage } from '@/pages/program';
import { ReferralsPage } from '@/pages/referrals';
import { SettingsPage } from '@/pages/settings';
import { SubmissionPage } from '@/pages/submission';
import { SubmissionsPage } from '@/pages/submissions';

export default function App() {
  useDesk();
  const route = useRoute();
  const [booted, setBooted] = useState(false);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    start()
      .catch(setError)
      .finally(() => setBooted(true));
  }, []);
  useEffect(() => {
    if (booted && !ready() && route.page !== 'settings') go('#/settings');
  }, [booted, route.page]);

  let body;
  if (!booted) body = <Loading />;
  else if (error) body = <Problem title="The desk could not start" error={error} />;
  else if (route.page === 'submissions' && route.id)
    body = <SubmissionPage id={route.id} tab={route.tab ?? 'overview'} />;
  else if (route.page === 'referrals') body = <ReferralsPage />;
  else if (route.page === 'program') body = <ProgramPage />;
  else if (route.page === 'settings') body = <SettingsPage />;
  else body = <SubmissionsPage onNew={() => setCreating(true)} />;

  return (
    <TooltipProvider>
      <Shell route={route} onNew={() => setCreating(true)}>
        {body}
      </Shell>
      <NewSubmissionDialog open={creating} onOpenChange={setCreating} />
      <Toaster position="bottom-right" richColors closeButton />
    </TooltipProvider>
  );
}

export function Loading() {
  return (
    <div className="grid gap-4">
      <Skeleton className="h-8 w-56" />
      <div className="grid grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-96" />
    </div>
  );
}

export function Problem({ title, error }) {
  return (
    <Card className="border-destructive/30">
      <CardContent className="grid gap-2">
        <div className="font-semibold">{title}</div>
        <div className="text-sm text-muted-foreground">{problemText(error)}</div>
        {!ready() && (
          <div>
            <Button variant="outline" size="sm" onClick={() => go('#/settings')}>
              Open settings
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
