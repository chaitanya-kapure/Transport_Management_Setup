import React from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Home,
  LayoutDashboard,
  FilePlus2,
  List,
  Users,
  Truck,
  Wallet,
  BarChart3,
  DatabaseBackup,
  Settings as SettingsIcon,
} from 'lucide-react';

const nav = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/bookings/new', label: 'New Booking', icon: FilePlus2 },
  { to: '/bookings', label: 'All Bookings', icon: List },
  { to: '/parties', label: 'Parties / Customers', icon: Users },
  { to: '/fleet', label: 'Trucks & Drivers', icon: Truck },
  { to: '/payments', label: 'Payments', icon: Wallet },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/backup', label: 'Backup & Restore', icon: DatabaseBackup },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

export default function Layout() {
  const location = useLocation();
  React.useEffect(() => {
    document.title = 'Transport Management';
  }, [location]);

  return (
    <div className="flex h-full">
      <aside className="no-print flex w-60 shrink-0 flex-col bg-slate-900 text-slate-300">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-800">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-green-600 text-white">
            <Truck size={20} />
          </div>
          <div>
            <p className="text-sm font-semibold text-white leading-tight">Transport</p>
            <p className="text-xs text-slate-400 leading-tight">Management System</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-green-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <item.icon size={17} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-800 px-5 py-3 text-xs text-slate-500">
          Offline · Local database
        </div>
      </aside>

      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="mx-auto max-w-[1400px] px-8 py-7">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
