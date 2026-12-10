import React, { useState } from 'react';
import {
  Home,
  TrendingUp,
  GraduationCap,
  Users,
  Bell,
  Search,
  Plus,
  Folder,
  LogOut,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Navigation,
  Truck,
  Clock,
  Gift,
  Boxes,
  Building2,
  Store,
  UserCheck,
  Send,
  Receipt,
  X,
  Briefcase,
} from 'lucide-react';
import salesOfficerLogo from '../../assets/img/sales-officer-logo.jpg';

export type SalesOfficerTab =
  | 'overview'
  | 'requests'
  | 'orders-tracking'
  | 'network'
  | 'fleet-tracking'
  | 'profit-ledger'
  | 'distributions'
  | 'outlets'
  | 'supplier-purchases'
  | 'offers'
  | 'psr-team'
  | 'supplier-link';

interface SalesOfficerSidebarNavProps {
  activeTab: string;
  onTabChange: (tab: any) => void;
  officerName?: string;
  officerEmail?: string;
  officerCode?: string;
  assignedArea?: string;
  city?: string;
  unreadCount?: number;
  pendingRequestsCount?: number;
  ordersCount?: number;
  demandsCount?: number;
  offersCount?: number;
  fleetCount?: number;
  outletsCount?: number;
  psrCount?: number;
  vacantRoutesCount?: number;
  onOpenRequestStockModal?: () => void;
  onLogout?: () => void;
}

