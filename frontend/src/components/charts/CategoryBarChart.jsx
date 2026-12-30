import React from 'react';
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
import { useCurrency } from '../../context/CurrencyContext';

const COLORS = ['#087E8B', '#40C4D8', '#183B4E', '#75B9C5', '#123044', '#A5EAF0'];

export default function CategoryBarChart({ data }) {
  const { formatCurrency } = useCurrency();
  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-[#647985] text-sm">
        No category breakdown data available
      </div>
    );
  }

  const fmt = (val) => formatCurrency(val, { maximumFractionDigits: 0 });

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2EAEE" horizontal={false} />
          <XAxis
            type="number"
            stroke="#647985"
            fontSize={12}
            tickFormatter={fmt}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="category"
            dataKey="category"
            stroke="#183344"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            width={100}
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
          <Bar dataKey="revenue" radius={[0, 6, 6, 0]} barSize={20}>
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
