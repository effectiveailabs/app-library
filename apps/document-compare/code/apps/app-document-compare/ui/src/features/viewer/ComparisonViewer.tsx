import { Button, cn, Spinner } from '@effectiveai/ui';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowLeft, CheckCircle2, Minus, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useComparison } from '../../lib/comparisons';
import type { DiffData } from '../../types';
import { ContextTab } from './components/ContextTab';
import { CoverageImpactTab } from './components/CoverageImpactTab';
import { FilingContextTab } from './components/FilingContextTab';
import { RedlineTab } from './components/RedlineTab';
import { SummaryTab } from './components/SummaryTab';
import { TextDiffTab } from './components/TextDiffTab';
import { VisualTab } from './components/VisualTab';

interface ComparisonViewerProps {
  comparisonId: string;
  onBack: () => void;
}

const TABS = [
  { id: 'visual', label: 'Visual' },
  { id: 'redline', label: 'Redline' },
  { id: 'context', label: 'Context' },
  { id: 'textdiff', label: 'Text Diff' },
  { id: 'summary', label: 'Summary' },
  { id: 'coverage', label: 'Coverage Impact' },
  { id: 'filing', label: 'Filing Context' },
] as const;

type TabId = (typeof TABS)[number]['id'];

interface CountChipProps {
  count: number;
  Icon: React.ComponentType<{ className?: string }>;
  tone: 'add' | 'del' | 'mod';
  label: string;
}

