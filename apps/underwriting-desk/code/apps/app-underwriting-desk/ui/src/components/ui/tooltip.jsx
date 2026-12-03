import { Tooltip as T } from 'radix-ui';
import { cn } from '@/lib/utils';

const TooltipProvider = ({ delayDuration = 0, ...p }) => (
  <T.Provider delayDuration={delayDuration} {...p} />
);
const Tooltip = (p) => <T.Root {...p} />;
const TooltipTrigger = (p) => <T.Trigger {...p} />;
function TooltipContent({ className, sideOffset = 4, children, ...props }) {
  return (
    <T.Portal>
      <T.Content
        sideOffset={sideOffset}
        className={cn(
          'z-50 w-fit max-w-xs rounded-md bg-foreground px-3 py-1.5 text-xs text-balance text-background animate-in fade-in-0 zoom-in-95',
          className,
        )}
        {...props}
      >
        {children}
      </T.Content>
    </T.Portal>
  );
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
