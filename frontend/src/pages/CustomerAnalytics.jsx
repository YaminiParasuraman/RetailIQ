import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Users, 
  DollarSign, 
  ShoppingCart, 
  CreditCard, 
  AlertCircle,
  Lightbulb,
  Sparkles,
  TrendingUp
} from 'lucide-react';
import KpiCard from '../components/KpiCard';

export default function CustomerAnalytics({ dataset, loading }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-slate-400 text-sm">Evaluating customer order metrics...</p>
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
          Upload or select a dataset to analyze customer purchasing behavior, order values, and basket metrics.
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
  const totalOrders = kpis.total_orders || dataset.row_count || 1;
  const totalUnits = kpis.total_units_sold || 0;
  const aov = kpis.average_order_value || 0;
  const unitsPerOrder = totalOrders > 0 ? (totalUnits / totalOrders).toFixed(1) : '1.0';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-semibold uppercase tracking-wider mb-1">
            <span>Customer Analytics</span>
            <span>•</span>
            <span className="text-slate-400 font-normal">{dataset.filename}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Customer & Basket Insights
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Measure transaction frequency, average ticket sizes, and customer spending habits.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Average Order Value (AOV)"
          value={`$${aov.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Average customer spend per basket"
          icon={CreditCard}
          color="indigo"
        />
        <KpiCard
          title="Total Customer Orders"
          value={totalOrders.toLocaleString()}
          subtitle="Completed purchase transactions"
          icon={Users}
          color="emerald"
        />
        <KpiCard
          title="Items Per Basket"
          value={unitsPerOrder}
          subtitle="Average units per checkout"
          icon={ShoppingCart}
          color="purple"
        />
        <KpiCard
          title="Gross Sales Generated"
          value={`$${(kpis.total_revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Total spend across all shoppers"
          icon={DollarSign}
          color="amber"
        />
      </div>

      {/* Basket & Purchasing Behavior Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-400" />
            Spending Segmentation & Basket Profile
          </h2>
          <p className="text-xs text-slate-400">
            Estimated shopper transaction distribution based on customer purchase benchmarks.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60">
              <span className="text-xs font-semibold text-slate-400 uppercase">Core Basket</span>
              <div className="text-lg font-bold text-white mt-1">${(aov * 0.8).toFixed(0)} – ${(aov * 1.2).toFixed(0)}</div>
              <p className="text-xs text-slate-500 mt-1">Typical spend for regular retail shoppers</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60">
              <span className="text-xs font-semibold text-emerald-400 uppercase">High-Value Order</span>
              <div className="text-lg font-bold text-emerald-300 mt-1">&gt; ${(aov * 1.5).toFixed(0)}</div>
              <p className="text-xs text-slate-500 mt-1">Multi-item checkouts and premium purchases</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60">
              <span className="text-xs font-semibold text-amber-400 uppercase">Quick Add-on Basket</span>
              <div className="text-lg font-bold text-amber-300 mt-1">&lt; ${(aov * 0.5).toFixed(0)}</div>
              <p className="text-xs text-slate-500 mt-1">Impulse buys and single item acquisitions</p>
            </div>
          </div>
        </div>

        {/* Customer Growth Strategy Card */}
        <div className="p-6 rounded-2xl bg-gradient-to-br from-indigo-900/30 to-purple-900/20 border border-indigo-500/20 space-y-4">
          <div className="flex items-center gap-2 text-indigo-400">
            <Sparkles className="w-5 h-5" />
            <h3 className="text-base font-bold text-white">AOV Growth Strategies</h3>
          </div>
          <ul className="space-y-3 text-xs text-slate-300">
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
              <span><strong>Product Bundling:</strong> Offer 10% discount on complementary items at checkout to lift basket size above ${aov.toFixed(0)}.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
              <span><strong>Free Shipping / Reward Threshold:</strong> Set free shipping or reward milestone at ${(aov * 1.25).toFixed(0)} to encourage adding one extra item.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
              <span><strong>Personalized Follow-ups:</strong> Retarget high-value customers with tailored recommendations from their favorite category.</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
