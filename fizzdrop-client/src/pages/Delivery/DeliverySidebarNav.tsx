import React, { useState } from 'react';
import {
  LayoutDashboard,
  History,
  Truck,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  X,
} from 'lucide-react';

export type DeliverySection = 'dashboard' | 'previous-orders' | 'crew';

interface DeliverySidebarNavProps {
  activeSection: DeliverySection;
  onSectionChange: (section: DeliverySection) => void;
  teamName?: string;
  driverName?: string;
  vehicleRegNo?: string;
  counts: {
    currentOrders: number;
    previousOrders: number;
  };
  onLogout: () => void;
}

export const DeliverySidebarNav: React.FC<DeliverySidebarNavProps> = ({
  activeSection,
  onSectionChange,
  teamName = 'Delivery Fleet',
  driverName = 'Lead Driver',
  vehicleRegNo = 'FLEET',
  counts,
  onLogout,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  const navItems: Array<{
    id: DeliverySection;
    label: string;
    subtitle: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      subtitle: 'Current Orders & Stops',
      icon: LayoutDashboard,
      badge: counts.currentOrders,
    },
    {
      id: 'previous-orders',
      label: 'Previous Orders',
      subtitle: 'Completed Deliveries',
      icon: History,
      badge: counts.previousOrders,
    },
    {
      id: 'crew',
      label: 'Vehicle & Crew',
      subtitle: 'Truck & Driver Info',
      icon: Truck,
    },
  ];

  const activeItemLabel = navItems.find((i) => i.id === activeSection)?.label || 'Dashboard';

  const handleSelectSection = (section: DeliverySection) => {
    onSectionChange(section);
    setIsMobileDrawerOpen(false);
  };

  const renderSidebarBody = (mobileMode: boolean) => (
    <>
      {/* Top Window Dots + Collapse / Close Button */}
      <div
        className={
          isCollapsed && !mobileMode
            ? 'px-2 pt-3.5 pb-2 flex flex-col items-center gap-2'
            : 'px-4 pt-4 pb-2 flex items-center justify-between'
        }
      >
        {!isCollapsed || mobileMode ? (
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F]" />
          </div>
        ) : (
          <div className="flex items-center justify-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#FF5F56]" />
            <span className="w-2 h-2 rounded-full bg-[#FFBD2E]" />
            <span className="w-2 h-2 rounded-full bg-[#27C93F]" />
          </div>
        )}

        {mobileMode ? (
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(false)}
            className="p-1.5 rounded-lg hover:bg-[#d8edf1] text-[#0F172A] cursor-pointer"
            title="Close Menu"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="p-1 rounded-lg hover:bg-[#d8edf1] text-[#164E63] cursor-pointer transition-colors"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Team & Vehicle Identity */}
      <div className={`px-3 pb-3 border-b border-[#A4CCD9]/70 ${isCollapsed && !mobileMode ? 'flex justify-center' : ''}`}>
        <div className={`flex items-center gap-2.5 ${isCollapsed && !mobileMode ? 'justify-center' : ''}`}>
          <div className="w-10 h-10 rounded-2xl bg-[#0F172A] text-[#EBFFD8] flex items-center justify-center shrink-0 shadow-xs">
            <Truck className="w-5 h-5" />
          </div>
          {(!isCollapsed || mobileMode) && (
            <div className="min-w-0">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#164E63] truncate">
                {vehicleRegNo}
              </div>
              <div className="text-xs font-black text-[#0F172A] truncate">{teamName}</div>
              <div className="text-[10px] text-[#475569] truncate">{driverName}</div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Items (3 Sections) */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1.5">
        {(!isCollapsed || mobileMode) && (
          <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#164E63]/80">
            Delivery Navigation
          </div>
        )}

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectSection(item.id)}
              title={isCollapsed && !mobileMode ? item.label : undefined}
              className={`w-full flex items-center ${
                isCollapsed && !mobileMode ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
              } rounded-2xl text-left transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#0F172A] text-white shadow-sm'
                  : 'text-[#0F172A] hover:bg-[#d8edf1]/80'
              }`}
            >
              <div className={`flex items-center gap-2.5 min-w-0 ${isCollapsed && !mobileMode ? 'justify-center' : ''}`}>
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#EBFFD8]' : 'text-[#164E63]'}`} />
                {(!isCollapsed || mobileMode) && (
                  <div className="min-w-0">
                    <div className="text-xs font-bold leading-tight truncate">{item.label}</div>
                    <div className={`text-[10px] truncate ${isActive ? 'text-[#C4E1E6]' : 'text-[#475569]'}`}>
                      {item.subtitle}
                    </div>
                  </div>
                )}
              </div>

              {(!isCollapsed || mobileMode) && item.badge !== undefined && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                    isActive
                      ? 'bg-[#EBFFD8] text-[#14532D]'
                      : 'bg-[#d8edf1] text-[#164E63] border border-[#A4CCD9]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Logout */}
      <div className="p-2.5 border-t border-[#A4CCD9]/70">
        <button
          type="button"
          onClick={onLogout}
          title={isCollapsed && !mobileMode ? 'Logout' : undefined}
          className={`w-full flex items-center ${
            isCollapsed && !mobileMode ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2.5'
          } rounded-2xl text-xs font-bold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!isCollapsed || mobileMode) && <span>Logout</span>}
        </button>
      </div>
    </>
  );

  return (
    <aside
      className={`hidden md:flex flex-col shrink-0 bg-white border border-[#A4CCD9] rounded-3xl shadow-xs sticky top-20 self-start transition-all duration-200 ${
        isCollapsed ? 'w-[74px]' : 'w-64'
      }`}
      style={{ maxHeight: 'calc(100vh - 6rem)' }}
    >
      {renderSidebarBody(false)}
    </aside>
  );
};
