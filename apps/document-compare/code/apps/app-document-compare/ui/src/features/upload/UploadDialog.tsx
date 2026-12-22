import { Button, Spinner } from '@effectiveai/ui';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, FileText, Upload, X } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { createComparison } from '../../lib/comparisons';

interface UploadDialogProps {
  onClose: () => void;
  onComplete: (id: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UploadDialog({ onClose, onComplete }: UploadDialogProps) {
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [dragTarget, setDragTarget] = useState<'a' | 'b' | null>(null);
  const [fullText, setFullText] = useState(false);
  const inputRefA = useRef<HTMLInputElement>(null);
  const inputRefB = useRef<HTMLInputElement>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!fileA || !fileB) throw new Error('Both files required');
      return createComparison(fileA, fileB, fullText);
    },
    onSuccess: onComplete,
  });

  const handleDrop = useCallback(
    (target: 'a' | 'b') => (e: React.DragEvent) => {
      e.preventDefault();
      setDragTarget(null);
      const file = e.dataTransfer.files[0];
      if (file?.type === 'application/pdf') {
        if (target === 'a') setFileA(file);
        else setFileB(file);
      }
    },
    [],
  );

  const renderDropZone = (
    role: 'Original' | 'Revised',
    file: File | null,
    target: 'a' | 'b',
    inputRef: React.RefObject<HTMLInputElement | null>,
    onFile: (f: File) => void,
  ) => {
    const isActive = dragTarget === target;
    const hasFile = !!file;
    return (
      /* biome-ignore lint/a11y/useSemanticElements: a native <button> can't accept dropped files; we add role/tabIndex/keyDown to keep it operable from the keyboard. */
      <div
        role="button"
        tabIndex={0}
        aria-label={`${role} document`}
        className={`relative flex flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 transition-all ${
          isActive
            ? 'border-primary bg-primary/5 ring-4 ring-primary/10'
            : hasFile
              ? 'border-primary/40 bg-primary/[0.03]'
              : 'border-border hover:border-primary/50 hover:bg-accent/30'
        }`}
        onDrop={handleDrop(target)}
        onDragOver={(e) => {
          e.preventDefault();
          setDragTarget(target);
        }}
        onDragLeave={() => setDragTarget(null)}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
      >
        <span className="absolute -top-2 left-3 bg-background px-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {role}
        </span>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
          }}
        />
        {hasFile ? (
          <>
            <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-primary/10">
              <FileText className="size-5 text-primary" />
            </div>
            <p
              className="line-clamp-2 max-w-[180px] break-all text-center text-sm font-medium"
              title={file.name}
            >
              {file.name}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{formatBytes(file.size)}</p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (target === 'a') setFileA(null);
                else setFileB(null);
              }}
              className="mt-2 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              Replace
            </button>
          </>
        ) : (
          <>
            <Upload className="mb-2 size-7 text-muted-foreground/50" />
            <p className="text-sm font-medium">Drop {role.toLowerCase()} PDF</p>
            <p className="mt-0.5 text-xs text-muted-foreground">or click to browse</p>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl bg-background p-7 shadow-2xl">
        <div className="mb-1 flex items-start justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">New Comparison</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Original on the left, revised on the right.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-6 mb-6 flex items-center gap-3">
          {renderDropZone('Original', fileA, 'a', inputRefA, setFileA)}
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
            <ArrowRight className="size-4 text-muted-foreground" />
          </div>
          {renderDropZone('Revised', fileB, 'b', inputRefB, setFileB)}
        </div>

        <label className="mb-6 flex cursor-pointer items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={fullText}
            onChange={(e) => setFullText(e.target.checked)}
            className="mt-0.5 size-4 accent-primary"
          />
          <span>
            These are two different forms
            <span className="block text-xs text-muted-foreground">
              Compares the whole text instead of page 1 with page 1.
            </span>
          </span>
        </label>

        {mutation.isError && (
          <div className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {mutation.error.message}
          </div>
        )}

        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!fileA || !fileB || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? (
              <>
                <Spinner className="size-4" />
                Processing…
              </>
            ) : (
              'Compare Documents'
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
