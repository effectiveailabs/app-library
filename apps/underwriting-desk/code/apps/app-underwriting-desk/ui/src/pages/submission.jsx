import {
  AlertTriangle,
  CalendarDays,
  Check,
  ExternalLink,
  FileText,
  MoreHorizontal,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ReferralRow } from '@/components/referral';
import { InsuredAvatar, StatusBadge, Stepper } from '@/components/status';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  acceptProposals,
  bind,
  COLUMNS,
  cap,
  coerce,
  decline,
  dismissProposals,
  extract,
  extractionDone,
  fmtDate,
  fmtTime,
  inputSchema,
  inputsOf,
  isFinal,
  loadDocuments,
  loadExtraction,
  loadLog,
  loadSubmission,
  mayAct,
  mayTake,
  money,
  openSubmission,
  outcomeLabel,
  pathLabel,
  plural,
  priceOf,
  problemText,
  programInputs,
  quote,
  quotePrice,
  roleLabel,
  S,
  setValues,
  show,
  showOutcome,
  signoffsOf,
  stageText,
  standing,
  standingQuote,
  startingInputs,
  upload,
  useDesk,
} from '@/lib/desk';
import { go } from '@/lib/router';

const RUNNING = ['queued', 'running'];

/** Runs one action, with a toast for how it went. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const run = async (fn, done) => {
    setBusy(true);
    try {
      const res = await fn();
      if (done) toast.success(done);
      return res;
    } catch (error) {
      toast.error('Not saved', { description: problemText(error) });
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

export function SubmissionPage({ id, tab }) {
  const s = useDesk();
  const [error, setError] = useState(null);
  const sub = s.details.get(id);
  const reading =
    sub && (sub.stage === 'extracting' || RUNNING.includes(sub.latestExtraction?.status));

  useEffect(() => {
    let live = true;
    loadSubmission(id)
      .then((sub) => live && openSubmission(sub))
      .catch((e) => live && setError(e));
    return () => {
      live = false;
    };
  }, [id]);
  // While the documents are being read, the page follows the extraction.
  useEffect(() => {
    if (!reading) return;
    const timer = setInterval(() => loadSubmission(id).catch(() => null), 5000);
    return () => clearInterval(timer);
  }, [id, reading]);

  if (error) return <div className="text-sm text-destructive">{problemText(error)}</div>;
  if (!sub)
    return (
      <div className="grid gap-6">
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </div>
    );

  const current = tab === 'documents' || tab === 'history' ? tab : 'overview';
  return (
    <div className="grid gap-6">
      <Header sub={sub} />
      <Card>
        <CardContent>
          <Stepper sub={sub} />
        </CardContent>
      </Card>
      <Tabs value={current} onValueChange={(v) => go(`#/submissions/${id}/${v}`)}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
      </Tabs>
      {current === 'overview' && <Overview sub={sub} reading={reading} />}
      {current === 'documents' && <Documents sub={sub} />}
      {current === 'history' && <History sub={sub} />}
    </div>
  );
}

function Header({ sub }) {
  const st = standing(sub);
  const { busy, run } = useAction();
  const [dialog, setDialog] = useState(null);
  const offer = standingQuote(sub);
  const final = isFinal(sub);
  const canQuote = sub.stage === 'ready_to_quote' || (sub.stage === 'quoted' && !offer);
  return (
    <div className="flex flex-wrap items-start gap-4">
      <InsuredAvatar name={sub.title} className="size-12 rounded-xl text-sm" />
      <div className="grid min-w-0 flex-1 gap-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight">{sub.title}</h1>
          <StatusBadge col={st.col} />
          {sub.stage && stageText(sub.stage) !== COLUMNS.find((c) => c.id === st.col)?.title && (
            <Badge variant="outline">{stageText(sub.stage)}</Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span>{cap((sub.businessType ?? 'new').replace(/_/g, ' '))}</span>
          {sub.controlNumber && <span>Ref. {sub.controlNumber}</span>}
          {sub.requestedEffectiveDate && (
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-3.5" />
              Effective {fmtDate(sub.requestedEffectiveDate)}
            </span>
          )}
          <span>Received {fmtDate(sub.receivedAt ?? sub.createdAt)}</span>
          {sub.programId && (
            <span className="flex items-center gap-1.5">
              <FileText className="size-3.5" />
              {S.programs?.find((p) => p.id === sub.programId)?.name ?? sub.programId}
              {sub.releaseVersion ? ` · release ${sub.releaseVersion}` : ''}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {!final && (
          <Button
            variant="outline"
            disabled={busy || !mayTake('refuse')}
            title={mayTake('refuse') ? undefined : 'Needs a role on this program'}
            onClick={() => setDialog('decline')}
          >
            Decline
          </Button>
        )}
        {!final && offer && (
          <Button
            disabled={busy || !mayTake('accept')}
            title={mayTake('accept') ? undefined : 'Needs a role on this program'}
            onClick={() => setDialog('bind')}
          >
            <Check />
            Bind {offer.name}
          </Button>
        )}
        {!final && !offer && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button
                  disabled={busy || !canQuote || !mayTake('offer')}
                  data-testid="quote"
                  onClick={() => run(() => quote(sub), 'Quoted')}
                >
                  <Check />
                  Quote
                </Button>
              </span>
            </TooltipTrigger>
            {!canQuote && (
              <TooltipContent>
                The program quotes once every answer is in and no rule holds it
              </TooltipContent>
            )}
          </Tooltip>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="More">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => loadSubmission(sub.id).catch(() => null)}>
              <RefreshCw />
              Reload
            </DropdownMenuItem>
            {offer && !final && mayTake('offer') && (
              <DropdownMenuItem onSelect={() => run(() => quote(sub), 'Quoted again')}>
                <Check />
                Quote again
              </DropdownMenuItem>
            )}
            {sub.webUrl && (
              <DropdownMenuItem onSelect={() => window.open(sub.webUrl, '_blank', 'noopener')}>
                <ExternalLink />
                Open in Effective
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <DecisionDialog sub={sub} kind={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}

function DecisionDialog({ sub, kind, onClose }) {
  const [because, setBecause] = useState('');
  const { busy, run } = useAction();
  const offer = standingQuote(sub);
  useEffect(() => setBecause(''), [kind]);
  const declining = kind === 'decline';
  return (
    <Dialog open={Boolean(kind)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{declining ? 'Decline the submission' : `Bind ${offer?.name}`}</DialogTitle>
          <DialogDescription>
            {declining
              ? sub.declines?.length
                ? `The program declines it: ${sub.declines.map((d) => d.message).join('; ')}.`
                : 'Declined on your own judgment, where the program lets your role decline.'
              : `Binds ${offer?.name} at ${money(quotePrice(offer)) ?? 'its quoted price'}. The log ends as accepted.`}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          autoFocus
          rows={4}
          value={because}
          onChange={(e) => setBecause(e.target.value)}
          placeholder={declining ? 'Why it is declined' : 'A note for the file (optional)'}
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={declining ? 'destructive' : 'default'}
            disabled={busy || (declining && !because.trim())}
            onClick={async () => {
              const res = await run(
                () =>
                  declining
                    ? decline(sub, because.trim())
                    : bind(sub, offer.name, because.trim() || undefined),
                declining ? 'Declined' : 'Bound',
              );
              if (res) onClose();
            }}
          >
            {declining ? 'Decline' : 'Bind'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---- Overview ---------------------------------------------------------------------

function Overview({ sub, reading }) {
  const inputs = inputsOf(sub).length ? inputsOf(sub) : startingInputs(sub);
  const refers = signoffsOf(sub);
  const proposals = inputs.filter((q) => q.proposed?.length);
  const { busy, run } = useAction();
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
      <div className="grid gap-6">
        <FirstProposals sub={sub} />
        {reading && (
          <Card className="border-blue-500/30">
            <CardContent className="flex items-center gap-3 text-sm">
              <RefreshCw className="size-4 animate-spin text-blue-500" />
              Reading the broker's documents. Answers appear here as soon as they are read.
            </CardContent>
          </Card>
        )}
        {sub.declines?.length > 0 && (
          <Card className="gap-0 border-red-500/30 py-0">
            <CardHeader className="border-b px-5 py-4 [.border-b]:pb-4">
              <CardTitle className="flex items-center gap-2 text-[15px]">
                <AlertTriangle className="size-4 text-red-500" />
                Outside appetite
              </CardTitle>
              <CardDescription>The program's rules decline it as it stands.</CardDescription>
            </CardHeader>
            {sub.declines.map((d) => (
              <div
                key={d.code + d.path}
                className="grid gap-0.5 border-t px-5 py-3 first:border-t-0"
              >
                <span className="text-sm font-medium">{d.message}</span>
                <span className="text-xs text-muted-foreground">
                  {pathLabel(d.path)} · {d.code}
                </span>
              </div>
            ))}
          </Card>
        )}
        {refers.length > 0 && (
          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-5 py-4 [.border-b]:pb-4">
              <CardTitle className="text-[15px]">Referrals</CardTitle>
              <CardDescription>
                Rules that wait for a sign-off before it can be quoted.
              </CardDescription>
            </CardHeader>
            {refers.map((q) => (
              <ReferralRow key={q.path} sub={sub} q={q} />
            ))}
          </Card>
        )}
        {!isFinal(sub) && (
          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-5 py-4 [.border-b]:pb-4">
              <CardTitle className="text-[15px]">Answers needed</CardTitle>
              <CardDescription>
                {inputs.length
                  ? `${plural(inputs.length, 'answer')} the program still needs.`
                  : sub.log
                    ? 'The program has every answer it needs.'
                    : 'Nothing is written yet. Add the broker’s documents, or answer below as the program asks.'}
                {!sub.log &&
                  inputs.length > 0 &&
                  ' Start with what the program requires; it asks the rest once the first answer is in.'}
              </CardDescription>
              {proposals.length > 1 && !isFinal(sub) && extractionDone(sub) && (
                <CardAction>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      run(() => acceptProposals(sub, 'all'), 'Every proposal accepted')
                    }
                  >
                    Accept all proposals
                  </Button>
                </CardAction>
              )}
            </CardHeader>
            {inputs.map((q) => (
              <AnswerRow key={q.path} sub={sub} q={q} />
            ))}
            <ChangeValue sub={sub} />
          </Card>
        )}
        <Outstanding sub={sub} />
      </div>
      <div className="grid gap-6">
        <Price sub={sub} />
        <Quotes sub={sub} />
        <Details sub={sub} />
      </div>
    </div>
  );
}

/**
 * Before a submission has a log, the program asks nothing yet, so what the documents
 * gave is read from the latest extraction itself. Accepting writes the first values and
 * opens the log; from then on the proposals show with the program's questions.
 */
