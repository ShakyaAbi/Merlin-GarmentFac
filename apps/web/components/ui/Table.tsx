import React from 'react';
import { cx } from '@/utils/cx';

export type TableColumn<T> = {
  key: string;
  header: string;
  className?: string;
  cell?: (row: T, index: number) => React.ReactNode;
};

export interface TableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  loading?: boolean;
  emptyMessage?: string;
  rowClassName?: (row: T) => string;
}

export function Table<T>({
  columns,
  data,
  loading = false,
  emptyMessage = 'No records found.',
  rowClassName,
}: TableProps<T>) {
  if (loading) {
    return (
      <div className="py-10 text-center text-slate-500" role="status" aria-live="polite">
        Loading…
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center">
        <p className="text-sm text-slate-500">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <table className="w-full text-sm text-left">
        <thead className="bg-slate-50">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className={cx(
                  'px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider',
                  column.className,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.map((row, index) => (
            <tr
              key={index}
              className={cx('bx-group', rowClassName?.(row))}
            >
              {columns.map((column) => {
                const cell =
                  column.cell?.(row, index) ??
                  String((row as unknown as Record<string, unknown>)[column.key] ?? '');
                return (
                  <td
                    key={column.key}
                    className={cx('px-5 py-4 text-slate-900', column.className)}
                  >
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
