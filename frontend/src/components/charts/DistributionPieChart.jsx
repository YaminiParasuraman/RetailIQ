import React from 'react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { useCurrency } from '../../context/CurrencyContext';

const COLORS = ['#087E8B', '#40C4D8', '#183B4E', '#75B9C5', '#123044', '#A5EAF0'];

export default function DistributionPieChart({ data }) {
  const { formatCurrency } = useCurrency();
  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-[#647985] text-sm">
        No distribution data available
      </div>
    );
  }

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
              borderColor: '#E2EAEE',
              borderRadius: '12px',
              color: '#183344',
              boxShadow: '0 4px 12px rgba(18, 48, 68, 0.08)',
              fontSize: '12px',
            }}
            formatter={(value) => [formatCurrency(value), 'Revenue']}
          />
          <Legend
            verticalAlign="bottom"
            height={36}
            formatter={(val) => <span className="text-xs text-[#183344] font-medium">{val}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
