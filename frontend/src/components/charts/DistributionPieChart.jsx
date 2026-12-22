import React from 'react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

const COLORS = ['#21845B', '#E58A43', '#173D32', '#3A9D74', '#7B837D', '#52B28A'];

export default function DistributionPieChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-[#7B837D] text-sm">
        No distribution data available
      </div>
    );
  }

  const formatCurrency = (val) => `$${Number(val).toLocaleString()}`;

  return (
    <div className="h-72 w-full flex flex-col items-center">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="46%"
            innerRadius={56}
            outerRadius={84}
            paddingAngle={3}
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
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
          <Legend
            verticalAlign="bottom"
            height={36}
            formatter={(val) => <span className="text-xs text-[#202923] font-medium">{val}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
