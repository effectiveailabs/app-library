import {
  BookOpen,
  ChevronsUpDown,
  Inbox,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { BrandMark } from '@/components/brand';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { CUSTOMER, roleLabel } from '@/customer';
import { bump, heldRoles, initials, program, referralCount, store, useDesk } from '@/lib/desk';
import { cn } from '@/lib/utils';

const NAV = [
  { page: 'submissions', label: 'Submissions', icon: Inbox },
  { page: 'referrals', label: 'Referrals', icon: ShieldCheck },
  { page: 'program', label: 'Program', icon: BookOpen },
];

export function Shell({ route, children, onNew }) {
  const s = useDesk();
  const current = program();
  const sub =
    route.page === 'submissions' && route.id
      ? (s.details.get(route.id) ?? s.subs?.find((x) => x.id === route.id) ?? null)
      : null;
  const referrals = referralCount();
  const search = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        search.current?.focus();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const crumbs = [
    NAV.find((n) => n.page === route.page)?.label ??
      (route.page === 'settings' ? 'Settings' : 'Submissions'),
    sub?.title,
  ].filter(Boolean);

  return (
    <div className="flex min-h-svh bg-sidebar">
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col md:flex">
        <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
          <BrandMark className="size-8 text-foreground" />
          <div className="grid leading-tight">
            <span className="text-sm font-semibold">{CUSTOMER.name}</span>
            <span className="truncate text-xs text-muted-foreground">
              {CUSTOMER.tagline ?? current?.name ?? 'Underwriting'}
            </span>
          </div>
        </div>
        <nav className="grid gap-0.5 px-2 py-2">
          <div className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">
            Underwriting
          </div>
          {NAV.map(({ page, label, icon: Icon }) => (
            <a
              key={page}
              href={`#/${page}`}
              className={cn(
                'flex h-8 items-center gap-2 rounded-md px-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                route.page === page &&
                  'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
              )}
            >
              <Icon className="size-4" />
              {label}
              {page === 'submissions' && s.subs && (
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                  {s.subs.length}
                </span>
              )}
              {page === 'referrals' && referrals > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-medium text-primary-foreground tabular-nums">
                  {referrals}
                </span>
              )}
            </a>
          ))}
          <div className="px-2 pt-4 pb-1 text-xs font-medium text-muted-foreground">Desk</div>
          <a
            href="#/settings"
            className={cn(
              'flex h-8 items-center gap-2 rounded-md px-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              route.page === 'settings' &&
                'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
            )}
          >
            <Settings2 className="size-4" />
            Settings
          </a>
        </nav>
        <div className="mt-auto p-2">
          <UserMenu />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2">
        <div className="flex min-h-full flex-1 flex-col bg-background md:rounded-xl md:border md:shadow-sm">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur md:rounded-t-xl md:px-6">
            <BrandMark className="size-7 text-foreground md:hidden" />
            <nav className="flex min-w-0 items-center gap-1.5 text-sm">
              {crumbs.map((c, i) => (
                <span key={c} className="flex min-w-0 items-center gap-1.5">
                  {i > 0 && <span className="text-muted-foreground/60">/</span>}
                  {i === 0 && crumbs.length > 1 ? (
                    <a
                      href={`#/${route.page}`}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {c}
                    </a>
                  ) : (
                    <span className="truncate font-medium">{c}</span>
                  )}
                </span>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <div className="relative hidden lg:block">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={search}
                  className="h-8 w-64 pl-8"
                  placeholder="Search submissions"
                  defaultValue={store.get('search', '')}
                  onChange={(e) => {
                    store.set('search', e.target.value);
                    if (location.hash !== '#/submissions') location.hash = '#/submissions';
                    bump();
                  }}
                />
                <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground">
                  ⌘K
                </kbd>
              </div>
              <Separator orientation="vertical" className="mx-1 hidden h-5 lg:block" />
              <Button size="sm" onClick={onNew}>
                <Plus />
                New submission
              </Button>
              <div className="md:hidden">
                <UserMenu compact />
              </div>
            </div>
          </header>
          <nav className="flex gap-1 overflow-x-auto border-b px-3 py-2 md:hidden">
            {[...NAV, { page: 'settings', label: 'Settings', icon: Settings2 }].map(
              ({ page, label, icon: Icon }) => (
                <a
                  key={page}
                  href={`#/${page}`}
                  className={cn(
                    'flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm text-muted-foreground',
                    route.page === page && 'bg-muted font-medium text-foreground',
                  )}
                >
                  <Icon className="size-4" />
                  {label}
                </a>
              ),
            )}
          </nav>
          <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 md:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}

function UserMenu({ compact = false }) {
  const s = useDesk();
  const roles = heldRoles();
  const name = roles.length ? roles.map(roleLabel).join(', ') : 'No program role';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {compact ? (
          <button type="button" className="rounded-full">
            <Avatar className="size-8">
              <AvatarFallback className="bg-primary text-primary-foreground">
                {initials(name)}
              </AvatarFallback>
            </Avatar>
          </button>
        ) : (
          <button
            type="button"
            data-testid="user-menu"
            className="flex w-full items-center gap-2 rounded-md p-2 text-left text-sm hover:bg-sidebar-accent"
          >
            <Avatar className="size-8 rounded-lg">
              <AvatarFallback className="rounded-lg bg-primary text-primary-foreground">
                {initials(name)}
              </AvatarFallback>
            </Avatar>
            <span className="grid min-w-0 flex-1 leading-tight">
              <span className="truncate font-medium">{name}</span>
              <span className="truncate text-xs text-muted-foreground">
                Your roles on {program()?.name ?? 'this program'}
              </span>
            </span>
            <ChevronsUpDown className="size-4 text-muted-foreground" />
          </button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" side={compact ? 'bottom' : 'right'} align="end">
        <DropdownMenuLabel className="grid font-normal">
          <span className="font-medium">Signed in through Effective</span>
          <span className="text-xs text-muted-foreground">
            Every answer, quote and decision is written as you, in the roles the program gives you.
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {(s.programs ?? []).length > 1 && (
          <DropdownMenuItem onSelect={() => (location.hash = '#/settings')}>
            Change program
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => (location.hash = '#/program')}>
          Who holds which role
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { roleLabel };
