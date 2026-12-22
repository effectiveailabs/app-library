import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Info,
  MinusCircle,
  Slash,
  XCircle,
} from 'lucide-react';
import type { FilingContext } from '../../../types';

interface FilingContextTabProps {
  data: FilingContext;
}

interface ApprovalRow {
  status: string;
  Icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
  states: string[];
}

export function FilingContextTab({ data }: FilingContextTabProps) {
  const id = data.form_identity;
  const sa = data.state_approval;
  const objs = data.objections ?? [];
  const note = data.comparison_note;

  // Cross-form comparison: both form_number_a and form_number_b are set.
  const isCrossForm = !!(id?.form_number_a && id?.form_number_b);

  const approvalRows: ApprovalRow[] = [
    {
      status: 'Approved',
      Icon: CheckCircle2,
      iconClass: 'text-emerald-600 dark:text-emerald-400',
      states: sa?.approved ?? [],
    },
    {
      status: 'Filed',
      Icon: FileText,
      iconClass: 'text-blue-600 dark:text-blue-400',
      states: sa?.filed ?? [],
    },
    {
      status: 'Pending',
      Icon: Clock,
      iconClass: 'text-amber-600 dark:text-amber-400',
      states: sa?.pending ?? [],
    },
    {
      status: 'Disapproved',
      Icon: XCircle,
      iconClass: 'text-red-600 dark:text-red-400',
      states: sa?.disapproved ?? [],
    },
    {
      status: 'Not filed',
      Icon: MinusCircle,
      iconClass: 'text-muted-foreground',
      states: sa?.not_filed ?? [],
    },
    {
      status: 'Unknown',
      Icon: Slash,
      iconClass: 'text-muted-foreground',
      states: sa?.unknown ?? [],
    },
  ].filter((r) => r.states.length > 0);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Comparison note */}
      {note ? (
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-800 dark:bg-blue-900/20">
          <Info className="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <p className="text-sm leading-relaxed text-blue-900 dark:text-blue-100">{note}</p>
        </div>
      ) : null}

      {/* Form identity — cross-form layout */}
      {isCrossForm && id ? (
        <section className="rounded-xl border border-border bg-card p-5">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Form identity
          </h3>
          <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-4">
            {/* Side A */}
            <div className="space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Original
              </div>
              <div className="text-lg font-semibold">{id.form_number_a}</div>
              {id.form_name_a ? (
                <div className="text-sm text-muted-foreground">{id.form_name_a}</div>
              ) : null}
              {id.issuer_a ? (
                <div className="text-xs text-muted-foreground">{id.issuer_a}</div>
              ) : null}
              {id.edition_a ? (
                <div className="mt-1">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Edition{' '}
                  </span>
                  <span className="text-sm font-medium">{id.edition_a}</span>
                </div>
              ) : null}
            </div>

            {/* Arrow */}
            <div className="flex items-center self-center pt-6">
              <ArrowRight className="size-5 text-muted-foreground/50" />
            </div>

            {/* Side B */}
            <div className="space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Revised
              </div>
              <div className="text-lg font-semibold">{id.form_number_b}</div>
              {id.form_name_b ? (
                <div className="text-sm text-muted-foreground">{id.form_name_b}</div>
              ) : null}
              {id.issuer_b ? (
                <div className="text-xs text-muted-foreground">{id.issuer_b}</div>
              ) : null}
              {id.edition_b ? (
                <div className="mt-1">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Edition{' '}
                  </span>
                  <span className="text-sm font-medium">{id.edition_b}</span>
                </div>
              ) : null}
            </div>
          </div>

          {/* Mandatory row — spans full width */}
          {typeof id.mandatory === 'boolean' ? (
            <div className="mt-4 border-t border-border pt-3">
              <Field label="Mandatory" value={id.mandatory ? 'Yes' : 'No (optional)'} />
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Form identity — single-form layout (original behavior) */}
      {!isCrossForm && id ? (
        <section className="rounded-xl border border-border bg-card p-5">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Form identity
          </h3>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {id.form_number ? <Field label="Form number" value={id.form_number} /> : null}
            {id.form_name ? <Field label="Form name" value={id.form_name} /> : null}
            {id.edition_a ? <Field label="Original edition" value={id.edition_a} /> : null}
            {id.edition_b ? <Field label="New edition" value={id.edition_b} /> : null}
            {id.supersedes ? <Field label="Supersedes" value={id.supersedes} /> : null}
            {typeof id.mandatory === 'boolean' ? (
              <Field label="Mandatory" value={id.mandatory ? 'Yes' : 'No (optional)'} />
            ) : null}
            {id.filing_designation ? (
              <Field label="Filing" value={id.filing_designation} className="sm:col-span-2" />
            ) : null}
          </dl>
        </section>
      ) : null}

      {/* State approval */}
      {approvalRows.length > 0 ? (
        <section className="rounded-xl border border-border bg-card p-5">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            State approval status
          </h3>
          <div className="space-y-2.5">
            {approvalRows.map((row) => (
              <div key={row.status} className="flex gap-3 text-sm">
                <div className="flex w-32 shrink-0 items-center gap-2 font-medium">
                  <row.Icon className={`size-4 ${row.iconClass}`} />
                  <span>{row.status}</span>
                  <span className="text-xs text-muted-foreground">({row.states.length})</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {row.states.map((s) => (
                    <span
                      key={s}
                      className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Objections */}
      {objs.length > 0 ? (
        <section className="rounded-xl border border-border bg-card p-5">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Objections targeting this form ({objs.length})
          </h3>
          <ul className="space-y-3">
            {objs.map((o, i) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: agent-generated, stable order
                key={i}
                className="rounded-lg border border-border bg-background p-3 text-sm"
              >
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {o.state ? (
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono">{o.state}</span>
                  ) : null}
                  {o.tracking ? <span className="font-mono">{o.tracking}</span> : null}
                  {o.date ? <span>{o.date}</span> : null}
                  {o.category ? (
                    <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-700 dark:text-amber-400">
                      {o.category}
                    </span>
                  ) : null}
                </div>
                {o.quote ? (
                  <p className="mb-2 italic leading-relaxed text-foreground">
                    &ldquo;{o.quote}&rdquo;
                  </p>
                ) : null}
                {o.note ? (
                  <p className="mb-2 leading-relaxed text-muted-foreground">{o.note}</p>
                ) : null}
                {o.carrier_response ? (
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Response:</span>{' '}
                    {o.carrier_response}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Field({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="font-medium text-foreground">{value}</dd>
    </div>
  );
}
