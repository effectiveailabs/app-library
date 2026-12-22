import { cn } from '@effectiveai/ui';
import type { DiffData, DiffLine } from '../../../types';
import styles from './TextDiffTab.module.css';

interface TextDiffTabProps {
  diff: DiffData;
}

export function TextDiffTab({ diff }: TextDiffTabProps) {
  const pagesWithChanges = diff.page_diffs.filter((p) => p.change_count > 0);

  if (pagesWithChanges.length === 0) {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">
        No text differences found.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {pagesWithChanges.map((pageDiff) => (
        <div
          key={pageDiff.page}
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
            <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
              {diff.mode === 'full_text' ? 'Full text' : `Page ${pageDiff.page}`}
            </span>
            <span className="text-xs text-muted-foreground">
              {pageDiff.change_count} change{pageDiff.change_count !== 1 ? 's' : ''}
            </span>
          </div>
          <div className={styles['diff-grid']}>
            {/* Original */}
            <div className={styles['diff-col']}>
              <div
                className={cn(
                  styles['col-header'],
                  'border-b border-border px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground',
                )}
              >
                Original
              </div>
              <div>
                {pageDiff.left.map((line, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: per-page diff lines are a static, ordered list — never reordered or filtered; content can repeat across lines.
                  <DiffLineRow key={`l-${pageDiff.page}-${i}`} line={line} lineNumber={i + 1} />
                ))}
              </div>
            </div>
            <div className="bg-border" />
            {/* Revised */}
            <div className={styles['diff-col']}>
              <div
                className={cn(
                  styles['col-header'],
                  'border-b border-border px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground',
                )}
              >
                Revised
              </div>
              <div>
                {pageDiff.right.map((line, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: per-page diff lines are a static, ordered list — never reordered or filtered; content can repeat across lines.
                  <DiffLineRow key={`r-${pageDiff.page}-${i}`} line={line} lineNumber={i + 1} />
                ))}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function DiffLineRow({ line, lineNumber }: { line: DiffLine; lineNumber: number }) {
  const bgClass =
    line.type === 'delete'
      ? 'bg-red-500/[0.08] text-red-700 dark:text-red-400'
      : line.type === 'insert'
        ? 'bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-400'
        : line.type === 'empty'
          ? 'bg-muted/30'
          : '';

  const marker =
    line.type === 'delete' ? '−' : line.type === 'insert' ? '+' : line.type === 'empty' ? '' : ' ';

  return (
    <div
      className={cn(
        'flex min-h-[1.7em] items-start gap-2 border-b border-border/40 px-2 py-0.5 font-mono text-xs leading-relaxed',
        bgClass,
      )}
    >
      <span className="w-6 shrink-0 select-none text-right text-muted-foreground/50">
        {line.type !== 'empty' ? lineNumber : ''}
      </span>
      <span className="w-3 shrink-0 select-none text-muted-foreground/70">{marker}</span>
      <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
        {line.text || '\u00A0'}
      </span>
    </div>
  );
}
