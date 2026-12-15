import React, { useState } from 'react';
import {
  Store,
  TrendingUp,
  Tag,
  Gift,
  Truck,
  Package,
  ClipboardList,
  History,
  Users,
  Building,
  Receipt,
  Wallet,
  LogOut,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  MoreHorizontal,
  X,
} from 'lucide-react';
import supplierLogo from '../../assets/img/supplier-logo.jpg';

export type SupplierTab =
  | 'outlet-requests'
  | 'stock-sales-dispatch'
  | 'price-board'
  | 'offers'
  | 'delivery-fleet'
  | 'request'
  | 'history'
  | 'superadmin-history'
  | 'outlets'
  | 'merchandise'
  | 'profile'
  | 'transactions';

interface SupplierSidebarNavProps {
  activeTab: SupplierTab;
  onTabChange: (tab: SupplierTab) => void;
  userEmail?: string;
  unreadCount?: number;
  offersBadgeCount?: number;
  walletBalance?: number;
  onOpenWallet?: () => void;
  onLogout?: () => void;
}

export const SupplierSidebarNav: React.FC<SupplierSidebarNavProps> = ({
  activeTab,
  onTabChange,
  userEmail = 'supplier@fizzdrop.com',
  unreadCount = 0,
  offersBadgeCount = 0,
  walletBalance = 0,
  onOpenWallet,
  onLogout,
}) => {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [isMoreOpen, setIsMoreOpen] = useState<boolean>(false);

  // Formatted User Name
  const rawName = userEmail.split('@')[0].replace(/[._-]/g, ' ');
  const displayName =
    rawName.charAt(0).toUpperCase() + rawName.slice(1) || 'Regional Supplier';

  const navItems = [
    {
      id: 'stock-sales-dispatch' as SupplierTab,
      label: 'Sales Insights',
      shortLabel: 'Sales Insights',
      icon: TrendingUp,
    },
    {
      id: 'outlet-requests' as SupplierTab,
      label: 'Dashboard & Demands',
      shortLabel: 'Dashboard',
      icon: Store,
      badge: unreadCount > 0 ? `${unreadCount}` : undefined,
      badgeHighlight: unreadCount > 0,
    },
    {
      id: 'offers' as SupplierTab,
      label: 'Coupons & Trade Schemes',
      shortLabel: 'Coupons',
      icon: Gift,
      badge: offersBadgeCount > 0 ? `${offersBadgeCount}` : 'Bonus',
      badgeHighlight: offersBadgeCount > 0,
    },
    {
      id: 'price-board' as SupplierTab,
      label: 'Price Board',
      shortLabel: 'Price Board',
      icon: Tag,
    },
    {
      id: 'delivery-fleet' as SupplierTab,
      label: 'Vehicle Deliveries',
      shortLabel: 'Deliveries',
      icon: Truck,
    },
    {
      id: 'request' as SupplierTab,
      label: 'Request Stock',
      shortLabel: 'Request Stock',
      icon: Package,
    },
    {
      id: 'history' as SupplierTab,
      label: 'Outlet History',
      shortLabel: 'Outlet History',
      icon: ClipboardList,
    },
    {
      id: 'superadmin-history' as SupplierTab,
      label: 'Supplier History',
      shortLabel: 'Supplier History',
      icon: History,
    },
    {
      id: 'outlets' as SupplierTab,
      label: 'Assigned SO List',
      shortLabel: 'Assigned SO List',
      icon: Users,
    },
    {
      id: 'merchandise' as SupplierTab,
      label: 'Merchandise Products',
      shortLabel: 'Merchandise',
      icon: Sparkles,
    },
    {
      id: 'profile' as SupplierTab,
      label: 'Assigned Territory',
      shortLabel: 'File Manager',
      icon: Building,
    },
    {
      id: 'transactions' as SupplierTab,
      label: 'Commercial Ledger',
      shortLabel: 'Statements',
      icon: Receipt,
    },
  ];

  const primaryMobileTabs: Array<{ id: SupplierTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'outlet-requests', label: 'Dashboard', icon: Store },
    { id: 'stock-sales-dispatch', label: 'Sales Insights', icon: TrendingUp },
    { id: 'delivery-fleet', label: 'Deliveries', icon: Truck },
    { id: 'request', label: 'Request Stock', icon: Package },
  ];

  const primaryIds = new Set(primaryMobileTabs.map((t) => t.id));
  const moreMobileItems = navItems.filter((item) => !primaryIds.has(item.id));

  return (
    <>
    {/* Mobile Fixed Bottom Navigation Bar (< md) */}
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#DEFDEF]/95 backdrop-blur-md border-t border-[#BFC8C5] shadow-lg px-2 py-1.5"
      aria-label="Supplier Mobile Navigation"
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
                isActive ? 'text-[#15221C] font-bold bg-[#C8F1E8]/80' : 'text-[#4A5852] hover:text-[#15221C]'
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
            isMoreOpen || !primaryIds.has(activeTab)
              ? 'text-[#15221C] font-bold bg-[#C8F1E8]/80'
              : 'text-[#4A5852] hover:text-[#15221C]'
          }`}
        >
          <MoreHorizontal className="w-4 h-4 mb-0.5" />
          <span className="text-[10px] leading-tight">More</span>
        </button>
      </div>

      {isMoreOpen && (
        <div className="absolute bottom-full left-2 right-2 mb-2 rounded-2xl bg-[#EEF9FA] border border-[#BFC8C5] shadow-2xl p-3 space-y-1.5 max-h-[65vh] overflow-y-auto">
          <div className="flex items-center justify-between pb-2 border-b border-[#BFC8C5]/70">
            <span className="text-xs font-bold text-[#15221C]">More Supplier Sections</span>
            <button
              type="button"
              onClick={() => setIsMoreOpen(false)}
              className="p-1 rounded-lg text-[#4A5852] hover:bg-[#C8F1E8]"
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
                      ? 'bg-[#FFE8BD] border-[#BFC8C5] text-[#15221C] font-bold'
                      : 'bg-white border-[#BFC8C5]/70 text-[#4A5852] hover:bg-[#C8F1E8]/50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.shortLabel}</span>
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
              className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold mt-1 cursor-pointer"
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
        isCollapsed ? 'w-[76px]' : 'w-44 sm:w-56 md:w-64 lg:w-72'
      }`}
      aria-label="Supplier Primary Navigation"
    >
      <div
        className={`bg-[#DEFDEF]/95 backdrop-blur-xl rounded-2xl sm:rounded-[32px] border border-[#BFC8C5] shadow-xl sticky top-3 sm:top-[58px] flex flex-col justify-between min-h-[480px] sm:min-h-[640px] transition-all overflow-hidden ${
          isCollapsed ? 'p-2.5' : 'p-2 sm:p-4'
        }`}
      >
        {/* ================= TOP SECTION: TRAFFIC LIGHT DOTS & PROFILE CARD ================= */}
        <div>
          {/* macOS Style Window Traffic Light Dots & Collapse Toggle */}
          <div
            className={`flex items-center pb-2 sm:pb-3 px-1 border-b border-[#BFC8C5]/60 mb-2 sm:mb-3 ${
              isCollapsed ? 'flex-col gap-1.5 justify-center' : 'justify-between'
            }`}
          >
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#FF5F56] shadow-2xs" />
              <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#FFBD2E] shadow-2xs" />
              <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#27C93F] shadow-2xs" />
            </div>

            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="p-1 rounded-lg text-[#4A5852] hover:text-[#15221C] hover:bg-[#C8F1E8] transition-colors cursor-pointer spt-nav-toggle shrink-0"
              title={isCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            >
              {isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5 text-[#15221C]" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5 text-[#15221C]" />
              )}
            </button>
          </div>

          {/* User Profile Card (As seen in Jimmy Shergill mockup) */}
          {!isCollapsed ? (
            <div
              onClick={() => onTabChange('profile')}
              className="bg-[#EEF9FA] hover:bg-[#C8F1E8]/70 border border-[#BFC8C5] rounded-2xl p-2.5 flex items-center justify-between gap-2.5 shadow-2xs mb-4 transition-all duration-150 cursor-pointer group"
              title="View Supplier Profile & Territory"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <img
                    src={supplierLogo}
                    alt={displayName}
                    className="w-9 h-9 rounded-full object-cover border border-[#BFC8C5] group-hover:scale-105 transition-transform"
                  />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#27C93F] border border-white" />
                </div>
                <div className="min-w-0 flex flex-col">
                  <span className="text-xs font-bold text-[#15221C] truncate leading-tight">
                    {displayName}
                  </span>
                  <span className="text-[10px] text-[#4A5852] truncate leading-tight font-medium">
                    {userEmail}
                  </span>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-[#4A5852] shrink-0 group-hover:text-[#15221C] transition-colors" />
            </div>
          ) : (
            <div
              onClick={() => onTabChange('profile')}
              className="relative flex items-center justify-center my-1 mb-4 cursor-pointer group"
              title={`${displayName} (${userEmail})`}
            >
              <img
                src={supplierLogo}
                alt={displayName}
                className="w-10 h-10 rounded-full object-cover border-2 border-[#BFC8C5] shadow-xs group-hover:scale-105 transition-transform"
              />
              <span className="absolute bottom-0 right-1 w-2.5 h-2.5 rounded-full bg-[#27C93F] border border-white" />
            </div>
          )}

          {/* ================= MIDDLE SECTION: NAVIGATION LIST ================= */}
          <nav className="flex flex-col gap-1 max-h-[440px] overflow-y-auto pr-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  className={`group relative flex items-center transition-all duration-150 cursor-pointer rounded-xl sm:rounded-2xl spt-nav-item ${
                    isCollapsed
                      ? 'p-2 sm:p-2.5 justify-center'
                      : 'px-2 sm:px-3 py-2 sm:py-2.5 gap-2 sm:gap-3 justify-between'
                  } ${
                    isActive
                      ? 'spt-nav-active'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-transform group-hover:scale-110 ${
                        isActive ? 'text-[#15221C] stroke-[2.2]' : 'text-[#384640] stroke-[1.8]'
                      }`}
                    />
                    {!isCollapsed && (
                      <span className="text-[11px] sm:text-xs font-semibold truncate leading-none">
                        {item.shortLabel}
                      </span>
                    )}
                  </div>

                  {/* Badge Pill (like the '25' badge in mockup) */}
                  {!isCollapsed && item.badge && (
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full uppercase shrink-0 border border-[#BFC8C5] ${
                        item.badgeHighlight
                          ? 'bg-[#FADECF] text-[#7D2828] animate-pulse font-black'
                          : isActive
                          ? 'bg-[#C8F1E8] text-[#15221C]'
                          : 'bg-[#C8F1E8] text-[#15221C]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}

                  {/* Collapsed Badge Dot */}
                  {isCollapsed && item.badgeHighlight && (
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#FF5F56] border border-white" />
                  )}
                </button>
              );
            })}

            {/* Wallet Quick Access Nav Row (As seen in Jimmy Shergill mockup) */}
            {onOpenWallet && (
              <button
                onClick={onOpenWallet}
                title={
                  isCollapsed
                    ? `Wallet Balance: ৳${walletBalance.toLocaleString('en-US')}`
                    : undefined
                }
                className={`group relative flex items-center transition-all duration-150 cursor-pointer rounded-2xl spt-nav-item ${
                  isCollapsed
                    ? 'p-2.5 justify-center'
                    : 'px-3 py-2.5 gap-3 justify-between'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Wallet className="w-4 h-4 shrink-0 text-[#384640] stroke-[1.8] group-hover:scale-110 transition-transform" />
                  {!isCollapsed && (
                    <span className="text-xs font-semibold truncate leading-none">
                      Wallet
                    </span>
                  )}
                </div>

                {!isCollapsed && (
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#FFE8BD] text-[#15221C] border border-[#BFC8C5] shrink-0">
                    ৳{Math.round(walletBalance).toLocaleString('en-US')}
                  </span>
                )}
              </button>
            )}
          </nav>
        </div>

        {/* ================= BOTTOM PINNED SECTION: LOGOUT ================= */}
        <div className="pt-3 border-t border-[#BFC8C5]/60 mt-2">
          {onLogout && (
            <button
              onClick={onLogout}
              title={isCollapsed ? 'Logout of Supplier Portal' : undefined}
              className={`w-full group flex items-center transition-all duration-150 cursor-pointer rounded-2xl spt-nav-logout ${
                isCollapsed
                  ? 'p-2.5 justify-center'
                  : 'px-3 py-2.5 gap-3'
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0 stroke-[1.8] group-hover:scale-110 transition-transform text-[#4A5852] group-hover:text-[#7D2828]" />
              {!isCollapsed && (
                <span className="text-xs font-semibold leading-none truncate">
                  Logout
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </aside>
    </>
  );
};