function FirstProposals({ sub }) {
  const [read, setRead] = useState(null);
  const [version, setVersion] = useState(0);
  const { busy, run } = useAction();
  const done = extractionDone(sub);
  useEffect(() => {
    if (sub.log || !done) return setRead(null);
    loadExtraction(sub)
      .then((x) => setRead(x?.result ?? null))
      .catch(() => setRead(null));
  }, [sub.id, sub.log, done, sub.latestExtraction?.id, version]);
  // Ruled proposals (accepted or dismissed) are done; a path the documents disagree on is
  // ruled by choosing one of its values.
  const proposals = (read?.proposals ?? []).filter((p) => p.status === 'valid');
  const conflicts = (read?.conflicts ?? []).filter(
    (c) => !(read?.proposals ?? []).some((p) => p.path === c.path && p.status === 'ruled'),
  );
  if (!proposals.length && !conflicts.length) return null;
  const allowed = mayAct(null) && !isFinal(sub);
  const act = (fn, done) => run(fn, done).then(() => setVersion((v) => v + 1));
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b px-5 py-4 [.border-b]:pb-4">
        <CardTitle className="text-[15px]">Read from the documents</CardTitle>
        <CardDescription>
          {plural(proposals.length + conflicts.length, 'value')} the documents gave
          {conflicts.length ? `, ${conflicts.length} where they disagree` : ''}. Accept them to
          start the submission's log; the program then asks for the rest.
        </CardDescription>
        {allowed && proposals.length > 0 && (
          <CardAction>
            <Button
              size="sm"
              disabled={busy}
              onClick={() => act(() => acceptProposals(sub, 'all'), 'Proposals accepted')}
            >
              Accept all
            </Button>
          </CardAction>
        )}
      </CardHeader>
      {conflicts.map((c) => (
        <div key={`conflict:${c.path}`} className="grid gap-2 border-t px-5 py-3 first:border-t-0">
          <span className="text-sm font-medium">{pathLabel(c.path)}: the documents disagree</span>
          {allowed && (
            <div className="flex flex-wrap gap-2">
              {(c.values ?? []).map((v) => (
                <Button
                  key={JSON.stringify(v.value)}
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    act(
                      () => acceptProposals(sub, [{ path: c.path, value: v.value }]),
                      `${pathLabel(c.path)} accepted`,
                    )
                  }
                >
                  Use {show(v.value)}
                </Button>
              ))}
            </div>
          )}
        </div>
      ))}
      {proposals.map((p) => (
        <div
          key={`${p.path}:${JSON.stringify(p.value)}`}
          className="flex flex-wrap items-center gap-3 border-t px-5 py-3 first:border-t-0"
        >
          <div className="grid min-w-0 flex-1 gap-0.5">
            <span className="text-sm font-medium">
              {pathLabel(p.path)}: {show(p.value)}
            </span>
            {p.from?.quote && (
              <span className="line-clamp-2 text-xs text-muted-foreground">
                “{p.from.quote}” · {p.from.document}
              </span>
            )}
          </div>
          {allowed && (
            <>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => act(() => dismissProposals(sub, [p.path]), 'Proposal dismissed')}
              >
                Dismiss
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  act(() => acceptProposals(sub, [p.path]), `${pathLabel(p.path)} accepted`)
                }
              >
                Use this
              </Button>
            </>
          )}
        </div>
      ))}
    </Card>
  );
}

