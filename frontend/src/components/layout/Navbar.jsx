import React from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, FileSpreadsheet, ChevronRight, Calendar } from 'lucide-react';
import CurrencySelector from '../common/CurrencySelector';

const routeMeta = {
  '/': { section: 'Workspace', title: 'Dashboard' },
  '/sales': { section: 'Workspace', title: 'Sales Analytics' },
  '/product': { section: 'Workspace', title: 'Product Intelligence' },
  '/customer': { section: 'Workspace', title: 'Customer Intelligence' },
  '/regional': { section: 'Workspace', title: 'Regional Intelligence' },
  '/ai-chat': { section: 'Intelligence', title: 'AI Assistant' },
  '/insights': { section: 'Intelligence', title: 'AI Insights' },
  '/forecasting': { section: 'Intelligence', title: 'Sales Forecasting' },
  '/ml-studio': { section: 'Intelligence', title: 'ML Studio' },
  '/optimizer': { section: 'Intelligence', title: 'Profit Optimizer' },
  '/reports': { section: 'Intelligence', title: 'Business Reports' },
  '/datasets': { section: 'Management', title: 'Dataset Management' },
  '/explorer': { section: 'Management', title: 'Data Explorer' },
  '/settings': { section: 'Management', title: 'Settings' },
};

export default function Navbar({
  datasets = [],
  selectedDatasetId = null,
  onSelectDataset = () => {},
  dateRange = 'all',
  onChangeDateRange = () => {},
  onOpenMobileMenu = () => {},
}) {
  const location = useLocation();
  const safeDatasets = Array.isArray(datasets) ? datasets : [];
  const meta = routeMeta[location.pathname] || { section: 'RetailIQ', title: 'Analytics' };

  return (
    <header className="sticky top-0 z-30 min-h-16 bg-white/95 backdrop-blur-sm border-b border-[#E2EAEE] px-3 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
      {/* Left: Mobile menu + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center -ml-2 rounded-xl text-[#183344] hover:bg-[#E3F4F6] active:bg-[#E6F5F6] transition-colors cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5 text-sm min-w-0">
          <span className="hidden sm:inline text-[#647985] font-medium">{meta.section}</span>
          <ChevronRight className="hidden sm:inline w-4 h-4 text-[#91A1AA] shrink-0" />
          <span className="font-semibold text-[#183344] truncate">{meta.title}</span>
        </div>
      </div>

      {/* Right: Date Range & Dataset Selector */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-1.5 bg-[#F7FAFB] border border-[#E2EAEE] hover:border-[#40C4D8]/60 rounded-xl px-2 sm:px-2.5 py-1.5 text-xs transition-colors">
          <Calendar className="w-3.5 h-3.5 text-[#087E8B] shrink-0" />
          <select
            value={dateRange}
            onChange={(e) => onChangeDateRange(e.target.value)}
            aria-label="Select date range"
            className="bg-transparent text-[#183344] font-medium focus:outline-none cursor-pointer max-w-[85px] sm:max-w-none"
          >
            <option value="all">All Time</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="ytd">Year to Date</option>
          </select>
        </div>

        <CurrencySelector />

        <div className="flex items-center gap-2 bg-[#F7FAFB] border border-[#E2EAEE] hover:border-[#40C4D8]/60 rounded-xl px-3 py-1.5 text-xs transition-colors">
          <FileSpreadsheet className="w-4 h-4 text-[#087E8B] shrink-0" />
          <select
            value={selectedDatasetId || ''}
            onChange={(e) => {
              if (onSelectDataset && e.target.value) {
                onSelectDataset(Number(e.target.value));
              }
            }}
            aria-label="Select active dataset"
            className="bg-transparent text-[#183344] font-medium focus:outline-none cursor-pointer max-w-[110px] sm:max-w-[200px] truncate"
          >
            {safeDatasets.length === 0 ? (
              <option value="" disabled>
                No datasets uploaded
              </option>
            ) : (
              safeDatasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.filename} ({d.row_count} rows)
                </option>
              ))
            )}
          </select>
        </div>
      </div>
    </header>
  );
}
