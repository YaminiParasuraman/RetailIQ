import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  TrendingUp, 
  DollarSign, 
  Sliders, 
  Sparkles, 
  AlertCircle,
  Percent,
  CheckCircle2,
  ArrowUpRight,
  ShieldCheck
} from 'lucide-react';
import KpiCard from '../components/KpiCard';

export default function ProfitOptimizer({ dataset, loading }) {
  const [priceAdj, setPriceAdj] = useState(5); // default +5% price adjustment

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-slate-400 text-sm">Initializing profit optimization engine...</p>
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
          Upload or select a dataset to test pricing elasticity scenarios and profit maximization strategies.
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
  const currentRev = kpis.total_revenue || 0;
  const currentAov = kpis.average_order_value || 0;

  // Elasticity simulation: each +1% in price assumes modest -0.3% volume shift
  const elasticityFactor = 1 - (priceAdj * 0.003);
  const priceMultiplier = 1 + (priceAdj / 100);
  const projectedRev = currentRev * priceMultiplier * elasticityFactor;
  const netUplift = projectedRev - currentRev;
  const projectedAov = currentAov * priceMultiplier;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-semibold uppercase tracking-wider mb-1">
            <span>Profit & Margin Optimizer</span>
            <span>•</span>
            <span className="text-slate-400 font-normal">{dataset.filename}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Revenue & Margin Simulator
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Simulate pricing adjustments, elasticity impact, and revenue upside.
          </p>
        </div>
      </div>

      {/* Simulator Section */}
      <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-800/80 to-slate-900 border border-slate-700/80 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-700/60">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Sliders className="w-5 h-5 text-indigo-400" />
              Dynamic Price Elasticity Simulator
            </h2>
            <p className="text-xs text-slate-400">
              Drag the slider to test price changes across the catalog with standard retail elasticity.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Adjustment:</span>
            <span className={`text-base font-bold font-mono px-3 py-1 rounded-lg ${
              priceAdj >= 0 
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
            }`}>
              {priceAdj >= 0 ? `+${priceAdj}%` : `${priceAdj}%`}
            </span>
          </div>
        </div>

        {/* Slider input */}
        <div className="space-y-2">
          <input 
            type="range" 
            min="-10" 
            max="25" 
            step="1"
            value={priceAdj}
            onChange={(e) => setPriceAdj(Number(e.target.value))}
            className="w-full accent-indigo-500 cursor-pointer h-2 bg-slate-700 rounded-lg"
          />
          <div className="flex justify-between text-[11px] text-slate-400 font-mono">
            <span>-10% (Discount Strategy)</span>
            <span>0% (Current Base)</span>
            <span>+10% (Moderate Growth)</span>
            <span>+25% (Premium Optimization)</span>
          </div>
        </div>

        {/* Simulator Projected Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700/60">
            <span className="text-xs text-slate-400 font-semibold uppercase">Projected Annualized Sales</span>
            <div className="text-xl font-bold text-white mt-1 font-mono">
              ${projectedRev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-1">Based on current transaction velocity</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700/60">
            <span className="text-xs text-slate-400 font-semibold uppercase">Simulated Net Dollar Uplift</span>
            <div className={`text-xl font-bold mt-1 font-mono ${netUplift >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {netUplift >= 0 ? `+$${netUplift.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `-$${Math.abs(netUplift).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </div>
            <p className="text-xs text-slate-500 mt-1">Net incremental revenue gain</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700/60">
            <span className="text-xs text-slate-400 font-semibold uppercase">Simulated Target AOV</span>
            <div className="text-xl font-bold text-indigo-400 mt-1 font-mono">
              ${projectedAov.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-1">Average ticket price target</p>
          </div>
        </div>
      </div>

      {/* Strategic Recommendations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-indigo-400">
            <Sparkles className="w-5 h-5" />
            <h3 className="text-base font-bold text-white">Algorithmic Margin Recommendations</h3>
          </div>
          <ul className="space-y-3 text-xs text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span><strong>Selective Price Testing:</strong> Apply modest 3-5% price enhancements exclusively on top 20% best-selling SKUs where demand is price-inelastic.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span><strong>Clearance Strategy:</strong> Markdown lagging inventory by 10-15% to accelerate cash conversion without hurting core margin lines.</span>
            </li>
          </ul>
        </div>

        <div className="p-6 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
            <h3 className="text-base font-bold text-white">Profit Guardrails</h3>
          </div>
          <ul className="space-y-3 text-xs text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <span><strong>Cross-Selling Bundles:</strong> Pair high-margin accessories with popular core items to naturally boost basket totals without discounting.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <span><strong>Minimum Thresholds:</strong> Eliminate flat discounts and instead require minimum order thresholds to protect gross margins.</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
