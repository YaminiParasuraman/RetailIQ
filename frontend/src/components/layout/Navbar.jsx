import React from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, FileSpreadsheet, ChevronRight, Calendar } from 'lucide-react';

const routeMeta = {
  '/': { section: 'Workspace', title: 'Dashboard' },
  '/sales': { section: 'Workspace', title: 'Sales Analytics' },
  '/product': { section: 'Workspace', title: 'Product Intelligence' },
  '/customer': { section: 'Workspace', title: 'Customer Intelligence' },
  '/regional': { section: 'Workspace', title: 'Regional Intelligence' },
  '/ai-chat': { section: 'Intelligence', title: 'AI Assistant' },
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
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E8EAE5] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      {/* Left: Mobile menu + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center -ml-2 rounded-xl text-[#202923] hover:bg-[#F7F6F0] active:bg-[#E8EAE5] transition-colors cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5 text-sm min-w-0">
          <span className="hidden sm:inline text-[#7B837D] font-medium">{meta.section}</span>
          <ChevronRight className="hidden sm:inline w-4 h-4 text-[#7B837D]/60 shrink-0" />
          <span className="font-semibold text-[#202923] truncate">{meta.title}</span>
        </div>
      </div>

      {/* Right: Date Range & Dataset Selector */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="hidden md:flex items-center gap-1.5 bg-[#F7F6F0] border border-[#E8EAE5] rounded-xl px-2.5 py-1.5 text-xs">
          <Calendar className="w-3.5 h-3.5 text-[#21845B] shrink-0" />
          <select
            value={dateRange}
            onChange={(e) => onChangeDateRange(e.target.value)}
            aria-label="Select date range"
            className="bg-transparent text-[#202923] font-medium focus:outline-none cursor-pointer"
          >
            <option value="all">All Time</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="ytd">Year to Date</option>
          </select>
        </div>

        <div className="flex items-center gap-2 bg-[#F7F6F0] border border-[#E8EAE5] rounded-xl px-3 py-1.5 text-xs">
          <FileSpreadsheet className="w-4 h-4 text-[#21845B] shrink-0" />
          <select
            value={selectedDatasetId || ''}
            onChange={(e) => {
              if (onSelectDataset && e.target.value) {
                onSelectDataset(Number(e.target.value));
              }
            }}
            aria-label="Select active dataset"
            className="bg-transparent text-[#202923] font-medium focus:outline-none cursor-pointer max-w-[150px] sm:max-w-[220px] truncate"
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
