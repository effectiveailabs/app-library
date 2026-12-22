import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Maximize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { DiffData } from '../../../types';
import { PageImage } from './PageImage';

interface FullscreenViewerProps {
  comparisonId: string;
  diff: DiffData;
  initialPage: number;
  highlightsOn: boolean;
  onClose: (finalPage: number) => void;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4.0;
const ZOOM_STEP = 0.25;

/**
 * Full-viewport overlay for inspecting page renders side-by-side at high
 * fidelity. Single shared scroll container so panning stays aligned across
 * the original and revised images. Keyboard shortcuts:
 *
 *   Esc        — close
 *   ← / →      — previous / next page
 *   + / =      — zoom in
 *   - / _      — zoom out
 *   0          — reset to fit-width
 *   F (toggle) — exit (the same as Esc)
 */
export function FullscreenViewer({
  comparisonId,
  diff,
  initialPage,
  highlightsOn,
  onClose,
}: FullscreenViewerProps) {
  const maxPages = diff.total_pages;
  const [page, setPage] = useState(initialPage);
  const [zoom, setZoom] = useState(1.0);
  const [highlights, setHighlights] = useState(highlightsOn);

  const goPrev = useCallback(() => {
    setPage((p) => Math.max(0, p - 1));
  }, []);
  const goNext = useCallback(() => {
    setPage((p) => Math.min(maxPages - 1, p + 1));
  }, [maxPages]);
  const zoomIn = useCallback(() => {
    setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))));
  }, []);
  const zoomOut = useCallback(() => {
    setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))));
  }, []);
  const zoomReset = useCallback(() => setZoom(1.0), []);

  const handleClose = useCallback(() => onClose(page), [onClose, page]);

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Don't hijack typing into form fields.
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      switch (e.key) {
        case 'Escape':
        case 'f':
        case 'F':
          e.preventDefault();
          handleClose();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          goPrev();
          break;
        case 'ArrowRight':
          e.preventDefault();
          goNext();
          break;
        case '+':
        case '=':
          e.preventDefault();
          zoomIn();
          break;
        case '-':
        case '_':
          e.preventDefault();
          zoomOut();
          break;
        case '0':
          e.preventDefault();
          zoomReset();
          break;
        case 'h':
        case 'H':
          e.preventDefault();
          setHighlights((v) => !v);
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose, goPrev, goNext, zoomIn, zoomOut, zoomReset]);

  // Lock body scroll while overlay is open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Width of the inner spread expressed as a percentage of the viewport;
  // when zoom > 1 it overflows the scroll container and pans naturally.
  const spreadWidthPct = zoom * 100;

  return (
    <AnimatePresence>
      <motion.div
        key="fs-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-[60] flex flex-col bg-neutral-950/97 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label="Fullscreen visual comparison"
      >
        {/* Toolbar */}
        <div className="flex items-center gap-3 border-b border-white/10 bg-black/40 px-4 py-2">
          <div className="flex min-w-0 items-center gap-2 text-sm text-white/90">
            <Maximize2 className="size-4 text-white/60" />
            <span className="hidden sm:inline">Fullscreen</span>
          </div>

          {/* Page nav (centered) */}
          <div className="flex flex-1 items-center justify-center gap-2">
            <ToolbarButton onClick={goPrev} disabled={page === 0} title="Previous page (←)">
              <ChevronLeft className="size-4" />
            </ToolbarButton>
            <span className="min-w-[110px] text-center font-mono text-xs tabular-nums text-white/80">
              Page {page + 1} of {maxPages}
            </span>
            <ToolbarButton onClick={goNext} disabled={page >= maxPages - 1} title="Next page (→)">
              <ChevronRight className="size-4" />
            </ToolbarButton>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-1">
            <ToolbarButton
              onClick={() => setHighlights((v) => !v)}
              title={highlights ? 'Hide change highlights (H)' : 'Show change highlights (H)'}
            >
              {highlights ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
            </ToolbarButton>
            <div className="mx-1 h-5 w-px bg-white/15" />
            <ToolbarButton onClick={zoomOut} disabled={zoom <= MIN_ZOOM} title="Zoom out (−)">
              <ZoomOut className="size-4" />
            </ToolbarButton>
            <button
              type="button"
              onClick={zoomReset}
              className="min-w-[52px] rounded-md px-2 py-1 text-center font-mono text-xs tabular-nums text-white/80 transition-colors hover:bg-white/10"
              title="Reset zoom (0)"
            >
              {Math.round(zoom * 100)}%
            </button>
            <ToolbarButton onClick={zoomIn} disabled={zoom >= MAX_ZOOM} title="Zoom in (+)">
              <ZoomIn className="size-4" />
            </ToolbarButton>
            <ToolbarButton onClick={zoomReset} title="Fit to width (0)">
              <RotateCcw className="size-4" />
            </ToolbarButton>
            <div className="mx-1 h-5 w-px bg-white/15" />
            <ToolbarButton onClick={handleClose} title="Exit fullscreen (Esc)">
              <X className="size-4" />
            </ToolbarButton>
          </div>
        </div>

        {/* Spread */}
        <div className="flex-1 overflow-auto p-4 sm:p-6">
          <div
            className="mx-auto flex gap-3 sm:gap-4"
            style={{
              width: `${spreadWidthPct}%`,
              minWidth: zoom > 1 ? `${spreadWidthPct}%` : '100%',
            }}
          >
            <SpreadPane label="Original" page={page}>
              {page < diff.page_count_a ? (
                <PageImage
                  comparisonId={comparisonId}
                  doc="a"
                  page={page}
                  clean={!highlights}
                  alt={`Original page ${page + 1}`}
                  className="select-none"
                />
              ) : null}
            </SpreadPane>
            <SpreadPane label="Revised" page={page}>
              {page < diff.page_count_b ? (
                <PageImage
                  comparisonId={comparisonId}
                  doc="b"
                  page={page}
                  clean={!highlights}
                  alt={`Revised page ${page + 1}`}
                  className="select-none"
                />
              ) : null}
            </SpreadPane>
          </div>

          {/* Hint footer */}
          <div className="mx-auto mt-4 max-w-2xl text-center text-[11px] text-white/40">
            <kbd className="font-mono">←</kbd> / <kbd className="font-mono">→</kbd> page
            {' · '}
            <kbd className="font-mono">+</kbd> / <kbd className="font-mono">−</kbd> zoom
            {' · '}
            <kbd className="font-mono">0</kbd> reset
            {' · '}
            <kbd className="font-mono">H</kbd> highlights
            {' · '}
            <kbd className="font-mono">Esc</kbd> close
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

interface ToolbarButtonProps {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}

function ToolbarButton({ children, onClick, disabled, title }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="rounded-md p-1.5 text-white/85 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:text-white/25 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

interface SpreadPaneProps {
  label: string;
  page: number;
  children: React.ReactNode;
}

function SpreadPane({ label, page, children }: SpreadPaneProps) {
  return (
    <div className="flex w-1/2 min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-white/55">
        <span>{label}</span>
        <span className="font-mono">Page {page + 1}</span>
      </div>
      <div className="overflow-hidden rounded-lg border border-white/10 bg-white shadow-2xl">
        {children ?? (
          <div className="flex h-[60vh] items-center justify-center text-sm text-neutral-500">
            No page in {label.toLowerCase()} document
          </div>
        )}
      </div>
    </div>
  );
}
