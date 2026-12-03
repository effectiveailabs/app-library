import { DropdownMenu as DM } from 'radix-ui';
import { cn } from '@/lib/utils';

const DropdownMenu = (p) => <DM.Root data-slot="dropdown-menu" {...p} />;
const DropdownMenuTrigger = (p) => <DM.Trigger data-slot="dropdown-menu-trigger" {...p} />;
const DropdownMenuGroup = (p) => <DM.Group {...p} />;
const DropdownMenuRadioGroup = (p) => <DM.RadioGroup {...p} />;

function DropdownMenuContent({ className, sideOffset = 4, ...props }) {
  return (
    <DM.Portal>
      <DM.Content
        sideOffset={sideOffset}
        className={cn(
          'z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
          className,
        )}
        {...props}
      />
    </DM.Portal>
  );
}

const itemClass =
  "relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[variant=destructive]:text-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground";

const DropdownMenuItem = ({ className, variant, ...p }) => (
  <DM.Item data-variant={variant} className={cn(itemClass, className)} {...p} />
);

function DropdownMenuRadioItem({ className, children, ...props }) {
  return (
    <DM.RadioItem className={cn(itemClass, 'pl-8', className)} {...props}>
      <span className="absolute left-2 flex size-3.5 items-center justify-center">
        <DM.ItemIndicator>
          <span className="block size-2 rounded-full bg-foreground" />
        </DM.ItemIndicator>
      </span>
      {children}
    </DM.RadioItem>
  );
}

const DropdownMenuLabel = ({ className, ...p }) => (
  <DM.Label className={cn('px-2 py-1.5 text-sm font-medium', className)} {...p} />
);
const DropdownMenuSeparator = ({ className, ...p }) => (
  <DM.Separator className={cn('-mx-1 my-1 h-px bg-border', className)} {...p} />
);

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
};
