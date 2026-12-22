import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  FileText,
  Minus,
  Sparkles,
} from 'lucide-react';
import type { CoverageClassification, CoverageImpact } from '../../../types';

interface CoverageImpactTabProps {
  data: CoverageImpact;
}

interface ClassificationStyle {
  label: string;
  fallbackDescription: string;
  Icon: React.ComponentType<{ className?: string }>;
  bg: string;
  ring: string;
  text: string;
  pillBg: string;
  iconBg: string;
}

const CLASSIFICATIONS: Record<CoverageClassification, ClassificationStyle> = {
  broadens: {
    label: 'BROADENS',
    fallbackDescription: 'Coverage is wider in the new edition than the old.',
    Icon: ArrowUpRight,
    bg: 'bg-emerald-50 dark:bg-emerald-900/20',
    ring: 'ring-emerald-300 dark:ring-emerald-700',
    text: 'text-emerald-900 dark:text-emerald-100',
    pillBg: 'bg-emerald-500',
    iconBg: 'bg-emerald-500/10',
  },
  restricts: {
    label: 'RESTRICTS',
    fallbackDescription: 'Coverage is narrower in the new edition than the old.',
    Icon: ArrowDownRight,
    bg: 'bg-red-50 dark:bg-red-900/20',
    ring: 'ring-red-300 dark:ring-red-700',
    text: 'text-red-900 dark:text-red-100',
    pillBg: 'bg-red-500',
    iconBg: 'bg-red-500/10',
  },
  clarifies: {
    label: 'CLARIFIES',
    fallbackDescription: 'Wording sharpens intent without changing scope.',
    Icon: Sparkles,
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    ring: 'ring-blue-300 dark:ring-blue-700',
    text: 'text-blue-900 dark:text-blue-100',
    pillBg: 'bg-blue-500',
    iconBg: 'bg-blue-500/10',
  },
  editorial: {
    label: 'EDITORIAL',
    fallbackDescription: 'Form rewording without coverage change.',
    Icon: Minus,
    bg: 'bg-slate-50 dark:bg-slate-800/40',
    ring: 'ring-slate-300 dark:ring-slate-600',
    text: 'text-slate-900 dark:text-slate-100',
    pillBg: 'bg-slate-500',
    iconBg: 'bg-slate-500/10',
  },
  new_form: {
    label: 'NEW FORM',
    fallbackDescription: 'No prior edition — entirely new form.',
    Icon: FileText,
    bg: 'bg-amber-50 dark:bg-amber-900/20',
    ring: 'ring-amber-300 dark:ring-amber-700',
    text: 'text-amber-900 dark:text-amber-100',
    pillBg: 'bg-amber-500',
    iconBg: 'bg-amber-500/10',
  },
  withdrawn: {
    label: 'WITHDRAWN',
    fallbackDescription: 'Form removed in the new filing — no replacement.',
    Icon: AlertTriangle,
    bg: 'bg-zinc-50 dark:bg-zinc-800/40',
    ring: 'ring-zinc-300 dark:ring-zinc-600',
    text: 'text-zinc-900 dark:text-zinc-100',
    pillBg: 'bg-zinc-600',
    iconBg: 'bg-zinc-500/10',
  },
};

function firstSentence(text: string): string {
  const match = text.match(/^(.+?[.!?])\s/);
  return match ? match[1] : text.slice(0, 120) + (text.length > 120 ? '…' : '');
}

export function CoverageImpactTab({ data }: CoverageImpactTabProps) {
  const style = CLASSIFICATIONS[data.classification] ?? CLASSIFICATIONS.editorial;
  const Icon = style.Icon;

  // Use the first material change as the headline if available,
  // otherwise fall back to the first sentence of the rationale,
  // then the generic classification description.
  const headline =
    data.material_changes?.[0] ??
    (data.rationale ? firstSentence(data.rationale) : style.fallbackDescription);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Classification hero */}
      <div className={`rounded-2xl ${style.bg} ${style.text} p-6 ring-1 ${style.ring}`}>
        <div className="flex items-start gap-4">
          <div
            className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${style.iconBg}`}
          >
            <Icon className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex items-center gap-3">
              <span
                className={`inline-flex items-center rounded-full ${style.pillBg} px-3 py-1 text-xs font-bold tracking-wider text-white`}
              >
                {style.label}
              </span>
            </div>
            <p className="text-sm font-medium leading-relaxed">{headline}</p>
          </div>
        </div>
      </div>

      {/* Rationale */}
      {data.rationale ? (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Analysis
          </h3>
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
            {data.rationale}
          </p>
        </section>
      ) : null}

      {/* Material changes */}
      {data.material_changes && data.material_changes.length > 0 ? (
        <section>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Material changes ({data.material_changes.length})
          </h3>
          <ul className="space-y-2">
            {data.material_changes.map((mc, i) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: list is static, agent-generated
                key={i}
                className="flex gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm leading-relaxed"
              >
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
                  {i + 1}
                </span>
                <span>{mc}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Sources */}
      {data.sources && data.sources.length > 0 ? (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Sources
          </h3>
          <ul className="space-y-1.5 text-sm">
            {data.sources.map((s, i) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: list is static, agent-generated
                key={i}
                className="text-muted-foreground"
              >
                <span className="text-foreground">{labelForSourceType(s.type)}</span>
                {' — '}
                <span className="font-mono text-xs">{s.serff}</span>
                {s.filing_designation ? <span> ({s.filing_designation})</span> : null}
                {s.section ? <span>, &ldquo;{s.section}&rdquo;</span> : null}
                {s.edition ? <span>, edition {s.edition}</span> : null}
                {s.pages && s.pages.length > 0 ? (
                  <span>
                    , p.
                    {s.pages.length === 1
                      ? s.pages[0]
                      : `${s.pages[0]}–${s.pages[s.pages.length - 1]}`}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function labelForSourceType(t: string): string {
  switch (t) {
    case 'explanatory_memo':
      return 'Explanatory memo';
    case 'form_pdf':
      return 'Form PDF';
    case 'form_text':
      return 'Form text';
    case 'filing_memo':
      return 'Filing memo';
    default:
      return t;
  }
}
