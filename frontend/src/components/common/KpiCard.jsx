import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

export default function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend = null,
  accent = 'green',
}) {
  const accentStyles = {
    green: 'bg-[#E6F5F6] text-[#087E8B]',
    aqua: 'bg-[#E3F4F6] text-[#087E8B]',
    orange: 'bg-[#40C4D8]/15 text-[#087E8B]',
    neutral: 'bg-[#EAF2F5] text-[#183344]',
  }[accent] || 'bg-[#E6F5F6] text-[#087E8B]';

  const hasTrend = trend !== null && trend !== undefined && !Number.isNaN(Number(trend));
  const isPositive = hasTrend && Number(trend) >= 0;

  return (
    <div className="h-full flex flex-col justify-between bg-white rounded-3xl border border-[#E2EAEE] shadow-[0_2px_10px_rgba(18,48,68,0.04)] p-4 sm:p-5 transition-all duration-200 hover:shadow-[0_6px_18px_rgba(18,48,68,0.08)] hover:-translate-y-0.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#647985]">
          {title}
        </span>
        {Icon && (
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${accentStyles}`}>
            <Icon className="w-[18px] h-[18px]" />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <div className="text-xl sm:text-[26px] font-bold tracking-tight text-[#183344] truncate">
          {value}
        </div>
        {hasTrend && (
          <span
            className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${
              isPositive
                ? 'bg-[#E6F5F6] text-[#087E8B]'
                : 'bg-[#D9534F]/10 text-[#D9534F]'
            }`}
          >
            {isPositive ? (
              <TrendingUp className="w-3 h-3" />
            ) : (
              <TrendingDown className="w-3 h-3" />
            )}
            {isPositive ? '+' : ''}
            {Number(trend).toFixed(1)}%
          </span>
        )}
      </div>

      {subtitle && (
        <p className="mt-1.5 text-xs text-[#647985] truncate">{subtitle}</p>
      )}
    </div>
  );
}
