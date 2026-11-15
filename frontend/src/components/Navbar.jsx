import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  BarChart3, 
  Database, 
  Sparkles, 
  Table, 
  TrendingUp,
  FileSpreadsheet
} from 'lucide-react';

export default function Navbar({ datasets = [], selectedDatasetId = null, onSelectDataset = () => {} }) {
  const location = useLocation();

  const navLinks = [
    { to: '/', label: 'Dashboard', icon: BarChart3 },
    { to: '/datasets', label: 'Datasets & Upload', icon: Database },
    { to: '/ai-chat', label: 'AI Retail Analyst', icon: Sparkles },
    { to: '/explorer', label: 'Data Explorer', icon: Table },
  ];

  const safeDatasets = Array.isArray(datasets) ? datasets : [];

  return (
    <header className="sticky top-0 z-50 bg-slate-900/90 backdrop-blur-md border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5">
              Retail<span className="text-indigo-400">IQ</span>
              <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                AI Powered
              </span>
            </span>
          </div>
        </div>

        {/* Navigation items */}
        <nav className="hidden md:flex items-center space-x-1">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Dataset Selector */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 bg-slate-800/80 border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs">
            <FileSpreadsheet className="w-4 h-4 text-indigo-400 shrink-0" />
            <select
              value={selectedDatasetId || ''}
              onChange={(e) => {
                if (onSelectDataset) {
                  onSelectDataset(Number(e.target.value));
                }
              }}
              className="bg-transparent text-slate-200 focus:outline-none cursor-pointer max-w-[160px] truncate"
            >
              {safeDatasets.length === 0 ? (
                <option value="" disabled className="bg-slate-900 text-slate-400">
                  No datasets uploaded
                </option>
              ) : (
                safeDatasets.map((d) => (
                  <option key={d.id} value={d.id} className="bg-slate-900 text-slate-200">
                    {d.filename} ({d.row_count} rows)
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

      </div>
    </header>
  );
}

