import React from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  DollarSign,
  ShoppingCart,
  CreditCard,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import KpiCard from '../components/common/KpiCard';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import EmptyState from '../components/ui/EmptyState';
import { KpiSkeletonGrid, ChartSkeleton } from '../components/ui/LoadingSkeleton';
import DistributionPieChart from '../components/charts/DistributionPieChart';

export default function CustomerAnalytics({ dataset, loading }) {
  if (loading) {
    return (
      <div className="space-y-6">
        <KpiSkeletonGrid count={4} />
        <ChartSkeleton />
      </div>
    );
  }

  if (!dataset) {
    return (
      <EmptyState
        title="No Dataset Loaded"
        description="Upload or select a dataset to analyze customer purchasing behavior, order values, and basket metrics."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  const kpis = dataset.summary_metrics?.kpis || {};
  const metrics = dataset.summary_metrics || {};
  const totalOrders = dataset.row_count || 0;
  const avgUnitsPerOrder =
    totalOrders > 0 ? ((kpis.total_units_sold || 0) / totalOrders).toFixed(2) : '0.00';

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Customer Intelligence"
        description="Understand customer purchasing behaviour and order value metrics."
        actions={
          <Link
            to="/ai-chat"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#21845B] hover:bg-[#1a6b49] text-white text-xs font-semibold transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ask AI About Customers</span>
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <KpiCard
          title="Total Transactions"
          value={totalOrders.toLocaleString()}
          subtitle="Recorded customer orders"
          icon={Users}
          accent="green"
        />
        <KpiCard
          title="Average Purchase Value"
          value={`$${(kpis.average_order_value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Average spend per order"
          icon={DollarSign}
          accent="orange"
        />
        <KpiCard
          title="Avg Basket Size"
          value={`${avgUnitsPerOrder} units`}
          subtitle="Average items per transaction"
          icon={ShoppingCart}
          accent="green"
        />
        <KpiCard
          title="Total Customer Revenue"
          value={`$${(kpis.total_revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Cumulative spend"
          icon={CreditCard}
          accent="neutral"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Payment & Channel Distribution"
          subtitle="How customers complete purchases"
        >
          <DistributionPieChart data={metrics.payment_or_region_breakdown} />
        </ChartCard>

        <ChartCard
          title="Customer Insights Summary"
          subtitle="Key purchasing patterns from your dataset"
        >
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#F7F6F0] border border-[#E8EAE5]">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#21845B]">
                Order Value
              </div>
              <p className="mt-1 text-sm text-[#202923]">
                Customers spend an average of{' '}
                <span className="font-semibold">
                  ${Number(kpis.average_order_value || 0).toFixed(2)}
                </span>{' '}
                per transaction with an average basket size of{' '}
                <span className="font-semibold">{avgUnitsPerOrder} units</span>.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F7F6F0] border border-[#E8EAE5]">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#E58A43]">
                Explore Deeper
              </div>
              <p className="mt-1 text-sm text-[#7B837D]">
                Use the RetailIQ AI Assistant to ask natural-language questions about customer segments and repeat purchasing trends.
              </p>
              <Link
                to="/ai-chat"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#21845B] hover:text-[#173D32]"
              >
                <span>Go to AI Assistant</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
