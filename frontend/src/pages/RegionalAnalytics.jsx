import React from 'react';
import { Link } from 'react-router-dom';
import { 
  MapPin, 
  DollarSign, 
  CreditCard, 
  PieChart, 
  AlertCircle,
  TrendingUp,
  Globe
} from 'lucide-react';
import KpiCard from '../components/KpiCard';
import DistributionPieChart from '../components/charts/DistributionPieChart';

export default function RegionalAnalytics({ dataset, loading }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-slate-400 text-sm">Mapping regional and channel breakdown...</p>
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
          Upload or select a dataset to inspect sales territory distribution and payment channel breakdowns.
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
  const breakdown = dataset.summary_metrics?.payment_or_region_breakdown || [];
  const totalRev = kpis.total_revenue || 0;

  const topChannel = breakdown.length > 0 ? breakdown[0] : null;
  const topChannelRev = topChannel ? topChannel.value : 0;
  const topChannelShare = (totalRev > 0 && topChannelRev > 0) ? (topChannelRev / totalRev) * 100 : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-semibold uppercase tracking-wider mb-1">
            <span>Regional & Channels</span>
            <span>•</span>
            <span className="text-slate-400 font-normal">{dataset.filename}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Territory & Payment Channels
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Geographic segmentation, payment methods, and channel performance.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Active Channels / Regions"
          value={breakdown.length.toString()}
          subtitle="Identified sales segments"
          icon={Globe}
          color="indigo"
        />
        <KpiCard
          title="Top Channel Revenue"
          value={`$${topChannelRev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={topChannel ? topChannel.name : 'N/A'}
          icon={DollarSign}
          color="emerald"
        />
        <KpiCard
          title="Top Channel Share"
          value={`${topChannelShare.toFixed(1)}%`}
          subtitle="Share of overall revenue"
          icon={PieChart}
          color="purple"
        />
        <KpiCard
          title="Total Segmented Sales"
          value={`$${totalRev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Sum across all channels"
          icon={TrendingUp}
          color="amber"
        />
      </div>

      {/* Breakdown Visual & Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-slate-800/40 border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Share Distribution</h2>
              <p className="text-xs text-slate-400">Relative contribution by segment</p>
            </div>
          </div>
          <DistributionPieChart data={breakdown} title="Regional & Channel Share" />
        </div>

        <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-800/40 border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Segment Performance Breakdown</h2>
              <p className="text-xs text-slate-400">Detailed sales contributions per region or channel</p>
            </div>
            <span className="text-xs text-slate-400 font-mono">{breakdown.length} Segments</span>
          </div>

          {breakdown.length === 0 ? (
            <div className="py-12 text-center text-slate-500 text-sm">
              No region or payment method column detected in this dataset.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-700/80 text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4 font-semibold">Region / Channel</th>
                    <th className="py-3 px-4 font-semibold text-right">Revenue</th>
                    <th className="py-3 px-4 font-semibold text-right">Market Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {breakdown.map((item, idx) => {
                    const share = totalRev > 0 ? (item.value / totalRev) * 100 : 0;
                    return (
                      <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 px-4 font-medium text-slate-200 flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span>{item.name}</span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-emerald-400 font-semibold font-mono">
                          ${Number(item.value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="w-20 bg-slate-700 rounded-full h-1.5 overflow-hidden hidden sm:block">
                              <div 
                                className="bg-indigo-500 h-full rounded-full" 
                                style={{ width: `${Math.min(100, Math.max(5, share))}%` }}
                              />
                            </div>
                            <span className="text-slate-300 font-medium font-mono">{share.toFixed(1)}%</span>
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
    </div>
  );
}
