import React from 'react';

export function KpiSkeletonGrid({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-[#E2EAEE] p-5 animate-pulse"
        >
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-24 bg-[#E2EAEE] rounded" />
            <div className="h-9 w-9 bg-[#E6F5F6] rounded-xl" />
          </div>
          <div className="mt-4 h-7 w-32 bg-[#E2EAEE] rounded" />
          <div className="mt-2.5 h-3 w-20 bg-[#F0F1ED] rounded" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ height = 'h-72' }) {
  return (
    <div className="bg-white rounded-2xl border border-[#E2EAEE] p-6 animate-pulse">
      <div className="h-4 w-40 bg-[#E2EAEE] rounded mb-2" />
      <div className="h-3 w-56 bg-[#F0F1ED] rounded mb-6" />
      <div className={`${height} w-full bg-[#F7FAFB] rounded-xl`} />
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="bg-white rounded-2xl border border-[#E2EAEE] p-6 animate-pulse space-y-3">
      <div className="h-4 w-44 bg-[#E2EAEE] rounded mb-4" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 w-full bg-[#F7FAFB] rounded-lg" />
      ))}
    </div>
  );
}
