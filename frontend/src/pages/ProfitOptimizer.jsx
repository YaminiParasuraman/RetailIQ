import React, { useState } from 'react';
import {
  TrendingUp,
  DollarSign,
  Sliders,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import KpiCard from '../components/common/KpiCard';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import EmptyState from '../components/ui/EmptyState';
import { KpiSkeletonGrid, ChartSkeleton } from '../components/ui/LoadingSkeleton';

export default function ProfitOptimizer({ dataset, loading }) {
  const [priceAdj, setPriceAdj] = useState(5);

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
        description="Upload or select a dataset to test pricing elasticity scenarios and profit maximization strategies."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  const kpis = dataset.summary_metrics?.kpis || {};
  const currentRev = kpis.total_revenue || 0;
  const currentAov = kpis.average_order_value || 0;

  // Elasticity simulation: each +1% in price assumes modest -0.3% volume shift
  const elasticityFactor = 1 - priceAdj * 0.003;
  const priceMultiplier = 1 + priceAdj / 100;
  const projectedRev = currentRev * priceMultiplier * elasticityFactor;
  const netUplift = projectedRev - currentRev;
  const projectedAov = currentAov * priceMultiplier;

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Profit Intelligence & Optimization"
        description="Discover opportunities to improve profitability through data-driven pricing simulation."
      />

      {/* Simulator Control Card */}
      <ChartCard
        title="Pricing & Elasticity Simulator"
        subtitle="Adjust average price percentage to model projected revenue impact"
        action={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F1E9] text-[#21845B] text-xs font-semibold">
            <Sliders className="w-3.5 h-3.5" />
            {priceAdj >= 0 ? `+${priceAdj}%` : `${priceAdj}%`} Price Adjustment
          </span>
        }
      >
        <div className="space-y-4">
          <input
            type="range"
            min={-20}
            max={30}
            step={1}
            value={priceAdj}
            onChange={(e) => setPriceAdj(Number(e.target.value))}
            className="w-full accent-[#21845B] cursor-pointer"
          />
          <div className="flex justify-between text-xs text-[#7B837D]">
            <span>-20% Discount</span>
            <span>0% Baseline</span>
            <span>+30% Premium</span>
          </div>
        </div>
      </ChartCard>

      {/* Projected KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <KpiCard
          title="Current Revenue"
          value={`$${currentRev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Baseline dataset revenue"
          icon={DollarSign}
          accent="neutral"
        />
        <KpiCard
          title="Projected Revenue"
          value={`$${projectedRev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="With elasticity adjustment"
          icon={TrendingUp}
          accent="green"
        />
        <KpiCard
          title="Projected Net Uplift"
          value={`${netUplift >= 0 ? '+' : '-'}$${Math.abs(netUplift).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Estimated revenue delta"
          icon={ArrowUpRight}
          accent={netUplift >= 0 ? 'green' : 'orange'}
        />
        <KpiCard
          title="Projected AOV"
          value={`$${projectedAov.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={`From $${currentAov.toFixed(2)} baseline`}
          icon={ShieldCheck}
          accent="orange"
        />
      </div>
    </div>
  );
}
