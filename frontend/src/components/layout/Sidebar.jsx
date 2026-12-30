import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BarChart3,
  Package,
  Users,
  MapPin,
  Bot,
  TrendingUp,
  FileText,
  Database,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
  Sparkles,
} from 'lucide-react';

const navSections = [
  {
    label: 'Workspace',
    items: [
      { name: 'Dashboard', path: '/', icon: LayoutDashboard },
      { name: 'Sales Analytics', path: '/sales', icon: BarChart3 },
      { name: 'Product Analytics', path: '/product', icon: Package },
      { name: 'Customer Analytics', path: '/customer', icon: Users },
      { name: 'Regional Analytics', path: '/regional', icon: MapPin },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { name: 'AI Insights', path: '/insights', icon: Sparkles },
      { name: 'Sales Forecasting', path: '/forecasting', icon: TrendingUp },
      { name: 'ML Studio', path: '/ml-studio', icon: Sparkles },
      { name: 'Profit Optimizer', path: '/optimizer', icon: TrendingUp },
      { name: 'Reports', path: '/reports', icon: FileText },
    ],
  },
  {
    label: 'Management',
    items: [
      { name: 'Dataset Management', path: '/datasets', icon: Database },
      { name: 'Data Explorer', path: '/explorer', icon: FileText },
      { name: 'Settings', path: '/settings', icon: Settings },
    ],
  },
];

export default function Sidebar({
  collapsed = false,
  onToggleCollapse = () => {},
  mobileOpen = false,
  onCloseMobile = () => {},
}) {
  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen bg-gradient-to-b from-[#123044] to-[#0D2636] text-white flex flex-col transition-all duration-200 shrink-0 border-r border-white/10 ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        } ${
          mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#087E8B] ring-1 ring-[#40C4D8]/40 flex items-center justify-center shrink-0 shadow-sm">
              <Sparkles className="w-5 h-5 text-[#A5EAF0]" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-base font-bold tracking-tight text-white leading-none">
                  RetailIQ
                </div>
                <div className="text-[11px] text-[#A5EAF0]/75 mt-1 truncate">
                  Smarter Retail. Better Decisions.
                </div>
              </div>
            )}
          </div>

          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex w-7 h-7 rounded-lg items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          <button
            onClick={onCloseMobile}
            className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {navSections.map((section) => (
            <div key={section.label}>
              {!collapsed && (
                <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#A5EAF0]/55">
                  {section.label}
                </div>
              )}
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path === '/'}
                      onClick={onCloseMobile}
                      title={collapsed ? item.name : undefined}
                      className={({ isActive }) =>
                        `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                          collapsed ? 'justify-center' : ''
                        } ${
                          isActive
                            ? 'bg-[#087E8B] text-white shadow-sm ring-1 ring-[#40C4D8]/45'
                            : 'text-[#E6F5F6]/80 hover:text-white hover:bg-[#183B4E]'
                        }`
                      }
                    >
                      <Icon className="w-[18px] h-[18px] shrink-0" />
                      {!collapsed && <span className="truncate">{item.name}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Workspace / Profile Footer */}
        <div className="p-3 border-t border-white/10 shrink-0">
          <NavLink
            to="/settings"
            onClick={onCloseMobile}
            title={collapsed ? 'Workspace Settings' : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/10 transition-colors ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <div className="w-8 h-8 rounded-full bg-[#087E8B] ring-1 ring-[#40C4D8]/40 text-white text-xs font-bold flex items-center justify-center shrink-0">
              RQ
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-white truncate">Retail Workspace</div>
                <div className="text-[11px] text-[#A5EAF0]/70 truncate">Analytics & AI</div>
              </div>
            )}
          </NavLink>
        </div>
      </aside>
    </>
  );
}
