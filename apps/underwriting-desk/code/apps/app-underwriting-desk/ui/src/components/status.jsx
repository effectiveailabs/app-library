import { Check, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { COLUMNS, isFinal, standingQuote, TONE } from '@/lib/desk';
import { cn } from '@/lib/utils';

const DOT = {
  new: 'bg-zinc-400',
  info: 'bg-amber-500',
  review: 'bg-blue-500',
  referred: 'bg-violet-500',
  ready: 'bg-emerald-500',
  declined: 'bg-red-500',
  done: 'bg-zinc-600',
};

export function StatusBadge({ col, className }) {
  return (
    <Badge variant={TONE[col]} className={cn('gap-1.5', className)}>
      <span className={cn('size-1.5 rounded-full', DOT[col])} />
      {COLUMNS.find((c) => c.id === col)?.title}
    </Badge>
  );
}

const STEPS = [
  { id: 'documents', label: 'Documents' },
  { id: 'answers', label: 'Answers' },
  { id: 'quote', label: 'Quote' },
  { id: 'bind', label: 'Bind' },
];

/** Where the submission is in the flow, step by step, read from its stage. */
export function flowOf(sub) {
  const bad = sub.stage === 'declined' || sub.stage === 'ineligible' || sub.stage === 'closed';
  const quoted = (sub.quotes ?? []).length > 0;
  const read = Boolean(sub.latestExtraction) || Boolean(sub.log);
  const answered = ['referred', 'ready_to_quote', 'quoted', 'bound', 'ineligible'].includes(
    sub.stage,
  );
  const done = {
    documents: read && sub.stage !== 'extracting',
    answers: answered && sub.stage !== 'referred' && sub.stage !== 'ineligible',
    quote: quoted && Boolean(standingQuote(sub) || sub.stage === 'bound'),
    bind: sub.stage === 'bound',
  };
  const current = STEPS.find((s) => !done[s.id])?.id ?? null;
  return STEPS.map((s) => ({
    ...s,
    state: done[s.id]
      ? 'done'
      : s.id === current
        ? bad
          ? 'bad'
          : isFinal(sub)
            ? 'todo'
            : 'current'
        : 'todo',
  }));
}

const STATE_TEXT = { done: 'Done', current: 'Now', bad: 'Stopped', todo: '' };

export function StageMini({ sub }) {
  const steps = flowOf(sub);
  return (
    <span className="flex gap-0.5">
      {steps.map((s) => (
        <span
          key={s.id}
          className={cn(
            'h-1.5 w-4 rounded-full bg-muted-foreground/20',
            s.state === 'done' && 'bg-emerald-500',
            s.state === 'current' && 'bg-blue-500',
            s.state === 'bad' && 'bg-red-500',
          )}
        />
      ))}
    </span>
  );
}

export function Stepper({ sub }) {
  const steps = flowOf(sub);
  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.id} className="flex items-center gap-3">
          <span
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold text-muted-foreground',
              s.state === 'done' && 'border-emerald-500 bg-emerald-500 text-white',
              s.state === 'current' &&
                'border-blue-500 text-blue-600 ring-4 ring-blue-500/15 dark:text-blue-400',
              s.state === 'bad' && 'border-red-500 bg-red-500 text-white',
            )}
          >
            {s.state === 'done' ? (
              <Check className="size-4" strokeWidth={3} />
            ) : s.state === 'bad' ? (
              <X className="size-4" strokeWidth={3} />
            ) : (
              i + 1
            )}
          </span>
          <span className="grid leading-tight">
            <span className="text-sm font-medium">{s.label}</span>
            <span
              className={cn(
                'text-xs text-muted-foreground',
                s.state === 'current' && 'text-blue-600 dark:text-blue-400',
                s.state === 'bad' && 'text-red-600',
              )}
            >
              {STATE_TEXT[s.state]}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export function InsuredAvatar({ name, className }) {
  const initials = String(name ?? '')
    .replace(/^the\s+/i, '')
    .replace(/['’]s\b/gi, '')
    .split(/[\s-]+/)
    .filter((w) => /^[a-z0-9]/i.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  return (
    <span
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/60 text-xs font-semibold text-muted-foreground',
        className,
      )}
    >
      {initials}
    </span>
  );
}
