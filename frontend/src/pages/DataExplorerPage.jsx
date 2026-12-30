import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Table,
  ChevronLeft,
  ChevronRight,
  Columns,
  Download,
  X,
  Filter,
  Rows,
  Users,
  ShoppingCart,
  LayoutGrid,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import KpiCard from '../components/common/KpiCard';
import EmptyState from '../components/ui/EmptyState';
import { KpiSkeletonGrid, TableSkeleton } from '../components/ui/LoadingSkeleton';
import { datasetApi } from '../services/api';
import { useCurrency } from '../context/CurrencyContext';

const DEFAULT_PREFERRED_COLS = [
  'Order ID',
  'Order Date',
  'Customer Name',
  'Product Name',
  'Category',
  'Region',
  'Quantity',
  'Sales',
  'Discount',
  'Profit',
];

const FILTERABLE_COLS = ['Category', 'Region', 'Segment', 'Ship Mode'];
const MONETARY_COLS = new Set(['sales', 'profit', 'revenue', 'amount', 'price', 'cost']);

export default function DataExplorerPage({ activeDataset }) {
  const { formatCurrency, displayCurrency } = useCurrency();
  const [data, setData] = useState({ columns: [], rows: [], total_rows: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [visibleCols, setVisibleCols] = useState([]);
  const [showColMenu, setShowColMenu] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);

  useEffect(() => {
    if (!activeDataset?.id) return;
    let active = true;
    setLoading(true);
    setError('');
    setSelectedRow(null);
    setFilters({});
    setSearchTerm('');
    setPage(1);

    datasetApi
      .getPreview(activeDataset.id, 500)
      .then((result) => {
        if (!active) return;
        const cols = Array.isArray(result?.columns) ? result.columns : [];
        setData({
          columns: cols,
          rows: Array.isArray(result?.rows) ? result.rows : [],
          total_rows: result?.total_rows ?? activeDataset.row_count ?? 0,
        });
        const defaults = DEFAULT_PREFERRED_COLS.filter((c) => cols.includes(c));
        setVisibleCols(defaults.length > 0 ? defaults : cols.slice(0, 10));
      })
      .catch(() => {
        if (active) setError('Unable to load transaction records for this dataset.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeDataset?.id]);

  const rowsList = data.rows || [];

  const uniqueCustomers = useMemo(() => {
    const key = data.columns.find((c) => c.toLowerCase().includes('customer')) || null;
    if (!key) return 0;
    return new Set(rowsList.map((r) => r[key]).filter(Boolean)).size;
  }, [rowsList, data.columns]);

  const uniqueOrders = useMemo(() => {
    const key = data.columns.find((c) => c.toLowerCase() === 'order id') || null;
    if (!key) return 0;
    return new Set(rowsList.map((r) => r[key]).filter(Boolean)).size;
  }, [rowsList, data.columns]);

  const availableFilterOptions = useMemo(() => {
    const opts = {};
    FILTERABLE_COLS.forEach((col) => {
      if (data.columns.includes(col)) {
        const vals = Array.from(new Set(rowsList.map((r) => r[col]).filter(Boolean))).sort();
        if (vals.length > 0) opts[col] = vals;
      }
    });
    return opts;
  }, [data.columns, rowsList]);

  const filteredRows = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return rowsList.filter((row) => {
      for (const [col, val] of Object.entries(filters)) {
        if (val && String(row[col] ?? '') !== val) return false;
      }
      if (!term) return true;
      return Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(term));
    });
  }, [rowsList, filters, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeFilterCount = Object.values(filters).filter(Boolean).length + (searchTerm.trim() ? 1 : 0);

  const toggleColumn = (col) => {
    setVisibleCols((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const restoreDefaultCols = () => {
    const defaults = DEFAULT_PREFERRED_COLS.filter((c) => data.columns.includes(c));
    setVisibleCols(defaults.length > 0 ? defaults : data.columns.slice(0, 10));
  };

  const handleExportCsv = () => {
    const cols = data.columns;
    const csvRows = [
      cols.join(','),
      ...filteredRows.map((row) =>
        cols.map((c) => `"${String(row[c] ?? '').replace(/"/g, '""')}"`).join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `retailiq-explorer-${activeDataset?.id || 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!activeDataset) {
    return (
      <EmptyState
        title="No Dataset Selected"
        description="Upload or select a dataset to explore its retail transactions."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <KpiSkeletonGrid count={4} />
        <TableSkeleton rows={8} />
      </div>
    );
  }

  const startIdx = filteredRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, filteredRows.length);

  return (
    <div className="space-y-6">
      {/* 1. Header */}
      <PageHeader
        title="Data Explorer"
        description="Explore, search, and understand your retail transactions in one place."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium px-3 py-1.5 rounded-full bg-[#E6F5F6] text-[#087E8B]">
              {activeDataset.filename} · {displayCurrency}
            </span>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#123044] text-white text-xs font-semibold hover:bg-[#087E8B] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Filtered CSV</span>
            </button>
          </div>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* 2. Dataset Overview KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <KpiCard
          title="Total Records"
          value={(data.total_rows || 0).toLocaleString()}
          subtitle={`Loaded ${rowsList.length.toLocaleString()} preview rows`}
          icon={Rows}
          accent="green"
        />
        <KpiCard
          title="Total Columns"
          value={data.columns.length.toLocaleString()}
          subtitle={`${visibleCols.length} currently visible`}
          icon={LayoutGrid}
          accent="aqua"
        />
        <KpiCard
          title="Unique Customers"
          value={uniqueCustomers.toLocaleString()}
          subtitle="In loaded records"
          icon={Users}
          accent="neutral"
        />
        <KpiCard
          title="Unique Orders"
          value={uniqueOrders.toLocaleString()}
          subtitle="In loaded records"
          icon={ShoppingCart}
          accent="orange"
        />
      </div>

      {/* 3. Search & Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-[#E2EAEE] p-4 space-y-3 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#647985] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search orders, customers, products, cities..."
              aria-label="Search transactions"
              className="w-full bg-[#F7FAFB] border border-[#E2EAEE] rounded-xl py-2 pl-9 pr-8 text-xs text-[#183344] placeholder-[#91A1AA] focus:outline-none focus:border-[#40C4D8]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-2 text-[#647985] hover:text-[#183344] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 relative">
            <span className="text-xs text-[#647985] font-medium">
              {filteredRows.length.toLocaleString()} matching records
            </span>
            <button
              type="button"
              onClick={() => setShowColMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2EAEE] bg-[#F7FAFB] hover:bg-[#E3F4F6] text-xs font-medium text-[#183344] transition-colors cursor-pointer"
            >
              <Columns className="w-3.5 h-3.5 text-[#087E8B]" />
              <span>Manage Columns</span>
            </button>

            {showColMenu && (
              <div className="absolute right-0 top-11 z-40 w-64 bg-white rounded-2xl border border-[#E2EAEE] shadow-lg p-3 space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-[#E2EAEE]">
                  <span className="text-xs font-semibold text-[#183344]">Visible Columns</span>
                  <button
                    type="button"
                    onClick={restoreDefaultCols}
                    className="text-[11px] text-[#087E8B] hover:underline cursor-pointer"
                  >
                    Restore Defaults
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1">
                  {data.columns.map((col) => (
                    <label
                      key={col}
                      className="flex items-center gap-2 text-xs text-[#183344] py-1 px-1.5 rounded hover:bg-[#F2F8FA] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={visibleCols.includes(col)}
                        onChange={() => toggleColumn(col)}
                        className="accent-[#087E8B]"
                      />
                      <span className="truncate">{col}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Filters */}
        {Object.keys(availableFilterOptions).length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2EAEE]">
            <Filter className="w-3.5 h-3.5 text-[#087E8B] shrink-0" />
            {Object.entries(availableFilterOptions).map(([col, vals]) => (
              <select
                key={col}
                value={filters[col] || ''}
                onChange={(e) => {
                  setFilters((prev) => ({ ...prev, [col]: e.target.value }));
                  setPage(1);
                }}
                aria-label={`Filter by ${col}`}
                className="text-xs bg-[#F7FAFB] border border-[#E2EAEE] rounded-lg px-2.5 py-1.5 text-[#183344] focus:outline-none focus:border-[#40C4D8]"
              >
                <option value="">All {col}</option>
                {vals.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            ))}
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilters({});
                  setSearchTerm('');
                  setPage(1);
                }}
                className="text-xs font-medium text-[#087E8B] hover:underline px-2 cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4. Transaction Table */}
      <div className="bg-white rounded-2xl border border-[#E2EAEE] shadow-sm overflow-hidden">
        {paginatedRows.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <Table className="w-10 h-10 text-[#91A1AA] mx-auto" />
            <div className="text-sm font-semibold text-[#183344]">No matching transactions found</div>
            <p className="text-xs text-[#647985]">Try adjusting your search or clearing active filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#183344]">
              <thead className="bg-[#F7FAFB] text-[#647985] uppercase tracking-wider text-[10px] border-b border-[#E2EAEE] sticky top-0">
                <tr>
                  <th className="py-3 px-3 font-semibold w-12">#</th>
                  {visibleCols.map((col) => (
                    <th key={col} className="py-3 px-3 font-semibold whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EAEE]">
                {paginatedRows.map((row, idx) => (
                  <tr
                    key={idx}
                    onClick={() => setSelectedRow(row)}
                    className="hover:bg-[#E3F4F6]/50 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-3 text-[#647985]">{startIdx + idx}</td>
                    {visibleCols.map((col) => {
                      const val = row[col];
                      const isMoney = MONETARY_COLS.has(col.toLowerCase()) && !Number.isNaN(Number(val));
                      return (
                        <td key={col} className="py-2.5 px-3 whitespace-nowrap max-w-[220px] truncate">
                          {isMoney ? (
                            <span className="font-medium text-[#087E8B]">{formatCurrency(val)}</span>
                          ) : (
                            String(val ?? '—')
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-[#E2EAEE] bg-[#F7FAFB] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#647985]">
          <div className="flex items-center gap-3">
            <span>
              Showing <strong className="text-[#183344]">{startIdx}–{endIdx}</strong> of{' '}
              <strong className="text-[#183344]">{filteredRows.length.toLocaleString()}</strong> records
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Rows per page"
              className="bg-white border border-[#E2EAEE] rounded-lg px-2 py-1 text-xs text-[#183344]"
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n} / page
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2EAEE] bg-white text-[#183344] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <span className="px-2 font-medium text-[#183344]">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2EAEE] bg-white text-[#183344] disabled:opacity-40 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 5. Transaction Details Drawer */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-[1px]" onClick={() => setSelectedRow(null)}>
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl border-l border-[#E2EAEE] p-6 overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2EAEE]">
              <div>
                <h2 className="text-base font-bold text-[#123044]">Transaction Details</h2>
                <p className="text-xs text-[#647985]">
                  {selectedRow['Order ID'] ? `Order ${selectedRow['Order ID']}` : 'Record inspection'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                aria-label="Close details"
                className="p-1.5 rounded-lg text-[#647985] hover:bg-[#F2F8FA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {Object.entries(selectedRow).map(([key, val]) => {
                const isMoney = MONETARY_COLS.has(key.toLowerCase()) && !Number.isNaN(Number(val));
                return (
                  <div key={key} className="flex items-start justify-between gap-4 py-2 border-b border-[#E2EAEE]/60 text-xs">
                    <span className="text-[#647985] font-medium shrink-0">{key}</span>
                    <span className={`text-right break-words ${isMoney ? 'font-bold text-[#087E8B]' : 'text-[#183344]'}`}>
                      {isMoney ? formatCurrency(val) : String(val ?? '—')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
