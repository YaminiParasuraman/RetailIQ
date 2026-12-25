import React from 'react';
import {
  DollarSign,
  ShoppingCart,
  CreditCard,
  TrendingUp,
  Calendar,
} from 'lucide-react';
import KpiCard from '../components/common/KpiCard';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import EmptyState from '../components/ui/EmptyState';
import { KpiSkeletonGrid, ChartSkeleton, TableSkeleton } from '../components/ui/LoadingSkeleton';
import RevenueTrendChart from '../components/charts/RevenueTrendChart';
import CategoryBarChart from '../components/charts/CategoryBarChart';

export default function SalesAnalytics({ dataset, loading }) {
  if (loading) {
    return (
      <div className="space-y-6">
        <KpiSkeletonGrid count={4} />
        <ChartSkeleton />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (!dataset) {
    return (
      <EmptyState
        title="No Dataset Loaded"
        description="Upload or select a retail sales dataset to view in-depth revenue performance and timeline trends."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  const kpis = dataset.summary_metrics?.kpis || {};
  const metrics = dataset.summary_metrics || {};
  const trendData = metrics.revenue_trend || [];
  const categoryData = metrics.category_breakdown || [];

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Sales Analytics"
        description="Understand revenue trends and sales performance across your business."
        actions={
          kpis.date_range_start && (
            <div className="inline-flex items-center gap-1.5 text-xs text-[#7B837D] bg-white border border-[#E8EAE5] px-3 py-1.5 rounded-xl">
              <Calendar className="w-3.5 h-3.5 text-[#21845B]" />
              <span>
                {kpis.date_range_start} – {kpis.date_range_end}
              </span>
            </div>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <KpiCard
          title="Total Revenue"
          value={`$${(kpis.total_revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={`${dataset.row_count?.toLocaleString() || 0} transactions`}
          icon={DollarSign}
          accent="green"
        />
        <KpiCard
          title="Sales Volume"
          value={(kpis.total_units_sold || 0).toLocaleString()}
          subtitle="Total units sold"
          icon={ShoppingCart}
          accent="green"
        />
        <KpiCard
          title="Average Order Value"
          value={`$${(kpis.average_order_value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Per-transaction average"
          icon={CreditCard}
          accent="orange"
        />
        <KpiCard
          title="Tracked Periods"
          value={`${trendData.length}`}
          subtitle="Chronological data points"
          icon={TrendingUp}
          accent="neutral"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard
          title="Revenue Trend"
          subtitle="Chronological sales progression"
          className="lg:col-span-2"
        >
          <RevenueTrendChart data={trendData} />
        </ChartCard>

        <ChartCard
          title="Category-Wise Sales"
          subtitle="Revenue contribution by department"
        >
          <CategoryBarChart data={categoryData} />
        </ChartCard>
      </div>

      <ChartCard
        title="Period-by-Period Sales Breakdown"
        subtitle="Detailed revenue figures across tracked periods"
      >
        {trendData.length === 0 ? (
          <p className="text-sm text-[#7B837D] py-6 text-center">
            No period-level sales data available.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8EAE5] text-[#7B837D] uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 pr-3 font-semibold">Period</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAE5]/60">
                {trendData.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#F7F6F0]/70 transition-colors">
                    <td className="py-2.5 pr-3 font-medium text-[#202923]">{row.period}</td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-[#21845B] font-mono">
                      ${Number(row.sales || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ChartCard>
    </div>
  );
}
