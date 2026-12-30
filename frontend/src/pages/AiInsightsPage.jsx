import React, { useState, useEffect } from 'react';
import { Sparkles, RefreshCw, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import EmptyState from '../components/ui/EmptyState';
import { KpiSkeletonGrid } from '../components/ui/LoadingSkeleton';
import { analyticsApi } from '../services/api';

const severityStyles = {
  warning: 'bg-amber-50 border-amber-200 text-amber-800',
  success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  info: 'bg-slate-50 border-slate-200 text-slate-700',
};

const severityIcons = {
  warning: AlertTriangle,
  success: CheckCircle2,
  info: Info,
};

export default function AiInsightsPage({ dataset, loading }) {
  const [insightsData, setInsightsData] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState('');

  const loadInsights = async () => {
    if (!dataset?.id) return;
    setFetching(true);
    setError('');
    try {
      const data = await analyticsApi.getInsights(dataset.id);
      setInsightsData(data);
    } catch {
      setError('Unable to generate insights for this dataset right now.');
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    loadInsights();
  }, [dataset?.id]);

  if (loading || fetching) {
    return <KpiSkeletonGrid count={4} />;
  }

  if (!dataset) {
    return (
      <EmptyState
        title="No Dataset Selected"
        description="Select or upload a dataset to generate deterministic AI business insights."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  const insights = insightsData?.insights || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Business Insights"
        description={`Verified, metric-backed insights for ${dataset.filename}`}
        action={
          <button
            onClick={loadInsights}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#123044] text-white text-sm font-medium hover:bg-[#087E8B] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh Insights
          </button>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] gap-4">
        {insights.map((item, idx) => {
          const Icon = severityIcons[item.severity] || Sparkles;
          const badgeClass = severityStyles[item.severity] || severityStyles.info;
          return (
            <div
              key={idx}
              className="min-w-0 w-full bg-white rounded-2xl border border-[#E2EAEE] p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${badgeClass}`}>
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.category}</span>
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[#183344] break-words">{item.title}</h3>
                <p className="text-sm text-[#647985] break-words">{item.summary}</p>
                {item.supporting_metrics?.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {item.supporting_metrics.map((m, i) => (
                      <span key={i} className="text-xs px-2.5 py-1 rounded-lg bg-[#F2F8FA] text-[#183344] font-medium break-words max-w-full">
                        {m}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="pt-3 border-t border-[#E2EAEE] text-xs text-[#087E8B] font-medium break-words">
                Recommended Action: {item.recommended_action}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
