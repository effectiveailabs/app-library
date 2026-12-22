import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  CardContent,
  Spinner,
} from '@effectiveai/ui';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import { deleteComparison, useComparisons } from '../../lib/comparisons';
import type { ComparisonSummary } from '../../types';
import { UploadDialog } from '../upload/UploadDialog';

interface HomeProps {
  onOpenComparison: (id: string) => void;
}

function formatRelative(iso: string): string {
  const d = new Date(iso);
  const diffMs = Date.now() - d.getTime();
  const diffMin = Math.round(diffMs / 60_000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 7) return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

interface CountPillProps {
  count: number;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  tone: 'add' | 'del' | 'mod';
}

function CountPill({ count, label, Icon, tone }: CountPillProps) {
  if (count === 0) return null;
  const toneClasses = {
    add: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    del: 'bg-red-500/10 text-red-700 dark:text-red-400',
    mod: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  }[tone];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${toneClasses}`}
      title={`${count} ${label}`}
    >
      <Icon className="size-3" />
      {count}
    </span>
  );
}

export function Home({ onOpenComparison }: HomeProps) {
  const [showUpload, setShowUpload] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ComparisonSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: comparisons, isLoading, isError, error, refetch } = useComparisons();

  const requestDelete = (c: ComparisonSummary, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteError(null);
    setPendingDelete(c);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteComparison(pendingDelete.id);
      queryClient.invalidateQueries({ queryKey: ['comparisons'] });
      setPendingDelete(null);
    } catch (err) {
      console.error(err);
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete');
    } finally {
      setIsDeleting(false);
    }
  };

  const hasComparisons = !!comparisons && comparisons.length > 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-muted/20">
      <div className="mx-auto max-w-5xl px-6 py-12 md:py-16">
        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="mb-12"
        >
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Document Compare</h1>
          <p className="mt-3 max-w-xl text-base text-muted-foreground md:text-lg">
            Drop in two PDFs to see every change — visual highlights, redline markup, line-by-line
            diffs, and a filterable summary.
          </p>
          <div className="mt-6">
            <Button size="lg" onClick={() => setShowUpload(true)} className="gap-2">
              <Upload className="size-4" />
              New Comparison
            </Button>
          </div>
        </motion.section>

        {/* Body */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Spinner className="size-6" />
          </div>
        ) : isError ? (
          <Card>
            <CardContent className="flex flex-col items-center py-16">
              <AlertTriangle className="mb-3 size-10 text-muted-foreground/50" />
              <p className="text-sm font-medium">Couldn't load comparisons</p>
              <p className="mb-4 max-w-md text-center text-sm text-muted-foreground">
                {error instanceof Error ? error.message : 'Unknown error'}
              </p>
              <Button variant="outline" onClick={() => refetch()}>
                <RefreshCw className="size-4" />
                Try again
              </Button>
            </CardContent>
          </Card>
        ) : !hasComparisons ? (
          <motion.button
            type="button"
            onClick={() => setShowUpload(true)}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1, ease: 'easeOut' }}
            className="group flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card/50 px-6 py-20 text-center transition-colors hover:border-primary/50 hover:bg-accent/30"
          >
            <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-primary/10 transition-transform group-hover:scale-105">
              <Upload className="size-6 text-primary" />
            </div>
            <p className="text-base font-medium">Drop two PDFs anywhere to start</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Or click to browse for the original and revised versions.
            </p>
          </motion.button>
        ) : (
          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
                Past Comparisons
              </h2>
              <span className="text-xs text-muted-foreground">{comparisons.length} total</span>
            </div>
            <motion.div
              className="grid grid-cols-1 gap-3"
              initial="hidden"
              animate="visible"
              variants={{
                hidden: {},
                visible: { transition: { staggerChildren: 0.04 } },
              }}
            >
              {comparisons.map((c) => {
                const totalPages = Math.max(c.page_count_a ?? 0, c.page_count_b ?? 0);
                return (
                  <motion.div
                    key={c.id}
                    variants={{
                      hidden: { opacity: 0, y: 8 },
                      visible: { opacity: 1, y: 0 },
                    }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                  >
                    {/* biome-ignore lint/a11y/useSemanticElements: row contains its own delete button — using <button> would create invalid nested-button HTML that React 19 hard-fails on. */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenComparison(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenComparison(c.id);
                        }
                      }}
                      className="group flex cursor-pointer items-center gap-4 rounded-xl border border-border bg-card px-5 py-4 text-left transition-all hover:border-primary/40 hover:shadow-sm"
                    >
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <FileText className="size-5 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{c.doc_a_name}</span>
                          <ArrowRight className="size-3 shrink-0 text-muted-foreground" />
                          <span className="truncate text-sm font-medium">{c.doc_b_name}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span>{formatRelative(c.created_at)}</span>
                          {totalPages > 0 && (
                            <>
                              <span className="text-border">·</span>
                              <span>
                                {totalPages} page{totalPages === 1 ? '' : 's'}
                              </span>
                            </>
                          )}
                          {c.status === 'processing' && (
                            <>
                              <span className="text-border">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Spinner className="size-3" />
                                Processing…
                              </span>
                            </>
                          )}
                          {c.status === 'failed' && (
                            <>
                              <span className="text-border">·</span>
                              <span className="inline-flex items-center gap-1 text-destructive">
                                <AlertTriangle className="size-3" />
                                Couldn't compare
                              </span>
                            </>
                          )}
                          {c.status === 'complete' && c.change_count === 0 && (
                            <>
                              <span className="text-border">·</span>
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="size-3" />
                                Identical
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <CountPill
                          count={c.additions_count ?? 0}
                          label="additions"
                          Icon={Plus}
                          tone="add"
                        />
                        <CountPill
                          count={c.deletions_count ?? 0}
                          label="deletions"
                          Icon={Minus}
                          tone="del"
                        />
                        <CountPill
                          count={c.modifications_count ?? 0}
                          label="modifications"
                          Icon={Pencil}
                          tone="mod"
                        />
                        {c.can_delete && (
                          <button
                            type="button"
                            className="ml-1 rounded-md p-1.5 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                            onClick={(e) => requestDelete(c, e)}
                            title="Delete comparison"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          </div>
        )}
      </div>

      {showUpload && (
        <UploadDialog
          onClose={() => setShowUpload(false)}
          onComplete={(id) => {
            setShowUpload(false);
            queryClient.invalidateQueries({ queryKey: ['comparisons'] });
            onOpenComparison(id);
          }}
        />
      )}

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setPendingDelete(null);
            setDeleteError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this comparison?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the comparison and its rendered pages from storage. This
              cannot be undone — to bring it back you'd have to re-upload both PDFs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {pendingDelete ? (
            <div className="rounded-md border border-border p-3 text-sm">
              <div className="font-medium truncate">{pendingDelete.doc_a_name}</div>
              <div className="text-xs text-muted-foreground">vs.</div>
              <div className="font-medium truncate">{pendingDelete.doc_b_name}</div>
            </div>
          ) : null}
          {deleteError ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {deleteError}
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={(e) => {
                // Don't auto-close — let the success path close the dialog
                // so failures keep the error visible to the user.
                e.preventDefault();
                void confirmDelete();
              }}
            >
              {isDeleting ? <Spinner size="sm" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
