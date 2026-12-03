import { CheckIcon } from 'lucide-react';
import { Checkbox as C } from 'radix-ui';
import { cn } from '@/lib/utils';

function Checkbox({ className, ...props }) {
  return (
    <C.Root
      data-slot="checkbox"
      className={cn(
        'peer size-4 shrink-0 rounded-[4px] border border-input shadow-xs transition-shadow outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground dark:bg-input/30',
        className,
      )}
      {...props}
    >
      <C.Indicator className="flex items-center justify-center text-current transition-none">
        <CheckIcon className="size-3.5" />
      </C.Indicator>
    </C.Root>
  );
}

export { Checkbox };
