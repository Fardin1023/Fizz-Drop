import React, { useState } from 'react';
import {
  Store,
  ClipboardList,
  RotateCcw,
  Clock,
  Gift,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import psrLogo from '../../assets/img/psr-logo.jpg';

export type PsrTab = 'outlets' | 'orders' | 'refunds' | 'visits' | 'offers';

interface PsrSidebarNavProps {
  activeTab: PsrTab;
  onTabChange: (tab: PsrTab) => void;
  psrName?: string;
  psrCode?: string;
  subRoute?: string;
  outletsCount?: number;
  ordersCount?: number;
  refundsCount?: number;
  visitsCount?: number;
  offersCount?: number;
  onLogout?: () => void;
}

export const PsrSidebarNav: React.FC<PsrSidebarNavProps> = ({
  activeTab,
  onTabChange,
  psrName = 'Pre-Sales Officer',
  psrCode = 'PSR',
  subRoute = 'Assigned Sub-Route',
  outletsCount = 0,
  ordersCount = 0,
  refundsCount = 0,
  visitsCount = 0,
  offersCount = 0,
  onLogout,
}) => {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);

  const navItems: Array<{
    id: PsrTab;
    label: string;
    count: number;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'outlets', label: 'Sub-Route Outlets', count: outletsCount, icon: Store },
    { id: 'orders', label: 'Field Orders', count: ordersCount, icon: ClipboardList },
    { id: 'refunds', label: 'Refund Requests', count: refundsCount, icon: RotateCcw },
    { id: 'visits', label: 'Route Visit Logs', count: visitsCount, icon: Clock },
    { id: 'offers', label: 'Trade Offers', count: offersCount, icon: Gift },
  ];

  return (
    <>
      {/* Mobile / Small Screen Horizontal Rail */}
      <div className="md:hidden w-full bg-white/95 border-b border-[#c4dde9] px-3 py-2.5 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 min-w-max">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#0F172A] text-white shadow-xs border border-[#0F172A]'
                    : 'bg-[#f7fbff] text-[#334155] hover:bg-[#d6ecff] border border-[#c4dde9]'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${item.id === 'offers' && !isActive ? 'text-amber-500' : ''}`} />
                <span>
                  {item.label} ({item.count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Left Side Navbar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 transition-all duration-300 ${
          isCollapsed ? 'w-20' : 'w-64'
        } py-4 pl-4`}
      >
        <div className="sticky top-20 flex flex-col justify-between rounded-3xl bg-white border border-[#c4dde9] shadow-sm p-3 min-h-[calc(100vh-6.5rem)]">
          <div className="space-y-4">
            {/* Top Collapse Toggle & Identity */}
            <div className="flex items-center justify-between px-1">
              {!isCollapsed && (
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#0284c7]">
                  PSR Navigation
                </span>
              )}
              <button
                type="button"
                onClick={() => setIsCollapsed((prev) => !prev)}
                className="p-1.5 rounded-xl bg-[#f7fbff] hover:bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] transition cursor-pointer ml-auto"
                title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              >
                {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </button>
            </div>

            {!isCollapsed && (
              <div className="p-2.5 rounded-2xl bg-[#f7fbff] border border-[#c4dde9] flex items-center gap-2.5">
                <img
                  src={psrLogo}
                  alt="PSR"
                  className="h-9 w-9 rounded-xl object-cover border border-[#c4dde9] shrink-0 bg-white"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F172A] truncate">{psrName}</p>
                  <p className="text-[10px] font-mono text-[#475569] truncate">
                    {psrCode} • {subRoute}
                  </p>
                </div>
              </div>
            )}

            {/* Navigation Items */}
            <nav className="space-y-1.5" aria-label="PSR Side Navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    title={isCollapsed ? `${item.label} (${item.count})` : undefined}
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                    } py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#0F172A] text-white shadow-xs'
                        : 'bg-transparent text-[#334155] hover:bg-[#d6ecff]/60 hover:text-[#0F172A]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          item.id === 'offers' && !isActive ? 'text-amber-500' : ''
                        }`}
                      />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCollapsed && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#f7fbff] text-[#0F172A] border border-[#c4dde9]'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className={`w-full flex items-center ${
                isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
              } py-2.5 rounded-2xl text-xs font-bold text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition cursor-pointer mt-4`}
              title="Sign Out"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span>Logout</span>}
            </button>
          )}
        </div>
      </aside>
    </>
  );
};

export default PsrSidebarNav;
