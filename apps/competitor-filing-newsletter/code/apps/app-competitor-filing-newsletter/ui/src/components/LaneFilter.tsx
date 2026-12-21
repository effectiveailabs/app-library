import { LANE_LABELS } from '../lib/lanes';
import type { Lane } from '../lib/types';

export type LaneSelection = 'all' | Lane;

interface LaneFilterProps {
  value: LaneSelection;
  onChange: (value: LaneSelection) => void;
  available?: readonly Lane[];
}

export function LaneFilter({ value, onChange, available }: LaneFilterProps) {
  const lanes = available ?? (Object.keys(LANE_LABELS) as Lane[]);
  return (
    <fieldset className="flex flex-wrap justify-center gap-2">
      <legend className="sr-only">Market lane</legend>
      {(['all', ...lanes] as const).map((lane) => (
        <button
          key={lane}
          type="button"
          aria-pressed={value === lane}
          onClick={() => onChange(lane)}
          className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
            value === lane
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          {lane === 'all' ? 'All lanes' : LANE_LABELS[lane]}
        </button>
      ))}
    </fieldset>
  );
}
