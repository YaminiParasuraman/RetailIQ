import React from 'react';
import {
  Download,
  DollarSign,
  Package,
  Layers,
  TrendingUp,
} from 'lucide-react';
import { reportApi } from '../services/api';
import KpiCard from '../components/common/KpiCard';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import EmptyState from '../components/ui/EmptyState';
import { KpiSkeletonGrid, TableSkeleton } from '../components/ui/LoadingSkeleton';

export default function Reports({ dataset, loading }) {
  if (loading) {
    return (
      <div className="space-y-6">
        <KpiSkeletonGrid count={4} />
        <TableSkeleton rows={6} />
      </div>
    );
  }

  if (!dataset) {
    return (
      <EmptyState
        title="No Dataset Loaded"
        description="Upload or select a dataset to compile an executive retail sales summary report."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  const kpis = dataset.summary_metrics?.kpis || {};
  const topProducts = dataset.summary_metrics?.top_products || [];
  const categories = dataset.summary_metrics?.category_breakdown || [];
  const exportUrl = reportApi.getExportUrl(dataset.id);

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Business Reports"
        description="Generate and export executive retail intelligence reports."
        actions={
          <a
            href={exportUrl}
            download={`RetailIQ_Report_${dataset.id}.md`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#21845B] hover:bg-[#1a6b49] text-white text-xs font-semibold transition-colors shadow-sm"
          >
            <Download className="w-4 h-4" />
            <span>Download Report (.md)</span>
          </a>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <KpiCard
          title="Total Revenue"
          value={`$${(kpis.total_revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={dataset.filename}
          icon={DollarSign}
          accent="green"
        />
        <KpiCard
          title="Units Sold"
          value={(kpis.total_units_sold || 0).toLocaleString()}
          subtitle="Total volume"
          icon={Package}
          accent="green"
        />
        <KpiCard
          title="Average Order Value"
          value={`$${(kpis.average_order_value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Per transaction"
          icon={TrendingUp}
          accent="orange"
        />
        <KpiCard
          title="Categories"
          value={`${kpis.total_categories || 0}`}
          subtitle={`${kpis.total_products || 0} products`}
          icon={Layers}
          accent="neutral"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Top Products Summary" subtitle="Highest-revenue items">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8EAE5] text-[#7B837D] uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 pr-3 font-semibold">Product</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Units</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAE5]/60">
                {topProducts.slice(0, 8).map((p, idx) => (
                  <tr key={idx} className="hover:bg-[#F7F6F0]/70">
                    <td className="py-2.5 pr-3 font-medium text-[#202923]">{p.product}</td>
                    <td className="py-2.5 px-3 text-right text-[#7B837D] font-mono">{p.units}</td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-[#21845B] font-mono">
                      ${Number(p.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard title="Category Performance" subtitle="Revenue by department">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8EAE5] text-[#7B837D] uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 pr-3 font-semibold">Category</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAE5]/60">
                {categories.map((c, idx) => (
                  <tr key={idx} className="hover:bg-[#F7F6F0]/70">
                    <td className="py-2.5 pr-3 font-medium text-[#202923]">{c.category}</td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-[#21845B] font-mono">
                      ${Number(c.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
