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
  AlertCircle
} from 'lucide-react';
import KpiCard from '../components/KpiCard';
import RevenueTrendChart from '../components/charts/RevenueTrendChart';
import CategoryBarChart from '../components/charts/CategoryBarChart';
import DistributionPieChart from '../components/charts/DistributionPieChart';
import { reportApi } from '../services/api';

export default function Dashboard({ dataset, loading }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-slate-400 text-sm">Analyzing sales dataset...</p>
      </div>
    );
  }

  if (!dataset) {
    return (
      <div className="text-center py-20 px-4 max-w-xl mx-auto">
        <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto mb-4 text-indigo-400">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">No Dataset Loaded</h2>
        <p className="text-slate-400 text-sm mb-6">
          Upload your retail CSV or Excel dataset, or load our pre-packaged sample dataset to view instant sales analytics and AI insights.
        </p>
        <Link
          to="/datasets"
          className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-all shadow-lg shadow-indigo-600/30"
        >
          <span>Upload or Select Dataset</span>
        </Link>
      </div>
    );
  }

  const kpis = dataset.summary_metrics?.kpis || {};
  const metrics = dataset.summary_metrics || {};

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-semibold uppercase tracking-wider mb-1">
            <span>Active Dataset</span>
            <span>•</span>
            <span className="text-slate-400 font-normal">{dataset.filename}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Sales Performance Overview
          </h1>
          {kpis.date_range_start && (
            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              Timeline: <span className="text-slate-300 font-medium">{kpis.date_range_start}</span> to{' '}
              <span className="text-slate-300 font-medium">{kpis.date_range_end}</span>
            </p>
          )}
        </div>

        {/* Quick Actions */}
        <div className="flex items-center space-x-3">
          <a
            href={reportApi.getExportUrl(dataset.id)}
            download
            className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-slate-200 text-xs font-medium transition-all"
          >
            <Download className="w-4 h-4 text-slate-400" />
            <span>Export Report</span>
          </a>
          <Link
            to="/ai-chat"
            className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 transition-all"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ask Retail AI</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Total Revenue"
          value={`$${(kpis.total_revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={`Across ${dataset.row_count?.toLocaleString()} transactions`}
          icon={DollarSign}
          color="emerald"
        />
        <KpiCard
          title="Total Units Sold"
          value={(kpis.total_units_sold || 0).toLocaleString()}
          subtitle="Total item volume sold"
          icon={ShoppingCart}
          color="indigo"
        />
        <KpiCard
          title="Avg Order Value (AOV)"
          value={`$${(kpis.average_order_value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Average spend per transaction"
          icon={Package}
          color="amber"
        />
        <KpiCard
          title="Product Variety"
          value={`${kpis.total_products || 0} items`}
          subtitle={`Across ${kpis.total_categories || 0} categories`}
          icon={Layers}
          color="purple"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Trend AreaChart */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Revenue Timeline Trend</h3>
              <p className="text-xs text-slate-400">Chronological sales progression</p>
            </div>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-indigo-400 border border-slate-700">
              Trendline
            </span>
          </div>
          <RevenueTrendChart data={metrics.revenue_trend} />
        </div>

        {/* Distribution PieChart */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-white">Market Distribution</h3>
            <p className="text-xs text-slate-400 mb-2">Breakdown by region or payment method</p>
          </div>
          <DistributionPieChart data={metrics.payment_or_region_breakdown} />
        </div>
      </div>

      {/* Bottom Row: Category Breakdown & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Breakdown BarChart */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="mb-4">
            <h3 className="text-base font-bold text-white">Sales by Product Category</h3>
            <p className="text-xs text-slate-400">Total revenue generated per department</p>
          </div>
          <CategoryBarChart data={metrics.category_breakdown} />
        </div>

        {/* Top 5 Products Table */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Top 10 Best-Selling Products</h3>
              <p className="text-xs text-slate-400">Ranked by total revenue</p>
            </div>
            <Link
              to="/explorer"
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
            >
              View All →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-800/60 text-slate-400 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-3 rounded-l-lg">#</th>
                  <th className="py-2.5 px-3">Product Name</th>
                  <th className="py-2.5 px-3 text-right">Units</th>
                  <th className="py-2.5 px-3 text-right rounded-r-lg">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {(metrics.top_products || []).slice(0, 8).map((prod, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-200 truncate max-w-[180px]">
                      {prod.product}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-400 font-mono">
                      {prod.units}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-400 font-mono">
                      ${Number(prod.revenue).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

