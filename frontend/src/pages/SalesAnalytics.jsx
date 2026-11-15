import React from 'react';
import { Link } from 'react-router-dom';
import { 
  TrendingUp, 
  DollarSign, 
  ShoppingCart, 
  CreditCard, 
  Calendar, 
  AlertCircle,
  BarChart3,
  ArrowUpRight
} from 'lucide-react';
import KpiCard from '../components/KpiCard';
import RevenueTrendChart from '../components/charts/RevenueTrendChart';
import CategoryBarChart from '../components/charts/CategoryBarChart';

export default function SalesAnalytics({ dataset, loading }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-slate-400 text-sm">Computing sales analytics...</p>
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
          Upload or select a retail sales dataset to view in-depth revenue performance and timeline trends.
        </p>
        <Link
          to="/datasets"
          className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-all shadow-lg shadow-indigo-600/30"
        >
          <span>Select Dataset</span>
        </Link>
      </div>
    );
  }

  const kpis = dataset.summary_metrics?.kpis || {};
  const revenueTrend = dataset.summary_metrics?.revenue_trend || [];
  const categoryBreakdown = dataset.summary_metrics?.category_breakdown || [];

  const totalRev = kpis.total_revenue || 0;
  const avgPeriodSales = revenueTrend.length > 0 
    ? totalRev / revenueTrend.length 
    : totalRev;

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-semibold uppercase tracking-wider mb-1">
            <span>Sales Analytics</span>
            <span>•</span>
            <span className="text-slate-400 font-normal">{dataset.filename}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Revenue & Sales Trends
          </h1>
          {kpis.date_range_start && (
            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              Timeline: <span className="text-slate-300 font-medium">{kpis.date_range_start}</span> to{' '}
              <span className="text-slate-300 font-medium">{kpis.date_range_end}</span>
            </p>
          )}
        </div>
        <div className="flex items-center space-x-2 text-xs bg-slate-800/80 border border-slate-700/80 px-3 py-2 rounded-xl text-slate-300">
          <BarChart3 className="w-4 h-4 text-indigo-400" />
          <span>Avg Period Run-Rate: <strong>${avgPeriodSales.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong></span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Total Gross Revenue"
          value={`$${totalRev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Cumulative sales in dataset"
          icon={DollarSign}
          color="emerald"
        />
        <KpiCard
          title="Total Transactions"
          value={(kpis.total_orders || dataset.row_count || 0).toLocaleString()}
          subtitle="Individual order entries"
          icon={ShoppingCart}
          color="indigo"
        />
        <KpiCard
          title="Average Order Value"
          value={`$${(kpis.average_order_value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Revenue per transaction"
          icon={CreditCard}
          color="purple"
        />
        <KpiCard
          title="Total Units Sold"
          value={(kpis.total_units_sold || 0).toLocaleString()}
          subtitle="Items purchased across orders"
          icon={TrendingUp}
          color="amber"
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-800/40 border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Revenue Timeline Trend</h2>
              <p className="text-xs text-slate-400">Periodic revenue trajectory over time</p>
            </div>
          </div>
          <RevenueTrendChart data={revenueTrend} />
        </div>

        <div className="p-6 rounded-2xl bg-slate-800/40 border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Category Revenue Share</h2>
              <p className="text-xs text-slate-400">Top department contributions</p>
            </div>
          </div>
          <CategoryBarChart data={categoryBreakdown} />
        </div>
      </div>

      {/* Timeline Breakdown Table */}
      {revenueTrend.length > 0 && (
        <div className="p-6 rounded-2xl bg-slate-800/40 border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-white">Period-by-Period Performance</h2>
            <span className="text-xs text-slate-400">{revenueTrend.length} recorded intervals</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-700/80 text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Period / Batch</th>
                  <th className="py-3 px-4 font-semibold text-right">Revenue</th>
                  <th className="py-3 px-4 font-semibold text-right">% of Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {revenueTrend.map((item, idx) => {
                  const share = totalRev > 0 ? (item.sales / totalRev) * 100 : 0;
                  return (
                    <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-4 text-slate-200 font-medium">{item.period}</td>
                      <td className="py-3 px-4 text-right text-emerald-400 font-semibold font-mono">
                        ${Number(item.sales).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-400">
                        {share.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
