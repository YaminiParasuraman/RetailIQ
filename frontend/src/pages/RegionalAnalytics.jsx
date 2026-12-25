import React from 'react';
import {
  MapPin,
  DollarSign,
  Award,
  PieChart as PieIcon,
} from 'lucide-react';
import KpiCard from '../components/common/KpiCard';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import EmptyState from '../components/ui/EmptyState';
import { KpiSkeletonGrid, ChartSkeleton, TableSkeleton } from '../components/ui/LoadingSkeleton';
import DistributionPieChart from '../components/charts/DistributionPieChart';

export default function RegionalAnalytics({ dataset, loading }) {
  if (loading) {
    return (
      <div className="space-y-6">
        <KpiSkeletonGrid count={4} />
        <ChartSkeleton />
        <TableSkeleton rows={4} />
      </div>
    );
  }

  if (!dataset) {
    return (
      <EmptyState
        title="No Dataset Loaded"
        description="Upload or select a dataset to inspect sales territory distribution and regional breakdowns."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  const kpis = dataset.summary_metrics?.kpis || {};
  const breakdown = dataset.summary_metrics?.payment_or_region_breakdown || [];
  const topRegion = breakdown[0];
  const totalRegionalRevenue = breakdown.reduce((sum, item) => sum + Number(item.value || 0), 0);

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Regional Intelligence"
        description="Explore sales performance across different geographical regions and channels."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <KpiCard
          title="Total Regional Revenue"
          value={`$${(totalRegionalRevenue || kpis.total_revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Across all tracked segments"
          icon={DollarSign}
          accent="green"
        />
        <KpiCard
          title="Best-Performing Segment"
          value={topRegion ? topRegion.name : '—'}
          subtitle={
            topRegion
              ? `$${Number(topRegion.value || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
              : 'No segment data'
          }
          icon={Award}
          accent="orange"
        />
        <KpiCard
          title="Active Segments"
          value={`${breakdown.length}`}
          subtitle="Regions or channels"
          icon={MapPin}
          accent="neutral"
        />
        <KpiCard
          title="Top Share"
          value={
            topRegion && totalRegionalRevenue > 0
              ? `${((Number(topRegion.value || 0) / totalRegionalRevenue) * 100).toFixed(1)}%`
              : '—'
          }
          subtitle="Leading segment contribution"
          icon={PieIcon}
          accent="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Regional & Channel Distribution"
          subtitle="Revenue share by segment"
        >
          <DistributionPieChart data={breakdown} />
        </ChartCard>

        <ChartCard
          title="Regional Comparison Table"
          subtitle="Revenue and share breakdown"
        >
          {breakdown.length === 0 ? (
            <p className="text-sm text-[#7B837D] py-8 text-center">
              No regional or channel breakdown data available.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E8EAE5] text-[#7B837D] uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 pr-3 font-semibold">Region / Channel</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Share</th>
                    <th className="py-2.5 pl-3 text-right font-semibold">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EAE5]/60">
                  {breakdown.map((item, idx) => {
                    const share =
                      totalRegionalRevenue > 0
                        ? ((Number(item.value || 0) / totalRegionalRevenue) * 100).toFixed(1)
                        : '0.0';
                    return (
                      <tr key={idx} className="hover:bg-[#F7F6F0]/70 transition-colors">
                        <td className="py-2.5 pr-3 font-medium text-[#202923]">{item.name}</td>
                        <td className="py-2.5 px-3 text-right text-[#7B837D] font-mono">
                          {share}%
                        </td>
                        <td className="py-2.5 pl-3 text-right font-semibold text-[#21845B] font-mono">
                          ${Number(item.value || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
