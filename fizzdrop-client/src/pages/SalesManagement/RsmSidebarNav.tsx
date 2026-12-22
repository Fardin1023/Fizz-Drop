import React, { useState } from 'react';
import {
  Users,
  FileText,
  Navigation,
  Search,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  X,
  Eye,
} from 'lucide-react';

export type RsmTab = 'asms' | 'reports' | 'fleet-map';

interface RsmAsmPreview {
  id: number;
  name: string;
  district_name: string;
}

interface RsmSidebarNavProps {
  activeTab: RsmTab;
  onTabChange: (tab: RsmTab) => void;
  rsmName?: string;
  divisionName?: string;
  counts: {
    asms: number;
    reports: number;
  };
  asmPreviews?: RsmAsmPreview[];
  onLogout: () => void;
}

export const RsmSidebarNav: React.FC<RsmSidebarNavProps> = ({
  activeTab,
  onTabChange,
  rsmName = 'Regional Manager',
  divisionName = 'Division',
  counts,
  asmPreviews = [],
  onLogout,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');

  const navItems: Array<{
    id: RsmTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
    liveDot?: boolean;
  }> = [
    { id: 'asms', label: 'District ASM', icon: Users, badge: counts.asms },
    { id: 'reports', label: 'Reports', icon: FileText, badge: counts.reports },
    { id: 'fleet-map', label: 'Live Delivery Fleet', icon: Navigation, liveDot: true },
  ];

  const filteredItems = navItems.filter(
    (item) => !navSearch.trim() || item.label.toLowerCase().includes(navSearch.trim().toLowerCase())
  );

  const activeItemLabel = navItems.find((i) => i.id === activeTab)?.label || 'District ASMs Tracking';

  const initials = rsmName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'RM';

  const handleSelectTab = (tab: RsmTab) => {
    onTabChange(tab);
    setIsMobileDrawerOpen(false);
  };

  const renderSidebarBody = (mobileMode: boolean) => {
    const compact = isCollapsed && !mobileMode;
    return (
      <div className="flex flex-col h-full relative">
        {/* Top Profile Section + Collapse / Close Button */}
        <div className={`px-4 pt-5 pb-4 flex items-center ${compact ? 'justify-center' : 'justify-between'} gap-2`}>
          <div className={`flex items-center gap-3 min-w-0 ${compact ? 'justify-center' : ''}`}>
            <div className="relative shrink-0">
              <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#163A3C] to-[#36A4AB] text-white font-black text-sm flex items-center justify-center shadow-sm border-2 border-[#DCF1F2]">
                {initials}
              </div>
              <span
                className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white"
                title="Online"
              />
            </div>

            {!compact && (
              <div className="min-w-0">
                <div className="text-sm font-black text-[#112627] truncate">{rsmName}</div>
                <div className="text-[11px] font-semibold text-[#48686A] truncate">
                  {divisionName} RSM
                </div>
              </div>
            )}
          </div>

          {mobileMode ? (
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen(false)}
              className="p-1.5 rounded-full bg-[#DCF1F2] hover:bg-[#CDE2E3] text-[#163A3C] cursor-pointer"
              title="Close Menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsCollapsed((prev) => !prev)}
              className={`w-7 h-7 rounded-full bg-[#36A4AB] hover:bg-[#2A969C] text-white flex items-center justify-center shadow-sm cursor-pointer transition-all ${
                compact ? 'absolute -right-3.5 top-7 z-20' : '-mr-1 shrink-0'
              }`}
              title={compact ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {compact ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Rounded Search Bar */}
        <div className="px-3.5 pb-3">
          {compact ? (
            <button
              type="button"
              onClick={() => setIsCollapsed(false)}
              title="Search Sections"
              className="w-10 h-10 mx-auto rounded-full bg-[#F4FDFE] hover:bg-[#DCF1F2] border border-[#CDE2E3] text-[#48686A] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>
          ) : (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#67888A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                placeholder="Search sections..."
                className="w-full pl-9 pr-3 py-2 rounded-full bg-[#F4FDFE] border border-[#CDE2E3] text-xs text-[#112627] placeholder-[#67888A] focus:outline-none focus:ring-2 focus:ring-[#36A4AB]"
              />
            </div>
          )}
        </div>

        {/* Pill Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-1 space-y-1.5">
          {filteredItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <div key={item.id} className="relative group">
                <button
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  title={compact ? item.label : undefined}
                  className={`w-full flex items-center ${
                    compact ? 'justify-center w-11 h-11 mx-auto px-0' : 'justify-between px-3.5 py-2.5'
                  } rounded-full text-left transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#163A3C] text-white shadow-md'
                      : 'text-[#3B5759] hover:bg-[#DCF1F2] hover:text-[#163A3C]'
                  }`}
                >
                  <div className={`flex items-center gap-2.5 min-w-0 ${compact ? 'justify-center' : ''}`}>
                    <div className="relative shrink-0">
                      <Icon
                        className={`w-4 h-4 ${
                          isActive ? 'text-[#36A4AB]' : 'text-[#48686A]'
                        }`}
                      />
                      {item.liveDot && (
                        <span className="w-2 h-2 rounded-full bg-[#36A4AB] absolute -top-0.5 -right-0.5 animate-ping" />
                      )}
                    </div>
                    {!compact && (
                      <span className="text-xs font-bold truncate">{item.label}</span>
                    )}
                  </div>

                  {!compact && item.badge !== undefined && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#DCF1F2] text-[#163A3C]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {!compact && item.liveDot && (
                    <span className="w-2 h-2 rounded-full bg-[#36A4AB] shrink-0" />
                  )}
                </button>

                {/* Tooltip when collapsed */}
                {compact && (
                  <div className="hidden md:block absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2.5 py-1 rounded-lg bg-[#163A3C] text-white text-[11px] font-bold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-40 shadow-lg">
                    {item.label}
                  </div>
                )}
              </div>
            );
          })}

        </div>

        {/* Bottom Logout */}
        <div className="p-3 border-t border-[#CDE2E3]">
          <button
            type="button"
            onClick={onLogout}
            title={compact ? 'Logout' : undefined}
            className={`w-full flex items-center ${
              compact ? 'justify-center w-10 h-10 mx-auto px-0' : 'justify-center gap-2 px-3.5 py-2'
            } rounded-full bg-[#F4FDFE] hover:bg-rose-50 border border-[#CDE2E3] hover:border-rose-200 text-xs font-bold text-rose-700 transition-colors cursor-pointer`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!compact && <span>Logout</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Mobile Responsive Top Sidebar Bar */}
      <div className="md:hidden w-full bg-white border border-[#CDE2E3] rounded-2xl px-3.5 py-2.5 flex items-center justify-between shadow-2xs">
        <button
          type="button"
          onClick={() => setIsMobileDrawerOpen(true)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#163A3C] text-white text-xs font-bold cursor-pointer"
        >
          <Menu className="w-4 h-4 text-[#36A4AB]" />
          <span>Menu</span>
        </button>

        <span className="text-xs font-black text-[#112627] truncate px-2">{activeItemLabel}</span>

        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#DCF1F2] text-[#163A3C] border border-[#CDE2E3]">
          {counts.asms} ASMs
        </span>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {isMobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#163A3C]/40 backdrop-blur-xs"
            onClick={() => setIsMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white border-r border-[#CDE2E3] shadow-2xl flex flex-col">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-white border border-[#CDE2E3] rounded-3xl shadow-xs sticky top-20 self-start transition-all duration-200 ${
          isCollapsed ? 'w-[78px]' : 'w-64'
        }`}
        style={{ maxHeight: 'calc(100vh - 6rem)' }}
      >
        {renderSidebarBody(false)}
      </aside>
    </>
  );
};
