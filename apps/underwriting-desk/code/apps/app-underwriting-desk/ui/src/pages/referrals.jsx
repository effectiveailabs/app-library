import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ReferralRow } from '@/components/referral';
import { InsuredAvatar, StatusBadge } from '@/components/status';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  loadDesk,
  money,
  plural,
  priceOf,
  problemText,
  signoffsOf,
  standing,
  useDesk,
} from '@/lib/desk';

export function ReferralsPage() {
  const s = useDesk();
  const [error, setError] = useState(null);
  useEffect(() => {
    loadDesk().catch(setError);
  }, [s.programId]);
  if (error) return <div className="text-sm text-destructive">{problemText(error)}</div>;
  if (!s.subs) return <Skeleton className="h-96 rounded-xl" />;

  const waiting = s.subs
    .map((sub) => ({ sub, refers: signoffsOf(sub) }))
    .filter((w) => w.refers.length);
  const total = waiting.reduce((n, w) => n + w.refers.length, 0);

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Referrals</h1>
        <p className="text-sm text-muted-foreground">
          Sign-offs the program's rules wait on · {plural(total, 'waiting', 'waiting')} across{' '}
          {plural(waiting.length, 'account')}.
        </p>
      </div>
      {waiting.length ? (
        waiting.map(({ sub, refers }) => {
          const price = money(priceOf(sub));
          return (
            <Card
              key={sub.id}
              className="gap-0 py-0"
              data-testid="referral-card"
              data-insured={sub.title}
            >
              <CardHeader className="border-b px-5 py-4 [.border-b]:pb-4">
                <div className="flex items-center gap-3">
                  <InsuredAvatar name={sub.title} />
                  <div className="grid gap-0.5">
                    <CardTitle>
                      <a className="hover:underline" href={`#/submissions/${sub.id}`}>
                        {sub.title}
                      </a>
                    </CardTitle>
                    <CardDescription>
                      {price ? `${price} indicated premium` : 'Not yet rated'}
                    </CardDescription>
                  </div>
                </div>
                <CardAction className="flex items-center gap-2">
                  <StatusBadge col={standing(sub).col} />
                  <Badge variant="outline">{plural(refers.length, 'referral')}</Badge>
                </CardAction>
              </CardHeader>
              {refers.map((q) => (
                <ReferralRow key={q.path} sub={sub} q={q} />
              ))}
            </Card>
          );
        })
      ) : (
        <Card>
          <CardContent className="grid place-items-center gap-3 py-12 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-muted">
              <ShieldCheck className="size-5 text-muted-foreground" />
            </div>
            <div className="font-medium">No referrals waiting</div>
            <div className="text-sm text-muted-foreground">
              A referral shows here when one of the program's rules needs a sign-off.
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
