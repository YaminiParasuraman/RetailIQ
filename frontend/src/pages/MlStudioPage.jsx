import React, { useState, useEffect } from 'react';
import { Users, AlertTriangle, ShoppingBag, Sparkles } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import EmptyState from '../components/ui/EmptyState';
import { KpiSkeletonGrid } from '../components/ui/LoadingSkeleton';
import { analyticsApi } from '../services/api';

export default function MlStudioPage({ dataset, loading }) {
  const [mlData, setMlData] = useState(null);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    if (!dataset?.id) return;
    let active = true;
    setFetching(true);
    analyticsApi
      .getMlInsights(dataset.id)
      .then((res) => {
        if (active) setMlData(res);
      })
      .catch(() => {
        if (active) setMlData(null);
      })
      .finally(() => {
        if (active) setFetching(false);
      });
    return () => {
      active = false;
    };
  }, [dataset?.id]);

  if (loading || fetching) {
    return <KpiSkeletonGrid count={4} />;
  }

  if (!dataset) {
    return (
      <EmptyState
        title="No Dataset Selected"
        description="Select or upload a dataset to run Customer Segmentation, Anomaly Detection, and Market Basket Analysis."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  const seg = mlData?.segmentation;
  const anom = mlData?.anomalies;
  const basket = mlData?.market_basket;

  return (
    <div className="space-y-6">
      <PageHeader
        title="ML Intelligence Studio"
        description={`Customer Segmentation, Anomaly Detection, and Market Basket Analysis for ${dataset.filename}`}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Customer Segmentation (RFM + K-Means)" subtitle={seg?.model || 'RFM Clustering'}>
          {!seg?.sufficient_data ? (
            <p className="text-sm text-[#7B837D]">{seg?.warning || 'Insufficient data for segmentation.'}</p>
          ) : (
            <div className="space-y-3">
              {seg.segments.map((s, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-[#F4F7F3] text-sm">
                  <div className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-[#21845B]" />
                    <span className="font-semibold text-[#17231A]">{s.label}</span>
                  </div>
                  <div className="text-xs text-[#4A554D]">
                    {s.customer_count} customers · Avg Spend {s.avg_monetary.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ChartCard>

        <ChartCard title="Sales Anomaly Detection" subtitle={anom?.model || 'Z-Score Analysis'}>
          {!anom?.sufficient_data ? (
            <p className="text-sm text-[#7B837D]">{anom?.warning || 'Insufficient data for anomaly detection.'}</p>
          ) : anom.anomalies.length === 0 ? (
            <p className="text-sm text-[#21845B]">No statistically significant anomalies detected.</p>
          ) : (
            <div className="space-y-2.5">
              {anom.anomalies.slice(0, 5).map((a, i) => (
                <div key={i} className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">{a.period_or_row}</span> (z={a.z_score}): {a.explanation}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ChartCard>
      </div>

      <ChartCard title="Market Basket & Product Recommendations" subtitle="Association rules (Support, Confidence, Lift)">
        {!basket?.sufficient_data ? (
          <p className="text-sm text-[#7B837D]">{basket?.warning || 'Insufficient transaction data for market basket analysis.'}</p>
        ) : basket.recommendations.length === 0 ? (
          <p className="text-sm text-[#7B837D]">No frequent product pairs met the minimum support threshold.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {basket.recommendations.map((rec, i) => (
              <div key={i} className="p-3.5 rounded-xl border border-[#E6ECE5] bg-[#F4F7F3] text-sm space-y-1">
                <div className="flex items-center gap-2 font-semibold text-[#17231A]">
                  <ShoppingBag className="w-4 h-4 text-[#21845B]" />
                  <span>{rec.if_bought}</span>
                  <Sparkles className="w-3.5 h-3.5 text-[#21845B]" />
                  <span>{rec.recommend}</span>
                </div>
                <p className="text-xs text-[#4A554D]">{rec.reason}</p>
              </div>
            ))}
          </div>
        )}
      </ChartCard>
    </div>
  );
}
