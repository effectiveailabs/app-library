import { Progress as P } from 'radix-ui';
import { cn } from '@/lib/utils';

function Progress({ className, value, ...props }) {
  return (
    <P.Root
      className={cn('relative h-2 w-full overflow-hidden rounded-full bg-primary/20', className)}
      {...props}
    >
      <P.Indicator
        className="h-full w-full flex-1 bg-primary transition-all"
        style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
      />
    </P.Root>
  );
}

export { Progress };
