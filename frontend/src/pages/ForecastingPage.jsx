import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { AlertTriangle, LineChart as LineChartIcon } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import EmptyState from '../components/ui/EmptyState';
import KpiCard from '../components/common/KpiCard';
import { KpiSkeletonGrid, ChartSkeleton } from '../components/ui/LoadingSkeleton';
import { analyticsApi } from '../services/api';

export default function ForecastingPage({ dataset, loading }) {
  const [granularity, setGranularity] = useState('daily');
  const [horizon, setHorizon] = useState(30);
  const [data, setData] = useState(null);
  const [fetching, setFetching] = useState(false);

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

  if (loading || fetching) {
    return (
      <div className="space-y-6">
        <KpiSkeletonGrid count={3} />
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

  const chartData = [
    ...(data?.historical || []).map((h) => ({ period: h.period, actual: h.actual })),
    ...(data?.forecast || []).map((f) => ({
      period: f.period,
      predicted: f.predicted,
      lower: f.lower,
      upper: f.upper,
    })),
  ];

  const evalMetrics = data?.evaluation;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Forecasting"
        description="Chronological baseline forecasting with 95% confidence intervals"
        action={
          <div className="flex items-center gap-2">
            <select
              value={granularity}
              onChange={(e) => setGranularity(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E6ECE5] bg-white text-xs font-medium text-[#17231A]"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
            <select
              value={horizon}
              onChange={(e) => setHorizon(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-[#E6ECE5] bg-white text-xs font-medium text-[#17231A]"
            >
              <option value={7}>7-Day Horizon</option>
              <option value={30}>30-Day Horizon</option>
              <option value={90}>90-Day Horizon</option>
            </select>
          </div>
        }
      />

      {data?.warnings?.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>{data.warnings.join(' ')}</div>
        </div>
      )}

      {evalMetrics && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard title="Model MAE" value={evalMetrics.mae.toLocaleString()} icon={LineChartIcon} />
          <KpiCard title="Model RMSE" value={evalMetrics.rmse.toLocaleString()} icon={LineChartIcon} />
          <KpiCard title="Model MAPE" value={`${evalMetrics.mape}%`} icon={LineChartIcon} />
        </div>
      )}

      <ChartCard
        title="Actual vs Predicted Revenue"
        subtitle={data?.disclaimer || 'Forecasts are statistical estimates, not guaranteed outcomes.'}
      >
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E8EAE5" />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Area type="monotone" dataKey="actual" name="Actual" stroke="#173A22" fill="#E2F3E3" />
              <Area type="monotone" dataKey="predicted" name="Predicted" stroke="#21845B" fill="#65D46E" fillOpacity={0.25} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
}
