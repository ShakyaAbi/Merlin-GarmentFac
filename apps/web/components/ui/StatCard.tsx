import React from 'react';
import { cx } from '@/utils/cx';

export type StatCardTone = 'default' | 'success' | 'warning' | 'error';

export interface StatCardProps {
  title: string;
  value: React.ReactNode;
  subtitle?: string;
  tone?: StatCardTone;
  trend?: {
    label: string;
    value: string;
    positive: boolean;
  };
}

const toneColors: Record<StatCardTone, string> = {
  default: 'text-slate-900 border-slate-100',
  success: 'text-emerald-700 border-emerald-100 bg-emerald-50',
  warning: 'text-amber-700 border-amber-100 bg-amber-50',
  error: 'text-rose-700 border-rose-100 bg-rose-50',
};

export function StatCard({
  title,
  value,
  subtitle,
  tone = 'default',
  trend,
}: StatCardProps) {
  return (
    <div className={cx('rounded-xl border p-5 flex flex-col gap-2', toneColors[tone])}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <p className="text-sm font-semibold text-slate-500">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
          {subtitle && <p className="text-sm text-slate-400">{subtitle}</p>}
        </div>
        {trend && (
          <span className={`text-xs font-semibold px-2 py-1 rounded-md ${
            trend.positive ? 'text-emerald-700 bg-emerald-100' : 'text-rose-700 bg-rose-100'
          }`}>
            {trend.label}: {trend.value}
          </span>
        )}
      </div>
    </div>
  );
}
