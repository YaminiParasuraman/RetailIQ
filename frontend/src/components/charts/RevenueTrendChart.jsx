import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useCurrency } from '../../context/CurrencyContext';

export default function RevenueTrendChart({ data }) {
  const { formatCurrency } = useCurrency();
  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-[#647985] text-sm">
        No chronological trend data available
      </div>
    );
  }

  const fmt = (val) => formatCurrency(val, { maximumFractionDigits: 0 });

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="retailiqSalesGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#087E8B" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#40C4D8" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2EAEE" vertical={false} />
          <XAxis
            dataKey="period"
            stroke="#647985"
            fontSize={12}
            tickLine={false}
            axisLine={{ stroke: '#E2EAEE' }}
          />
          <YAxis
            stroke="#647985"
            fontSize={12}
            tickFormatter={fmt}
            tickLine={false}
            axisLine={false}
            width={75}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2EAEE',
              borderRadius: '12px',
              color: '#183344',
              boxShadow: '0 4px 12px rgba(18, 48, 68, 0.08)',
              fontSize: '12px',
            }}
            formatter={(value) => [formatCurrency(value), 'Revenue']}
          />
          <Area
            type="monotone"
            dataKey="sales"
            stroke="#087E8B"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#retailiqSalesGrad)"
            activeDot={{ r: 5, fill: '#40C4D8', stroke: '#087E8B', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
