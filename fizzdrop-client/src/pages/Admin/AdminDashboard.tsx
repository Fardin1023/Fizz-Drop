import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import AdminLogin from './AdminLogin';
import { SupplierRequestStock } from './SupplierRequestStock';
import { SupplierRequisitionHistory } from './SupplierRequisitionHistory';
import { SupplierSuperadminHistory } from './SupplierSuperadminHistory';
import { SupplierProfileView } from './SupplierProfileView';
import { SupplierTransactionsView } from './SupplierTransactionsView';
import { SupplierAllocatedOutlets } from './SupplierAllocatedOutlets';
import { SupplierSoBudgetsSection } from './SupplierSoBudgetsSection';
import { SupplierFreeLogsSection } from './SupplierFreeLogsSection';
import { SupplierRefundsSection } from './SupplierRefundsSection';
import { SupplierReturnedProducts } from './SupplierReturnedProducts';
import { SupplierOutletRequisitions } from './SupplierOutletRequisitions';
import { SupplierStockSalesTracking } from './SupplierStockSalesTracking';
import { SupplierDeliveryManagement } from './SupplierDeliveryManagement';
import { SupplierWalletModal } from './SupplierWalletModal';
import { SupplierPriceBoard } from './SupplierPriceBoard';
import { SupplierOffersView } from './SupplierOffersView';
import { SupplierMerchandiseView } from './SupplierMerchandiseView';
import { SupplierSidebarNav, type SupplierTab } from './SupplierSidebarNav';
import {
  Package,
  LogOut,
  Truck,
  ClipboardList,
  Building,
  Building2,
  Check,
  Home,
  ChevronLeft,
  Menu,
  Sparkles,
  ShieldCheck,
  Receipt,
  Warehouse,
  Store,
  Boxes,
  TrendingUp,
  Wallet,
  Users,
  Tag,
  Gift,
  RotateCcw,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getNotificationDestination } from '../../utils/notificationRouter';
import { useNotifications } from '../../hooks/useNotifications';
import { NotificationDropdown } from '../../components/Notifications/NotificationDropdown';
import { NotificationPopup } from '../../components/Notifications/NotificationPopup';
import supplierLogo from '../../assets/img/supplier-logo.jpg';

