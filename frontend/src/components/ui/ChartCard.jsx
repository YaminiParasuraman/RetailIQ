import React from 'react';

export default function ChartCard({ title, subtitle, action, children, className = '' }) {
  return (
    <div
      className={`h-full flex flex-col bg-white rounded-3xl border border-[#E2EAEE] shadow-[0_2px_10px_rgba(23,58,34,0.04)] p-5 sm:p-6 ${className}`}
    >
      {(title || action) && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5 shrink-0">
          <div>
            {title && (
              <h3 className="text-base font-semibold text-[#183344] tracking-tight">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-[#647985] mt-0.5">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className="w-full flex-1">{children}</div>
    </div>
  );
}
