import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useAuth } from '../../context/AuthContext';
import AdminLogin from '../Admin/AdminLogin';
import {
  ShieldCheck,
  Building2,
  Database,
  Terminal,
  LogOut,
  Settings,
  Radio,
  Boxes,
  ClipboardList,
  Home,
  Package,
  Users,
  Crown,
  ArrowRight,
  Sparkles,
  TrendingUp,
  UserCheck,
  Store,
  Truck,
  Navigation,
  Gift,
  ChevronDown,
  User,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  Wallet,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { getNotificationDestination } from '../../utils/notificationRouter';
import { useNotifications } from '../../hooks/useNotifications';
import { NotificationDropdown } from '../../components/Notifications/NotificationDropdown';
import { NotificationPopup } from '../../components/Notifications/NotificationPopup';
import superadminLogo from '../../assets/img/superadmin-logo.jpg';
import { SuperadminSidebarNav, type SuperadminTab } from './SuperadminSidebarNav';

// Code-split dynamic tabs with React.lazy to minimize initial JavaScript parse time and boost Lighthouse performance
const SuperadminProductCatalog = lazy(() =>
  import('./SuperadminProductCatalog').then((m) => ({ default: m.SuperadminProductCatalog }))
);
const SuperadminMerchandiseCatalog = lazy(() =>
  import('./SuperadminMerchandiseCatalog').then((m) => ({ default: m.SuperadminMerchandiseCatalog }))
);
const SuperadminFreeStockManagement = lazy(() =>
  import('./SuperadminFreeStockManagement').then((m) => ({ default: m.SuperadminFreeStockManagement }))
);
const SuperadminReturnedProducts = lazy(() =>
  import('./SuperadminReturnedProducts').then((m) => ({ default: m.SuperadminReturnedProducts }))
);
const SuperadminRequisitionsHub = lazy(() =>
  import('./SuperadminRequisitionsHub').then((m) => ({ default: m.SuperadminRequisitionsHub }))
);
const SuperadminSupplierManagement = lazy(() =>
  import('./SuperadminSupplierManagement').then((m) => ({ default: m.SuperadminSupplierManagement }))
);
const SuperadminAccessRights = lazy(() =>
  import('./SuperadminAccessRights').then((m) => ({ default: m.SuperadminAccessRights }))
);
const SuperadminOfficials = lazy(() =>
  import('./SuperadminOfficials').then((m) => ({ default: m.SuperadminOfficials }))
);
const SuperadminSalesOfficerManagement = lazy(() =>
  import('./SuperadminSalesOfficerManagement').then((m) => ({ default: m.SuperadminSalesOfficerManagement }))
);
const SuperadminPsrManagement = lazy(() =>
  import('./SuperadminPsrManagement').then((m) => ({ default: m.SuperadminPsrManagement }))
);
const SuperadminCommercialLogs = lazy(() =>
  import('./SuperadminCommercialLogs').then((m) => ({ default: m.SuperadminCommercialLogs }))
);
const SuperadminWallet = lazy(() =>
  import('./SuperadminWallet').then((m) => ({ default: m.SuperadminWallet }))
);
const SuperadminSupplierToSoLogs = lazy(() =>
  import('./SuperadminSupplierToSoLogs').then((m) => ({ default: m.SuperadminSupplierToSoLogs }))
);
const SuperadminOutletsHistory = lazy(() =>
  import('./SuperadminOutletsHistory').then((m) => ({ default: m.SuperadminOutletsHistory }))
);
const SuperadminLoginAudit = lazy(() =>
  import('./SuperadminLoginAudit').then((m) => ({ default: m.SuperadminLoginAudit }))
);
const SuperadminDeliveryManagement = lazy(() =>
  import('./SuperadminDeliveryManagement').then((m) => ({ default: m.SuperadminDeliveryManagement }))
);
const OutletManagement = lazy(() =>
  import('../Admin/OutletManagement').then((m) => ({ default: m.OutletManagement }))
);
const DatabaseExplorer = lazy(() =>
  import('../Admin/DatabaseExplorer').then((m) => ({ default: m.DatabaseExplorer }))
);
const SqlQueryConsole = lazy(() =>
  import('../Admin/SqlQueryConsole').then((m) => ({ default: m.SqlQueryConsole }))
);
const DatabaseConfigModal = lazy(() =>
  import('../Admin/DatabaseConfigModal').then((m) => ({ default: m.DatabaseConfigModal }))
);

const TabLoadingSkeleton: React.FC = () => (
  <div className="space-y-4 animate-pulse" role="status" aria-label="Loading module content">
    <div className="h-28 bg-[#FFF9F0] rounded-3xl border border-[#D9CBB8] p-5 flex flex-col justify-center space-y-2.5 shadow-xs">
      <div className="h-3.5 bg-[#D9CBB8] rounded-md w-1/4" />
      <div className="h-6 bg-[#D9CBB8] rounded-lg w-1/2" />
      <div className="h-3 bg-[#F2E6D5] rounded-md w-2/3" />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div className="h-24 bg-[#FFF9F0] rounded-2xl border border-[#D9CBB8] p-4 shadow-xs" />
      <div className="h-24 bg-[#FFF9F0] rounded-2xl border border-[#D9CBB8] p-4 shadow-xs" />
      <div className="h-24 bg-[#FFF9F0] rounded-2xl border border-[#D9CBB8] p-4 shadow-xs" />
    </div>
    <div className="h-80 bg-[#FFF9F0] rounded-3xl border border-[#D9CBB8] p-6 shadow-xs" />
  </div>
);

export const SuperadminDashboard: React.FC = () => {
  const { user, isSuperadmin, isAuthenticated, logout, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const validTabs: SuperadminTab[] = ['products', 'merchandise', 'free-stocks', 'requisitions', 'access-rights', 'officials', 'suppliers', 'sales-officers', 'psr-officers', 'deliveries', 'fleet-tracker', 'logs', 'supplier-to-so', 'outlets-history', 'wallet', 'login-audit', 'tables', 'outlets', 'query'];
  
  const pathSubTab = location.pathname.replace('/superadmin/', '').replace('/superadmin', '').trim();
  const initialTab = (pathSubTab && validTabs.includes(pathSubTab as any))
    ? (pathSubTab as SuperadminTab)
    : ((searchParams.get('tab') as any) || 'products');

  const [activeTab, setActiveTab] = useState<SuperadminTab>(
    validTabs.includes(initialTab) ? initialTab : 'products'
  );

  useEffect(() => {
    const t = searchParams.get('tab') as any;
    const currentPath = location.pathname.replace('/superadmin/', '').replace('/superadmin', '').trim();
    const effectiveTab = (currentPath && validTabs.includes(currentPath as any)) ? currentPath : t;
    if (effectiveTab && validTabs.includes(effectiveTab) && effectiveTab !== activeTab) {
      setActiveTab(effectiveTab);
    }
  }, [searchParams, location.pathname]);

  const handleTabChange = (newTab: any) => {
    setActiveTab(newTab);
    setSearchParams({ tab: newTab }, { replace: true });
  };

  const handleNotificationClick = (n: any) => {
    if (!n) return;
    if (n.id) markAsRead(n.id);
    const dest = getNotificationDestination(n, 'SUPERADMIN');
    if (dest.path === '/superadmin' && validTabs.includes(dest.tab as SuperadminTab)) {
      handleTabChange(dest.tab as SuperadminTab);
    } else {
      navigate(dest.fullUrl);
    }
  };
  const [consoleInitialQuery, setConsoleInitialQuery] = useState<string>('SELECT * FROM Outlets LIMIT 25;');
  const [isDbConfigOpen, setIsDbConfigOpen] = useState(false);
  const [isSuperadminMenuOpen, setIsSuperadminMenuOpen] = useState(false);
  const [superadminProfile, setSuperadminProfile] = useState<{
    full_name: string;
    profile_picture: string;
    email: string;
  }>({
    full_name: 'Superadmin',
    profile_picture: '',
    email: user?.email || 'superadmin@fizzdrop.com',
  });
  const [isAccountSettingsOpen, setIsAccountSettingsOpen] = useState(false);
  const [editFullName, setEditFullName] = useState('Superadmin');
  const [editProfilePic, setEditProfilePic] = useState('');
  const [savingAccountSettings, setSavingAccountSettings] = useState(false);
  const [accountSettingsMsg, setAccountSettingsMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchSuperadminProfile = async () => {
    try {
      const params = new URLSearchParams();
      if (user?.user_id) params.set('userId', String(user.user_id));
      if (user?.email) params.set('email', user.email);
      const res = await fetch(`http://localhost:8080/api/auth/superadmin/profile?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setSuperadminProfile({
            full_name: data.full_name || 'Superadmin',
            profile_picture: data.profile_picture || '',
            email: data.email || user?.email || 'superadmin@fizzdrop.com',
          });
        }
      }
    } catch (e) {
      console.error('Failed to fetch superadmin profile:', e);
    }
  };

  useEffect(() => {
    if (isAuthenticated && isSuperadmin) {
      fetchSuperadminProfile();
    }
  }, [isAuthenticated, isSuperadmin, user?.user_id]);

  const handleOpenAccountSettings = () => {
    setIsSuperadminMenuOpen(false);
    setEditFullName(superadminProfile.full_name || 'Superadmin');
    setEditProfilePic(superadminProfile.profile_picture || '');
    setAccountSettingsMsg(null);
    setIsAccountSettingsOpen(true);
  };

  const handleProfilePicFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 100 * 1024) {
      setAccountSettingsMsg({
        text: `Image is ${(file.size / 1024).toFixed(1)} KB. Profile picture must not exceed 100 KB.`,
        type: 'error',
      });
      e.target.value = '';
      return;
    }
    setAccountSettingsMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditProfilePic(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAccountSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = editFullName.trim();
    if (!trimmedName) {
      setAccountSettingsMsg({ text: 'Please enter your real name.', type: 'error' });
      return;
    }
    setSavingAccountSettings(true);
    setAccountSettingsMsg(null);
    try {
      const res = await fetch('http://localhost:8080/api/auth/superadmin/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user?.user_id,
          email: user?.email,
          full_name: trimmedName,
          profile_picture: editProfilePic,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAccountSettingsMsg({ text: data.error || 'Failed to save account settings.', type: 'error' });
        return;
      }
      setSuperadminProfile({
        full_name: data.full_name || trimmedName,
        profile_picture: data.profile_picture ?? editProfilePic,
        email: data.email || superadminProfile.email,
      });
      setAccountSettingsMsg({ text: data.message || 'Account settings saved!', type: 'success' });
      setTimeout(() => {
        setIsAccountSettingsOpen(false);
        setAccountSettingsMsg(null);
      }, 900);
    } catch (err) {
      console.error('Error saving account settings:', err);
      setAccountSettingsMsg({ text: 'Network error while saving account settings.', type: 'error' });
    } finally {
      setSavingAccountSettings(false);
    }
  };
  const [dbStatus, setDbStatus] = useState<any>(null);

  const {
    notifications,
    unreadCount,
    popupNotification,
    dismissPopup,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearOldNotifications,
  } = useNotifications('SUPERADMIN');

  const fetchTelemetry = async () => {
    try {
      const statusRes = await fetch('http://localhost:8080/api/db/status');
      if (statusRes.ok) {
        setDbStatus(await statusRes.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 30000);

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('fizzdrop_realtime_events');
      channel.onmessage = () => {
        fetchTelemetry();
      };
    } catch (e) {}

    return () => {
      clearInterval(interval);
      if (channel) channel.close();
    };
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center space-y-4 bg-slate-50 text-slate-800">
        <div className="relative">
          <div className="w-12 h-12 border-3 border-blue-600/20 border-t-blue-600 rounded-full animate-spin" />
          <ShieldCheck className="w-5 h-5 text-blue-600 absolute inset-0 m-auto animate-pulse" />
        </div>
        <span className="text-xs font-mono text-slate-600 uppercase tracking-widest font-semibold">
          Authenticating Superadmin Security Clearance...
        </span>
      </div>
    );
  }

  // Guard: Only Superadmin can access this control center
  if (!isAuthenticated || !isSuperadmin) {
    return <AdminLogin requiredRole="superadmin" />;
  }

  const handleOpenQueryWithTable = (tableName: string) => {
    setConsoleInitialQuery(`SELECT * FROM \`${tableName}\` LIMIT 25;`);
    setActiveTab('query');
  };

  const navSections = [
    {
      id: 'products' as const,
      label: 'Master Products & Catalog',
      shortLabel: 'Master Products',
      desc: 'Input items & central stock benchmarks',
      icon: Package,
      gradient: 'from-blue-600 via-indigo-600 to-cyan-600',
      badge: 'Catalog',
    },
    {
      id: 'merchandise' as const,
      label: 'Official Merchandise Hub',
      shortLabel: 'Merchandise Hub',
      desc: 'Jackets, helmets, bikes & apparel',
      icon: Sparkles,
      gradient: 'from-amber-500 via-rose-500 to-indigo-600',
      badge: 'Lifestyle',
    },
    {
      id: 'free-stocks' as const,
      label: 'Free Stocks Log',
      shortLabel: 'Free Stocks Log',
      desc: 'Track PSR free cases given to outlets & supplier compensations',
      icon: Boxes,
      gradient: 'from-amber-600 via-orange-600 to-rose-600',
      badge: 'Log',
    },
    {
      id: 'requisitions' as const,
      label: 'Regional Requisitions Hub',
      shortLabel: 'Requisitions Hub',
      desc: 'Review, approve & dispatch stock orders',
      icon: ClipboardList,
      gradient: 'from-indigo-600 via-purple-600 to-pink-600',
      badge: unreadCount > 0 ? `${unreadCount} NEW` : 'Orders',
      badgeHighlight: unreadCount > 0,
    },
    {
      id: 'suppliers' as const,
      label: 'Supplier Accounts & Allotment',
      shortLabel: 'Supplier Accounts',
      desc: 'Create accounts & allot coverage cities',
      icon: Users,
      gradient: 'from-purple-600 via-pink-600 to-rose-600',
      badge: 'Allotment',
    },
    {
      id: 'sales-officers' as const,
      label: 'Sales Officer Accounts & Territory',
      shortLabel: 'Sales Officers',
      desc: 'Provision officer accounts, link suppliers & assign areas',
      icon: UserCheck,
      gradient: 'from-blue-600 via-cyan-600 to-teal-600',
      badge: 'Territory',
    },
    {
      id: 'psr-officers' as const,
      label: 'Pre-Sales (PSR) Accounts & Routes',
      shortLabel: 'Pre-Sales (PSR)',
      desc: 'Provision PSR accounts, assign to Sales Officers & sub-routes',
      icon: Store,
      gradient: 'from-orange-500 via-amber-500 to-yellow-500',
      badge: 'Field Beats',
    },
    {
      id: 'deliveries' as const,
      label: 'Vehicle Fleets & Outlet Deliveries',
      shortLabel: 'Fleet Deliveries',
      desc: 'Monitor supplier delivery teams, vehicle trips & subroute dispatches',
      icon: Truck,
      gradient: 'from-purple-600 via-indigo-600 to-blue-600',
      badge: 'Fleets',
    },
    {
      id: 'fleet-tracker' as const,
      label: 'Live Fleet GPS Map Tracker',
      shortLabel: 'Fleet Map Tracker',
      desc: 'Real-time multi-vehicle OpenStreetMap tracking across all suppliers',
      icon: Navigation,
      gradient: 'from-blue-600 via-indigo-600 to-purple-600',
      badge: 'Live GPS',
    },
    {
      id: 'logs' as const,
      label: 'Supplier & Outlet Commercial Logs',
      shortLabel: 'Commercial Logs',
      desc: 'Profit, shelf stocks, prices & audit logs',
      icon: TrendingUp,
      gradient: 'from-teal-600 via-emerald-600 to-indigo-600',
      badge: 'Audit Logs',
    },
    {
      id: 'supplier-to-so' as const,
      label: 'Supplier to SO Logs',
      shortLabel: 'Supplier to SO Logs',
      desc: 'Stocks sold by Suppliers to Sales Officers filtered by time, district, Supplier ID & SO ID',
      icon: TrendingUp,
      gradient: 'from-emerald-700 via-teal-700 to-emerald-900',
      badge: 'Sales Logs',
    },
    {
      id: 'outlets-history' as const,
      label: 'Outlets History',
      shortLabel: 'Outlets History',
      desc: 'Outlet orders, received cases, returns to supplier & PSR/SO/Supplier chain',
      icon: Store,
      gradient: 'from-emerald-800 via-teal-800 to-slate-900',
      badge: 'Ledger',
    },
    {
      id: 'wallet' as const,
      label: 'Superadmin Wallet & Deposits',
      shortLabel: 'Superadmin Wallet',
      desc: 'Supplier stock purchase deposits, payment methods & testing treasury balance',
      icon: Wallet,
      gradient: 'from-emerald-700 via-teal-700 to-emerald-900',
      badge: 'Treasury',
    },
    {
      id: 'outlets' as const,
      label: 'Franchise Outlets & Locations',
      shortLabel: 'Franchise Outlets',
      desc: 'Manage retail branch locations & hubs',
      icon: Building2,
      gradient: 'from-cyan-600 via-teal-600 to-blue-600',
      badge: 'Retail',
    },
    {
      id: 'tables' as const,
      label: 'Database Entity Explorer',
      shortLabel: 'Entity Explorer',
      desc: 'Oracle Database 23ai tables, schemas & records',
      icon: Database,
      gradient: 'from-amber-600 via-orange-600 to-red-600',
      badge: 'Oracle 23ai',
    },
    {
      id: 'query' as const,
      label: 'SQL Query Terminal',
      shortLabel: 'SQL Terminal',
      desc: 'Direct relational database execution',
      icon: Terminal,
      gradient: 'from-rose-600 via-red-600 to-amber-600',
      badge: 'Engine',
    },
  ];

  return (
    <div className="superadmin-theme min-h-screen bg-[#FFF9F0] text-[#19241D] flex flex-col pb-16 selection:bg-[#B8CBBE] selection:text-[#101B14] relative">
      
      {/* Real-time Animated Notification Pop-up Window */}
      <NotificationPopup
        notification={popupNotification}
        onDismiss={dismissPopup}
        onAction={handleNotificationClick}
      />

      {/* Warm Biscuit Dot-Matrix Subtle Technical Grid Background */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(#D9CBB8_1.2px,transparent_1.2px)] [background-size:20px_20px] opacity-60" />

      {/* Soft Sage & Sand Ambient Glow Orbs */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-60">
        <div className="absolute -top-[10%] left-1/4 w-[550px] h-[450px] bg-[#CFE0D2]/35 rounded-full blur-[140px]" />
        <div className="absolute top-[20%] -right-[5%] w-[450px] h-[350px] bg-[#B8CBBE]/25 rounded-full blur-[120px]" />
        <div className="absolute bottom-[5%] left-1/3 w-[500px] h-[400px] bg-[#F2E6D5]/60 rounded-full blur-[150px]" />
      </div>

      {/* Top Navbar */}
      <header className="sticky top-0 z-40 w-full bg-[#F2E6D5]/95 backdrop-blur-md border-b border-[#D9CBB8] shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
          <div className="flex items-center justify-between gap-2.5">
            {/* Left: Storefront Button Only */}
            <Link
              to="/"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#19241D] hover:text-[#0C1710] bg-[#FFF9F0] hover:bg-[#CFE0D2] border border-[#D9CBB8] transition-colors shadow-2xs shrink-0"
              title="Return to Customer Storefront / Home"
            >
              <Home className="w-3.5 h-3.5 text-[#19241D]" />
              <span>Storefront</span>
            </Link>

            {/* Right: Notifications + Superadmin Icon Dropdown */}
            <div className="flex items-center gap-2 shrink-0 relative">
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

              <button
                type="button"
                onClick={() => setIsSuperadminMenuOpen((prev) => !prev)}
                aria-expanded={isSuperadminMenuOpen}
                aria-label="Superadmin Profile & Settings"
                className="flex items-center gap-2 p-1 pr-2.5 rounded-full bg-[#FFF9F0] hover:bg-[#CFE0D2] border border-[#D9CBB8] transition-colors shadow-2xs cursor-pointer max-w-[210px] sm:max-w-[260px]"
                title="Superadmin Profile & Settings"
              >
                <img
                  src={superadminProfile.profile_picture || superadminLogo}
                  alt="Superadmin"
                  className="w-7 h-7 rounded-full object-cover border border-[#B8CBBE] shrink-0"
                />
                <span className="text-xs font-bold text-[#19241D] truncate">
                  {superadminProfile.full_name || 'Superadmin'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#19241D] shrink-0 transition-transform duration-200 ${
                    isSuperadminMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isSuperadminMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-xl p-3 z-50 space-y-2.5 text-xs text-[#101B14]">
                  {/* Profile Section */}
                  <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#D9CBB8]">
                    <img
                      src={superadminProfile.profile_picture || superadminLogo}
                      alt="Superadmin"
                      className="w-10 h-10 rounded-xl object-cover border border-[#B8CBBE] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-[#101B14] flex items-center gap-1 truncate">
                        <User className="w-3.5 h-3.5 text-[#193824] shrink-0" />
                        <span className="truncate">{superadminProfile.full_name || 'Superadmin'}</span>
                      </p>
                      <p className="text-[11px] font-mono text-[#5A645D] truncate">
                        {superadminProfile.email || user?.email || 'superadmin@fizzdrop.com'}
                      </p>
                    </div>
                  </div>

                  {/* Account Settings & Controls */}
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsSuperadminMenuOpen(false);
                        handleTabChange('access-rights');
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-[#E3EDE5] text-[#101B14] font-semibold transition-colors cursor-pointer text-left"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#193824]" />
                      <span>Profile &amp; Access Rights</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenAccountSettings}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-[#E3EDE5] text-[#101B14] font-semibold transition-colors cursor-pointer text-left"
                    >
                      <Settings className="w-4 h-4 text-[#193824]" />
                      <span>Account Settings</span>
                    </button>
                  </div>

                  {/* Logout */}
                  <div className="pt-2 border-t border-[#D9CBB8]">
                    <button
                      type="button"
                      onClick={() => {
                        setIsSuperadminMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-rose-50 text-rose-700 font-bold transition-colors cursor-pointer text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Responsive Layout: Left Dual-Tone Navbar + Dynamic Workspace Canvas */}
      <div className={`max-w-[1720px] mx-auto px-3 sm:px-6 lg:px-8 ${activeTab === 'access-rights' ? 'py-2 sm:py-2.5' : 'py-5'} flex-1 w-full min-w-0`}>
        <div className="flex flex-row gap-2.5 sm:gap-4 lg:gap-6 items-start">
          {/* Superadmin Dual-Tone Floating/Fixed Navigation Rail */}
          <div className="sticky top-20 shrink-0 self-start z-30">
            <SuperadminSidebarNav
              activeTab={activeTab}
              onTabChange={handleTabChange}
              userEmail={user?.email}
              displayName={superadminProfile.full_name}
              avatarUrl={superadminProfile.profile_picture}
              unreadCount={unreadCount}
              onOpenProfile={handleOpenAccountSettings}
              onOpenDbConfig={() => setIsDbConfigOpen(true)}
              isDbConnected={dbStatus?.connected}
            />
          </div>

          {/* Dynamic Main Content Workspace */}
          <main className="flex-1 min-w-0 overflow-x-hidden" id="superadmin-main-content" aria-label="Main Operations Workspace">
            <Suspense fallback={<TabLoadingSkeleton />}>
              {activeTab === 'products' && <SuperadminProductCatalog />}
            {activeTab === 'merchandise' && <SuperadminMerchandiseCatalog />}
            {activeTab === 'free-stocks' && <SuperadminFreeStockManagement />}
            {activeTab === 'returned-products' && <SuperadminReturnedProducts />}
            {activeTab === 'requisitions' && <SuperadminRequisitionsHub />}
            {activeTab === 'access-rights' && <SuperadminAccessRights />}
            {activeTab === 'officials' && <SuperadminOfficials />}
            {activeTab === 'suppliers' && <SuperadminSupplierManagement />}
            {activeTab === 'sales-officers' && <SuperadminSalesOfficerManagement />}
            {activeTab === 'psr-officers' && <SuperadminPsrManagement />}
            {activeTab === 'deliveries' && <SuperadminDeliveryManagement showMap={false} initialSubTab="trips" />}
            {activeTab === 'fleet-tracker' && <SuperadminDeliveryManagement showMap={true} initialSubTab="map" />}
            {activeTab === 'logs' && <SuperadminCommercialLogs />}
            {activeTab === 'supplier-to-so' && <SuperadminSupplierToSoLogs />}
            {activeTab === 'outlets-history' && <SuperadminOutletsHistory />}
            {activeTab === 'wallet' && <SuperadminWallet />}
            {activeTab === 'login-audit' && <SuperadminLoginAudit />}
            {activeTab === 'tables' && (
              <DatabaseExplorer onOpenQueryWithTable={handleOpenQueryWithTable} />
            )}
            {activeTab === 'outlets' && <OutletManagement />}
            {activeTab === 'query' && (
              <SqlQueryConsole initialQuery={consoleInitialQuery} />
            )}
          </Suspense>
        </main>
        </div>
      </div>

      {/* Database Connection Config Modal */}
      {isDbConfigOpen && (
        <Suspense fallback={null}>
          <DatabaseConfigModal
            isOpen={isDbConfigOpen}
            onClose={() => setIsDbConfigOpen(false)}
            onConfigSaved={fetchTelemetry}
          />
        </Suspense>
      )}

      {/* Animated Account Settings Modal (Real Name + Profile Picture <= 100 KB) */}
      {isAccountSettingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4 animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-settings-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-2xl overflow-hidden animate-in zoom-in-95 slide-in-from-bottom-3 duration-200">
            <div className="px-5 py-4 bg-[#E3EDE5] border-b border-[#D9CBB8] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#193824] text-[#EBFFD8] flex items-center justify-center">
                  <Settings className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="account-settings-title" className="text-sm font-black text-[#101B14]">
                    Account Settings
                  </h3>
                  <p className="text-[11px] text-[#535E56]">
                    Update your Superadmin display name &amp; profile picture
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAccountSettingsOpen(false)}
                className="p-1.5 rounded-xl bg-white/80 hover:bg-white text-[#535E56] border border-[#D9CBB8] cursor-pointer"
                aria-label="Close Account Settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAccountSettings} className="p-5 space-y-4">
              {/* Profile Picture Upload + Preview */}
              <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-white border border-[#D9CBB8]">
                <img
                  src={editProfilePic || superadminLogo}
                  alt="Profile Preview"
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-[#B8CBBE] shrink-0 shadow-xs"
                />
                <div className="space-y-1.5 min-w-0 flex-1">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#193824] hover:bg-[#102618] text-white text-xs font-bold cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Picture</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProfilePicFileChange}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[10px] text-[#5A645D]">
                    Max size: <strong className="text-[#101B14]">100 KB</strong> (JPG, PNG, WebP)
                  </p>
                </div>
              </div>

              {/* Real Name */}
              <div>
                <label
                  htmlFor="superadmin-real-name"
                  className="block text-xs font-bold text-[#101B14] mb-1"
                >
                  Real Name *
                </label>
                <input
                  id="superadmin-real-name"
                  type="text"
                  required
                  maxLength={150}
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  placeholder="Enter your real name"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#D9CBB8] text-xs font-semibold text-[#101B14] focus:outline-none focus:ring-2 focus:ring-[#193824]/25"
                />
              </div>

              {accountSettingsMsg && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                    accountSettingsMsg.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {accountSettingsMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  )}
                  <span>{accountSettingsMsg.text}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D9CBB8]">
                <button
                  type="button"
                  onClick={() => setIsAccountSettingsOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-[#F2E6D5] border border-[#D9CBB8] text-xs font-bold text-[#535E56] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAccountSettings}
                  className="px-4 py-2 rounded-xl bg-[#193824] hover:bg-[#102618] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {savingAccountSettings ? 'Saving...' : 'Save Account Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperadminDashboard;
