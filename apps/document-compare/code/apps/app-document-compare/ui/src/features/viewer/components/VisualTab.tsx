import { Button } from '@effectiveai/ui';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Maximize2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { prefetchPageImage } from '../../../lib/comparisons';
import type { DiffData } from '../../../types';
import { FullscreenViewer } from './FullscreenViewer';
import { PageImage } from './PageImage';

interface VisualTabProps {
  comparisonId: string;
  diff: DiffData;
  page: number;
  onPageChange: (page: number) => void;
}

export function VisualTab({ comparisonId, diff, page, onPageChange }: VisualTabProps) {
  const [fullscreen, setFullscreen] = useState(false);
  const [highlights, setHighlights] = useState(true);
  const maxPages = diff.total_pages;
  const clean = !highlights;
  const queryClient = useQueryClient();

  // Fetch the neighbouring pages, and this page's other variant, so moving
  // between pages and switching highlights feel instant.
  useEffect(() => {
    const counts = { a: diff.page_count_a, b: diff.page_count_b };
    for (const p of [page, page + 1, page - 1]) {
      for (const doc of ['a', 'b'] as const) {
        if (p < 0 || p >= counts[doc]) continue;
        for (const variant of [clean, !clean]) {
          prefetchPageImage(queryClient, { comparisonId, doc, page: p, clean: variant });
        }
      }
    }
  }, [queryClient, comparisonId, page, clean, diff.page_count_a, diff.page_count_b]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-1 items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="size-4" />
            Previous
          </Button>
          <span className="min-w-[100px] text-center text-sm text-muted-foreground">
            Page {page + 1} of {maxPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= maxPages - 1}
            onClick={() => onPageChange(page + 1)}
          >
            Next
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setHighlights((h) => !h)}
          title={highlights ? 'Hide change highlights' : 'Show change highlights'}
        >
          {highlights ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
          {highlights ? 'Highlights on' : 'Highlights off'}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setFullscreen(true)}
          title="Open fullscreen viewer"
        >
          <Maximize2 className="size-4" />
          Fullscreen
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Original
          </h3>
          <div className="overflow-hidden rounded-lg border border-border bg-white">
            {page < diff.page_count_a ? (
              <button
                type="button"
                onClick={() => setFullscreen(true)}
                title="Click to open fullscreen"
                className="block w-full cursor-zoom-in"
              >
                <PageImage
                  comparisonId={comparisonId}
                  doc="a"
                  page={page}
                  clean={clean}
                  alt={`Original page ${page + 1}`}
                />
              </button>
            ) : (
              <div className="flex h-[400px] items-center justify-center text-muted-foreground">
                No page
              </div>
            )}
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Revised
          </h3>
          <div className="overflow-hidden rounded-lg border border-border bg-white">
            {page < diff.page_count_b ? (
              <button
                type="button"
                onClick={() => setFullscreen(true)}
                title="Click to open fullscreen"
                className="block w-full cursor-zoom-in"
              >
                <PageImage
                  comparisonId={comparisonId}
                  doc="b"
                  page={page}
                  clean={clean}
                  alt={`Revised page ${page + 1}`}
                />
              </button>
            ) : (
              <div className="flex h-[400px] items-center justify-center text-muted-foreground">
                No page
              </div>
            )}
          </div>
        </div>
      </div>

      {fullscreen && (
        <FullscreenViewer
          comparisonId={comparisonId}
          diff={diff}
          initialPage={page}
          highlightsOn={highlights}
          onClose={(finalPage) => {
            onPageChange(finalPage);
            setFullscreen(false);
          }}
        />
      )}
    </div>
  );
}
