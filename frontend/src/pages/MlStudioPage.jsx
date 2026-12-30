import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  AlertTriangle,
  ShoppingBag,
  Sparkles,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  Layers,
  CheckCircle2,
  Info,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import KpiCard from '../components/common/KpiCard';
import EmptyState from '../components/ui/EmptyState';
import { KpiSkeletonGrid, ChartSkeleton } from '../components/ui/LoadingSkeleton';
import { analyticsApi } from '../services/api';
import { useCurrency } from '../context/CurrencyContext';

const SEGMENT_COLORS = ['#087E8B', '#40C4D8', '#183B4E', '#75B9C5'];

const SEGMENT_ADVICE = {
  champions: 'Reward your most valuable customers with exclusive loyalty benefits.',
  loyal: 'Encourage repeat purchases through personalized offers.',
  potential: 'Introduce targeted promotions to increase purchase frequency.',
  risk: 'Consider re-engagement campaigns to encourage customers to return.',
};

function getSegmentAdvice(label = '') {
  const l = label.toLowerCase();
  if (l.includes('champ') || l.includes('high')) return SEGMENT_ADVICE.champions;
  if (l.includes('loyal') && !l.includes('potential')) return SEGMENT_ADVICE.loyal;
  if (l.includes('potential') || l.includes('promising')) return SEGMENT_ADVICE.potential;
  return SEGMENT_ADVICE.risk;
}

