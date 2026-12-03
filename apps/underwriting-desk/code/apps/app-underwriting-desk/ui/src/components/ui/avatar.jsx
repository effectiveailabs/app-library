import { Avatar as AvatarPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';

const Avatar = ({ className, ...p }) => (
  <AvatarPrimitive.Root
    data-slot="avatar"
    className={cn('relative flex size-8 shrink-0 overflow-hidden rounded-full', className)}
    {...p}
  />
);
const AvatarImage = ({ className, ...p }) => (
  <AvatarPrimitive.Image
    data-slot="avatar-image"
    className={cn('aspect-square size-full', className)}
    {...p}
  />
);
const AvatarFallback = ({ className, ...p }) => (
  <AvatarPrimitive.Fallback
    data-slot="avatar-fallback"
    className={cn(
      'flex size-full items-center justify-center rounded-full bg-muted text-xs font-medium',
      className,
    )}
    {...p}
  />
);

export { Avatar, AvatarFallback, AvatarImage };