function CountChip({ count, Icon, tone, label }: CountChipProps) {
  if (count === 0) return null;
  const toneClasses = {
    add: 'text-emerald-600 dark:text-emerald-400',
    del: 'text-red-600 dark:text-red-400',
    mod: 'text-amber-600 dark:text-amber-400',
  }[tone];
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium ${toneClasses}`}
      title={`${count} ${label}`}
    >
      <Icon className="size-3" />
      {count}
    </span>
  );
}

function IdenticalEmptyState({ docA, docB }: { docA: string; docB: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-16 text-center"
    >
      <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-emerald-500/10">
        <CheckCircle2 className="size-6 text-emerald-600 dark:text-emerald-400" />
      </div>
      <h2 className="text-base font-semibold">No differences to show</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        {docA} and {docB} are identical — there's nothing to render here. The Visual tab still shows
        the side-by-side pages.
      </p>
    </motion.div>
  );
}

/** Says which pages were not compared, so a missing change is never a silent one. */
function SkippedPagesNote({ diff }: { diff: DiffData }) {
  const sides = [
    { label: 'original', pages: diff.skipped_pages_a },
    { label: 'revised', pages: diff.skipped_pages_b },
  ].filter((side) => side.pages.length > 0);
  if (sides.length === 0) return null;
  return (
    <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-4 py-2.5 text-sm text-amber-700 dark:text-amber-400">
      <AlertTriangle className="size-4 shrink-0" />
      <span>
        <span className="font-medium">Some pages were not compared</span> because they have no
        readable text or only copyright notices:{' '}
        {sides.map((side) => `${side.label} p. ${side.pages.join(', ')}`).join('; ')}. Page numbers
        here count only the compared pages.
      </span>
    </div>
  );
}

export function ComparisonViewer({ comparisonId, onBack }: ComparisonViewerProps) {
  const [activeTab, setActiveTab] = useState<TabId>('visual');
  const [currentPage, setCurrentPage] = useState(0);

  const { data: comparison, error } = useComparison(comparisonId);

  const handleNavigateToVisual = (pageNum: number) => {
    setCurrentPage(pageNum - 1);
    setActiveTab('visual');
  };

  if (!comparison) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
        {error ? (
          <>
            <p className="text-sm text-muted-foreground">
              Couldn't open this comparison: {error.message}
            </p>
            <Button variant="outline" onClick={onBack}>
              Back
            </Button>
          </>
        ) : (
          <Spinner className="size-6" />
        )}
      </div>
    );
  }

  const diff = comparison.diff_data;
  const isComplete = comparison.status === 'complete';
  const isIdentical = isComplete && comparison.change_count === 0;
  const counts = {
    add: comparison.additions_count,
    del: comparison.deletions_count,
    mod: comparison.modifications_count,
    total: comparison.change_count,
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur"
      >
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-6 py-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="Back"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold">
              {comparison.doc_a_name}
              <span className="mx-2 text-muted-foreground">→</span>
              {comparison.doc_b_name}
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              {isComplete && (
                <span>
                  {counts.total} {counts.total === 1 ? 'change' : 'changes'}
                </span>
              )}
              {!isIdentical && (
                <>
                  {counts.add > 0 && <span className="text-border">·</span>}
                  <CountChip count={counts.add} Icon={Plus} tone="add" label="additions" />
                  {counts.del > 0 && counts.add > 0 && <span className="text-border">·</span>}
                  <CountChip count={counts.del} Icon={Minus} tone="del" label="deletions" />
                  {counts.mod > 0 && (counts.add > 0 || counts.del > 0) && (
                    <span className="text-border">·</span>
                  )}
                  <CountChip count={counts.mod} Icon={Pencil} tone="mod" label="modifications" />
                </>
              )}
              {isComplete && <span className="text-border">·</span>}
              <span>{new Date(comparison.created_at).toLocaleDateString()}</span>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-6">
          <div className="-mb-px flex flex-wrap gap-1">
            {TABS.map((tab) => {
              if (!isComplete) return null;
              // These tabs only appear once the app's agent has saved their content.
              if (tab.id === 'coverage' && !comparison.coverage_impact) return null;
              if (tab.id === 'filing' && !comparison.filing_context) return null;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'relative whitespace-nowrap px-3 py-2.5 text-sm font-medium transition-colors',
                    activeTab === tab.id
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {tab.label}
                  {activeTab === tab.id && (
                    <motion.span
                      layoutId="active-tab"
                      className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* Tab content */}
      <div className="mx-auto w-full max-w-7xl flex-1 px-6 py-6">
        {comparison.status === 'processing' ? (
          <div className="flex flex-col items-center gap-3 py-20 text-sm text-muted-foreground">
            <Spinner className="size-6" />
            Processing…
          </div>
        ) : comparison.status === 'failed' ? (
          <div role="alert" className="flex flex-col items-center py-20 text-center">
            <AlertTriangle className="mb-3 size-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">Couldn't compare these documents</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">{comparison.error}</p>
          </div>
        ) : !diff ? (
          <div className="py-20 text-center text-sm text-muted-foreground">
            No diff data available for this comparison.
          </div>
        ) : (
          <>
            <SkippedPagesNote diff={diff} />
            {activeTab === 'visual' && (
              <>
                {isIdentical && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-400"
                  >
                    <CheckCircle2 className="size-4" />
                    <span>
                      <span className="font-medium">Documents are identical.</span>{' '}
                      <span className="text-emerald-700/80 dark:text-emerald-400/80">
                        No differences detected — pages shown for confirmation.
                      </span>
                    </span>
                  </motion.div>
                )}
                <VisualTab
                  comparisonId={comparisonId}
                  diff={diff}
                  page={currentPage}
                  onPageChange={setCurrentPage}
                />
              </>
            )}
            {activeTab === 'context' &&
              (isIdentical ? (
                <IdenticalEmptyState docA={comparison.doc_a_name} docB={comparison.doc_b_name} />
              ) : (
                <ContextTab diff={diff} onNavigateToVisual={handleNavigateToVisual} />
              ))}
            {activeTab === 'redline' &&
              (isIdentical ? (
                <IdenticalEmptyState docA={comparison.doc_a_name} docB={comparison.doc_b_name} />
              ) : (
                <RedlineTab diff={diff} docBName={comparison.doc_b_name} />
              ))}
            {activeTab === 'textdiff' &&
              (isIdentical ? (
                <IdenticalEmptyState docA={comparison.doc_a_name} docB={comparison.doc_b_name} />
              ) : (
                <TextDiffTab diff={diff} />
              ))}
            {activeTab === 'summary' &&
              (isIdentical ? (
                <IdenticalEmptyState docA={comparison.doc_a_name} docB={comparison.doc_b_name} />
              ) : (
                <SummaryTab diff={diff} onNavigateToVisual={handleNavigateToVisual} />
              ))}
            {activeTab === 'coverage' && comparison.coverage_impact ? (
              <CoverageImpactTab data={comparison.coverage_impact} />
            ) : null}
            {activeTab === 'filing' && comparison.filing_context ? (
              <FilingContextTab data={comparison.filing_context} />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
