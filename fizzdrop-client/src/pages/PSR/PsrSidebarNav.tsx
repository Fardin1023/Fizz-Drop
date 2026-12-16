import React, { useState } from 'react';
import {
  Store,
  ClipboardList,
  RotateCcw,
  Clock,
  Gift,
  History,
  MapPin,
  LogOut,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutGrid,
  ChevronRight,
  Menu,
  X,
} from 'lucide-react';

export type PsrTab = 'outlets' | 'orders' | 'order-history' | 'subroute-history' | 'refunds' | 'visits' | 'offers';

interface PsrSidebarNavProps {
  activeTab: PsrTab;
  onTabChange: (tab: PsrTab) => void;
  psrName?: string;
  psrCode?: string;
  subRoute?: string;
  outletsCount?: number;
  ordersCount?: number;
  orderHistoryCount?: number;
  subroutesCount?: number;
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
  orderHistoryCount = 0,
  subroutesCount = 0,
  refundsCount = 0,
  visitsCount = 0,
  offersCount = 0,
  onLogout,
}) => {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const navItems: Array<{
    id: PsrTab;
    label: string;
    count: number;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'outlets', label: 'Sub-Route Outlets', count: outletsCount, icon: Store },
    { id: 'orders', label: 'Field Orders', count: ordersCount, icon: ClipboardList },
    { id: 'order-history', label: 'Order History', count: orderHistoryCount, icon: History },
    { id: 'subroute-history', label: 'Subroute History', count: subroutesCount, icon: MapPin },
    { id: 'refunds', label: 'Refund Requests', count: refundsCount, icon: RotateCcw },
    { id: 'visits', label: 'Route Visit Logs', count: visitsCount, icon: Clock },
    { id: 'offers', label: 'Free Stock Offers', count: offersCount, icon: Gift },
  ];

  const filteredItems = navItems.filter((item) =>
    item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const initials = (psrName || 'PS')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'PS';

  const activeItem = navItems.find((i) => i.id === activeTab) || navItems[0];

  const handleSelect = (id: PsrTab) => {
    onTabChange(id);
    setIsMobileOpen(false);
  };

  return (
    <>
      {/* Mobile / Small Screen In-Flow Sidebar Card (No Overlap, No Congestion) */}
      <div className="md:hidden w-full px-4 pt-4">
        <div className="rounded-3xl bg-[#f7fbff]/95 backdrop-blur-md border border-[#c4dde9] shadow-sm p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#d6ecff] border border-[#c4dde9] text-[#0F172A] flex items-center justify-center shrink-0">
                <LayoutGrid className="w-4 h-4 text-[#0284c7]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0F172A] truncate">PSR workspace</p>
                <p className="text-[11px] text-[#475569] truncate">
                  {activeItem.label} ({activeItem.count})
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsMobileOpen((prev) => !prev)}
              aria-expanded={isMobileOpen}
              aria-label="Toggle PSR navigation menu"
              className="p-2 rounded-xl bg-white border border-[#c4dde9] text-[#0F172A] hover:bg-[#d6ecff]/60 transition cursor-pointer shrink-0"
            >
              {isMobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {isMobileOpen && (
            <div className="pt-2 border-t border-[#c4dde9]/80 space-y-3">
              {/* Find a page search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find a page"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/90 border border-[#c4dde9] text-xs text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/25"
                />
              </div>

              <div className="space-y-1">
                <p className="px-2 text-[11px] font-medium text-[#64748B]">Workspace</p>
                {filteredItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition cursor-pointer ${
                        isActive
                          ? 'bg-[#d6ecff]/85 text-[#0F172A] font-semibold border border-[#c4dde9]'
                          : 'text-[#334155] hover:bg-[#d6ecff]/40 font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 text-[#475569] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono text-[#475569]">{item.count}</span>
                        {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#0284c7]" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {onLogout && (
                <div className="pt-2 border-t border-[#c4dde9]/70 space-y-1">
                  <p className="px-2 text-[11px] font-medium text-[#64748B]">More</p>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Logout</span>
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-[#c4dde9]/70 flex items-center justify-between px-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#d6ecff] border border-[#c4dde9] text-[#0F172A] text-xs font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A] truncate">{psrName}</p>
                    <p className="text-[10px] text-[#64748B] truncate">
                      {psrCode} • {subRoute}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Desktop Left Side Navbar (Reference Design in PSR Theme) */}
      <aside
        className={`hidden md:flex flex-col shrink-0 transition-all duration-300 ${
          isCollapsed ? 'w-20' : 'w-64'
        } py-4 pl-4`}
      >
        <div className="sticky top-20 flex flex-col justify-between rounded-3xl bg-[#f7fbff]/90 backdrop-blur-md border border-[#c4dde9] shadow-sm p-3.5 min-h-[calc(100vh-6.5rem)]">
          <div className="space-y-4">
            {/* Top Workspace Header & Collapse Toggle */}
            <div className="flex items-center justify-between gap-2 px-1">
              {!isCollapsed && (
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#d6ecff] border border-[#c4dde9] text-[#0F172A] flex items-center justify-center shrink-0">
                    <LayoutGrid className="w-4 h-4 text-[#0284c7]" />
                  </div>
                  <span className="text-sm font-bold text-[#0F172A] truncate">PSR workspace</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setIsCollapsed((prev) => !prev)}
                className="p-1.5 rounded-xl text-[#475569] hover:text-[#0F172A] hover:bg-[#d6ecff]/60 transition cursor-pointer ml-auto"
                title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
                aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Find a page search input */}
            {!isCollapsed && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find a page"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/85 border border-[#c4dde9] text-xs text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/25"
                />
              </div>
            )}

            {/* Workspace Section */}
            <div className="space-y-1">
              {!isCollapsed && (
                <p className="px-2.5 pb-1 text-[11px] font-medium text-[#64748B]">Workspace</p>
              )}
              <nav className="space-y-1" aria-label="PSR Side Navigation">
                {filteredItems.map((item) => {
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
                      } py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#d6ecff]/85 text-[#0F172A] font-semibold border border-[#c4dde9] shadow-2xs'
                          : 'text-[#334155] hover:bg-[#d6ecff]/45 hover:text-[#0F172A] font-medium border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 text-[#475569] shrink-0" />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!isCollapsed && (
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-mono text-[#475569]">{item.count}</span>
                          {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#0284c7]" />}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* More Section */}
            {onLogout && (
              <div className="space-y-1 pt-2 border-t border-[#c4dde9]/70">
                {!isCollapsed && (
                  <p className="px-2.5 pb-1 text-[11px] font-medium text-[#64748B]">More</p>
                )}
                <button
                  type="button"
                  onClick={onLogout}
                  title="Sign Out"
                  className={`w-full flex items-center ${
                    isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
                  } py-2 rounded-xl text-xs font-medium text-rose-700 hover:bg-rose-50 transition cursor-pointer`}
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  {!isCollapsed && <span>Logout</span>}
                </button>
              </div>
            )}
          </div>

          {/* Bottom User Footer (Reference Design) */}
          <div
            className={`pt-3 mt-4 border-t border-[#c4dde9]/70 flex items-center ${
              isCollapsed ? 'justify-center' : 'justify-between px-1'
            } gap-2`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#d6ecff] border border-[#c4dde9] text-[#0F172A] text-xs font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
              {!isCollapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F172A] truncate">{psrName}</p>
                  <p className="text-[10px] text-[#64748B] truncate">
                    {psrCode} • {subRoute}
                  </p>
                </div>
              )}
            </div>
            {!isCollapsed && <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />}
          </div>
        </div>
      </aside>
    </>
  );
};

export default PsrSidebarNav;
