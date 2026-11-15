import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  Upload,
  BarChart2,
  Package,
  Users,
  MapPin,
  TrendingUp,
  Bot,
  FileText,
  Settings,
} from 'lucide-react';

const navItems = [
  { name: 'Dashboard', path: '/', icon: Home },
  { name: 'Upload Dataset', path: '/datasets', icon: Upload },
  { name: 'Sales Analytics', path: '/sales', icon: BarChart2 },
  { name: 'Product Analytics', path: '/product', icon: Package },
  { name: 'Customer Analytics', path: '/customer', icon: Users },
  { name: 'Regional Analytics', path: '/regional', icon: MapPin },
  { name: 'Profit Optimizer', path: '/optimizer', icon: TrendingUp },
  { name: 'AI Assistant', path: '/ai-chat', icon: Bot },
  { name: 'Reports', path: '/reports', icon: FileText },
  { name: 'Settings', path: '/settings', icon: Settings },
];

export default function Sidebar() {
  return (
    <aside className="w-64 bg-navy-900 text-slate-100 flex flex-col h-screen p-4">
      <nav className="flex-1 space-y-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                  isActive
                    ? 'bg-charcoal-500 text-accentBlue-500'
                    : 'hover:bg-charcoal-500 hover:text-accentBlue-400'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}

