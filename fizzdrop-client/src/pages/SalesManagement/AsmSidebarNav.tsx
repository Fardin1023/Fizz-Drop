import React, { useState } from 'react';
import {
  Users,
  Activity,
  Package,
  FileText,
  UserCheck,
  Navigation,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogOut,
  Plus,
  LayoutDashboard,
  Menu,
  X,
} from 'lucide-react';
import asmLogo from '../../assets/img/asm-logo.jpg';

export type AsmTab = 'officers' | 'so-log' | 'demands' | 'reports' | 'psr-requests' | 'psr-roster' | 'fleet-map';

interface AsmSidebarNavProps {
  activeTab: AsmTab;
  onTabChange: (tab: AsmTab) => void;
  asmName?: string;
  asmCode?: string;
  districtName?: string;
  counts: {
    officers: number;
    activity: number;
    demands: number;
    reports: number;
    psrRequests: number;
    pendingPsr: number;
    psrRoster?: number;
  };
  onOpenSubmitReport: () => void;
  onLogout: () => void;
}

export const AsmSidebarNav: React.FC<AsmSidebarNavProps> = ({
  activeTab,
  onTabChange,
  asmName = 'Area Sales Manager',
  asmCode = 'ASM',
  districtName = 'District',
  counts,
  onOpenSubmitReport,
  onLogout,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMainExpanded, setIsMainExpanded] = useState(true);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  const mainItems: Array<{ id: AsmTab; label: string; icon: React.FC<{ className?: string }>; badge?: number }> = [
    { id: 'officers', label: 'Sales Activity', icon: Activity, badge: counts.activity },
    { id: 'so-log', label: 'SO Log', icon: Users, badge: counts.officers },
    { id: 'demands', label: 'Product Demands', icon: Package, badge: counts.demands },
  ];

  const operationsItems: Array<{
    id: AsmTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
    pendingBadge?: number;
  }> = [
    { id: 'reports', label: 'Reports to RSM', icon: FileText, badge: counts.reports },
    {
      id: 'psr-requests',
      label: 'PSR Route Allocations',
      icon: UserCheck,
      badge: counts.psrRequests,
      pendingBadge: counts.pendingPsr,
    },
    { id: 'psr-roster', label: 'PSR Roster', icon: Users, badge: counts.psrRoster },
    { id: 'fleet-map', label: 'District Map & Fleet', icon: Navigation },
  ];

  const activeItemLabel =
    [...mainItems, ...operationsItems].find((i) => i.id === activeTab)?.label || 'Dashboard';

  const handleSelectTab = (tab: AsmTab) => {
    onTabChange(tab);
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
            className="p-1.5 rounded-lg hover:bg-[#DEEAE1] text-[#193824] cursor-pointer"
            title="Close Menu"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="p-1 rounded-lg hover:bg-[#DEEAE1] text-[#588367] hover:text-[#193824] transition-colors cursor-pointer"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto overflow-x-visible px-2.5 py-3 space-y-4">
        {/* MAIN Group */}
        <div>
          {!isCollapsed || mobileMode ? (
            <div className="px-2.5 mb-1.5 text-[10px] font-black uppercase tracking-wider text-[#607C6B]">
              Main
            </div>
          ) : (
            <div className="text-center mb-1.5 text-[9px] font-black uppercase text-[#607C6B]">
              Main
            </div>
          )}

          <div className="relative group/dash">
            <button
              type="button"
              onClick={() => (!isCollapsed || mobileMode) && setIsMainExpanded((p) => !p)}
              className={`w-full px-3 py-2 rounded-2xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                mainItems.some((m) => m.id === activeTab)
                  ? 'bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0]'
                  : 'text-[#365340] hover:bg-[#DEEAE1]/60'
              } ${isCollapsed && !mobileMode ? 'justify-center px-2' : ''}`}
              title={isCollapsed && !mobileMode ? 'ASM Dashboard' : undefined}
            >
              <span className="flex items-center gap-2.5">
                <LayoutDashboard className="w-4 h-4 shrink-0 text-[#193824]" />
                {(!isCollapsed || mobileMode) && <span>Dashboard</span>}
              </span>
              {(!isCollapsed || mobileMode) && (
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#588367] transition-transform ${
                    isMainExpanded ? 'rotate-180' : ''
                  }`}
                />
              )}
            </button>

            {(!isCollapsed || mobileMode) && isMainExpanded && (
              <div className="mt-1 ml-4 pl-3 border-l border-[#C8DCD0] space-y-1">
                {mainItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-all cursor-pointer text-left ${
                        isActive
                          ? 'bg-[#193824] text-[#F0F5F2] shadow-xs'
                          : 'text-[#365340] hover:bg-[#DEEAE1]/70 hover:text-[#193824]'
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      {item.badge !== undefined && (
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full shrink-0 ${
                            isActive ? 'bg-white/20 text-white' : 'bg-[#DEEAE1] text-[#193824]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {isCollapsed && !mobileMode && (
              <div className="hidden group-hover/dash:block absolute left-full top-0 ml-2 w-52 bg-white rounded-2xl border border-[#C8DCD0] shadow-xl p-2 z-50 space-y-1">
                {mainItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                        isActive
                          ? 'bg-[#193824] text-white'
                          : 'text-[#365340] hover:bg-[#DEEAE1]'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span className="font-mono text-[10px]">{item.badge}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* OPERATIONS Group */}
        <div>
          {!isCollapsed || mobileMode ? (
            <div className="px-2.5 mb-1.5 text-[10px] font-black uppercase tracking-wider text-[#607C6B]">
              Operations
            </div>
          ) : (
            <div className="text-center mb-1.5 text-[9px] font-black uppercase text-[#607C6B]">
              Ops
            </div>
          )}

          <div className="space-y-1">
            {operationsItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  title={isCollapsed && !mobileMode ? item.label : undefined}
                  className={`w-full px-3 py-2 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#193824] text-[#F0F5F2] shadow-xs'
                      : 'text-[#365340] hover:bg-[#DEEAE1]/70 hover:text-[#193824]'
                  } ${isCollapsed && !mobileMode ? 'justify-center px-2' : ''}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    {(!isCollapsed || mobileMode) && <span className="truncate">{item.label}</span>}
                  </span>
                  {(!isCollapsed || mobileMode) && (item.badge !== undefined || (item.pendingBadge ?? 0) > 0) && (
                    <span className="flex items-center gap-1 shrink-0">
                      {(item.pendingBadge ?? 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-900">
                          {item.pendingBadge}
                        </span>
                      )}
                      {item.badge !== undefined && (
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                            isActive ? 'bg-white/20 text-white' : 'bg-[#DEEAE1] text-[#193824]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Action Card + Logout */}
      <div className="p-3 border-t border-[#C8DCD0]/70 space-y-2">
        {!isCollapsed || mobileMode ? (
          <div className="p-3 rounded-2xl bg-white border border-[#C8DCD0] text-center space-y-2 shadow-2xs">
            <div className="text-[11px] font-black text-[#102618]">RSM Reporting</div>
            <p className="text-[10px] text-[#607C6B] leading-snug">
              Compile district sales &amp; SO activity for RSM review.
            </p>
            <button
              type="button"
              onClick={() => {
                setIsMobileDrawerOpen(false);
                onOpenSubmitReport();
              }}
              className="w-full py-2 px-3 rounded-xl bg-[#193824] hover:bg-[#244833] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Submit Report</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenSubmitReport}
            title="Submit Combined Report to RSM"
            className="w-full py-2.5 rounded-xl bg-[#193824] hover:bg-[#244833] text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onLogout}
          title="Logout from ASM Portal"
          className={`w-full py-2 px-3 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-[#C8DCD0] hover:border-rose-200 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
            isCollapsed && !mobileMode ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!isCollapsed || mobileMode) && <span>Logout</span>}
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile Compact Bar + Sidebar Drawer Trigger */}
      <div className="lg:hidden w-full bg-[#F5FAF7] rounded-2xl border border-[#C8DCD0] px-3 py-2.5 shadow-2xs flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsMobileDrawerOpen(true)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#193824] text-white text-xs font-bold cursor-pointer active:scale-95"
        >
          <Menu className="w-4 h-4" />
          <span>Menu</span>
        </button>

        <div className="text-xs font-black text-[#102618] truncate">{activeItemLabel}</div>

        <button
          type="button"
          onClick={onLogout}
          className="p-2 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-[#C8DCD0] cursor-pointer shrink-0"
          title="Logout"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {isMobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-900/50 backdrop-blur-xs flex"
          onClick={() => setIsMobileDrawerOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-[#F5FAF7] border-r border-[#C8DCD0] shadow-2xl flex flex-col animate-in slide-in-from-left duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}

      {/* Desktop macOS-Style Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 transition-all duration-300 sticky top-20 h-[calc(100vh-6rem)] rounded-3xl bg-[#F5FAF7] border border-[#C8DCD0] shadow-sm overflow-visible ${
          isCollapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>
    </>
  );
};

export default AsmSidebarNav;
