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

const COLORS = ['#21845B', '#173D32', '#E58A43', '#3A9D74', '#52B28A', '#7B837D'];

export default function CategoryBarChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-[#7B837D] text-sm">
        No category breakdown data available
      </div>
    );
  }

  const formatCurrency = (val) => `$${Number(val).toLocaleString()}`;

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E8EAE5" horizontal={false} />
          <XAxis
            type="number"
            stroke="#7B837D"
            fontSize={12}
            tickFormatter={formatCurrency}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="category"
            dataKey="category"
            stroke="#202923"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            width={100}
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
