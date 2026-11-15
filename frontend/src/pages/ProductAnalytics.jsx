import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Package, 
  DollarSign, 
  ShoppingCart, 
  Award, 
  AlertCircle,
  Tag,
  Layers
} from 'lucide-react';
import KpiCard from '../components/KpiCard';

export default function ProductAnalytics({ dataset, loading }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-slate-400 text-sm">Loading product catalog analytics...</p>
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
          Upload or select a dataset to inspect product performance, catalog metrics, and best-sellers.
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
  const totalRev = kpis.total_revenue || 0;

  const bestProduct = topProducts.length > 0 ? topProducts[0] : null;
  const bestProductRev = bestProduct ? bestProduct.revenue : 0;
  const bestProductUnits = bestProduct ? bestProduct.units : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-semibold uppercase tracking-wider mb-1">
            <span>Product Analytics</span>
            <span>•</span>
            <span className="text-slate-400 font-normal">{dataset.filename}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Product Performance & SKUs
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Analyze unit velocity, revenue drivers, and item catalog rankings.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Catalog SKUs"
          value={(kpis.total_products || topProducts.length || 0).toLocaleString()}
          subtitle="Unique products tracked"
          icon={Package}
          color="indigo"
        />
        <KpiCard
          title="Top Product Revenue"
          value={`$${bestProductRev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={bestProduct ? bestProduct.product : 'N/A'}
          icon={Award}
          color="emerald"
        />
        <KpiCard
          title="Top SKU Units Sold"
          value={bestProductUnits.toLocaleString()}
          subtitle="Volume of #1 selling product"
          icon={ShoppingCart}
          color="purple"
        />
        <KpiCard
          title="Catalog Categories"
          value={(kpis.total_categories || 0).toLocaleString()}
          subtitle="Merchandise categories"
          icon={Layers}
          color="amber"
        />
      </div>

      {/* Top Products Detailed Table */}
      <div className="p-6 rounded-2xl bg-slate-800/40 border border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-white">Top Performing Products</h2>
            <p className="text-xs text-slate-400">Ranked by cumulative revenue contribution</p>
          </div>
          <span className="text-xs text-slate-400 font-mono">Showing Top {topProducts.length}</span>
        </div>

        {topProducts.length === 0 ? (
          <div className="py-12 text-center text-slate-500 text-sm">
            No distinct product column detected in this dataset.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-700/80 text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold w-12">#</th>
                  <th className="py-3 px-4 font-semibold">Product Name</th>
                  <th className="py-3 px-4 font-semibold text-right">Units Sold</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Revenue</th>
                  <th className="py-3 px-4 font-semibold text-right">Avg Unit Price</th>
                  <th className="py-3 px-4 font-semibold text-right">Sales Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {topProducts.map((p, idx) => {
                  const share = totalRev > 0 ? (p.revenue / totalRev) * 100 : 0;
                  const avgPrice = p.units > 0 ? p.revenue / p.units : p.revenue;
                  return (
                    <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-4 text-slate-400 font-mono">{idx + 1}</td>
                      <td className="py-3.5 px-4 font-medium text-slate-200 flex items-center gap-2">
                        <Tag className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                        <span className="truncate max-w-xs">{p.product}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-300 font-mono">
                        {p.units?.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right text-emerald-400 font-semibold font-mono">
                        ${Number(p.revenue).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-400 font-mono">
                        ${avgPrice.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 bg-slate-700 rounded-full h-1.5 overflow-hidden hidden sm:block">
                            <div 
                              className="bg-indigo-500 h-full rounded-full" 
                              style={{ width: `${Math.min(100, Math.max(5, share * 3))}%` }}
                            />
                          </div>
                          <span className="text-slate-300 font-medium">{share.toFixed(1)}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