export default function MlStudioPage({ dataset, loading }) {
  const { formatCurrency, displayCurrency } = useCurrency();
  const [mlData, setMlData] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [anomalyFilter, setAnomalyFilter] = useState('all');
  const [showTechSeg, setShowTechSeg] = useState(false);
  const [showTechAnom, setShowTechAnom] = useState(false);
  const [showTechBasket, setShowTechBasket] = useState(false);

  const loadMlInsights = () => {
    if (!dataset?.id) return;
    setFetching(true);
    analyticsApi
      .getMlInsights(dataset.id)
      .then((res) => setMlData(res))
      .catch(() => setMlData(null))
      .finally(() => setFetching(false));
  };

  useEffect(() => {
    loadMlInsights();
  }, [dataset?.id]);

  const seg = mlData?.segmentation;
  const anom = mlData?.anomalies;
  const basket = mlData?.market_basket;

  const totalCustomers = useMemo(() => {
    if (!seg?.segments) return 0;
    return seg.segments.reduce((acc, s) => acc + Number(s.customer_count || 0), 0);
  }, [seg]);

  const filteredAnomalies = useMemo(() => {
    const list = anom?.anomalies || [];
    if (anomalyFilter === 'high') return list.filter((a) => Number(a.z_score) >= 0);
    if (anomalyFilter === 'low') return list.filter((a) => Number(a.z_score) < 0);
    return list;
  }, [anom, anomalyFilter]);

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
        description="Select or upload a dataset to run Customer Insights, Unusual Sales Activity, and Product Combinations analysis."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  const segments = seg?.segments || [];
  const anomalies = anom?.anomalies || [];
  const recommendations = basket?.recommendations || [];

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* 1. Page Header */}
      <PageHeader
        title="ML Studio"
        description="Discover customer behavior, identify unusual sales patterns, and uncover product opportunities using machine learning."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium px-3 py-1.5 rounded-full bg-[#E6F5F6] text-[#087E8B]">
              {dataset.filename} · {displayCurrency}
            </span>
            <button
              type="button"
              onClick={loadMlInsights}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#123044] text-white text-xs font-semibold hover:bg-[#087E8B] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Analysis</span>
            </button>
          </div>
        }
      />

      {/* 2. ML Insights Overview KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <KpiCard
          title="Total Customers Analyzed"
          value={totalCustomers.toLocaleString()}
          subtitle="Across active customer records"
          icon={Users}
          accent="green"
        />
        <KpiCard
          title="Customer Segments Identified"
          value={segments.length.toLocaleString()}
          subtitle={seg?.sufficient_data ? 'Behavioral spending groups' : 'Insufficient data'}
          icon={Layers}
          accent="aqua"
        />
        <KpiCard
          title="Unusual Sales Transactions"
          value={anomalies.length.toLocaleString()}
          subtitle="Flagged for business review"
          icon={AlertTriangle}
          accent="orange"
        />
        <KpiCard
          title="Product Combinations"
          value={recommendations.length.toLocaleString()}
          subtitle="Cross-selling opportunities"
          icon={ShoppingBag}
          accent="neutral"
        />
      </div>

      {/* 3. Customer Insights (K-Means Clustering) */}
      <ChartCard
        title="Customer Insights"
        subtitle="Understand your customer groups by spending behavior and purchase frequency"
        action={
          <button
            type="button"
            onClick={() => setShowTechSeg((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#087E8B] hover:underline cursor-pointer"
          >
            <span>Technical Details</span>
            {showTechSeg ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        }
      >
        {!seg?.sufficient_data ? (
          <p className="text-sm text-[#647985]">{seg?.warning || 'Insufficient data for customer segmentation.'}</p>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <div className="lg:col-span-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
                {segments.map((s, i) => {
                  const pct = totalCustomers > 0 ? ((s.customer_count / totalCustomers) * 100).toFixed(1) : '0.0';
                  const estContribution = Number(s.customer_count || 0) * Number(s.avg_monetary || 0);
                  return (
                    <div
                      key={i}
                      className="min-w-0 p-4 rounded-2xl border border-[#E2EAEE] bg-[#F7FAFB] flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-[#183344] truncate">{s.label}</span>
                          <span
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-full text-white shrink-0"
                            style={{ backgroundColor: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }}
                          >
                            {pct}%
                          </span>
                        </div>
                        <div className="text-xs text-[#647985] space-y-1">
                          <div>
                            Customers: <strong className="text-[#183344]">{Number(s.customer_count || 0).toLocaleString()}</strong>
                          </div>
                          <div>
                            Avg. Spend: <strong className="text-[#183344]">{formatCurrency(s.avg_monetary || 0)}</strong>
                          </div>
                          <div>
                            Est. Contribution: <strong className="text-[#087E8B]">{formatCurrency(estContribution)}</strong>
                          </div>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-[#E2EAEE] text-[11px] text-[#647985] break-words">
                        <span className="font-semibold text-[#087E8B]">Suggestion:</span> {getSegmentAdvice(s.label)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Distribution Chart */}
              <div className="h-64 w-full min-w-0 bg-white rounded-2xl border border-[#E2EAEE] p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={segments} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2EAEE" vertical={false} />
                    <XAxis dataKey="label" stroke="#647985" fontSize={11} tickLine={false} />
                    <YAxis stroke="#647985" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2EAEE',
                        borderRadius: '12px',
                        color: '#183344',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="customer_count" name="Customers" radius={[6, 6, 0, 0]}>
                      {segments.map((_, idx) => (
                        <Cell key={idx} fill={SEGMENT_COLORS[idx % SEGMENT_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {showTechSeg && (
              <div className="p-4 rounded-xl bg-[#F2F8FA] border border-[#E2EAEE] text-xs text-[#647985] space-y-1">
                <div className="font-semibold text-[#183344]">Algorithm: {seg?.model || 'RFM + K-Means Clustering'}</div>
                <div>Segments are computed from Recency, Frequency, and Monetary (RFM) customer features.</div>
              </div>
            )}
          </div>
        )}
      </ChartCard>

      {/* 4. Unusual Sales Activity (Z-Score Anomaly Detection) */}
      <ChartCard
        title="Unusual Sales Activity"
        subtitle="Transactions that stand out significantly from your typical sales pattern"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={anomalyFilter}
              onChange={(e) => setAnomalyFilter(e.target.value)}
              aria-label="Filter unusual sales"
              className="text-xs bg-[#F7FAFB] border border-[#E2EAEE] rounded-lg px-2.5 py-1.5 text-[#183344] focus:outline-none focus:border-[#40C4D8]"
            >
              <option value="all">All Unusual Sales</option>
              <option value="high">Unusually High Sales</option>
              <option value="low">Unusually Low Sales</option>
            </select>
            <button
              type="button"
              onClick={() => setShowTechAnom((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#087E8B] hover:underline cursor-pointer"
            >
              <span>Technical Details</span>
              {showTechAnom ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        }
      >
        {!anom?.sufficient_data ? (
          <p className="text-sm text-[#647985]">{anom?.warning || 'Insufficient data for unusual sales detection.'}</p>
        ) : filteredAnomalies.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-[#087E8B] py-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>No unusual sales transactions found for the selected filter.</span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
              {filteredAnomalies.slice(0, 6).map((a, i) => {
                const isHigh = Number(a.z_score) >= 0;
                return (
                  <div
                    key={i}
                    className="min-w-0 p-4 rounded-2xl border border-[#E2EAEE] bg-[#F7FAFB] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#183344]">
                        {isHigh ? (
                          <TrendingUp className="w-4 h-4 text-[#087E8B]" />
                        ) : (
                          <TrendingDown className="w-4 h-4 text-amber-600" />
                        )}
                        {isHigh ? 'Unusually High Sales Detected' : 'Unusually Low Sales Detected'}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 shrink-0">
                        Needs Review
                      </span>
                    </div>
                    <div className="text-xs text-[#647985] break-words">
                      Period / Record: <strong className="text-[#183344]">{a.period_or_row}</strong>
                    </div>
                    {a.value !== undefined && (
                      <div className="text-xs text-[#647985]">
                        Recorded Amount: <strong className="text-[#183344]">{formatCurrency(a.value)}</strong>
                      </div>
                    )}
                    <div className="text-xs text-[#087E8B] font-medium pt-1 border-t border-[#E2EAEE]">
                      Suggested Action: Review order details, bulk discounts, or seasonal spikes for this period.
                    </div>
                    {showTechAnom && (
                      <div className="text-[11px] text-[#647985] bg-white p-2.5 rounded-lg border border-[#E2EAEE] break-words">
                        <strong>Z-Score:</strong> {a.z_score} · {a.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </ChartCard>

      {/* 5. Product Combinations & Cross-Selling Opportunities */}
      <ChartCard
        title="Product Combinations & Cross-Selling Opportunities"
        subtitle="Discover which products customers frequently buy together"
        action={
          <button
            type="button"
            onClick={() => setShowTechBasket((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#087E8B] hover:underline cursor-pointer"
          >
            <span>Advanced Analysis</span>
            {showTechBasket ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        }
      >
        {!basket?.sufficient_data || recommendations.length === 0 ? (
          <div className="p-5 rounded-2xl bg-[#F2F8FA] border border-[#E2EAEE] space-y-2">
            <div className="flex items-center gap-2 font-semibold text-sm text-[#183344]">
              <Info className="w-4 h-4 text-[#087E8B]" />
              <span>No strong product combinations found yet.</span>
            </div>
            <p className="text-xs text-[#647985]">
              {basket?.warning ||
                'The current transaction data does not meet the minimum support and confidence threshold for reliable product pairings.'}
            </p>
            <ul className="text-xs text-[#647985] list-disc list-inside space-y-1 pt-1">
              <li>Analyze more transaction history to uncover recurring basket patterns.</li>
              <li>Explore product combinations by category in Product Analytics.</li>
            </ul>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
              {recommendations.map((rec, i) => (
                <div
                  key={i}
                  className="min-w-0 p-4 rounded-2xl border border-[#E2EAEE] bg-[#F7FAFB] space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-sm text-[#183344]">
                    <ShoppingBag className="w-4 h-4 text-[#087E8B] shrink-0" />
                    <span className="break-words">{rec.if_bought}</span>
                    <Sparkles className="w-3.5 h-3.5 text-[#40C4D8] shrink-0" />
                    <span className="break-words">{rec.recommend}</span>
                  </div>
                  <p className="text-xs text-[#647985] break-words">
                    Customers who purchase <strong>{rec.if_bought}</strong> frequently purchase <strong>{rec.recommend}</strong>.
                  </p>
                  <div className="text-xs text-[#087E8B] font-medium pt-1 border-t border-[#E2EAEE]">
                    Suggested Action: Bundle these items together or place them in adjacent promotions.
                  </div>
                  {showTechBasket && (
                    <div className="text-[11px] text-[#647985] bg-white p-2.5 rounded-lg border border-[#E2EAEE]">
                      {rec.reason}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </ChartCard>

      {/* 6. Recommended Business Actions */}
      <ChartCard
        title="Recommended Business Actions"
        subtitle="Prioritized retail actions derived from your machine learning results"
      >
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-4">
          <div className="p-4 rounded-2xl border border-[#E2EAEE] bg-[#F7FAFB] space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#087E8B]">Customer Retention</div>
            <div className="text-sm font-semibold text-[#183344]">Engage High-Value &amp; At-Risk Segments</div>
            <p className="text-xs text-[#647985]">
              {segments.length > 0
                ? `${segments.length} customer segments identified across ${totalCustomers.toLocaleString()} customers. Focus loyalty rewards on top spenders.`
                : 'Upload customer transaction history to unlock retention recommendations.'}
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-[#E2EAEE] bg-[#F7FAFB] space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#087E8B]">Product Opportunities</div>
            <div className="text-sm font-semibold text-[#183344]">Cross-Sell &amp; Bundle Top Pairs</div>
            <p className="text-xs text-[#647985]">
              {recommendations.length > 0
                ? `${recommendations.length} product combinations discovered. Create targeted bundles to lift average order value.`
                : 'No strong product pairs met the threshold yet; continue collecting multi-item orders.'}
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-[#E2EAEE] bg-[#F7FAFB] space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-700 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Business Risks</span>
            </div>
            <div className="text-sm font-semibold text-[#183344]">Review Unusual Sales Spikes &amp; Drops</div>
            <p className="text-xs text-[#647985]">
              {anomalies.length > 0
                ? `${anomalies.length} unusual sales records flagged. Verify inventory and pricing for these periods.`
                : 'Sales patterns are currently within expected statistical ranges.'}
            </p>
          </div>
        </div>
      </ChartCard>
    </div>
  );
}
