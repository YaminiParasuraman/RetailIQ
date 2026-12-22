import React from 'react';

export default function PageHeader({ title, description, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#E8EAE5]">
      <div>
        <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#202923]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-[#7B837D] max-w-2xl">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
