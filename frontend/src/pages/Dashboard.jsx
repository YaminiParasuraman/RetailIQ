import React from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  ShoppingCart,
  Package,
  Layers,
  Sparkles,
  Download,
  Calendar,
  TrendingUp,
  ArrowRight,
  BarChart3,
} from 'lucide-react';
import KpiCard from '../components/common/KpiCard';
import ChartCard from '../components/ui/ChartCard';
import EmptyState from '../components/ui/EmptyState';
import { KpiSkeletonGrid, ChartSkeleton, TableSkeleton } from '../components/ui/LoadingSkeleton';
import RevenueTrendChart from '../components/charts/RevenueTrendChart';
import CategoryBarChart from '../components/charts/CategoryBarChart';
import DistributionPieChart from '../components/charts/DistributionPieChart';
import { reportApi } from '../services/api';
import { useCurrency } from '../context/CurrencyContext';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard({ dataset, loading }) {
  const { formatCurrency, displayCurrency } = useCurrency();
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-16 w-72 bg-[#E2EAEE] rounded-xl animate-pulse" />
        <KpiSkeletonGrid count={4} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <ChartSkeleton />
          </div>
          <ChartSkeleton />
        </div>
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (!dataset) {
    return (
      <EmptyState
        title="No Dataset Loaded"
        description="Upload your retail CSV or Excel dataset, or select an existing dataset to view instant sales analytics and AI-powered insights."
        actionLabel="Upload or Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  const kpis = dataset.summary_metrics?.kpis || {};
  const metrics = dataset.summary_metrics || {};
  const topProducts = metrics.top_products || [];
  const categories = metrics.category_breakdown || [];
  const topCategory = categories[0];
  const topProduct = topProducts[0];

  const insights = [
    topCategory && {
      category: 'Category Leader',
      title: `${topCategory.category} drives top revenue`,
      explanation: `Generating ${formatCurrency(topCategory.revenue || 0, { maximumFractionDigits: 0 })} across your dataset.`,
      accent: 'green',
    },
    topProduct && {
      category: 'Top Product',
      title: `${topProduct.product} leads product sales`,
      explanation: `${Number(topProduct.units || 0).toLocaleString()} units sold for ${formatCurrency(topProduct.revenue || 0, { maximumFractionDigits: 0 })}.`,
      accent: 'orange',
    },
    kpis.average_order_value !== undefined && {
      category: 'Order Value',
      title: `Average order value is ${formatCurrency(kpis.average_order_value || 0)}`,
      explanation: `Calculated across ${Number(dataset.row_count || 0).toLocaleString()} recorded transactions.`,
      accent: 'green',
    },
  ].filter(Boolean);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Deep Ocean + Aqua Hero Summary */}
      <div className="rounded-3xl bg-gradient-to-br from-[#123044] via-[#183B4E] to-[#0D2636] text-white p-6 sm:p-7 shadow-[0_8px_24px_rgba(13,38,54,0.18)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#40C4D8]">
            AI-Powered Retail Intelligence
          </span>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-white mt-1">
            {getGreeting()}
          </h1>
          <p className="mt-1 text-sm text-[#E6F5F6]/80">
            Here&apos;s your retail overview for <span className="font-semibold text-white">{dataset.filename}</span>.
          </p>
          {kpis.date_range_start && (
            <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#E6F5F6] bg-white/10 border border-white/10 px-3 py-1 rounded-full">
              <Calendar className="w-3.5 h-3.5 text-[#40C4D8]" />
              <span>
                {kpis.date_range_start} – {kpis.date_range_end}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href={reportApi.getExportUrl(dataset.id, displayCurrency)}
            download
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors"
          >
            <Download className="w-4 h-4 text-[#40C4D8]" />
            <span>Export Report</span>
          </a>
          <Link
            to="/ai-chat"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#40C4D8] hover:bg-[#57c460] text-[#0D2636] text-xs font-bold transition-colors shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ask Retail AI</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <KpiCard
          title="Total Revenue"
          value={formatCurrency(kpis.total_revenue || 0)}
          subtitle={`Across ${dataset.row_count?.toLocaleString() || 0} transactions`}
          icon={DollarSign}
          accent="green"
        />
        <KpiCard
          title="Total Units Sold"
          value={(kpis.total_units_sold || 0).toLocaleString()}
          subtitle="Total item volume sold"
          icon={ShoppingCart}
          accent="green"
        />
        <KpiCard
          title="Average Order Value"
          value={formatCurrency(kpis.average_order_value || 0)}
          subtitle="Average spend per transaction"
          icon={Package}
          accent="orange"
        />
        <KpiCard
          title="Product Variety"
          value={`${kpis.total_products || 0} items`}
          subtitle={`Across ${kpis.total_categories || 0} categories`}
          icon={Layers}
          accent="neutral"
        />
      </div>

      {/* Revenue Performance & Market Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard
          title="Revenue Performance"
          subtitle="Chronological sales progression"
          className="lg:col-span-2 min-w-0"
          action={
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#E6F5F6] text-[#087E8B]">
              <TrendingUp className="w-3 h-3" />
              Trendline
            </span>
          }
        >
          <RevenueTrendChart data={metrics.revenue_trend} />
        </ChartCard>

        <ChartCard
          title="Market Distribution"
          subtitle="Breakdown by region or payment method"
          className="min-w-0"
        >
          <DistributionPieChart data={metrics.payment_or_region_breakdown} />
        </ChartCard>
      </div>

      {/* Category Breakdown & Top Products Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Sales by Product Category"
          subtitle="Total revenue generated per department"
        >
          <CategoryBarChart data={categories} />
        </ChartCard>

        <ChartCard
          title="Top-Performing Products"
          subtitle="Ranked by total revenue"
          action={
            <Link
              to="/product"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#087E8B] hover:text-[#183B4E] transition-colors"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2EAEE] text-[#647985] uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 pr-3 font-semibold">#</th>
                  <th className="py-2.5 px-3 font-semibold">Product</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Units</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EAEE]/60">
                {topProducts.slice(0, 8).map((prod, idx) => (
                  <tr key={idx} className="hover:bg-[#F7FAFB]/70 transition-colors">
                    <td className="py-2.5 pr-3 font-semibold text-[#647985]">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-medium text-[#183344] truncate max-w-[180px]">
                      {prod.product}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#647985] font-mono">
                      {Number(prod.units || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-[#087E8B] font-mono">
                      ${Number(prod.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      {/* AI Business Insights */}
      <div className="bg-[#183B4E] rounded-2xl p-6 sm:p-7 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#E58A43]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Business Insights</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white mt-1">
              Discover opportunities hidden in your retail data.
            </h2>
          </div>
          <Link
            to="/ai-chat"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#087E8B] hover:bg-[#289a6b] text-white text-xs font-semibold transition-colors shrink-0 self-start sm:self-auto"
          >
            <span>Open AI Assistant</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {insights.map((item, i) => (
            <div
              key={i}
              className="rounded-xl bg-white/10 border border-white/10 p-4 backdrop-blur-xs"
            >
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-white/70">
                <BarChart3 className="w-3.5 h-3.5 text-[#E58A43]" />
                <span>{item.category}</span>
              </div>
              <h3 className="mt-2 text-sm font-semibold text-white">{item.title}</h3>
              <p className="mt-1 text-xs text-white/75 leading-relaxed">{item.explanation}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
