import { cn } from '@/lib/utils';

const Table = ({ className, ...p }) => (
  <div data-slot="table-container" className="relative w-full overflow-x-auto">
    <table data-slot="table" className={cn('w-full caption-bottom text-sm', className)} {...p} />
  </div>
);
const TableHeader = ({ className, ...p }) => (
  <thead data-slot="table-header" className={cn('[&_tr]:border-b', className)} {...p} />
);
const TableBody = ({ className, ...p }) => (
  <tbody data-slot="table-body" className={cn('[&_tr:last-child]:border-0', className)} {...p} />
);
const TableRow = ({ className, ...p }) => (
  <tr
    data-slot="table-row"
    className={cn(
      'border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted',
      className,
    )}
    {...p}
  />
);
const TableHead = ({ className, ...p }) => (
  <th
    data-slot="table-head"
    className={cn(
      'h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-muted-foreground',
      className,
    )}
    {...p}
  />
);
const TableCell = ({ className, ...p }) => (
  <td
    data-slot="table-cell"
    className={cn('p-2 align-middle whitespace-nowrap', className)}
    {...p}
  />
);

export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow };
