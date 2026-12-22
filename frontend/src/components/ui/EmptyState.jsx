import React from 'react';
import { Link } from 'react-router-dom';
import { Database } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Database,
  title = 'No dataset selected',
  description = 'Upload or select a retail sales dataset to unlock analytics, charts, and AI insights.',
  actionLabel = 'Upload Dataset',
  actionTo = '/datasets',
  onAction,
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#E8EAE5] shadow-[0_1px_3px_rgba(32,41,35,0.04)] p-10 sm:p-14 text-center max-w-xl mx-auto my-8">
      <div className="w-14 h-14 rounded-2xl bg-[#E6F1E9] text-[#21845B] flex items-center justify-center mx-auto mb-4">
        <Icon className="w-7 h-7" />
      </div>
      <h3 className="text-lg font-semibold text-[#202923]">{title}</h3>
      <p className="mt-2 text-sm text-[#7B837D] leading-relaxed">{description}</p>
      {(actionLabel && (actionTo || onAction)) && (
        <div className="mt-6">
          {onAction ? (
            <button
              onClick={onAction}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#21845B] hover:bg-[#1a6b49] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              {actionLabel}
            </button>
          ) : (
            <Link
              to={actionTo}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#21845B] hover:bg-[#1a6b49] text-white text-sm font-medium transition-colors"
            >
              {actionLabel}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
