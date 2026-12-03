import { ArrowUpRight, ChevronRight, Inbox } from 'lucide-react';
import { useEffect, useState } from 'react';
import { InsuredAvatar, StageMini, StatusBadge } from '@/components/status';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CUSTOMER } from '@/customer';
import {
  ago,
  amount,
  COLUMNS,
  cap,
  loadDesk,
  money,
  plural,
  priceOf,
  problemText,
  program,
  signoffsOf,
  standing,
  store,
  useDesk,
} from '@/lib/desk';
import { go } from '@/lib/router';

const ORDER = ['referred', 'review', 'info', 'ready', 'new', 'declined', 'done'];

export function SubmissionsPage({ onNew }) {
  const s = useDesk();
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState(store.get('filter', 'open'));

  useEffect(() => {
    loadDesk().catch(setError);
  }, [s.programId]);

  if (error) return <div className="text-sm text-destructive">{problemText(error)}</div>;
  if (!s.subs)
    return (
      <div className="grid gap-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-[420px] rounded-xl" />
      </div>
    );

  const query = String(store.get('search', '') ?? '').toLowerCase();
  const rows = s.subs
    .map((sub) => ({ sub, st: standing(sub), price: priceOf(sub) }))
    .filter(
      (r) =>
        !query ||
        r.sub.title.toLowerCase().includes(query) ||
        (r.sub.controlNumber ?? '').toLowerCase().includes(query),
    )
    .sort(
      (a, b) =>
        ORDER.indexOf(a.st.col) - ORDER.indexOf(b.st.col) ||
        (b.sub.receivedAt ?? b.sub.createdAt ?? '').localeCompare(
          a.sub.receivedAt ?? a.sub.createdAt ?? '',
        ),
    );
  const count = (col) => rows.filter((r) => r.st.col === col).length;
  const open = rows.filter((r) => r.st.col !== 'declined' && r.st.col !== 'done');
  const priced = open.filter((r) => amount(r.price));
  const pipeline = priced.reduce((n, r) => n + amount(r.price), 0);
  const referrals = rows.reduce((n, r) => n + signoffsOf(r.sub).length, 0);
  const shown = rows.filter((r) =>
    filter === 'all'
      ? true
      : filter === 'open'
        ? r.st.col !== 'declined' && r.st.col !== 'done'
        : r.st.col === filter,
  );

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Submissions</h1>
          <p className="text-sm text-muted-foreground">
            {program()?.name}
            {CUSTOMER.line ? ` · ${CUSTOMER.line}` : ''} · worked against the program's own rules
            and rating.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Open submissions"
          value={open.length}
          note={`${count('info')} need information · ${count('review')} in review`}
        />
        <Stat
          label="Indicated premium"
          value={pipeline ? money(pipeline) : '—'}
          note={`Across ${plural(priced.length, 'rated account')}`}
          badge={priced.length ? `${priced.length} rated` : null}
        />
        <Stat
          label="Awaiting sign-off"
          value={referrals}
          note="Referrals the program raised"
          onClick={() => go('#/referrals')}
        />
        <Stat
          label="Declined"
          value={count('declined')}
          note="Outside appetite or declined by an underwriter"
        />
      </div>

      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <Tabs
            value={filter}
            onValueChange={(v) => {
              setFilter(v);
              store.set('filter', v);
            }}
          >
            <TabsList>
              <TabsTrigger value="open">
                Open <Count n={open.length} />
              </TabsTrigger>
              {COLUMNS.filter((c) => c.id !== 'new').map((c) => (
                <TabsTrigger key={c.id} value={c.id} className="hidden lg:inline-flex">
                  {c.title} <Count n={count(c.id)} />
                </TabsTrigger>
              ))}
              <TabsTrigger value="all">
                All <Count n={rows.length} />
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <span className="text-xs text-muted-foreground">Updated {ago(s.loadedAt)}</span>
        </div>
        {shown.length ? (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Insured</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden xl:table-cell">Progress</TableHead>
                <TableHead>Next step</TableHead>
                <TableHead className="text-right">Premium</TableHead>
                <TableHead className="hidden text-right lg:table-cell">Received</TableHead>
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map(({ sub, st, price }) => (
                <TableRow
                  key={sub.id}
                  data-testid="submission-row"
                  className="cursor-pointer"
                  onClick={() => go(`#/submissions/${sub.id}`)}
                >
                  <TableCell className="py-3 pl-4">
                    <div className="flex items-center gap-3">
                      <InsuredAvatar name={sub.title} />
                      <div className="grid leading-tight">
                        <span className="font-medium">{sub.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {cap((sub.businessType ?? 'new').replace(/_/g, ' '))}
                          {sub.controlNumber ? ` · ${sub.controlNumber}` : ''}
                          {sub.requestedEffectiveDate
                            ? ` · eff. ${new Date(`${sub.requestedEffectiveDate}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                            : ''}
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge col={st.col} />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <StageMini sub={sub} />
                  </TableCell>
                  <TableCell className="max-w-[340px] whitespace-normal">
                    <span className="line-clamp-2 text-sm text-muted-foreground">{st.why}</span>
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {money(price) ?? <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="hidden text-right text-sm text-muted-foreground lg:table-cell">
                    {ago(sub.receivedAt ?? sub.createdAt)}
                  </TableCell>
                  <TableCell className="pr-4">
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="grid place-items-center gap-3 px-6 py-16 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-muted">
              <Inbox className="size-5 text-muted-foreground" />
            </div>
            <div className="grid gap-1">
              <div className="font-medium">
                {s.subs.length ? 'Nothing here' : 'No submissions yet'}
              </div>
              <div className="text-sm text-muted-foreground">
                {s.subs.length
                  ? 'No submission matches this view.'
                  : 'Start one here, or send the broker’s email to the program’s intake address.'}
              </div>
            </div>
            {!s.subs.length && (
              <Button size="sm" onClick={onNew}>
                New submission
              </Button>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

const Count = ({ n }) => (
  <span className="ml-1 text-xs text-muted-foreground tabular-nums">{n}</span>
);

function Stat({ label, value, note, badge, onClick }) {
  return (
    <Card
      className={onClick ? 'cursor-pointer gap-3 transition-shadow hover:shadow-md' : 'gap-3'}
      onClick={onClick}
    >
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl font-semibold tracking-tight tabular-nums">
          {value}
        </CardTitle>
        {(badge || onClick) && (
          <CardAction>
            {badge ? (
              <Badge variant="outline">{badge}</Badge>
            ) : (
              <ArrowUpRight className="size-4 text-muted-foreground" />
            )}
          </CardAction>
        )}
      </CardHeader>
      <CardFooter className="text-sm text-muted-foreground">{note}</CardFooter>
    </Card>
  );
}
