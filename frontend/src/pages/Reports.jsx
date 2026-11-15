import React from 'react';
import { Link } from 'react-router-dom';
import { 
  FileText, 
  Download, 
  Calendar, 
  AlertCircle,
  TrendingUp,
  DollarSign,
  Package,
  Layers,
  Sparkles,
  Printer
} from 'lucide-react';
import { reportApi } from '../services/api';

export default function Reports({ dataset, loading }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-slate-400 text-sm">Generating executive report summary...</p>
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
          Upload or select a dataset to compile an executive retail sales summary report.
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
  const topProducts = dataset.summary_metrics?.top_products || [];
  const categories = dataset.summary_metrics?.category_breakdown || [];
  const exportUrl = reportApi.getExportUrl(dataset.id);

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header & Export Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-semibold uppercase tracking-wider mb-1">
            <span>Executive Reports</span>
            <span>•</span>
            <span className="text-slate-400 font-normal">{dataset.filename}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Sales Intelligence Report
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Automated executive brief with KPIs, product rankings, and category performance.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <a
            href={exportUrl}
            download={`RetailIQ_Report_${dataset.id}.md`}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Download Report (.md)</span>
          </a>
        </div>
      </div>

      {/* Styled Report Preview Card */}
      <div className="p-8 rounded-2xl bg-slate-800/40 border border-slate-700/80 shadow-2xl space-y-6">
        {/* Document Header */}
        <div className="border-b border-slate-700/80 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-400 font-bold text-sm tracking-wider uppercase mb-1">
              <Sparkles className="w-4 h-4" />
              <span>RetailIQ Executive Analysis</span>
            </div>
            <h2 className="text-xl font-bold text-white">
              Executive Sales Summary – {dataset.filename}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Compiled on: {new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs text-slate-400 block">Total Transactions</span>
            <span className="text-lg font-bold text-white font-mono">{dataset.row_count?.toLocaleString()}</span>
          </div>
        </div>

        {/* Key Metrics Section */}
        <div>
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Core Financial Metrics
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60">
              <span className="text-xs text-slate-400">Total Revenue</span>
              <div className="text-lg font-bold text-emerald-400 mt-1 font-mono">
                ${(kpis.total_revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60">
              <span className="text-xs text-slate-400">Average Order Value</span>
              <div className="text-lg font-bold text-white mt-1 font-mono">
                ${(kpis.average_order_value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60">
              <span className="text-xs text-slate-400">Units Sold</span>
              <div className="text-lg font-bold text-white mt-1 font-mono">
                {(kpis.total_units_sold || 0).toLocaleString()}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60">
              <span className="text-xs text-slate-400">Active SKUs</span>
              <div className="text-lg font-bold text-white mt-1 font-mono">
                {(kpis.total_products || topProducts.length || 0).toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* Top Products & Categories Side by Side */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-700/60">
          <div>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-indigo-400" />
              Top Best-Selling SKUs
            </h3>
            <ul className="divide-y divide-slate-800 text-xs">
              {topProducts.slice(0, 5).map((p, i) => (
                <li key={i} className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-300 font-medium truncate max-w-[200px]">{i + 1}. {p.product}</span>
                  <span className="text-emerald-400 font-mono font-semibold">${Number(p.revenue).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              Category Leaders
            </h3>
            <ul className="divide-y divide-slate-800 text-xs">
              {categories.slice(0, 5).map((c, i) => (
                <li key={i} className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-300 font-medium truncate max-w-[200px]">{c.category}</span>
                  <span className="text-indigo-400 font-mono font-semibold">${Number(c.revenue).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* AI Executive Assessment */}
        <div className="pt-4 border-t border-slate-700/60">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Executive Summary & Actionable Recommendations
          </h3>
          <div className="p-4 rounded-xl bg-indigo-950/30 border border-indigo-500/20 text-xs text-slate-300 space-y-2 leading-relaxed">
            <p>
              • <strong>Revenue Performance:</strong> The dataset generated a cumulative gross volume of <strong>${(kpis.total_revenue || 0).toLocaleString()}</strong> across <strong>{(kpis.total_orders || dataset.row_count || 0).toLocaleString()}</strong> transactions, maintaining an Average Order Value of <strong>${(kpis.average_order_value || 0).toFixed(2)}</strong>.
            </p>
            <p>
              • <strong>Inventory Concentration:</strong> Top performing SKUs and core categories drive a significant share of revenue. Prioritize inventory replenishment for the top 5 SKUs to prevent out-of-stock lost revenue.
            </p>
            <p>
              • <strong>Next Steps:</strong> Use the <em>Profit Optimizer</em> to test price elasticity on leading categories and interact with the <em>AI Retail Analyst</em> for tailored tactical inquiries.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
