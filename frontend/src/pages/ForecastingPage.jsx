import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ReferenceArea,
  Brush,
} from 'recharts';
import {
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar,
  DollarSign,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Download,
  Info,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import EmptyState from '../components/ui/EmptyState';
import KpiCard from '../components/common/KpiCard';
import { KpiSkeletonGrid, ChartSkeleton } from '../components/ui/LoadingSkeleton';
import { analyticsApi } from '../services/api';
import { useCurrency } from '../context/CurrencyContext';

export default function ForecastingPage({ dataset, loading }) {
  const { formatCurrency, displayCurrency } = useCurrency();
  const [granularity, setGranularity] = useState('monthly');
  const [horizon, setHorizon] = useState(30);
  const [data, setData] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [showModelPerf, setShowModelPerf] = useState(false);

  useEffect(() => {
    if (!dataset?.id) return;
    let active = true;
    setFetching(true);
    analyticsApi
      .getForecast(dataset.id, { granularity, horizon })
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setFetching(false);
      });
    return () => {
      active = false;
    };
  }, [dataset?.id, granularity, horizon]);

  const historical = data?.historical || [];
  const forecast = data?.forecast || [];
  const evalMetrics = data?.evaluation;

  const expectedRevenue = useMemo(
    () => forecast.reduce((sum, f) => sum + Number(f.predicted || 0), 0),
    [forecast]
  );

  const avgHistorical = useMemo(() => {
    if (historical.length === 0) return 0;
    const recent = historical.slice(-forecast.length || -4);
    return recent.reduce((sum, h) => sum + Number(h.actual || 0), 0) / recent.length;
  }, [historical, forecast.length]);

  const avgPredicted = useMemo(() => {
    if (forecast.length === 0) return 0;
    return expectedRevenue / forecast.length;
  }, [expectedRevenue, forecast.length]);

  const salesDirection = useMemo(() => {
    if (avgHistorical <= 0 || forecast.length === 0) return { label: 'Unavailable', pct: null, icon: Minus };
    const pct = ((avgPredicted - avgHistorical) / avgHistorical) * 100;
    if (pct > 3) return { label: 'Increasing', pct, icon: TrendingUp };
    if (pct < -3) return { label: 'Decreasing', pct, icon: TrendingDown };
    return { label: 'Stable', pct, icon: Minus };
  }, [avgHistorical, avgPredicted, forecast.length]);

  const reliability = useMemo(() => {
    if (!evalMetrics || evalMetrics.mape === undefined || evalMetrics.mape === null) {
      return { label: 'Unavailable', note: 'No validation metrics available' };
    }
    const mape = Number(evalMetrics.mape);
    if (mape <= 20) return { label: 'High', note: `MAPE ${mape.toFixed(1)}% on historical validation` };
    if (mape <= 50) return { label: 'Moderate', note: `MAPE ${mape.toFixed(1)}% — monitor actuals` };
    return { label: 'Low (Use Cautiously)', note: `High MAPE (${mape.toFixed(1)}%) due to volatile/near-zero periods` };
  }, [evalMetrics]);

  const forecastPeriodLabel = useMemo(() => {
    if (forecast.length === 0) return `Next ${horizon} Days`;
    return `${forecast[0].period} → ${forecast[forecast.length - 1].period}`;
  }, [forecast, horizon]);

  const chartData = useMemo(() => {
    const hist = historical.map((h, idx) => ({
      period: h.period,
      actual: h.actual,
      prevActual: idx > 0 ? historical[idx - 1].actual : null,
      isForecast: false,
    }));
    const pred = forecast.map((f) => ({
      period: f.period,
      predicted: f.predicted,
      lower: f.lower,
      upper: f.upper,
      isForecast: true,
    }));
    return [...hist, ...pred];
  }, [historical, forecast]);

  const transitionPeriod = forecast.length > 0 ? forecast[0].period : null;
  const forecastEndPeriod = forecast.length > 0 ? forecast[forecast.length - 1].period : null;
  const hasIntervals = forecast.some((f) => f.lower !== undefined && f.upper !== undefined);

  const handleExportSummary = () => {
    const lines = [
      `RetailIQ Sales Forecast Summary (${displayCurrency})`,
      `Dataset: ${dataset?.filename || 'N/A'}`,
      `Granularity: ${granularity} | Horizon: Next ${horizon} Days`,
      `Forecast Period: ${forecastPeriodLabel}`,
      `Expected Revenue: ${formatCurrency(expectedRevenue)}`,
      `Sales Direction: ${salesDirection.label}`,
      `Forecast Reliability: ${reliability.label} (${reliability.note})`,
      '',
      'Period,Type,Amount',
      ...historical.map((h) => `${h.period},Actual,${formatCurrency(h.actual)}`),
      ...forecast.map((f) => `${f.period},Predicted,${formatCurrency(f.predicted)}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `retailiq-forecast-${dataset?.id || 'export'}-${displayCurrency}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || fetching) {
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
        title="No Dataset Selected"
        description="Upload or select a dataset with date and revenue columns to generate sales forecasts."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  const DirectionIcon = salesDirection.icon;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* 1. Page Header */}
      <PageHeader
        title="Sales Forecasting"
        description="Understand future sales, plan inventory, and make smarter retail decisions with predictive analytics."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium px-3 py-1.5 rounded-full bg-[#E6F5F6] text-[#087E8B]">
              {dataset.filename} · {displayCurrency}
            </span>
            <select
              value={granularity}
              onChange={(e) => setGranularity(e.target.value)}
              aria-label="Select forecast aggregation"
              className="px-3 py-2 rounded-xl border border-[#E2EAEE] bg-white text-xs font-medium text-[#183344] focus:outline-none focus:border-[#40C4D8]"
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="daily">Daily</option>
            </select>
            <select
              value={horizon}
              onChange={(e) => setHorizon(Number(e.target.value))}
              aria-label="Select forecast horizon"
              className="px-3 py-2 rounded-xl border border-[#E2EAEE] bg-white text-xs font-medium text-[#183344] focus:outline-none focus:border-[#40C4D8]"
            >
              <option value={7}>Next 7 Days</option>
              <option value={30}>Next 30 Days</option>
              <option value={90}>Next 90 Days</option>
            </select>
            <button
              type="button"
              onClick={handleExportSummary}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#123044] text-white text-xs font-semibold hover:bg-[#087E8B] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        }
      />

      {data?.warnings?.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>{data.warnings.join(' ')}</div>
        </div>
      )}

      {/* 2. Business-Focused KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <KpiCard
          title="Expected Revenue"
          value={forecast.length > 0 ? formatCurrency(expectedRevenue) : 'Unavailable'}
          subtitle={`Predicted total for next ${horizon} days`}
          icon={DollarSign}
          accent="green"
        />
        <KpiCard
          title="Sales Direction"
          value={salesDirection.label}
          subtitle={
            salesDirection.pct !== null
              ? `${salesDirection.pct >= 0 ? '+' : ''}${salesDirection.pct.toFixed(1)}% vs recent average`
              : 'Insufficient baseline'
          }
          icon={DirectionIcon}
          accent="aqua"
        />
        <KpiCard
          title="Forecast Period"
          value={`Next ${horizon} Days`}
          subtitle={forecastPeriodLabel}
          icon={Calendar}
          accent="neutral"
        />
        <KpiCard
          title="Forecast Reliability"
          value={reliability.label}
          subtitle={reliability.note}
          icon={ShieldCheck}
          accent="orange"
        />
      </div>

      {/* 3. Revenue Intelligence & Forecast Chart */}
      <ChartCard
        title="Revenue Intelligence & Forecast"
        subtitle="Understand your historical sales performance and explore expected future revenue."
        action={
          <div className="inline-flex rounded-xl border border-[#E2EAEE] bg-[#F7FAFB] p-0.5 text-xs">
            {['monthly', 'weekly', 'daily'].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`px-2.5 py-1 rounded-lg font-medium capitalize transition-colors cursor-pointer ${
                  granularity === g
                    ? 'bg-[#087E8B] text-white'
                    : 'text-[#647985] hover:text-[#183344]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        }
      >
        {chartData.length === 0 ? (
          <div className="h-72 flex items-center justify-center text-sm text-[#647985]">
            No chronological forecast data available for this dataset.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-80 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="histGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#087E8B" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#087E8B" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="predGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#40C4D8" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#40C4D8" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2EAEE" vertical={false} />
                  <XAxis dataKey="period" stroke="#647985" fontSize={11} tickLine={false} minTickGap={24} />
                  <YAxis
                    stroke="#647985"
                    fontSize={11}
                    tickFormatter={(v) => formatCurrency(v, { maximumFractionDigits: 0 })}
                    tickLine={false}
                    axisLine={false}
                    width={78}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0]?.payload || {};
                      return (
                        <div className="bg-white border border-[#E2EAEE] rounded-xl p-3 shadow-md text-xs text-[#183344] space-y-1">
                          <div className="font-semibold text-[#123044]">{label}</div>
                          {pt.actual !== undefined && (
                            <>
                              <div>
                                Actual Revenue: <strong className="text-[#087E8B]">{formatCurrency(pt.actual)}</strong>
                              </div>
                              {pt.prevActual !== null && pt.prevActual > 0 && (
                                <div className="text-[#647985]">
                                  vs. Previous Period:{' '}
                                  {(((pt.actual - pt.prevActual) / pt.prevActual) * 100).toFixed(1)}%
                                </div>
                              )}
                            </>
                          )}
                          {pt.predicted !== undefined && (
                            <>
                              <div>
                                Predicted Revenue: <strong className="text-[#087E8B]">{formatCurrency(pt.predicted)}</strong>
                              </div>
                              {pt.lower !== undefined && pt.upper !== undefined && (
                                <div className="text-[#647985]">
                                  Range: {formatCurrency(pt.lower)} – {formatCurrency(pt.upper)}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Legend />
                  {transitionPeriod && forecastEndPeriod && (
                    <ReferenceArea
                      x1={transitionPeriod}
                      x2={forecastEndPeriod}
                      fill="#40C4D8"
                      fillOpacity={0.07}
                    />
                  )}
                  {transitionPeriod && (
                    <ReferenceLine
                      x={transitionPeriod}
                      stroke="#123044"
                      strokeDasharray="4 4"
                      label={{ value: 'Forecast begins', position: 'top', fill: '#123044', fontSize: 10 }}
                    />
                  )}
                  {hasIntervals && (
                    <Area
                      type="monotone"
                      dataKey="upper"
                      name="Upper Estimate"
                      stroke="none"
                      fill="#40C4D8"
                      fillOpacity={0.12}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="actual"
                    name="Historical Revenue"
                    stroke="#087E8B"
                    strokeWidth={2.5}
                    fill="url(#histGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="predicted"
                    name="Predicted Revenue"
                    stroke="#40C4D8"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                    fill="url(#predGrad)"
                  />
                  <Brush dataKey="period" height={22} stroke="#087E8B" fill="#F2F8FA" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Contextual Business Explanation */}
            <div className="p-4 rounded-2xl bg-[#F2F8FA] border border-[#E2EAEE] space-y-1.5">
              <div className="text-xs font-semibold text-[#123044]">What does this forecast tell you?</div>
              <p className="text-xs text-[#647985] leading-relaxed">
                Your sales direction is <strong className="text-[#183344]">{salesDirection.label}</strong>
                {salesDirection.pct !== null
                  ? ` (${salesDirection.pct >= 0 ? '+' : ''}${salesDirection.pct.toFixed(1)}% compared to your recent historical average)`
                  : ''}
                . Over the next {horizon} days ({forecastPeriodLabel}), the model estimates{' '}
                <strong className="text-[#087E8B]">{formatCurrency(expectedRevenue)}</strong> in total revenue.{' '}
                {reliability.note}.
              </p>
            </div>
          </div>
        )}
      </ChartCard>

      {/* 4. Business Insights & Recommendations */}
      <ChartCard
        title="Business Insights & Recommendations"
        subtitle="Actionable planning guidance derived from your forecast"
      >
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-4">
          {salesDirection.label === 'Increasing' && (
            <div className="p-4 rounded-2xl border border-[#E2EAEE] bg-[#F7FAFB] space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#087E8B]">
                Sales Growth Opportunity
              </div>
              <p className="text-xs text-[#647985]">
                Predicted average revenue ({formatCurrency(avgPredicted)}) is higher than your recent historical average ({formatCurrency(avgHistorical)}).
              </p>
              <div className="text-xs font-medium text-[#183344] pt-1">
                Suggested Action: Review inventory availability and prepare for potential increases in demand.
              </div>
            </div>
          )}

          {salesDirection.label === 'Decreasing' && (
            <div className="p-4 rounded-2xl border border-[#E2EAEE] bg-[#F7FAFB] space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                Sales Decline Alert
              </div>
              <p className="text-xs text-[#647985]">
                Predicted average revenue ({formatCurrency(avgPredicted)}) is lower than your recent historical average ({formatCurrency(avgHistorical)}).
              </p>
              <div className="text-xs font-medium text-[#183344] pt-1">
                Suggested Action: Review recent sales performance and investigate possible causes.
              </div>
            </div>
          )}

          <div className="p-4 rounded-2xl border border-[#E2EAEE] bg-[#F7FAFB] space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#087E8B]">
              Forecast Uncertainty
            </div>
            <p className="text-xs text-[#647985]">
              {reliability.note}.
            </p>
            <div className="text-xs font-medium text-[#183344] pt-1">
              Suggested Action: Use forecasts cautiously and compare predictions with actual sales.
            </div>
          </div>
        </div>
      </ChartCard>

      {/* 5. Collapsible Model Performance & Accuracy */}
      <ChartCard
        title="Model Performance & Accuracy"
        subtitle="Statistical validation metrics for technical transparency"
        action={
          <button
            type="button"
            onClick={() => setShowModelPerf((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#087E8B] hover:underline cursor-pointer"
          >
            <span>{showModelPerf ? 'Hide Metrics' : 'Show Metrics'}</span>
            {showModelPerf ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        }
      >
        {showModelPerf && evalMetrics ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#F7FAFB] border border-[#E2EAEE]">
                <div className="text-xs font-semibold text-[#647985]">Mean Absolute Error (MAE)</div>
                <div className="text-lg font-bold text-[#183344] mt-1">{formatCurrency(evalMetrics.mae)}</div>
                <div className="text-[11px] text-[#647985] mt-1">Average dollar/currency difference per period.</div>
              </div>
              <div className="p-4 rounded-xl bg-[#F7FAFB] border border-[#E2EAEE]">
                <div className="text-xs font-semibold text-[#647985]">Root Mean Squared Error (RMSE)</div>
                <div className="text-lg font-bold text-[#183344] mt-1">{formatCurrency(evalMetrics.rmse)}</div>
                <div className="text-[11px] text-[#647985] mt-1">Penalizes larger forecast spikes more heavily.</div>
              </div>
              <div className="p-4 rounded-xl bg-[#F7FAFB] border border-[#E2EAEE]">
                <div className="text-xs font-semibold text-[#647985]">Mean Absolute Percentage Error (MAPE)</div>
                <div className="text-lg font-bold text-[#183344] mt-1">{evalMetrics.mape}%</div>
                <div className="text-[11px] text-[#647985] mt-1">
                  Can appear elevated when historical periods contain near-zero sales.
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#647985]">
            Click &ldquo;Show Metrics&rdquo; to inspect MAE, RMSE, and MAPE validation scores.
          </p>
        )}

        <div className="mt-4 pt-3 border-t border-[#E2EAEE] flex items-center gap-2 text-xs text-[#647985]">
          <Info className="w-4 h-4 text-[#087E8B] shrink-0" />
          <span>Forecasts are statistical estimates based on historical data and are not guaranteed outcomes.</span>
        </div>
      </ChartCard>
    </div>
  );
}
