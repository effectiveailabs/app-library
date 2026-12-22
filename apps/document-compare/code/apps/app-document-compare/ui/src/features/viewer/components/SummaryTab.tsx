import { cn, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@effectiveai/ui';
import { Minus, Pencil, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Change, DiffData } from '../../../types';

interface SummaryTabProps {
  diff: DiffData;
  onNavigateToVisual: (page: number) => void;
}

const TYPE_OPTIONS = [
  { value: 'all', label: 'All Types' },
  { value: 'addition', label: 'Additions' },
  { value: 'deletion', label: 'Deletions' },
  { value: 'modification', label: 'Modifications' },
];

const EFFECT_OPTIONS = [
  { value: 'all', label: 'All Effects' },
  { value: 'broadens', label: 'Broadens' },
  { value: 'restricts', label: 'Restricts' },
  { value: 'clarifies', label: 'Clarifies' },
  { value: 'editorial', label: 'Editorial' },
];

const TYPE_META: Record<
  Change['type'],
  {
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    chipClass: string;
  }
> = {
  addition: {
    label: 'Addition',
    Icon: Plus,
    chipClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  },
  deletion: {
    label: 'Deletion',
    Icon: Minus,
    chipClass: 'bg-red-500/10 text-red-700 dark:text-red-400',
  },
  modification: {
    label: 'Modification',
    Icon: Pencil,
    chipClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  },
};

const EFFECT_META: Record<string, { label: string; className: string }> = {
  broadens: {
    label: 'Broadens',
    className: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  },
  restricts: {
    label: 'Restricts',
    className: 'bg-red-500/10 text-red-700 dark:text-red-400',
  },
  clarifies: {
    label: 'Clarifies',
    className: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  },
  editorial: {
    label: 'Editorial',
    className: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
  },
};

export function SummaryTab({ diff, onNavigateToVisual }: SummaryTabProps) {
  const [typeFilter, setTypeFilter] = useState('all');
  const [effectFilter, setEffectFilter] = useState('all');

  const hasAnnotations = useMemo(() => diff.changes.some((c) => c.coverage_effect), [diff.changes]);

  const changes = diff.changes.filter((c) => {
    if (typeFilter !== 'all' && c.type !== typeFilter) return false;
    if (effectFilter !== 'all' && c.coverage_effect !== effectFilter) return false;
    return true;
  });

  const counts = {
    addition: diff.changes.filter((c) => c.type === 'addition').length,
    deletion: diff.changes.filter((c) => c.type === 'deletion').length,
    modification: diff.changes.filter((c) => c.type === 'modification').length,
  };

  return (
    <div>
      {/* Stat cards */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Additions"
          count={counts.addition}
          Icon={Plus}
          iconClass="text-emerald-600 dark:text-emerald-400"
          dotClass="bg-emerald-500"
        />
        <StatCard
          label="Deletions"
          count={counts.deletion}
          Icon={Minus}
          iconClass="text-red-600 dark:text-red-400"
          dotClass="bg-red-500"
        />
        <StatCard
          label="Modifications"
          count={counts.modification}
          Icon={Pencil}
          iconClass="text-amber-600 dark:text-amber-400"
          dotClass="bg-amber-500"
        />
      </div>

      {/* Filter row */}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TYPE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasAnnotations && (
          <Select value={effectFilter} onValueChange={setEffectFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EFFECT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <span className="text-xs text-muted-foreground">
          Showing {changes.length} of {diff.changes.length} change
          {diff.changes.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Type
                </th>
                <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Page
                </th>
                {hasAnnotations && (
                  <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Coverage Effect
                  </th>
                )}
                <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Original
                </th>
                <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Revised
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {changes.map((change) => {
                const meta = TYPE_META[change.type] ?? TYPE_META.modification;
                const Icon = meta.Icon;
                const effectStyle = change.coverage_effect
                  ? EFFECT_META[change.coverage_effect]
                  : null;
                return (
                  <tr
                    key={change.id}
                    className="cursor-pointer transition-colors hover:bg-accent/40"
                    onClick={() => onNavigateToVisual(change.page)}
                    title={change.explanation ?? `Jump to page ${change.page} in Visual`}
                  >
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${meta.chipClass}`}
                      >
                        <Icon className="size-3" />
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-sm text-muted-foreground">{change.page}</td>
                    {hasAnnotations && (
                      <td className="px-4 py-2.5">
                        {effectStyle ? (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${effectStyle.className}`}
                          >
                            {effectStyle.label}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    )}
                    <td className="max-w-[280px] truncate px-4 py-2.5 font-mono text-xs">
                      {change.original ? change.original.replace(/\n/g, ' · ') : '—'}
                    </td>
                    <td className="max-w-[280px] truncate px-4 py-2.5 font-mono text-xs">
                      {change.revised ? change.revised.replace(/\n/g, ' · ') : '—'}
                    </td>
                  </tr>
                );
              })}
              {changes.length === 0 && (
                <tr>
                  <td
                    colSpan={hasAnnotations ? 5 : 4}
                    className="px-4 py-10 text-center text-muted-foreground"
                  >
                    No changes match the filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  count,
  Icon,
  iconClass,
  dotClass,
}: {
  label: string;
  count: number;
  Icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
  dotClass: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-card p-4">
      <span className={cn('absolute inset-y-0 left-0 w-1', dotClass)} aria-hidden />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-3xl font-semibold tabular-nums">{count}</p>
          <p className="mt-0.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
        </div>
        <div className={cn('rounded-md bg-muted/50 p-1.5', iconClass)}>
          <Icon className="size-3.5" />
        </div>
      </div>
    </div>
  );
}