/** Sets or corrects any of the program's inputs, including one it is not asking for now. */
function ChangeValue({ sub }) {
  const [path, setPath] = useState('');
  const options = programInputs();
  if (isFinal(sub) || !options.length || !mayAct(null)) return null;
  const q = options.find((o) => o.path === path);
  return (
    <div className="grid gap-3 border-t bg-muted/20 px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Change a value</span>
        <Select value={path || undefined} onValueChange={setPath}>
          <SelectTrigger className="w-72">
            <SelectValue placeholder="Choose an input" />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => (
              <SelectItem key={o.path} value={o.path}>
                {pathLabel(o.path)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {q && <AnswerRow key={q.path} sub={sub} q={q} bare />}
    </div>
  );
}

function AnswerRow({ sub, q, bare = false }) {
  const schema = inputSchema(q.path);
  const choices = q.choices ?? schema?.enum ?? null;
  const type = Array.isArray(schema?.type) ? schema.type.find((t) => t !== 'null') : schema?.type;
  const [raw, setRaw] = useState('');
  const [because, setBecause] = useState('');
  const { busy, run } = useAction();
  const allowed = mayAct(q.role) && !isFinal(sub);
  const conflict = (q.proposed ?? []).length > 1;
  const save = () =>
    run(
      () =>
        setValues(sub, [
          {
            path: q.path,
            // A choice keeps its own type: a listed 5 is the number 5, not "5".
            value:
              (choices ?? (type === 'boolean' ? [true, false] : [])).find(
                (c) => String(c) === raw,
              ) ?? coerce(raw, schema),
            ...(because.trim() ? { because: because.trim() } : {}),
          },
        ]),
      `${pathLabel(q.path)} saved`,
    ).then((res) => res && setRaw(''));
  return (
    <div
      className={bare ? 'grid gap-3' : 'grid gap-3 border-t px-5 py-4 first:border-t-0'}
      data-testid="answer"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{pathLabel(q.path)}</span>
        {q.role && <Badge variant="violet">{roleLabel(q.role)}</Badge>}
        <span className="text-xs text-muted-foreground">{q.path}</span>
      </div>
      {(q.proposed ?? []).map((p) => (
        <div
          key={`${JSON.stringify(p.value)}-${p.quote ?? ''}`}
          className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2"
        >
          <div className="grid min-w-0 flex-1 gap-0.5">
            <span className="text-sm font-medium">{show(p.value)}</span>
            {p.quote && (
              <span className="line-clamp-2 text-xs text-muted-foreground">“{p.quote}”</span>
            )}
          </div>
          <Badge variant="outline">{cap(p.status ?? 'proposed')}</Badge>
          {/* Proposals are the latest finished extraction's; a newer one still running can't take rulings. */}
          {allowed && extractionDone(sub) && (
            <>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => run(() => dismissProposals(sub, [q.path]), 'Proposal dismissed')}
              >
                Dismiss
              </Button>
              <Button
                size="sm"
                disabled={busy}
                onClick={() =>
                  run(
                    () =>
                      acceptProposals(sub, [conflict ? { path: q.path, value: p.value } : q.path]),
                    `${pathLabel(q.path)} accepted`,
                  )
                }
              >
                Use this
              </Button>
            </>
          )}
        </div>
      ))}
      {allowed ? (
        <div className="flex flex-wrap items-center gap-2">
          {choices?.length || type === 'boolean' ? (
            <Select value={raw === '' ? undefined : String(raw)} onValueChange={setRaw}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder={q.proposed?.length ? 'Or choose another' : 'Choose'} />
              </SelectTrigger>
              <SelectContent>
                {(choices ?? [true, false]).map((c) => (
                  <SelectItem key={String(c)} value={String(c)}>
                    {show(c)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : type === 'object' || type === 'array' ? (
            <Textarea
              className="min-h-24 w-full font-mono text-xs"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={
                type === 'array'
                  ? '[ … ] as JSON'
                  : `{ ${Object.keys(schema?.properties ?? {})
                      .slice(0, 4)
                      .join(
                        ', ',
                      )}${Object.keys(schema?.properties ?? {}).length > 4 ? ', …' : ''} } as JSON`
              }
            />
          ) : (
            <Input
              className="w-64"
              type={
                type === 'number' || type === 'integer'
                  ? 'number'
                  : schema?.format === 'date'
                    ? 'date'
                    : 'text'
              }
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={q.proposed?.length ? 'Or enter another value' : 'Value'}
            />
          )}
          {q.role && (
            <Input
              className="min-w-48 flex-1"
              value={because}
              onChange={(e) => setBecause(e.target.value)}
              placeholder="Why (the log keeps it)"
            />
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={busy || raw === '' || (q.role && !because.trim())}
            onClick={save}
          >
            Save
          </Button>
        </div>
      ) : (
        !isFinal(sub) && (
          <span className="text-xs text-muted-foreground">
            {q.role ? `Answered by a ${roleLabel(q.role)}` : 'Needs a role on this program'}
          </span>
        )
      )}
    </div>
  );
}

const AWAITING = {
  broker: 'From the broker',
  underwriter: 'For the underwriter',
  system: 'In progress',
};

function Outstanding({ sub }) {
  // Once there is a log, the inputs it still needs are the questions above.
  const items = (sub.outstanding ?? []).filter((o) => o.kind !== 'input' || !sub.log);
  if (!items.length) return null;
  const groups = ['underwriter', 'broker', 'system']
    .map((a) => [a, items.filter((o) => o.awaiting === a)])
    .filter(([, list]) => list.length);
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b px-5 py-4 [.border-b]:pb-4">
        <CardTitle className="text-[15px]">Still open</CardTitle>
        <CardDescription>What the documents left open, and who has to act.</CardDescription>
      </CardHeader>
      {groups.map(([awaiting, list]) => (
        <div key={awaiting} className="border-t first:border-t-0">
          <div className="px-5 pt-3 text-xs font-medium text-muted-foreground">
            {AWAITING[awaiting]}
          </div>
          {list.map((o) => (
            <div key={o.key} className="flex items-start gap-3 px-5 py-2.5">
              <span
                className={
                  o.severity === 'blocking'
                    ? 'mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-500'
                    : 'mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground/40'
                }
              />
              <div className="grid min-w-0 flex-1 gap-0.5">
                <span className="text-sm">{o.label}</span>
                {(o.neededFor || o.note) && (
                  <span className="text-xs text-muted-foreground">
                    {[o.neededFor && `For ${o.neededFor}`, o.note].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>
              <Badge variant="outline">{cap(o.kind)}</Badge>
            </div>
          ))}
        </div>
      ))}
    </Card>
  );
}

function Price({ sub }) {
  const outcomes = Object.entries(sub.rating?.outcomes ?? {});
  const price = money(priceOf(sub));
  return (
    <Card>
      <CardHeader>
        <CardDescription>Indicated premium</CardDescription>
        <CardTitle className="text-3xl font-semibold tracking-tight tabular-nums">
          {price ?? '—'}
        </CardTitle>
        {sub.rating?.status && (
          <CardAction>
            <Badge variant="outline">{cap(sub.rating.status)}</Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="grid gap-1.5">
        {outcomes.length ? (
          outcomes.map(([name, value]) => (
            <div key={name} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-muted-foreground">{outcomeLabel(name)}</span>
              <span className="font-medium tabular-nums">{showOutcome(name, value)}</span>
            </div>
          ))
        ) : (
          <span className="text-sm text-muted-foreground">
            The program prices it once it has what it needs.
          </span>
        )}
      </CardContent>
    </Card>
  );
}

function Quotes({ sub }) {
  if (!sub.quotes?.length) return null;
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b px-5 py-4 [.border-b]:pb-4">
        <CardTitle className="text-[15px]">Quotes</CardTitle>
      </CardHeader>
      {[...sub.quotes].reverse().map((q) => (
        <div key={q.name} className="flex items-center gap-3 border-t px-5 py-3 first:border-t-0">
          <span className="font-medium">{q.name}</span>
          <span className="flex-1 text-sm tabular-nums">{money(quotePrice(q)) ?? '—'}</span>
          {q.accepted ? (
            <Badge variant="success">Bound</Badge>
          ) : q.stands ? (
            <Badge variant="info">{cap(q.status ?? 'stands')}</Badge>
          ) : (
            <Badge variant="outline">Values changed</Badge>
          )}
        </div>
      ))}
    </Card>
  );
}

function Details({ sub }) {
  const rows = [
    ['Broker', [sub.sender?.name, sub.sender?.email].filter(Boolean).join(' · ')],
    ['Coverage asked', sub.coverageAsked],
    ['Target premium', sub.targetPremium ? money(sub.targetPremium) : null],
    ['Needed by', sub.neededBy ? fmtDate(sub.neededBy) : null],
    ['Expires', sub.requestedExpirationDate ? fmtDate(sub.requestedExpirationDate) : null],
    ['Source', sub.source ? cap(sub.source) : null],
  ].filter(([, v]) => v);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-[15px]">Request</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[110px_1fr] gap-2">
            <span className="text-muted-foreground">{k}</span>
            <span className="min-w-0 break-words">{v}</span>
          </div>
        ))}
        {sub.message && (
          <p className="mt-2 rounded-lg bg-muted/40 p-3 whitespace-pre-wrap text-muted-foreground">
            {sub.message}
          </p>
        )}
        {!rows.length && !sub.message && (
          <span className="text-muted-foreground">Nothing more was given with the request.</span>
        )}
      </CardContent>
    </Card>
  );
}

// ---- Documents --------------------------------------------------------------------

function Documents({ sub }) {
  const [docs, setDocs] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const reload = () => loadDocuments(sub.id).then(setDocs, setError);
  useEffect(() => {
    reload();
  }, [sub.id]);
  const final = isFinal(sub);
  const add = async (files) => {
    try {
      for (const [i, file] of files.entries()) {
        setBusy(`Uploading ${i + 1} of ${files.length}`);
        await upload(sub, file);
      }
      toast.success(`${plural(files.length, 'document')} added`);
      await reload();
    } catch (e) {
      toast.error('Not uploaded', { description: problemText(e) });
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b px-5 py-4 [.border-b]:pb-4">
        <CardTitle className="text-[15px]">Documents</CardTitle>
        <CardDescription>
          {sub.latestExtraction
            ? `Last read ${fmtTime(sub.latestExtraction.finishedAt ?? sub.latestExtraction.createdAt)} · ${sub.latestExtraction.status}`
            : 'Not read yet.'}
        </CardDescription>
        {!final && (
          <CardAction className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={Boolean(busy) || !docs?.length}
              onClick={async () => {
                setBusy('Starting');
                try {
                  await extract(sub);
                  toast.success('Reading the documents');
                } catch (e) {
                  toast.error('Not started', { description: problemText(e) });
                } finally {
                  setBusy(null);
                }
              }}
            >
              <RefreshCw />
              Read again
            </Button>
            <Button size="sm" asChild disabled={Boolean(busy)}>
              <label className="cursor-pointer">
                <Upload />
                {busy ?? 'Add documents'}
                <input
                  type="file"
                  multiple
                  className="hidden"
                  disabled={Boolean(busy)}
                  onChange={(e) => {
                    const files = [...(e.target.files ?? [])];
                    e.target.value = '';
                    if (files.length) add(files);
                  }}
                />
              </label>
            </Button>
          </CardAction>
        )}
      </CardHeader>
      {error ? (
        <div className="px-5 py-4 text-sm text-destructive">{problemText(error)}</div>
      ) : !docs ? (
        <Skeleton className="m-5 h-24" />
      ) : docs.length ? (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-5">Name</TableHead>
              <TableHead>Folder</TableHead>
              <TableHead>Came by</TableHead>
              <TableHead className="pr-5 text-right">Size</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {docs.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="pl-5 font-medium">{d.name}</TableCell>
                <TableCell className="text-muted-foreground">{d.folder?.label ?? '—'}</TableCell>
                <TableCell className="text-muted-foreground">{cap(d.source?.kind ?? '')}</TableCell>
                <TableCell className="pr-5 text-right text-muted-foreground tabular-nums">
                  {size(d.sizeBytes)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <div className="px-5 py-8 text-center text-sm text-muted-foreground">
          No documents yet. Add the broker's application, schedules and loss runs.
        </div>
      )}
      <CardFooter className="border-t px-5 py-3 text-xs text-muted-foreground">
        New documents are read on arrival where the workspace is set to; otherwise use Read again.
      </CardFooter>
    </Card>
  );
}

const size = (n) =>
  n >= 1048576
    ? `${(n / 1048576).toFixed(1)} MB`
    : n >= 1024
      ? `${Math.round(n / 1024)} KB`
      : `${n} B`;

// ---- History ----------------------------------------------------------------------

const ENTRY = {
  open: 'Opened',
  answer: 'Answered',
  tool: 'Looked up',
  decide: 'Signed off',
  attach: 'Attached',
  retract: 'Took back',
  note: 'Noted',
  act: 'Took the act',
};

function History({ sub }) {
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    loadLog(sub).then(setEntries, setError);
  }, [sub.id, sub.log?.seq]);
  if (!sub.log)
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Nothing is written yet: the log starts with the first answer.
        </CardContent>
      </Card>
    );
  if (error) return <div className="text-sm text-destructive">{problemText(error)}</div>;
  if (!entries) return <Skeleton className="h-64 rounded-xl" />;
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b px-5 py-4 [.border-b]:pb-4">
        <CardTitle className="text-[15px]">History</CardTitle>
        <CardDescription>
          Every answer, sign-off and act in the submission's log, newest first.
        </CardDescription>
      </CardHeader>
      {[...entries].reverse().map((e) => (
        <div key={e.seq} className="grid gap-0.5 border-t px-5 py-3 first:border-t-0">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{ENTRY[e.kind] ?? cap(e.kind)}</span>
            {e.on && <span>{pathLabel(e.on)}</span>}
            {e.value !== undefined && e.kind !== 'open' && e.kind !== 'attach' && (
              <span className="text-muted-foreground">→ {show(e.value)}</span>
            )}
            <span className="ml-auto text-xs text-muted-foreground">
              #{e.seq} · {fmtTime(e.at)}
            </span>
          </div>
          <span className="text-xs text-muted-foreground">
            {e.by?.role ? roleLabel(e.by.role) : 'Effective'}
            {typeof e.from === 'object' && e.from?.document ? ` · from ${e.from.document}` : ''}
            {e.reason ? ` · ${pathLabel(e.reason)}` : ''}
            {e.note ? ` · “${e.note}”` : ''}
          </span>
        </div>
      ))}
    </Card>
  );
}
