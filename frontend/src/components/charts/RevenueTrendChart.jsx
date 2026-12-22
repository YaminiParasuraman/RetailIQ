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

export default function RevenueTrendChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-[#7B837D] text-sm">
        No chronological trend data available
      </div>
    );
  }

  const formatCurrency = (val) => `$${Number(val).toLocaleString()}`;

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="retailiqSalesGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#21845B" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#21845B" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E8EAE5" vertical={false} />
          <XAxis
            dataKey="period"
            stroke="#7B837D"
            fontSize={12}
            tickLine={false}
            axisLine={{ stroke: '#E8EAE5' }}
          />
          <YAxis
            stroke="#7B837D"
            fontSize={12}
            tickFormatter={formatCurrency}
            tickLine={false}
            axisLine={false}
            width={65}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E8EAE5',
              borderRadius: '12px',
              color: '#202923',
              boxShadow: '0 4px 12px rgba(32, 41, 35, 0.08)',
              fontSize: '12px',
            }}
            formatter={(value) => [formatCurrency(value), 'Revenue']}
          />
          <Area
            type="monotone"
            dataKey="sales"
            stroke="#21845B"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#retailiqSalesGrad)"
            activeDot={{ r: 5, fill: '#21845B', stroke: '#FFFFFF', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
