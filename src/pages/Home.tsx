import React from 'react';
import { useNavigate } from 'react-router-dom';
import { DatabaseBackup, FilePlus2, LayoutDashboard, Search, Settings as SettingsIcon } from 'lucide-react';

/**
 * Home screen.
 *
 * The two PRIMARY actions of the whole application:
 *   GENERATE NEW TICKET → /bookings/new
 *   SEARCH TICKETS      → /bookings
 *
 * Everything else (settings, backup, dashboard) is demoted to a small
 * secondary navigation strip so the day-to-day workflow stays two clicks deep.
 */
export default function Home() {
  const navigate = useNavigate();

  const primary =
    'group flex min-h-[220px] flex-1 flex-col items-center justify-center gap-4 rounded-2xl border-2 bg-white px-8 py-10 text-center shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-4';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 p-8">
      <div className="flex flex-1 flex-col justify-center">
        <div className="mx-auto w-full max-w-3xl">
          <div className="mb-8 text-center">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Transport Management</h1>
            <p className="mt-2 text-sm text-slate-500">What would you like to do?</p>
          </div>

          {/* ---------- exactly two primary actions ---------- */}
          <div className="flex flex-col gap-5 sm:flex-row">
            <button
              type="button"
              onClick={() => navigate('/bookings/new')}
              className={`${primary} border-green-200 hover:border-green-500 focus:ring-green-100`}
              data-testid="home-new-ticket"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-700 transition-colors group-hover:bg-green-600 group-hover:text-white">
                <FilePlus2 size={32} />
              </span>
              <span className="text-lg font-bold tracking-wide text-slate-800">GENERATE NEW TICKET</span>
              <span className="text-xs text-slate-500">Fill the ticket details and print</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/bookings')}
              className={`${primary} border-blue-200 hover:border-blue-500 focus:ring-blue-100`}
              data-testid="home-search-tickets"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 text-blue-700 transition-colors group-hover:bg-blue-600 group-hover:text-white">
                <Search size={32} />
              </span>
              <span className="text-lg font-bold tracking-wide text-slate-800">SEARCH TICKETS</span>
              <span className="text-xs text-slate-500">Find, reprint or edit old tickets</span>
            </button>
          </div>

          {/* ---------- small secondary nav area ---------- */}
          <div className="mt-10 flex items-center justify-center gap-2 text-sm">
            {[
              { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { to: '/settings', label: 'Settings', icon: SettingsIcon },
              { to: '/backup', label: 'Backup', icon: DatabaseBackup },
            ].map(({ to, label, icon: Icon }) => (
              <button
                key={to}
                type="button"
                onClick={() => navigate(to)}
                className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
