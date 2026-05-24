import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { cn } from '@/lib/utils';

export interface VirtualTableColumn<T> {
  key: string;
  header: React.ReactNode;
  className?: string;
  cell: (row: T, index: number) => React.ReactNode;
}

interface VirtualTableProps<T> {
  data: T[];
  columns: VirtualTableColumn<T>[];
  rowHeight?: number;
  maxHeight?: number;
  getRowKey: (row: T, index: number) => string;
  className?: string;
  emptyMessage?: string;
}

export function VirtualTable<T>({
  data,
  columns,
  rowHeight = 36,
  maxHeight = 420,
  getRowKey,
  className,
  emptyMessage = 'No rows',
}: VirtualTableProps<T>) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: data.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan: 8,
  });

  if (data.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">{emptyMessage}</p>;
  }

  return (
    <div className={cn('overflow-hidden rounded-md border border-border', className)}>
      <table className="w-full text-sm">
        <thead className="bg-card">
          <tr className="border-b border-border text-left text-muted">
            {columns.map((col) => (
              <th key={col.key} className={cn('px-3 py-2 font-medium', col.className)}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
      </table>
      <div ref={parentRef} style={{ maxHeight, overflow: 'auto' }}>
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {virtualizer.getVirtualItems().map((item) => {
            const row = data[item.index]!;
            return (
              <div
                key={getRowKey(row, item.index)}
                className="absolute left-0 flex w-full border-b border-border/50 text-sm hover:bg-card/50"
                style={{ height: item.size, transform: `translateY(${item.start}px)` }}
              >
                {columns.map((col) => (
                  <div
                    key={col.key}
                    className={cn('flex items-center px-3 py-2', col.className ?? 'min-w-0 flex-1')}
                  >
                    {col.cell(row, item.index)}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
