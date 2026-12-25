import React, { useState, useMemo } from 'react';
import {
  Package,
  Award,
  DollarSign,
  Layers,
  Search,
} from 'lucide-react';
import KpiCard from '../components/common/KpiCard';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import EmptyState from '../components/ui/EmptyState';
import { KpiSkeletonGrid, ChartSkeleton, TableSkeleton } from '../components/ui/LoadingSkeleton';
import CategoryBarChart from '../components/charts/CategoryBarChart';

export default function ProductAnalytics({ dataset, loading }) {
  const [searchQuery, setSearchQuery] = useState('');

  if (loading) {
    return (
      <div className="space-y-6">
        <KpiSkeletonGrid count={4} />
        <ChartSkeleton />
        <TableSkeleton rows={6} />
      </div>
    );
  }

  if (!dataset) {
    return (
      <EmptyState
        title="No Dataset Loaded"
        description="Upload or select a dataset to inspect product performance, catalog metrics, and best-sellers."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  const kpis = dataset.summary_metrics?.kpis || {};
  const topProducts = dataset.summary_metrics?.top_products || [];
  const categories = dataset.summary_metrics?.category_breakdown || [];
  const topProduct = topProducts[0];
  const topCategory = categories[0];

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return topProducts;
    return topProducts.filter((p) =>
      String(p.product || '').toLowerCase().includes(q)
    );
  }, [topProducts, searchQuery]);

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Product Intelligence"
        description="Discover your best-performing products and understand product-level revenue."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <KpiCard
          title="Total Products"
          value={(kpis.total_products || 0).toLocaleString()}
          subtitle={`Across ${kpis.total_categories || 0} categories`}
          icon={Package}
          accent="neutral"
        />
        <KpiCard
          title="Highest-Revenue Product"
          value={topProduct ? topProduct.product : '—'}
          subtitle={
            topProduct
              ? `$${Number(topProduct.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
              : 'No product data'
          }
          icon={Award}
          accent="green"
        />
        <KpiCard
          title="Best-Performing Category"
          value={topCategory ? topCategory.category : '—'}
          subtitle={
            topCategory
              ? `$${Number(topCategory.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
              : 'No category data'
          }
          icon={Layers}
          accent="orange"
        />
        <KpiCard
          title="Total Units Sold"
          value={(kpis.total_units_sold || 0).toLocaleString()}
          subtitle="Catalog-wide volume"
          icon={DollarSign}
          accent="green"
        />
      </div>

      <ChartCard
        title="Category-Wise Revenue Distribution"
        subtitle="Revenue contribution by product category"
      >
        <CategoryBarChart data={categories} />
      </ChartCard>

      <ChartCard
        title="Product Leaderboard"
        subtitle="Ranked by total revenue"
        action={
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#7B837D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#F7F6F0] border border-[#E8EAE5] text-xs text-[#202923] placeholder-[#7B837D] focus:outline-none focus:border-[#21845B]"
            />
          </div>
        }
      >
        {filteredProducts.length === 0 ? (
          <p className="text-sm text-[#7B837D] py-8 text-center">
            No products match your search.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8EAE5] text-[#7B837D] uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 pr-3 font-semibold">#</th>
                  <th className="py-2.5 px-3 font-semibold">Product Name</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Units Sold</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAE5]/60">
                {filteredProducts.map((prod, idx) => (
                  <tr key={idx} className="hover:bg-[#F7F6F0]/70 transition-colors">
                    <td className="py-2.5 pr-3 font-semibold text-[#7B837D]">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-medium text-[#202923]">{prod.product}</td>
                    <td className="py-2.5 px-3 text-right text-[#7B837D] font-mono">
                      {Number(prod.units || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-[#21845B] font-mono">
                      ${Number(prod.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ChartCard>
    </div>
  );
}