export const AdminDashboard: React.FC = () => {
  const { user, isSupplier, isSuperadmin, isAuthenticated, logout, isLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as any) || 'stock-sales-dispatch';
  const validTabs: SupplierTab[] = ['stock-sales-dispatch', 'outlet-requests', 'price-board', 'offers', 'delivery-fleet', 'request', 'history', 'superadmin-history', 'outlets', 'so-budgets', 'free-logs', 'refunds', 'returned-products', 'merchandise', 'profile', 'transactions'];
  const [activeTab, setActiveTab] = useState<SupplierTab>(
    validTabs.includes(initialTab) ? initialTab : 'stock-sales-dispatch'
  );

  useEffect(() => {
    const t = searchParams.get('tab') as any;
    if (t && validTabs.includes(t) && t !== activeTab) {
      setActiveTab(t);
    }
  }, [searchParams]);

  const handleTabChange = (newTab: any) => {
    setActiveTab(newTab);
    setSearchParams({ tab: newTab }, { replace: true });
  };

  const handleNotificationClick = (n: any) => {
    if (!n) return;
    if (n.id) markAsRead(n.id);
    const dest = getNotificationDestination(n, 'SUPPLIER');
    if ((dest.path === '/admin' || dest.path === '/supplier') && validTabs.includes(dest.tab)) {
      handleTabChange(dest.tab);
    } else {
      navigate(dest.fullUrl);
    }
  };
  const [selectedProductId, setSelectedProductId] = useState<number | undefined>(undefined);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number>(() => {
    try {
      const cached = localStorage.getItem('fizzdrop_supplier_wallet');
      if (cached) {
        const val = parseFloat(cached);
        if (!isNaN(val) && val < 100000000000) {
          return val;
        }
      }
      return 0;
    } catch {
      return 0;
    }
  });
  const [isWalletModalOpen, setIsWalletModalOpen] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [supplierDepotName, setSupplierDepotName] = useState<string>('Central Beverage Depot');

  useEffect(() => {
    const uid = user?.user_id || 4;
    const token = localStorage.getItem('fizzdrop_token');
    fetch(`http://localhost:8080/api/v1/supplier/profile?userId=${uid}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.business_name) setSupplierDepotName(d.business_name);
      })
      .catch(() => {});
  }, [user?.user_id]);

  const fetchWallet = async () => {
    try {
      const targetUserId = user?.user_id || 4;
      const token = localStorage.getItem('fizzdrop_token');
      const res = await fetch(`http://localhost:8080/api/v1/supplier/wallet?userId=${targetUserId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const text = await res.text();
        try {
          const data = JSON.parse(text);
          if (data && data.wallet_balance !== undefined) {
            const bal = Number(data.wallet_balance);
            setWalletBalance(bal);
            localStorage.setItem('fizzdrop_supplier_wallet', bal.toString());
          }
        } catch {
          // Silent fallback if non-JSON returned
        }
      }
    } catch (e) {
      console.error('Failed to load wallet balance', e);
    }
  };

  useEffect(() => {
    fetchWallet();
  }, [user, activeTab]);

  useEffect(() => {
    const handleWalletUpdated = (e: any) => {
      if (e.detail?.balance !== undefined) {
        setWalletBalance(Number(e.detail.balance));
      } else {
        fetchWallet();
      }
    };
    window.addEventListener('fizzdrop_wallet_updated', handleWalletUpdated);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'fizzdrop_supplier_wallet_refresh') {
        fetchWallet();
      } else if (e.key === 'fizzdrop_supplier_wallet') {
        if (e.newValue) {
          const val = parseFloat(e.newValue);
          if (!isNaN(val) && val < 100000000000) {
            setWalletBalance(val);
          } else {
            fetchWallet();
          }
        } else {
          fetchWallet();
        }
      }
    };
    window.addEventListener('storage', handleStorage);

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('fizzdrop_realtime_events');
      channel.onmessage = (event) => {
        if (event.data?.type === 'SUPPLIER_WALLET_UPDATED' || event.data?.type === 'OUTLET_DELIVERY_CONFIRMED') {
          fetchWallet();
        }
      };
    } catch (ignored) {}

    return () => {
      window.removeEventListener('fizzdrop_wallet_updated', handleWalletUpdated);
      window.removeEventListener('storage', handleStorage);
      if (channel) channel.close();
    };
  }, []);

  const {
    notifications,
    unreadCount,
    popupNotification,
    dismissPopup,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearOldNotifications,
  } = useNotifications('SUPPLIER', user?.user_id || 4);

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  // Guard: Only Supplier or Superadmin can access
  if (!isAuthenticated || (!isSupplier && !isSuperadmin)) {
    return <AdminLogin requiredRole="supplier" />;
  }

  const navSections = [
    {
      id: 'outlet-requests' as const,
      label: 'Area Demands & Requisitions',
      shortLabel: 'Area Demands',
      desc: 'Restock orders channeled via assigned Sales Officers',
      icon: Store,
      gradient: 'from-emerald-600 via-teal-600 to-cyan-600',
      badge: 'Area Demands',
      badgeHighlight: notifications.some((n) => (n.type === 'SO_STOCK_REQUEST_FOR_OUTLET' || n.type === 'SALES_OFFICER_REQUISITION' || n.type === 'NEW_REQUISITION') && !n.is_read),
    },
    {
      id: 'stock-sales-dispatch' as const,
      label: 'Stock Sales & Outlet Dispatch Tracking',
      shortLabel: 'Sold vs Dispatched',
      desc: 'Monitor wholesale stock sold vs quantities dispatched to outlets',
      icon: TrendingUp,
      gradient: 'from-blue-600 via-indigo-600 to-purple-600',
      badge: 'Fulfillment',
    },
    {
      id: 'price-board' as const,
      label: 'Territory Official Price Board',
      shortLabel: 'Price Board',
      desc: 'Approved regional buy rates, wholesale prices & profit margins',
      icon: Tag,
      gradient: 'from-amber-600 via-orange-600 to-emerald-600',
      badge: 'Territory Rates',
    },
    {
      id: 'offers' as const,
      label: 'Territory Trade Schemes & Extra Stock',
      shortLabel: 'Trade Schemes',
      desc: 'Active promotional extra stock bundles for assigned districts',
      icon: Gift,
      gradient: 'from-emerald-600 via-teal-600 to-cyan-600',
      badge: 'Extra Stock',
      badgeHighlight: notifications.some((n) => n.type === 'OFFER_CREATED' && !n.is_read),
    },
    {
      id: 'delivery-fleet' as const,
      label: 'Vehicle Deliveries & Fleet Logistics',
      shortLabel: 'Vehicle Deliveries',
      desc: 'Dispatch vehicles, manage delivery teams & fulfill subroutes',
      icon: Truck,
      gradient: 'from-blue-600 via-indigo-600 to-cyan-600',
      badge: 'Fleet',
    },
    {
      id: 'request' as const,
      label: 'Request Stock Requisition',
      shortLabel: 'Request Stock',
      desc: 'Submit new inventory order to Superadmin',
      icon: Truck,
      gradient: 'from-indigo-600 via-purple-600 to-pink-600',
      badge: 'Order Stock',
    },
    {
      id: 'history' as const,
      label: 'Outlet History & Tracking',
      shortLabel: 'Outlet History',
      desc: 'Live outlet order statuses, deliveries & dispatches',
      icon: ClipboardList,
      gradient: 'from-cyan-600 via-teal-600 to-blue-600',
      badge: unreadCount > 0 ? `${unreadCount} NEW` : 'Tracking',
      badgeHighlight: unreadCount > 0,
    },
    {
      id: 'superadmin-history' as const,
      label: 'Supplier History',
      shortLabel: 'Supplier History',
      desc: 'Stocks purchased from Superadmin by supplier & Sales Officer with monthly/yearly spend totals',
      icon: ClipboardList,
      gradient: 'from-emerald-700 via-teal-700 to-emerald-900',
      badge: 'Ledger',
    },
    {
      id: 'outlets' as const,
      label: 'Assigned Sales Officers & Territory',
      shortLabel: 'Sales Officers',
      desc: 'Superadmin assigned sales officers & territory coverage',
      icon: Users,
      gradient: 'from-amber-600 via-orange-600 to-red-600',
      badge: 'Sales Officers',
    },
    {
      id: 'so-budgets' as const,
      label: 'SO Budgets',
      shortLabel: 'SO Budgets',
      desc: 'Assigned SO budgets, spent amounts & remaining wallet breakdown',
      icon: Wallet,
      gradient: 'from-emerald-600 via-teal-600 to-green-700',
      badge: 'Wallet',
    },
    {
      id: 'free-logs' as const,
      label: 'Free Logs',
      shortLabel: 'Free Logs',
      desc: 'Free stocks given to outlets & Superadmin compensations',
      icon: Sparkles,
      gradient: 'from-amber-500 via-orange-500 to-rose-500',
      badge: 'Free Stock',
    },
    {
      id: 'refunds' as const,
      label: 'Refunds',
      shortLabel: 'Refunds',
      desc: 'Request monetary refunds from Superadmin & track settled refunds',
      icon: RotateCcw,
      gradient: 'from-emerald-600 via-teal-600 to-cyan-700',
      badge: 'Refunds',
    },
    {
      id: 'returned-products' as const,
      label: 'Returned Products',
      shortLabel: 'Returned Products',
      desc: 'Review outlet product refund requests & accept returned stock',
      icon: Package,
      gradient: 'from-rose-500 via-amber-500 to-emerald-600',
      badge: 'Outlets',
    },
    {
      id: 'profile' as const,
      label: 'Assigned Profile & Territory',
      shortLabel: 'Assigned Territory',
      desc: 'Superadmin allotted coverage & details',
      icon: Building,
      gradient: 'from-purple-600 via-pink-600 to-rose-600',
      badge: 'Read-Only',
    },
    {
      id: 'transactions' as const,
      label: 'Financial Ledger & Returns',
      shortLabel: 'Ledger & Returns',
      desc: 'Spending, refunds, returns & PDF statements',
      icon: Receipt,
      gradient: 'from-emerald-600 via-teal-600 to-cyan-600',
      badge: 'Statement',
    },
  ];

  return (
    <div className="supplier-theme min-h-screen bg-[#EEF9FA] text-[#15221C] flex flex-col pb-16 selection:bg-[#C8F1E8] selection:text-[#111D17]">
      
      {/* Real-time Animated Notification Pop-up Window */}
      <NotificationPopup
        notification={popupNotification}
        onDismiss={dismissPopup}
        onAction={handleNotificationClick}
      />

      {/* Top Admin Sub-Header (Ultra-Compact, Fixed at Top & Static) */}
      <div className="sticky top-0 z-50 bg-[#DEFDEF]/95 backdrop-blur-md border-b border-[#BFC8C5] shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2">
          {/* Top Row: Title, Role Badge, Home Navigation, and Controls */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {/* Mobile Hamburger Menu Button */}
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                className="md:hidden p-1.5 rounded-lg text-[#15221C] hover:bg-[#C8F1E8] border border-[#BFC8C5]/70 bg-[#EEF9FA] shrink-0 cursor-pointer"
                aria-label="Open Supplier Menu"
              >
                <Menu className="w-4 h-4" />
              </button>

              {/* Home / Storefront Navigation Button (Desktop) */}
              <Link
                to="/"
                className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold text-[#15221C] hover:text-[#0E1813] bg-[#EEF9FA] hover:bg-[#C8F1E8] border border-[#BFC8C5] transition-colors shadow-2xs shrink-0"
                title="Return to Customer Storefront / Home"
              >
                <Home className="w-3.5 h-3.5 text-[#15221C]" />
                <span>Storefront</span>
              </Link>

              <img
                src={supplierLogo}
                alt="Regional Supplier Logo"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover shadow-xs border border-[#BFC8C5] shrink-0 transform hover:scale-105 transition-transform"
              />

              <div className="flex flex-col md:flex-row md:items-center gap-0.5 md:gap-2 min-w-0">
                <span className="font-oswald font-bold tracking-tight uppercase text-[#15221C] text-[11px] sm:text-sm truncate leading-tight">
                  Regional Supplier &amp; Logistics Portal
                </span>

                <span className="inline-flex self-start md:self-auto rounded-full font-mono font-bold text-[8px] sm:text-[9px] px-1.5 sm:px-2 py-0.5 bg-[#C8F1E8] text-[#15221C] border border-[#BFC8C5] uppercase tracking-wider shrink-0">
                  {isSuperadmin ? 'Role 4: Superadmin' : 'Role 3: Supplier'}
                </span>
              </div>
            </div>

            {/* User Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] text-[#4A5852] font-mono hidden md:inline truncate">
                ({user?.email})
              </span>

              {/* Supplier Commercial Wallet Pill */}
              <button
                onClick={() => {
                  fetchWallet();
                  setIsWalletModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FFE8BD] hover:bg-[#FADECF] border border-[#BFC8C5] text-[#15221C] font-bold text-xs transition-all cursor-pointer shadow-2xs group"
                title="View SO-Allocated Wallet Budget, Banking Accounts & P&L"
              >
                <div className="w-5 h-5 rounded-lg bg-[#C8F1E8] text-[#15221C] flex items-center justify-center shrink-0 border border-[#BFC8C5] group-hover:scale-105 transition-transform">
                  <Wallet className="w-3 h-3 text-[#15221C]" />
                </div>
                <div className="flex flex-col text-left">
                  <span className="text-[8px] uppercase tracking-wider text-[#4A5852] font-bold leading-none">SO Budget</span>
                  <span className="font-oswald text-xs font-black text-[#15221C] leading-tight">
                    ৳{walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </button>

              <NotificationDropdown
                notifications={notifications}
                unreadCount={unreadCount}
                onMarkAsRead={markAsRead}
                onMarkAllAsRead={markAllAsRead}
                onDeleteNotification={deleteNotification}
                onClearOldNotifications={clearOldNotifications}
                onSelectNotification={handleNotificationClick}
                isScrolled={true}
              />
            </div>
          </div>

          {/* Mobile Hamburger Dropdown Menu (< md) */}
          {isMobileMenuOpen && (
            <div className="md:hidden mt-2.5 pt-2.5 border-t border-[#BFC8C5] space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                {navSections.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      handleTabChange(t.id);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`px-2.5 py-2 rounded-xl text-xs font-semibold text-left border transition cursor-pointer truncate ${
                      activeTab === t.id
                        ? 'bg-[#FFE8BD] border-[#BFC8C5] text-[#15221C] font-bold'
                        : 'bg-[#EEF9FA] border-[#BFC8C5]/70 text-[#4A5852]'
                    }`}
                  >
                    {t.shortLabel}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Link
                  to="/"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#EEF9FA] border border-[#BFC8C5] text-xs font-bold text-[#15221C]"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Storefront</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    logout();
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Workspace Container with Animated Left Navbar */}
      <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 mt-3.5 sm:mt-4 flex-1 w-full min-w-0 flex flex-row items-start gap-2.5 sm:gap-4 md:gap-6">
        
        {/* Modern Jimmy Shergill Style Sleek Supplier Navbar */}
        <SupplierSidebarNav
          activeTab={activeTab}
          onTabChange={handleTabChange}
          userEmail={user?.email}
          businessName={supplierDepotName}
          unreadCount={unreadCount}
          offersBadgeCount={notifications.filter((n) => n.type === 'OFFER_CREATED' && !n.is_read).length}
          walletBalance={walletBalance}
          onOpenWallet={() => setIsWalletModalOpen(true)}
          onLogout={logout}
        />

        {/* Dynamic Main Content Workspace */}
        <main className="flex-1 min-w-0 overflow-x-hidden pb-20 md:pb-6 space-y-3">
          {/* Mobile Supplier Identity & Depot Bar (< md) */}
          <div className="md:hidden rounded-2xl bg-[#EEF9FA] border border-[#BFC8C5] px-3 py-2.5 flex items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <img
                  src={supplierLogo}
                  alt="Supplier"
                  className="w-8 h-8 rounded-full object-cover border border-[#BFC8C5]"
                />
                <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[#27C93F] border border-white" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#15221C] truncate">
                  {(() => {
                    const raw = (user?.email || 'Dhaka supplier1').split('@')[0].replace(/[._-]/g, ' ');
                    return raw.charAt(0).toUpperCase() + raw.slice(1);
                  })()}
                </p>
                <p className="text-[10px] text-[#4A5852] truncate">{user?.email || 'supplier@fizzdrop.com'}</p>
              </div>
            </div>
            <span className="px-2 py-1 rounded-full bg-[#C8F1E8] border border-[#BFC8C5] text-[10px] font-bold text-[#15221C] truncate max-w-[155px] shrink-0">
              Depot: {supplierDepotName}
            </span>
          </div>
          {activeTab === 'outlet-requests' && (
            <SupplierOutletRequisitions
              userId={user?.user_id || 4}
              onRequestRestockFromSuperadmin={(prodId) => {
                setSelectedProductId(prodId);
                setActiveTab('request');
              }}
              onNavigateToTracking={() => setActiveTab('stock-sales-dispatch')}
            />
          )}
          {activeTab === 'stock-sales-dispatch' && (
            <SupplierStockSalesTracking
              userId={user?.user_id || 4}
              onNavigateToRequisitions={() => setActiveTab('outlet-requests')}
              onRequestStock={(prodId) => {
                setSelectedProductId(prodId);
                setActiveTab('request');
              }}
            />
          )}
          {activeTab === 'price-board' && (
            <SupplierPriceBoard
              userId={searchParams.get('userId') ? Number(searchParams.get('userId')) : (user?.user_id || 4)}
              supplierId={searchParams.get('supplierId') ? Number(searchParams.get('supplierId')) : undefined}
              onRequestStock={(prodId) => {
                setSelectedProductId(prodId);
                setActiveTab('request');
              }}
            />
          )}
          {activeTab === 'offers' && (
            <SupplierOffersView
              userId={searchParams.get('userId') ? Number(searchParams.get('userId')) : (user?.user_id || 4)}
              supplierId={searchParams.get('supplierId') ? Number(searchParams.get('supplierId')) : undefined}
              onRequestStock={(prodId) => {
                setSelectedProductId(prodId);
                setActiveTab('request');
              }}
            />
          )}
          {activeTab === 'delivery-fleet' && (
            <SupplierDeliveryManagement
              userId={searchParams.get('userId') ? Number(searchParams.get('userId')) : (user?.user_id || 4)}
              supplierId={searchParams.get('supplierId') ? Number(searchParams.get('supplierId')) : undefined}
            />
          )}
          {activeTab === 'request' && (
            <SupplierRequestStock
              initialProductId={selectedProductId}
              walletBalanceProp={walletBalance}
              onWalletUpdated={(newBal) => {
                setWalletBalance(newBal);
                localStorage.setItem('fizzdrop_supplier_wallet', newBal.toString());
              }}
              onRequisitionSubmitted={() => {
                setSelectedProductId(undefined);
                fetchWallet();
                setActiveTab('history');
              }}
              onNavigateToSettings={() => setActiveTab('profile')}
            />
          )}
          {activeTab === 'history' && (
            <SupplierRequisitionHistory onNewRequisitionClick={() => setActiveTab('request')} />
          )}
          {activeTab === 'superadmin-history' && <SupplierSuperadminHistory />}
          {activeTab === 'outlets' && (
            <SupplierAllocatedOutlets
              onNavigateToCatalog={() => setActiveTab('request')}
              onRequestStock={(prodId) => {
                setSelectedProductId(prodId);
                setActiveTab('request');
              }}
            />

          )}
          {activeTab === 'so-budgets' && <SupplierSoBudgetsSection />}
          {activeTab === 'free-logs' && <SupplierFreeLogsSection />}
          {activeTab === 'refunds' && <SupplierRefundsSection />}
          {activeTab === 'returned-products' && <SupplierReturnedProducts />}
          {activeTab === 'merchandise' && <SupplierMerchandiseView />}
          {activeTab === 'profile' && (
            <SupplierProfileView
              onViewAllocatedOutlets={() => setActiveTab('outlets')}
              onViewPriceBoard={() => setActiveTab('price-board')}
            />
          )}
          {activeTab === 'transactions' && <SupplierTransactionsView />}
        </main>
      </div>

      {/* Commercial Digital Wallet & Top-up Modal */}
      <SupplierWalletModal
        isOpen={isWalletModalOpen}
        onClose={() => {
          setIsWalletModalOpen(false);
          fetchWallet();
        }}
        initialBalance={walletBalance}
        userId={user?.user_id}
        onWalletUpdated={(newBal) => {
          setWalletBalance(newBal);
          localStorage.setItem('fizzdrop_supplier_wallet', newBal.toString());
        }}
      />
    </div>
  );
};

export default AdminDashboard;