export const SalesOfficerSidebarNav: React.FC<SalesOfficerSidebarNavProps> = ({
  activeTab,
  onTabChange,
  officerName = 'Farhan Tamzid',
  officerEmail = 'tamzid@fizzdrop.com',
  officerCode = 'SO-DHA-607',
  assignedArea = 'Gulshan & Banani Zone',
  city = 'Dhaka',
  unreadCount = 0,
  pendingRequestsCount = 0,
  ordersCount = 0,
  demandsCount = 0,
  offersCount = 0,
  fleetCount = 0,
  outletsCount = 0,
  psrCount = 0,
  vacantRoutesCount = 0,
  onOpenRequestStockModal,
  onLogout,
}) => {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [isMoreOpen, setIsMoreOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const navItems = [
    {
      id: 'overview',
      label: 'Home',
      sublabel: 'Territory Hub',
      icon: Home,
    },
    {
      id: 'requests',
      label: 'Requests',
      sublabel: `Tell Supplier (${pendingRequestsCount})`,
      icon: Send,
      badge: pendingRequestsCount > 0 ? String(pendingRequestsCount) : undefined,
      badgeHighlight: pendingRequestsCount > 0,
    },
    {
      id: 'orders-tracking',
      label: 'Progress Tracker',
      sublabel: `Track Orders (${ordersCount})`,
      icon: TrendingUp,
      badge: ordersCount > 0 ? String(ordersCount) : undefined,
    },
    {
      id: 'psr-team',
      label: 'PSR Fleet & Routes',
      sublabel: `Team & Vacancies${psrCount > 0 ? ` (${psrCount})` : ''}`,
      icon: UserCheck,
      badge: vacantRoutesCount > 0 ? `${vacantRoutesCount} Vacant` : undefined,
      badgeHighlight: vacantRoutesCount > 0 ? true : false,
    },

    {
      id: 'fleet-tracking',
      label: 'Fleet Tracking',
      sublabel: `Live Fleet Map (${fleetCount})`,
      icon: Navigation,
    },
    {
      id: 'supplier-purchases',
      label: 'Supplier Purchases',
      sublabel: 'Bought from Suppliers',
      icon: Receipt,
    },
    {
      id: 'distributions',
      label: 'Distributions',
      sublabel: 'Outlet Restock',
      icon: Truck,
    },
    {
      id: 'offers',
      label: 'Trade Schemes',
      sublabel: `Bonus Offers (${offersCount})`,
      icon: Gift,
      badge: offersCount > 0 ? (offersCount < 10 ? `0${offersCount}` : String(offersCount)) : undefined,
      badgeHighlight: true,
    },
  ];

  // Quick folders list matching "My Courses" in the mockup
  const folderItems = [
    {
      id: 'area-nexus',
      label: `Project ${city || 'Dhaka'}`,
      sublabel: assignedArea || 'Territory Coverage',
      onClick: () => onTabChange('overview'),
    },
    {
      id: 'buffer-hub',
      label: 'Team hub',
      sublabel: 'Buffer Stock Ledger',
      onClick: () => onTabChange('overview'),
    },
    {
      id: 'fleet-taskforce',
      label: 'Taskforce',
      sublabel: 'Delivery Fleet Telemetry',
      onClick: () => onTabChange('fleet-tracking'),
    },
    {
      id: 'perf-forge',
      label: 'Idea forge',
      sublabel: 'Performance & Progress',
      onClick: () => onTabChange('orders-tracking'),
    },
  ];

  const filteredNavItems = navItems.filter(
    (item) =>
      item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.sublabel.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const primaryMobileTabs: Array<{ id: string; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'overview', label: 'Home', icon: Home },
    { id: 'requests', label: 'Requests', icon: Send },
    { id: 'fleet-tracking', label: 'Fleet Tracker', icon: Navigation },
    { id: 'network', label: 'Suppliers', icon: Briefcase },
  ];

  const primaryIds = new Set(primaryMobileTabs.map((t) => t.id));
  const moreMobileItems = [
    ...navItems.filter((item) => !primaryIds.has(item.id)),
  ];

  return (
    <>
      {/* Mobile Fixed Bottom Navigation Bar (< md) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#D7DEE8] shadow-lg px-2 py-1.5"
        aria-label="Sales Officer Mobile Navigation"
      >
        <div className="grid grid-cols-5 gap-1">
          {primaryMobileTabs.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  onTabChange(item.id);
                }}
                className={`flex flex-col items-center justify-center py-1 px-1 rounded-xl transition cursor-pointer ${
                  isActive ? 'text-[#0284c7] font-bold bg-[#EEF5FF]' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="text-[10px] leading-tight truncate max-w-full">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setIsMoreOpen((prev) => !prev)}
            className={`flex flex-col items-center justify-center py-1 px-1 rounded-xl transition cursor-pointer ${
              isMoreOpen || (!primaryIds.has(activeTab) && activeTab !== 'supplier-link')
                ? 'text-[#0284c7] font-bold bg-[#EEF5FF]'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <MoreHorizontal className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] leading-tight">More</span>
          </button>
        </div>

        {isMoreOpen && (
          <div className="absolute bottom-full left-2 right-2 mb-2 rounded-2xl bg-white border border-[#D7DEE8] shadow-2xl p-3 space-y-2 max-h-[65vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-[#E6EBF1]">
              <span className="text-xs font-bold text-[#0F172A]">More Sales Officer Sections</span>
              <button
                type="button"
                onClick={() => setIsMoreOpen(false)}
                className="p-1 rounded-lg text-[#475569] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {moreMobileItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setIsMoreOpen(false);
                      onTabChange(item.id);
                    }}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer text-left ${
                      isActive
                        ? 'bg-[#0F172A] border-[#0F172A] text-white font-bold'
                        : 'bg-[#F8FAFC] border-[#D7DEE8] text-[#334155] hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            )}
          </div>
        )}
      </nav>

      <aside
        className={`hidden md:block shrink-0 select-none transition-all duration-300 ease-in-out ${
          isCollapsed ? 'w-16 sm:w-[72px]' : 'w-64 sm:w-72'
        }`}
        aria-label="Sales Officer Primary Navigation"
      >
      <div className="bg-white/95 backdrop-blur-xl rounded-[32px] p-3 sm:p-4 border border-[#D7DEE8] shadow-lg shadow-slate-200/50 sticky top-[68px] flex flex-col justify-between min-h-[640px] transition-all">
        {/* ================= TOP SECTION ================= */}
        <div>
          {/* Top User Profile Card & Toggle (Daniel Bright Style) */}
          {!isCollapsed ? (
            <div className="pb-3 border-b border-[#E6EBF1] mb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  {/* Avatar with lime-green outline ring */}
                  <div className="relative shrink-0">
                    <img
                      src={salesOfficerLogo}
                      alt={officerName}
                      className="w-10 h-10 rounded-full object-cover border-2 border-[#4ADE80] ring-2 ring-[#86EFAC]/40 shadow-xs"
                    />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-white" />
                  </div>
                  <div className="min-w-0 flex flex-col">
                    <span className="text-sm font-bold text-[#0F172A] truncate leading-tight">
                      {officerName}
                    </span>
                    <span className="text-xs text-[#64748B] truncate leading-tight mt-0.5">
                      {officerEmail}
                    </span>
                  </div>
                </div>

                {/* More Options / Collapse Toggle Button */}
                <button
                  type="button"
                  onClick={() => setIsCollapsed(true)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-[#F4F6F8] transition-colors cursor-pointer shrink-0"
                  title="Collapse navigation"
                >
                  <MoreHorizontal className="w-5 h-5 text-slate-500" />
                </button>
              </div>

              {/* Search Bar Input (Daniel Bright Style) */}
              <div className="mt-3.5 relative">
                <div className="flex items-center gap-2 px-3 py-2 rounded-2xl border border-[#D7DEE8] bg-[#F8FAFC] focus-within:bg-white focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search"
                    className="w-full bg-transparent text-xs text-[#0F172A] placeholder-slate-400 border-none outline-none focus:outline-none focus:ring-0 font-medium"
                    style={{ border: 'none', outline: 'none', boxShadow: 'none' }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-slate-400 hover:text-slate-600 text-[10px] p-0.5"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Collapsed Pill Top Avatar & Expand Trigger */
            <div className="flex flex-col items-center pb-3 border-b border-[#E6EBF1] mb-3">
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                className="relative group cursor-pointer transition-transform hover:scale-105"
                title={`${officerName} (Click to expand)`}
              >
                <img
                  src={salesOfficerLogo}
                  alt={officerName}
                  className="w-10 h-10 rounded-full object-cover border-2 border-[#4ADE80] ring-2 ring-[#86EFAC]/40 shadow-xs"
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-white" />
              </button>
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                className="mt-2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-[#F4F6F8] transition-colors"
                title="Expand navigation"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ================= PRIMARY NAVIGATION ITEMS ================= */}
          <nav className="space-y-1">
            {filteredNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeTab === item.id ||
                (item.id === 'network' && activeTab === 'supplier-link');

              if (isCollapsed) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    className={`w-full py-2.5 flex items-center justify-center rounded-2xl transition-all cursor-pointer relative group ${
                      isActive
                        ? 'bg-[#E6EBF1] text-[#0F172A] font-bold shadow-2xs'
                        : 'text-slate-600 hover:bg-[#F4F6F8] hover:text-[#0F172A]'
                    }`}
                    title={`${item.label} (${item.sublabel})`}
                  >
                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#0F172A]' : 'text-slate-600'}`} />
                    {item.badge && (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                    )}
                  </button>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  style={
                    isActive
                      ? { backgroundColor: '#E6EBF1', color: '#0F172A' }
                      : { color: '#334155' }
                  }
                  className={`w-full px-3 py-2 rounded-2xl flex items-center justify-between text-xs font-semibold transition-all cursor-pointer group ${
                    isActive
                      ? 'bg-[#E6EBF1] text-[#0F172A] font-bold shadow-2xs'
                      : 'text-slate-700 hover:bg-[#F4F6F8] hover:text-[#0F172A]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className="w-4 h-4 shrink-0 transition-colors"
                      style={{ color: isActive ? '#0F172A' : '#64748B' }}
                    />
                    <span
                      className="truncate font-semibold"
                      style={{ color: isActive ? '#0F172A' : '#334155' }}
                    >
                      {item.label}
                    </span>
                  </div>

                  {item.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        item.badgeHighlight
                          ? 'bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0]'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Notification Tab Item (matching Notifications 02 pill badge in mockup) */}
            {isCollapsed ? (
              <button
                type="button"
                onClick={() => onTabChange('demands')}
                className="w-full py-2.5 flex items-center justify-center rounded-2xl text-slate-600 hover:bg-[#F4F6F8] hover:text-[#0F172A] transition-all cursor-pointer relative"
                title={`Notifications (${unreadCount})`}
              >
                <Bell className="w-5 h-5 text-slate-600" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>
            ) : (
              <div className="w-full px-3 py-2 rounded-2xl flex items-center justify-between text-xs font-semibold text-slate-600 hover:bg-[#F4F6F8] hover:text-[#0F172A] transition-all">
                <div className="flex items-center gap-3">
                  <Bell className="w-4 h-4 text-slate-500" />
                  <span>Notifications</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0]">
                  {unreadCount < 10 ? `0${unreadCount}` : unreadCount}
                </span>
              </div>
            )}
          </nav>

        </div>

        {/* ================= BOTTOM LOGOUT SECTION ================= */}
        <div className="pt-3 border-t border-[#E6EBF1] mt-3">
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className={`w-full flex items-center gap-2.5 rounded-2xl text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer ${
                isCollapsed ? 'justify-center py-2.5' : 'px-3 py-2'
              }`}
              title="Sign Out"
            >
              <LogOut className="w-4 h-4 text-slate-400 hover:text-rose-600" />
              {!isCollapsed && <span>Logout</span>}
            </button>
          )}
        </div>
      </div>
    </aside>
    </>
  );
};
