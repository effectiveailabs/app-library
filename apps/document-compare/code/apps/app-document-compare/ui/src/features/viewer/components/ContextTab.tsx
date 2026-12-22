import { motion } from 'framer-motion';
import { Minus, Pencil, Plus } from 'lucide-react';
import type { Change, DiffData } from '../../../types';

interface ContextTabProps {
  diff: DiffData;
  onNavigateToVisual: (page: number) => void;
}

const TYPE_META: Record<
  Change['type'],
  {
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    chipClass: string;
    railClass: string;
  }
> = {
  addition: {
    label: 'Addition',
    Icon: Plus,
    chipClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    railClass: 'bg-emerald-500',
  },
  deletion: {
    label: 'Deletion',
    Icon: Minus,
    chipClass: 'bg-red-500/10 text-red-700 dark:text-red-400',
    railClass: 'bg-red-500',
  },
  modification: {
    label: 'Modification',
    Icon: Pencil,
    chipClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    railClass: 'bg-amber-500',
  },
};

const COVERAGE_EFFECT_META: Record<string, { label: string; className: string }> = {
  broadens: {
    label: 'BROADENS',
    className: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  },
  restricts: {
    label: 'RESTRICTS',
    className: 'bg-red-500/10 text-red-700 dark:text-red-400',
  },
  clarifies: {
    label: 'CLARIFIES',
    className: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  },
  editorial: {
    label: 'EDITORIAL',
    className: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
  },
};

function splitLines(text: string): string[] {
  if (!text) return [];
  return text.split('\n').filter((l) => l.length > 0);
}

export function ContextTab({ diff, onNavigateToVisual }: ContextTabProps) {
  const changes = diff.changes;

  if (changes.length === 0) {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">
        No changes to display in context.
      </div>
    );
  }

  return (
    <motion.div
      className="space-y-4"
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.04 } },
      }}
    >
      {changes.map((change, idx) => {
        const meta = TYPE_META[change.type] ?? TYPE_META.modification;
        const Icon = meta.Icon;
        const contextLines = splitLines(change.context);
        const originalLines = splitLines(change.original);
        const revisedLines = splitLines(change.revised);
        const effectMeta = change.coverage_effect
          ? COVERAGE_EFFECT_META[change.coverage_effect]
          : null;
        return (
          <motion.div
            key={change.id ?? `${change.page}-${idx}`}
            variants={{
              hidden: { opacity: 0, y: 6 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/30 px-5 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.chipClass}`}
                >
                  <Icon className="size-3" />
                  {meta.label}
                </span>
                <span className="text-xs text-muted-foreground">
                  Change {idx + 1} of {changes.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateToVisual(change.page)}
                className="shrink-0 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                title={`Jump to page ${change.page} in Visual`}
              >
                Page {change.page} →
              </button>
            </div>
            <div className="flex">
              <div className={`w-1 shrink-0 ${meta.railClass}`} aria-hidden />
              <div className="min-w-0 flex-1 px-5 py-4">
                {contextLines.length > 0 && (
                  <div className="mb-3 border-l-2 border-border/70 pl-3 font-mono text-xs leading-relaxed text-muted-foreground">
                    {contextLines.map((line, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: a change's context lines are a static, ordered list — never reordered or filtered; index is the meaningful identifier.
                      <div key={`ctx-${change.id}-${i}`} className="truncate">
                        {line}
                      </div>
                    ))}
                  </div>
                )}
                <div className="space-y-1 font-mono text-xs leading-relaxed">
                  {originalLines.map((line, i) => (
                    <div
                      // biome-ignore lint/suspicious/noArrayIndexKey: per-change diff lines are a static, ordered list — never reordered or filtered; content can repeat across lines.
                      key={`orig-${change.id}-${i}`}
                      className="flex gap-2 rounded bg-red-500/[0.07] px-2 py-1 text-red-700 dark:text-red-400"
                    >
                      <span className="shrink-0 select-none text-red-500/70">−</span>
                      <span className="whitespace-pre-wrap break-words line-through decoration-red-500/40">
                        {line}
                      </span>
                    </div>
                  ))}
                  {revisedLines.map((line, i) => (
                    <div
                      // biome-ignore lint/suspicious/noArrayIndexKey: per-change diff lines are a static, ordered list — never reordered or filtered; content can repeat across lines.
                      key={`rev-${change.id}-${i}`}
                      className="flex gap-2 rounded bg-emerald-500/[0.07] px-2 py-1 text-emerald-700 dark:text-emerald-400"
                    >
                      <span className="shrink-0 select-none text-emerald-500/70">+</span>
                      <span className="whitespace-pre-wrap break-words">{line}</span>
                    </div>
                  ))}
                  {originalLines.length === 0 && revisedLines.length === 0 && (
                    <div className="text-muted-foreground italic">
                      No textual content captured for this change.
                    </div>
                  )}
                </div>
                {/* Coverage annotation — rendered when the agent has annotated the change */}
                {(effectMeta || change.explanation) && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5">
                    {effectMeta && (
                      <span
                        className={`mt-0.5 inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider ${effectMeta.className}`}
                      >
                        {effectMeta.label}
                      </span>
                    )}
                    {change.explanation && (
                      <span className="text-xs leading-relaxed text-foreground/80">
                        {change.explanation}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        );
      })}
    </motion.div>
  );
}
