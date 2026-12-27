import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, BarChart3, Bot, Database } from 'lucide-react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

export default function Layout({
  children,
  datasets = [],
  selectedDatasetId = null,
  onSelectDataset = () => {},
  dateRange = 'all',
  onChangeDateRange = () => {},
}) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
      const onKeyDown = (e) => {
        if (e.key === 'Escape') setMobileOpen(false);
      };
      window.addEventListener('keydown', onKeyDown);
      return () => {
        document.body.style.overflow = '';
        window.removeEventListener('keydown', onKeyDown);
      };
    } else {
      document.body.style.overflow = '';
    }
  }, [mobileOpen]);

  return (
    <div className="flex min-h-screen bg-[#F4F7F3] text-[#17231A] font-sans selection:bg-[#65D46E] selection:text-[#102A1A]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex flex-col flex-1 min-w-0">
        <Navbar
          datasets={datasets}
          selectedDatasetId={selectedDatasetId}
          onSelectDataset={onSelectDataset}
          dateRange={dateRange}
          onChangeDateRange={onChangeDateRange}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-6">
          {children}
        </main>
      </div>

      {/* Mobile Floating Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-4 left-4 right-4 z-40 bg-[#173A22]/95 backdrop-blur-md text-white rounded-full shadow-lg border border-white/10 px-2 py-1.5 flex items-center justify-around"
      >
        {[
          { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
          { to: '/sales', label: 'Analytics', icon: BarChart3 },
          { to: '/ai-chat', label: 'AI Analyst', icon: Bot },
          { to: '/datasets', label: 'Datasets', icon: Database },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-full text-[10px] font-medium transition-colors min-w-[60px] ${
                  isActive
                    ? 'bg-[#65D46E] text-[#102A1A] font-semibold'
                    : 'text-white/75 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
