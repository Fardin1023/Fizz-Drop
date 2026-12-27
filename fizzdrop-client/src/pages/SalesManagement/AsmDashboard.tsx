import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Layers,
  Building2,
  MapPin,
  Users,
  Target,
  DollarSign,
  Package,
  Calendar,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowUpRight,
  Send,
  FileText,
  RefreshCw,
  Search,
  Filter,
  Sparkles,
  ShieldCheck,
  Award,
  Truck,
  Percent,
  Store,
  Eye,
  ExternalLink,
  Plus,
  UserCheck,
  UserPlus,
  UserX,
  XCircle,
  AlertTriangle,
  Activity,
  Navigation,
  LogOut,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import asmLogo from '../../assets/img/asm-logo.jpg';
import { AsmSidebarNav } from './AsmSidebarNav';
import DeliveryFleetMap, { type VehicleDispatch } from '../../components/Map/DeliveryFleetMap';
import { useNotifications } from '../../hooks/useNotifications';
import { NotificationDropdown } from '../../components/Notifications/NotificationDropdown';
import { NotificationPopup } from '../../components/Notifications/NotificationPopup';
import { getNotificationDestination } from '../../utils/notificationRouter';
import { useAuth } from '../../context/AuthContext';
import AdminLogin from '../Admin/AdminLogin';

interface AreaSalesManager {
  id: number;
  code: string;
  name: string;
  email: string;
  phone: string;
  district_id: number;
  district_name: string;
  division: string;
  rsm_id: number;
  rsm_name?: string;
  target_sales: number;
}

interface RegionalSalesManager {
  id: number;
  code: string;
  name: string;
  email: string;
  phone: string;
  division: string;
  target_sales: number;
}

interface CityItem {
  city: string;
  outlets_count: number;
}

interface SalesOfficerItem {
  id: number;
  officer_code: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  assigned_area: string;
  status: string;
  monthly_target: number;
  outlet_count: number;
  psr_count: number;
  total_purchased_cases: number;
  outlet_channeled_cases: number;
  sales_cases: number;
  sales_revenue: number;
  profit_earned: number;
  loss_amount: number;
  stock_breakdown?: Array<{
    product_id: number;
    product_name?: string;
    brand?: string;
    flavor_variant?: string;
    size_volume?: string;
    category?: string;
    stock_req_cases: number;
    outlet_channeled_cases: number;
    total_cases: number;
    unit_price?: number;
    total_price?: number;
  }>;
}

interface SoActivityItem {
  activity_type: string;
  id: number;
  code: string;
  quantity: number;
  status: string;
  activity_time: string;
  is_so_purchase: boolean;
  product_name: string;
  brand: string;
  category: string;
  so_name: string;
  assigned_area: string;
  city: string;
}

interface ProductDemandItem {
  product_id: number;
  product_name: string;
  brand: string;
  category: string;
  sku: string;
  total_cases_demanded: number;
  total_demand_value: number;
}

interface SoSupplierSaleItem {
  so_id: number;
  so_name: string;
  officer_code: string;
  city: string;
  assigned_area: string;
  supplier_id?: number;
  supplier_name: string;
  cases_sold: number;
  worth_amount: number;
}

interface SalesManagerReport {
  id: number;
  report_type: string;
  asm_id: number;
  rsm_id: number;
  district_id: number;
  district_name: string;
  division: string;
  reporting_period: string;
  total_sales_cases: number;
  total_revenue: number;
  overall_profit: number;
  overall_loss: number;
  so_count: number;
  active_orders_count: number;
  product_demands_json?: string;
  so_activities_json?: string;
  so_supplier_sales_json?: string;
  notes: string;
  status: string;
  submitted_at: string;
}

const parseSoSupplierSales = (raw?: string): SoSupplierSaleItem[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const AsmDashboard: React.FC = () => {
  const { user, isAuthenticated, isAsm, isRsm, isSuperadmin, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [allAsms, setAllAsms] = useState<AreaSalesManager[]>([]);
  const [selectedAsmId, setSelectedAsmId] = useState<number | null>(null);
  const [selectedAsm, setSelectedAsm] = useState<AreaSalesManager | null>(null);
  const [supervisingRsm, setSupervisingRsm] = useState<RegionalSalesManager | null>(null);
  const [summary, setSummary] = useState<any>({});
  const [cities, setCities] = useState<CityItem[]>([]);
  const [salesOfficers, setSalesOfficers] = useState<SalesOfficerItem[]>([]);
  const [soActivities, setSoActivities] = useState<SoActivityItem[]>([]);
  const [productDemands, setProductDemands] = useState<ProductDemandItem[]>([]);
  const [soSupplierSales, setSoSupplierSales] = useState<SoSupplierSaleItem[]>([]);
  const [reports, setReports] = useState<SalesManagerReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRsmInfoOpen, setIsRsmInfoOpen] = useState(false);
  const [activitySearch, setActivitySearch] = useState('');
  const [activitySoFilter, setActivitySoFilter] = useState('ALL');
  const [activityDateFilter, setActivityDateFilter] = useState('');
  const activityDateInputRef = useRef<HTMLInputElement | null>(null);
  const [expandedStockSoIds, setExpandedStockSoIds] = useState<Record<number, boolean>>({});

  // Submit Report Modal State
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [reportPeriod, setReportPeriod] = useState<string>('November 2026');
  const [reportNotes, setReportNotes] = useState<string>('Consolidated district performance across cities and Sales Officers.');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [submitSuccessMsg, setSubmitSuccessMsg] = useState<string | null>(null);
  const [selectedReportViewer, setSelectedReportViewer] = useState<SalesManagerReport | null>(null);

  // PSR Route Allocation Requisitions State
  const [psrRequests, setPsrRequests] = useState<any[]>([]);
  const [pendingPsrCount, setPendingPsrCount] = useState<number>(0);
  const [availablePsrs, setAvailablePsrs] = useState<any[]>([]);
  const [loadingAvailablePsrs, setLoadingAvailablePsrs] = useState<boolean>(false);
  const [psrFilter, setPsrFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');

  // Third-Party PSR Recruitment Requests State
  const [recruitmentRequests, setRecruitmentRequests] = useState<any[]>([]);
  const [isRequestPsrModalOpen, setIsRequestPsrModalOpen] = useState<boolean>(false);
  const [reqCount, setReqCount] = useState<number>(1);
  const [reqTargetArea, setReqTargetArea] = useState<string>('');
  const [reqNotes, setReqNotes] = useState<string>('');
  const [submittingRecruitmentReq, setSubmittingRecruitmentReq] = useState<boolean>(false);

  // Approval & Rejection Modals State
  const [isApproveModalOpen, setIsApproveModalOpen] = useState<boolean>(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState<boolean>(false);
  const [selectedReqItem, setSelectedReqItem] = useState<any | null>(null);
  const [selectedPsrIdToAssign, setSelectedPsrIdToAssign] = useState<string>('');
  const [targetSubRouteForApprove, setTargetSubRouteForApprove] = useState<string>('');
  const [customApproveSubRoute, setCustomApproveSubRoute] = useState<string>('');
  const [isProvisioningNewPsr, setIsProvisioningNewPsr] = useState<boolean>(false);
  const [newPsrName, setNewPsrName] = useState<string>('');
  const [newPsrPhone, setNewPsrPhone] = useState<string>('');
  const [newPsrEmail, setNewPsrEmail] = useState<string>('');
  const [approvalNotes, setApprovalNotes] = useState<string>('');
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [actionToast, setActionToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // District PSR Roster (Activate / Deactivate / Reallocate under SOs)
  const [districtPsrs, setDistrictPsrs] = useState<any[]>([]);
  const [psrRosterSoFilter, setPsrRosterSoFilter] = useState<string>('ALL');
  const [togglingPsrId, setTogglingPsrId] = useState<number | null>(null);
  const [reallocatePsrItem, setReallocatePsrItem] = useState<any | null>(null);
  const [reallocSoId, setReallocSoId] = useState<string>('');
  const [reallocSubRoute, setReallocSubRoute] = useState<string>('');
  const [reallocSubmitting, setReallocSubmitting] = useState<boolean>(false);

  // Real-time Notifications strictly for ASM
  const {
    notifications: asmNotifications,
    unreadCount: asmUnreadCount,
    popupNotification: asmPopupNotification,
    dismissPopup: dismissAsmPopup,
    markAsRead: markAsmNotifRead,
    markAllAsRead: markAllAsmNotifRead,
    deleteNotification: deleteAsmNotif,
    clearOldNotifications: clearOldAsmNotifs,
  } = useNotifications('ASM', selectedAsmId || undefined, Boolean(selectedAsmId));

  const handleAsmNotificationClick = (n: any) => {
    if (n?.id && !n.is_read) {
      markAsmNotifRead(n.id);
    }
    const dest = getNotificationDestination(n, 'ASM');
    setActiveTab(dest.tab || 'psr-requests');
  };

  useEffect(() => {
    if (asmPopupNotification && asmPopupNotification.recipient_role === 'ASM' && selectedAsmId) {
      fetchAsmData(selectedAsmId, true);
    }
  }, [asmPopupNotification, selectedAsmId]);

  // District Map & Live Delivery Fleet State (Scoped strictly to selected ASM's district)
  const [fleetDispatches, setFleetDispatches] = useState<VehicleDispatch[]>([]);
  const [fleetTeams, setFleetTeams] = useState<any[]>([]);
  const [selectedFleetDispatch, setSelectedFleetDispatch] = useState<VehicleDispatch | null>(null);
  const [loadingFleet, setLoadingFleet] = useState<boolean>(false);
  const [allOutlets, setAllOutlets] = useState<any[]>([]);
  const [allSuppliers, setAllSuppliers] = useState<any[]>([]);

  const rawTab = searchParams.get('tab') || 'officers';
  const activeTab = rawTab === 'so-team' ? 'officers' : rawTab;

  const setActiveTab = (tab: string) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', tab);
    setSearchParams(params);
  };

  // Fetch all 64 ASMs initially
  useEffect(() => {
    const fetchAsms = async () => {
      try {
        const res = await fetch('http://localhost:8080/api/v1/sales-management/asm/all');
        if (res.ok) {
          const data = await res.json();
          if (data.asms && data.asms.length > 0) {
            setAllAsms(data.asms);
            const asmParam = searchParams.get('asmId');
            const authAsmId = isAsm && !isSuperadmin && user?.asm?.id ? user.asm.id : null;
            const defaultId = authAsmId ?? (asmParam ? Number(asmParam) : data.asms[0].id);
            setSelectedAsmId(defaultId);
          }
        }
      } catch (err) {
        console.error('Failed to load ASMs:', err);
      }
    };
    fetchAsms();
  }, []);

  useEffect(() => {
    if (isAsm && !isSuperadmin && user?.asm?.id) {
      setSelectedAsmId(user.asm.id);
    }
  }, [isAsm, isSuperadmin, user?.asm?.id]);

  // Fetch all outlets & suppliers once, then strictly filter in-memory to selected ASM's district
  useEffect(() => {
    fetch('http://localhost:8080/api/outlets')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setAllOutlets(data);
      })
      .catch(() => {});

    fetch('http://localhost:8080/api/v1/suppliers')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setAllSuppliers(data);
      })
      .catch(() => {});
  }, []);

  const districtOutlets = useMemo(() => {
    if (!selectedAsm) return [];
    const asmDistId = Number(selectedAsm.district_id || 0);
    const asmDistName = (selectedAsm.district_name || '').trim().toLowerCase();
    return allOutlets.filter((o: any) => {
      const oDistId = Number(o.district_id || o.DISTRICT_ID || 0);
      if (asmDistId > 0 && oDistId > 0) return oDistId === asmDistId;
      const oDistName = (o.district_name || o.DISTRICT_NAME || '').trim().toLowerCase();
      const oCity = (o.city || o.CITY || '').trim().toLowerCase();
      return asmDistName && (oDistName === asmDistName || oCity === asmDistName);
    });
  }, [allOutlets, selectedAsm]);

  const districtSuppliers = useMemo(() => {
    if (!selectedAsm) return [];
    const asmDistId = Number(selectedAsm.district_id || 0);
    const asmDistName = (selectedAsm.district_name || '').trim().toLowerCase();
    return allSuppliers.filter((s: any) => {
      const pId = Number(s.primary_district_id || s.district_id || 0);
      if (asmDistId > 0 && pId === asmDistId) return true;
      const dName = (s.district_name || s.primary_district_name || '').trim().toLowerCase();
      if (dName && dName === asmDistName) return true;
      if (typeof s.covered_district_ids === 'string') {
        const ids = s.covered_district_ids.split(',').map((x: string) => Number(x.trim()));
        if (asmDistId > 0 && ids.includes(asmDistId)) return true;
      }
      if (Array.isArray(s.assigned_districts)) {
        return s.assigned_districts.some(
          (d: any) => Number(d.id || d) === asmDistId || (d.name || '').trim().toLowerCase() === asmDistName
        );
      }
      return false;
    });
  }, [allSuppliers, selectedAsm]);

  const fetchAsmFleet = async (rsmId: number, asmId: number) => {
    try {
      setLoadingFleet(true);
      const [dispRes, teamsRes] = await Promise.all([
        fetch(`http://localhost:8080/api/v1/delivery/dispatches?rsmId=${rsmId}&asmId=${asmId}`),
        fetch(`http://localhost:8080/api/v1/delivery/teams?rsmId=${rsmId}&asmId=${asmId}`),
      ]);
      if (dispRes.ok) {
        const list: VehicleDispatch[] = await dispRes.json();
        const safeList = Array.isArray(list) ? list : [];
        setFleetDispatches(safeList);
        if (safeList.length > 0) {
          setSelectedFleetDispatch((prev) => (prev && safeList.find((d) => d.id === prev.id) ? prev : safeList[0]));
        } else {
          setSelectedFleetDispatch(null);
        }
      } else {
        setFleetDispatches([]);
      }
      if (teamsRes.ok) {
        const tData = await teamsRes.json();
        setFleetTeams(Array.isArray(tData) ? tData : []);
      } else {
        setFleetTeams([]);
      }
    } catch (err) {
      console.error('Failed to load ASM fleet data:', err);
    } finally {
      setLoadingFleet(false);
    }
  };

  useEffect(() => {
    if (selectedAsm?.rsm_id && selectedAsm?.id) {
      fetchAsmFleet(selectedAsm.rsm_id, selectedAsm.id);
    }
  }, [selectedAsm?.id, selectedAsm?.rsm_id]);

  useEffect(() => {
    if (activeTab === 'fleet-map' && selectedAsm?.rsm_id && selectedAsm?.id) {
      const interval = setInterval(() => {
        fetchAsmFleet(selectedAsm.rsm_id, selectedAsm.id);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [activeTab, selectedAsm?.id, selectedAsm?.rsm_id]);

  // Fetch specific ASM Dashboard details
  const fetchAsmData = async (asmId: number, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-management/asm/${asmId}/dashboard`);
      if (res.ok) {
        const data = await res.json();
        setSelectedAsm(data.asm);
        setSupervisingRsm(data.rsm);
        setSummary(data.summary || {});
        setCities(data.cities || []);
        setSalesOfficers(data.sales_officers || []);
        setSoActivities(data.so_activities || []);
        setProductDemands(data.product_demands || []);
        setSoSupplierSales(data.so_supplier_sales || []);
        setReports(data.reports || []);
        setPsrRequests(data.psr_requests || []);
        setDistrictPsrs(data.district_psrs || []);
        setPendingPsrCount(data.pending_psr_requests_count || 0);
      }
      fetchRecruitmentRequests(asmId);
    } catch (err) {
      if (!silent) console.error('Error loading ASM dashboard:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const fetchRecruitmentRequests = async (asmId: number) => {
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-management/asm/${asmId}/recruitment-requests`);
      if (res.ok) {
        const list = await res.json();
        setRecruitmentRequests(Array.isArray(list) ? list : []);
      }
    } catch (err) {
      console.error('Failed to load recruitment requests:', err);
    }
  };

  const handleSendRecruitmentRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsmId) return;
    setSubmittingRecruitmentReq(true);
    setActionToast(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-management/asm/${selectedAsmId}/recruitment-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestedCount: reqCount,
          targetArea: reqTargetArea.trim(),
          notes: reqNotes.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setActionToast({
          type: 'success',
          message: `PSR recruitment request (${data.request_code || data.requestCode || 'Submitted'}) sent to Third-Party Agency.`,
        });
        setIsRequestPsrModalOpen(false);
        setReqCount(1);
        setReqTargetArea('');
        setReqNotes('');
        fetchRecruitmentRequests(selectedAsmId);
        try {
          const ch = new BroadcastChannel('fizzdrop_realtime_events');
          ch.postMessage({ type: 'ASM_PSR_RECRUITMENT_REQUESTED', asmId: selectedAsmId });
          ch.close();
        } catch {}
      } else {
        setActionToast({ type: 'error', message: data.error || 'Failed to send PSR recruitment request.' });
      }
    } catch (err: any) {
      setActionToast({ type: 'error', message: err.message || 'Server error sending PSR request.' });
    } finally {
      setSubmittingRecruitmentReq(false);
    }
  };

  const fetchAvailablePsrs = async (asmId: number) => {
    try {
      setLoadingAvailablePsrs(true);
      const res = await fetch(`http://localhost:8080/api/v1/sales-management/asm/${asmId}/available-psrs`);
      if (res.ok) {
        const data = await res.json();
        setAvailablePsrs(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to load available PSRs:', err);
    } finally {
      setLoadingAvailablePsrs(false);
    }
  };

  const handleOpenApproveModal = (reqItem: any) => {
    setSelectedReqItem(reqItem);
    setSelectedPsrIdToAssign('');
    setTargetSubRouteForApprove(reqItem.sub_route || '');
    setCustomApproveSubRoute('');
    setIsProvisioningNewPsr(false);
    setNewPsrName('');
    setNewPsrPhone('');
    setNewPsrEmail('');
    setApprovalNotes(`Approved by Area Sales Manager for route '${reqItem.sub_route}'. PSR deployed and operational.`);
    setIsApproveModalOpen(true);
    if (selectedAsmId) {
      fetchAvailablePsrs(selectedAsmId);
    }
  };

  const handleConfirmApprove = async () => {
    if (!selectedReqItem) return;
    setActionLoading(true);
    setActionToast(null);
    try {
      const payload: any = {
        asm_notes: approvalNotes,
      };
      if (isProvisioningNewPsr) {
        if (!newPsrName.trim()) {
          setActionToast({ type: 'error', message: 'Please provide the name of the new representative.' });
          setActionLoading(false);
          return;
        }
        payload.new_psr_name = newPsrName.trim();
        payload.new_psr_phone = newPsrPhone.trim();
        payload.new_psr_email = newPsrEmail.trim();
      } else {
        if (!selectedPsrIdToAssign) {
          setActionToast({ type: 'error', message: 'Please select an existing representative or choose to recruit a new one.' });
          setActionLoading(false);
          return;
        }
        payload.psr_id = selectedPsrIdToAssign;
      }

      const chosenSubRoute =
        targetSubRouteForApprove === '__CUSTOM__'
          ? customApproveSubRoute.trim()
          : targetSubRouteForApprove.trim();
      if (!chosenSubRoute) {
        setActionToast({ type: 'error', message: 'Please select or enter a sub-route to allocate.' });
        setActionLoading(false);
        return;
      }
      payload.sub_route = chosenSubRoute;

      const res = await fetch(`http://localhost:8080/api/v1/sales-management/asm/psr-requests/${selectedReqItem.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setActionToast({ type: 'success', message: data.message || 'PSR successfully allocated to route!' });
        setIsApproveModalOpen(false);
        setSelectedReqItem(null);
        if (selectedAsmId) fetchAsmData(selectedAsmId);
        try {
          const ch = new BroadcastChannel('fizzdrop_realtime_events');
          ch.postMessage({ type: 'PSR_REQUEST_APPROVED', salesOfficerId: selectedReqItem?.sales_officer_id });
          ch.close();
        } catch {}
      } else {
        setActionToast({ type: 'error', message: data.error || 'Failed to approve request.' });
      }
    } catch (e: any) {
      setActionToast({ type: 'error', message: e.message || 'Server error approving request.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenRejectModal = (reqItem: any) => {
    setSelectedReqItem(reqItem);
    setRejectionReason('Insufficient territory budget / Route realignment pending.');
    setIsRejectModalOpen(true);
  };

  const handleConfirmReject = async () => {
    if (!selectedReqItem) return;
    setActionLoading(true);
    setActionToast(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-management/asm/psr-requests/${selectedReqItem.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectionReason }),
      });
      const data = await res.json();
      if (res.ok) {
        setActionToast({ type: 'success', message: data.message || 'Request rejected.' });
        setIsRejectModalOpen(false);
        setSelectedReqItem(null);
        if (selectedAsmId) fetchAsmData(selectedAsmId);
      } else {
        setActionToast({ type: 'error', message: data.error || 'Failed to reject request.' });
      }
    } catch (e: any) {
      setActionToast({ type: 'error', message: e.message || 'Server error rejecting request.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleTogglePsrStatus = async (psrItem: any) => {
    setTogglingPsrId(psrItem.id);
    setActionToast(null);
    try {
      const nextStatus = String(psrItem.status || '').toUpperCase() === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const res = await fetch(`http://localhost:8080/api/v1/sales-management/asm/psrs/${psrItem.id}/toggle-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (res.ok) {
        setActionToast({ type: 'success', message: data.message || `PSR status updated to ${nextStatus}.` });
        if (selectedAsmId) fetchAsmData(selectedAsmId, true);
      } else {
        setActionToast({ type: 'error', message: data.error || 'Failed to update PSR status.' });
      }
    } catch (err: any) {
      setActionToast({ type: 'error', message: err.message || 'Server error updating PSR status.' });
    } finally {
      setTogglingPsrId(null);
    }
  };

  const handleReallocatePsr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reallocatePsrItem || !reallocSoId || !reallocSubRoute.trim()) return;
    setReallocSubmitting(true);
    setActionToast(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-management/asm/psrs/${reallocatePsrItem.id}/reallocate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sales_officer_id: Number(reallocSoId),
          sub_route: reallocSubRoute.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setActionToast({ type: 'success', message: data.message || 'PSR reallocated successfully.' });
        setReallocatePsrItem(null);
        setReallocSoId('');
        setReallocSubRoute('');
        if (selectedAsmId) fetchAsmData(selectedAsmId, true);
      } else {
        setActionToast({ type: 'error', message: data.error || 'Failed to reallocate PSR.' });
      }
    } catch (err: any) {
      setActionToast({ type: 'error', message: err.message || 'Server error reallocating PSR.' });
    } finally {
      setReallocSubmitting(false);
    }
  };

  useEffect(() => {
    if (selectedAsmId) {
      fetchAsmData(selectedAsmId);
      const params = new URLSearchParams(searchParams);
      params.set('asmId', String(selectedAsmId));
      setSearchParams(params, { replace: true });
    }
  }, [selectedAsmId]);

  // Real-time background polling & focus refresh for ASM dashboard data
  useEffect(() => {
    if (!selectedAsmId) return;
    const refreshSilently = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchAsmData(selectedAsmId, true);
    };
    const interval = setInterval(refreshSilently, 4000);
    const onFocus = () => fetchAsmData(selectedAsmId, true);
    const onVisibility = () => {
      if (!document.hidden) fetchAsmData(selectedAsmId, true);
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('fizzdrop_realtime_events');
      channel.onmessage = (ev) => {
        if (
          ev.data?.type === 'PSR_RECRUITED_FOR_ASM' ||
          ev.data?.type === 'ASM_PSR_RECRUITMENT_REQUESTED' ||
          ev.data?.type === 'SO_PSR_REQUEST_SUBMITTED'
        ) {
          fetchAsmData(selectedAsmId, true);
        }
      };
    } catch {}
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      channel?.close();
    };
  }, [selectedAsmId]);

  // Group ASMs by Division for cleanly structured dropdown
  const asmsByDivision = useMemo(() => {
    const map = new Map<string, AreaSalesManager[]>();
    allAsms.forEach((a) => {
      const list = map.get(a.division) || [];
      list.push(a);
      map.set(a.division, list);
    });
    return Array.from(map.entries());
  }, [allAsms]);

  // Submit Combined Report to RSM
  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsmId) return;

    setSubmittingReport(true);
    setSubmitSuccessMsg(null);

    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-management/asm/${selectedAsmId}/submit-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period: reportPeriod,
          notes: reportNotes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to submit report');
      }

      setSubmitSuccessMsg(data.message || 'Combined report successfully transmitted to RSM!');
      fetchAsmData(selectedAsmId);
      setTimeout(() => {
        setIsSubmitModalOpen(false);
        setSubmitSuccessMsg(null);
      }, 1500);
    } catch (err: any) {
      console.error('Error submitting report:', err);
    } finally {
      setSubmittingReport(false);
    }
  };

  const targetAmount = selectedAsm?.target_sales ? Number(selectedAsm.target_sales) : 2500000;
  const currentRevenue = summary.total_revenue ? Number(summary.total_revenue) : 0;
  const achievementPct = targetAmount > 0 ? Math.min(100, Math.round((currentRevenue * 100) / targetAmount)) : 0;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F0F5F2] flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-[#588367]/30 border-t-[#193824] rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated || (!isAsm && !isRsm && !isSuperadmin)) {
    return <AdminLogin requiredRole="asm" />;
  }

  return (
    <div className="min-h-screen bg-[#F0F5F2] text-[#102618] flex flex-col font-sans selection:bg-[#6B9479] selection:text-white asm-theme">
      {/* Real-time Animated Notification Pop-up Window (ASM Only) */}
      <NotificationPopup
        notification={asmPopupNotification}
        onDismiss={dismissAsmPopup}
        onAction={handleAsmNotificationClick}
      />

      {/* Top Floating App Bar */}
      <header className="sticky top-0 z-40 bg-[#F0F5F2]/95 backdrop-blur-md border-b border-[#C8DCD0] px-4 sm:px-6 py-3 shadow-xs transition-all">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={asmLogo}
              alt="FizzDrop ASM Logo"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl object-cover shadow-sm border border-[#C8DCD0] shrink-0 transform hover:scale-105 transition-transform bg-white"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0] px-2 py-0.5 rounded-full">
                  District Command
                </span>
                <span className="text-xs text-[#607C6B] font-mono">64 Districts System</span>
              </div>
              <h1 className="text-base sm:text-lg font-black tracking-tight text-[#102618] flex items-center gap-1.5">
                <span>FizzDrop Area Sales Manager (ASM) Portal</span>
                <Sparkles className="w-4 h-4 text-[#588367] animate-pulse" />
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <div className="bg-[#DEEAE1] text-[#193824] text-xs font-mono font-bold rounded-xl border border-[#C8DCD0] px-3 py-2 shadow-2xs flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-[#193824]" />
              <span>{(summary.total_sales_cases ?? 0).toLocaleString()} Cases • ৳{(summary.total_revenue ?? 0).toLocaleString()}</span>
            </div>

            <div className="relative group">
              <div
                className="bg-white text-[#193824] text-xs font-bold rounded-xl border border-[#C8DCD0] px-3 py-2 shadow-2xs flex items-center gap-1.5 cursor-default"
                title={cities.map((c) => c.city).join(', ')}
              >
                <Building2 className="w-3.5 h-3.5 text-[#588367]" />
                <span>{cities.map((c) => c.city).join(', ') || `${cities.length} Cities`}</span>
              </div>
              {cities.length > 0 && (
                <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-0 sm:left-auto sm:right-0 top-full mt-2 z-40 w-64 rounded-xl bg-white border border-[#C8DCD0] shadow-xl p-3 text-xs space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#607C6B]">
                    Cities / Upazilas in {selectedAsm?.district_name}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {cities.map((c, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-[#DEEAE1]/70 border border-[#C8DCD0] text-[11px] font-bold text-[#193824]"
                      >
                        {c.city}{c.outlets_count > 0 ? ` (${c.outlets_count})` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <LoadingIndicator loading={Boolean(loading)} iconClassName="w-4 h-4" />

            <NotificationDropdown
              notifications={asmNotifications}
              unreadCount={asmUnreadCount}
              onMarkAsRead={markAsmNotifRead}
              onMarkAllAsRead={markAllAsmNotifRead}
              onDeleteNotification={deleteAsmNotif}
              onClearOldNotifications={clearOldAsmNotifs}
              onSelectNotification={handleAsmNotificationClick}
              isScrolled={true}
            />

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsRsmInfoOpen((prev) => !prev)}
                className="px-3.5 py-2 rounded-xl bg-[#193824] hover:bg-[#244833] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer active:scale-95"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#DEEAE1]" />
                <span>Regional Manager (RSM)</span>
                <ChevronDown className={`w-3.5 h-3.5 text-[#DEEAE1] transition-transform ${isRsmInfoOpen ? 'rotate-180' : ''}`} />
              </button>

              {isRsmInfoOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsRsmInfoOpen(false)}
                  />
                  <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 z-50 w-[calc(100vw-2rem)] max-w-sm sm:w-96 rounded-2xl bg-white border border-[#C8DCD0] shadow-2xl p-4 text-xs space-y-3 animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-center gap-3 pb-3 border-b border-[#C8DCD0]/70">
                      <img
                        src={asmLogo}
                        alt="ASM Emblem"
                        className="w-12 h-12 rounded-xl object-cover border border-[#C8DCD0] bg-white shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                          <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#193824] text-[#F0F5F2]">
                            {selectedAsm?.code || 'ASM'}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#DEEAE1] text-[#193824]">
                            {selectedAsm?.division || 'Division'} Division
                          </span>
                        </div>
                        <div className="text-sm font-black text-[#102618] truncate">
                          {selectedAsm?.name || 'Area Sales Manager'}
                        </div>
                        <div className="text-[11px] text-[#588367] font-semibold">
                          {selectedAsm?.district_name || 'District'} District
                        </div>
                      </div>
                    </div>

                    {supervisingRsm && (
                      <div className="p-2.5 rounded-xl bg-[#F5FAF7] border border-[#C8DCD0] space-y-0.5">
                        <div className="text-[10px] font-bold uppercase text-[#607C6B]">Supervising RSM</div>
                        <div className="font-bold text-[#193824]">
                          {supervisingRsm.name}{' '}
                          <span className="font-mono text-[#588367]">({supervisingRsm.code})</span>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 rounded-xl bg-[#FAFDFB] border border-[#C8DCD0]/60">
                        <div className="text-[10px] text-[#607C6B]">Email</div>
                        <div className="font-semibold text-[#193824] truncate" title={selectedAsm?.email}>
                          {selectedAsm?.email || '—'}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-[#FAFDFB] border border-[#C8DCD0]/60">
                        <div className="text-[10px] text-[#607C6B]">Phone</div>
                        <div className="font-semibold text-[#193824] font-mono">
                          {selectedAsm?.phone || '—'}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-[#FAFDFB] border border-[#C8DCD0]/60">
                        <div className="text-[10px] text-[#607C6B]">Cities / Upazilas</div>
                        <div className="font-black text-[#193824] font-mono">{cities.length}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-[#FAFDFB] border border-[#C8DCD0]/60">
                        <div className="text-[10px] text-[#607C6B]">Field Sales Officers</div>
                        <div className="font-black text-[#193824] font-mono">{salesOfficers.length}</div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 space-y-4 sm:space-y-6 overflow-x-hidden">

        {/* Action Toast Alert */}
        {actionToast && (
          <div
            className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between shadow-xs border ${
              actionToast.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {actionToast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{actionToast.message}</span>
            </div>
            <button
              onClick={() => setActionToast(null)}
              className="text-slate-500 hover:text-slate-800 font-bold ml-2 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}
        {/* Sidenavbar + Tab Content */}
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          <AsmSidebarNav
            activeTab={activeTab}
            onTabChange={(t) => setActiveTab(t)}
            asmName={selectedAsm?.name || 'Area Sales Manager'}
            asmCode={selectedAsm?.code || 'ASM'}
            districtName={selectedAsm?.district_name || 'District'}
            counts={{
              officers: salesOfficers.length,
              activity: soActivities.length,
              demands: productDemands.length,
              reports: reports.length,
              psrRequests: psrRequests.length,
              pendingPsr: pendingPsrCount,
              psrRoster: districtPsrs.length,
            }}
            onOpenSubmitReport={() => setIsSubmitModalOpen(true)}
            onLogout={() => {
              logout();
              navigate('/admin/login');
            }}
          />

          {/* Main Tab Content */}
          <div className="flex-1 min-w-0 w-full space-y-5">

        {/* ========================================================================= */}
        {/* TAB 1: CITIES & SALES OFFICERS (SO) */}
        {/* ========================================================================= */}
        {activeTab === 'officers' && (
          <div className="space-y-6">

            {/* Merged Section: SO, Supplier, Rate & Outlet Product Sales Table (Restricted to this ASM) */}
            <div className="bg-white rounded-3xl border border-[#C8DCD0] shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-[#C8DCD0]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F5FAF7]">
                <div>
                  <h3 className="text-base font-black text-[#102618] tracking-tight flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#193824]" />
                    <span>SO, Supplier &amp; Outlet Sales Ledger</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0]">
                      {selectedAsm?.district_name || 'ASM'} Only
                    </span>
                  </h3>
                  <p className="text-[11px] text-[#607C6B] mt-0.5">
                    Shows which SO&apos;s supplier sold how many products, at what rate, and to which outlet (strictly restricted to this ASM).
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#607C6B] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={activitySearch}
                      onChange={(e) => setActivitySearch(e.target.value)}
                      placeholder="Search SO, supplier, product, outlet..."
                      className="w-full sm:w-52 pl-8 pr-3 py-1.5 rounded-xl border border-[#C8DCD0] bg-white text-xs text-[#102618] focus:outline-none focus:ring-2 focus:ring-[#588367]"
                    />
                  </div>
                  <div className="relative flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const el = activityDateInputRef.current as any;
                        if (el) {
                          if (typeof el.showPicker === 'function') {
                            el.showPicker();
                          } else {
                            el.focus();
                            el.click();
                          }
                        }
                      }}
                      title="Pick a date from calendar"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl border border-[#C8DCD0] bg-white text-xs font-semibold text-[#193824] hover:bg-[#F5FAF7] focus:outline-none focus:ring-2 focus:ring-[#588367] cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#588367]" />
                      <span>
                        {activityDateFilter
                          ? new Date(`${activityDateFilter}T00:00:00`).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })
                          : 'Calendar'}
                      </span>
                    </button>
                    <input
                      ref={activityDateInputRef}
                      type="date"
                      tabIndex={-1}
                      aria-hidden="true"
                      value={activityDateFilter}
                      onChange={(e) => setActivityDateFilter(e.target.value)}
                      className="absolute left-0 top-0 w-full h-full opacity-0 pointer-events-none"
                    />
                    {activityDateFilter && (
                      <button
                        type="button"
                        onClick={() => setActivityDateFilter('')}
                        title="Clear date filter"
                        className="px-2 py-1.5 rounded-xl border border-[#C8DCD0] bg-white text-[11px] font-bold text-[#607C6B] hover:text-[#102618] hover:bg-[#DEEAE1]/50"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <select
                    value={activitySoFilter}
                    onChange={(e) => setActivitySoFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-[#C8DCD0] bg-white text-xs font-semibold text-[#193824]"
                  >
                    <option value="ALL">All SOs ({salesOfficers.length})</option>
                    {salesOfficers.map((so) => (
                      <option key={so.id} value={String(so.id)}>
                        {so.name} ({so.officer_code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(() => {
                const filteredActs = soActivities.filter((act: any) => {
                  const q = activitySearch.trim().toLowerCase();
                  const matchesSearch =
                    !q ||
                    String(act.so_name || '').toLowerCase().includes(q) ||
                    String(act.supplier_name || '').toLowerCase().includes(q) ||
                    String(act.product_name || '').toLowerCase().includes(q) ||
                    String(act.outlet_name || '').toLowerCase().includes(q) ||
                    String(act.code || '').toLowerCase().includes(q);
                  const matchesSo =
                    activitySoFilter === 'ALL' || String(act.so_id || '') === activitySoFilter;
                  let matchesDate = true;
                  if (activityDateFilter) {
                    if (!act.activity_time) {
                      matchesDate = false;
                    } else {
                      const d = new Date(act.activity_time);
                      if (Number.isNaN(d.getTime())) {
                        matchesDate = String(act.activity_time).slice(0, 10) === activityDateFilter;
                      } else {
                        const yyyy = d.getFullYear();
                        const mm = String(d.getMonth() + 1).padStart(2, '0');
                        const dd = String(d.getDate()).padStart(2, '0');
                        matchesDate = `${yyyy}-${mm}-${dd}` === activityDateFilter;
                      }
                    }
                  }
                  return matchesSearch && matchesSo && matchesDate;
                });

                if (filteredActs.length === 0) {
                  return (
                    <div className="p-10 text-center text-xs text-[#607C6B] italic">
                      No sales or activity records found for this ASM.
                    </div>
                  );
                }

                return (
                  <>
                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-[#C8DCD0]/60">
                      {filteredActs.map((act: any, idx: number) => {
                        const qty = Number(act.quantity || 0);
                        const rate = Number(act.unit_rate || 0);
                        const totalAmt = Number(act.total_amount || qty * rate);
                        return (
                          <div key={`m-act-${idx}`} className="p-3.5 space-y-2 text-xs">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-mono font-bold text-[#102618]">{act.code}</div>
                                <div className="font-bold text-[#193824]">{act.product_name || 'Product'}</div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0]">
                                {act.status || 'LOGGED'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#365340] space-y-0.5">
                              <div>
                                <span className="text-[#607C6B]">SO: </span>
                                <strong>{act.so_name}</strong> ({act.so_code || act.assigned_area})
                              </div>
                              <div>
                                <span className="text-[#607C6B]">Supplier: </span>
                                <strong>{act.supplier_name || 'Assigned Supplier'}</strong>
                              </div>
                              <div>
                                <span className="text-[#607C6B]">Outlet: </span>
                                <strong>{act.outlet_name || 'Direct / SO Stock'}</strong>
                              </div>
                            </div>
                            <div className="flex items-center justify-between font-mono pt-1 border-t border-[#C8DCD0]/40">
                              <span className="text-[#588367] font-bold">
                                {qty} cases @ ৳{rate.toFixed(2)}
                              </span>
                              <span className="font-black text-[#102618]">
                                ৳{totalAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#193824] text-[#F0F5F2]">
                            <th className="py-2.5 px-3 font-bold border border-[#244833] whitespace-nowrap">Date &amp; Code</th>
                            <th className="py-2.5 px-3 font-bold border border-[#244833]">Sales Officer (SO)</th>
                            <th className="py-2.5 px-3 font-bold border border-[#244833]">Supplier</th>
                            <th className="py-2.5 px-3 font-bold border border-[#244833]">Product</th>
                            <th className="py-2.5 px-3 font-bold border border-[#244833] text-center whitespace-nowrap">Qty</th>
                            <th className="py-2.5 px-3 font-bold border border-[#244833] text-right whitespace-nowrap">Rate</th>
                            <th className="py-2.5 px-3 font-bold border border-[#244833] text-right whitespace-nowrap">Total</th>
                            <th className="py-2.5 px-3 font-bold border border-[#244833]">Outlet</th>
                            <th className="py-2.5 px-3 font-bold border border-[#244833] text-center whitespace-nowrap">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredActs.map((act: any, idx: number) => {
                            const qty = Number(act.quantity || 0);
                            const rate = Number(act.unit_rate || 0);
                            const totalAmt = Number(act.total_amount || qty * rate);
                            const dt = act.activity_time ? new Date(act.activity_time).toLocaleDateString('en-GB') : '—';
                            return (
                              <tr key={`d-act-${idx}`} className="hover:bg-[#F5FAF7] transition-colors">
                                <td className="py-2.5 px-3 border border-[#C8DCD0]/70 whitespace-nowrap">
                                  <div className="font-mono font-bold text-[#102618]">{act.code}</div>
                                  <div className="text-[10px] font-mono text-[#607C6B]">{dt}</div>
                                </td>
                                <td className="py-2.5 px-3 border border-[#C8DCD0]/70">
                                  <div className="font-bold text-[#102618]">{act.so_name}</div>
                                  <div className="text-[10px] text-[#607C6B]">
                                    {act.so_code ? `${act.so_code} • ` : ''}
                                    {act.assigned_area}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 border border-[#C8DCD0]/70 font-semibold text-[#193824]">
                                  {act.supplier_name || 'Assigned Supplier'}
                                </td>
                                <td className="py-2.5 px-3 border border-[#C8DCD0]/70">
                                  <div className="font-bold text-[#102618]">{act.product_name || 'Product'}</div>
                                  {act.size_volume && <div className="text-[10px] text-[#607C6B]">{act.size_volume}</div>}
                                </td>
                                <td className="py-2.5 px-3 text-center font-mono font-bold text-[#193824] border border-[#C8DCD0]/70 whitespace-nowrap">
                                  {qty} cases
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-[#365340] border border-[#C8DCD0]/70 whitespace-nowrap">
                                  ৳{rate.toFixed(2)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-800 border border-[#C8DCD0]/70 whitespace-nowrap">
                                  ৳{totalAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="py-2.5 px-3 border border-[#C8DCD0]/70">
                                  <div className="font-semibold text-[#102618]">{act.outlet_name || 'Direct / SO Stock'}</div>
                                  {act.outlet_branch && <div className="text-[10px] text-[#607C6B]">{act.outlet_branch}</div>}
                                </td>
                                <td className="py-2.5 px-3 text-center border border-[#C8DCD0]/70 whitespace-nowrap">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0]">
                                    {act.status || 'LOGGED'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB: SO LOG (Tabular Sales Officers Directory) */}
        {activeTab === 'so-log' && (
          <div className="bg-white rounded-3xl border border-[#C8DCD0] shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#C8DCD0]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F5FAF7]">
              <div>
                <h3 className="text-base font-black text-[#102618] tracking-tight flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#193824]" />
                  <span>SO Log — Sales Officers under {selectedAsm?.district_name}</span>
                </h3>
                <p className="text-[11px] text-[#607C6B] mt-0.5">
                  The ASM monitors each Sales Officer&apos;s stock demands, outlet channeling, profit, claims, and coverage.
                </p>
              </div>
              <Link
                to="/sales-officer"
                className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#DEEAE1] text-[#193824] text-xs font-bold transition inline-flex items-center gap-1.5 border border-[#C8DCD0] shadow-2xs w-fit"
              >
                <span>Open SO Dashboard</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#607C6B]" />
              </Link>
            </div>

            {salesOfficers.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#607C6B] italic">
                No Sales Officers deployed yet for {selectedAsm?.district_name}.
              </div>
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-[#C8DCD0]/60">
                  {salesOfficers.map((so) => {
                    const isStockExpanded = !!expandedStockSoIds[so.id];
                    const breakdown = so.stock_breakdown || [];
                    return (
                      <div key={`m-so-${so.id}`} className="p-3.5 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono font-bold text-[#193824]">{so.officer_code}</div>
                            <div className="font-black text-[#102618] text-sm">{so.name}</div>
                            <div className="text-[11px] text-[#607C6B]">{so.city} • {so.assigned_area}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0]">
                            {so.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#365340]">
                          {so.email} • <span className="font-mono">{so.phone}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#F5FAF7] border border-[#C8DCD0]/60 font-mono text-[11px]">
                          <div>
                            <span className="text-[#607C6B] block text-[10px]">Outlets Channeled</span>
                            <strong className="text-[#102618]">{so.outlet_channeled_cases ?? 0} cs</strong>
                          </div>
                          <div>
                            <span className="text-[#607C6B] block text-[10px]">Profit Earned</span>
                            <strong className="text-[#2E7D46]">৳{(so.profit_earned ?? 0).toLocaleString()}</strong>
                          </div>
                          <div>
                            <span className="text-[#607C6B] block text-[10px]">Loss / Claims</span>
                            <strong className="text-[#b91c1c]">৳{(so.loss_amount ?? 0).toLocaleString()}</strong>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[11px] text-[#607C6B] font-mono">
                            {so.outlet_count ?? 0} Retail Outlets • {so.psr_count ?? 0} Pre-Sales Reps (PSR)
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedStockSoIds((prev) => ({ ...prev, [so.id]: !prev[so.id] }))}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#C8DCD0] bg-white text-[11px] font-bold text-[#193824] hover:bg-[#DEEAE1]/60"
                          >
                            <Package className="w-3 h-3 text-[#588367]" />
                            <span>Stock Breakdown</span>
                            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isStockExpanded ? 'rotate-180' : ''}`} />
                          </button>
                        </div>
                        {isStockExpanded && (
                          <div className="mt-2 p-2.5 rounded-xl bg-[#F5FAF7] border border-[#C8DCD0] space-y-1.5">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[#607C6B]">
                              Product-wise Stock Breakdown
                            </div>
                            {breakdown.length === 0 ? (
                              <div className="text-[11px] text-[#607C6B] italic">No product stock records found for this SO.</div>
                            ) : (
                              <div className="divide-y divide-[#C8DCD0]/60">
                                {breakdown.map((item) => (
                                  <div key={`m-bd-${so.id}-${item.product_id}`} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                                    <div>
                                      <div className="font-bold text-[#102618]">
                                        {item.product_name || `${item.brand || ''} ${item.flavor_variant || ''}`.trim() || `Product #${item.product_id}`}
                                      </div>
                                      {item.size_volume && <div className="text-[10px] text-[#607C6B]">{item.size_volume}</div>}
                                    </div>
                                    <div className="text-right font-mono">
                                      <div className="font-bold text-[#193824]">
                                        {item.outlet_channeled_cases ?? item.total_cases ?? 0} cs @ ৳{Number(item.unit_price ?? 0).toFixed(2)}
                                      </div>
                                      <div className="text-[10px] font-black text-[#2E7D46]">
                                        Total: ৳{Number(item.total_price ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#193824] text-[#F0F5F2]">
                        <th className="py-2.5 px-3 font-bold border border-[#244833] whitespace-nowrap">SO Code &amp; Name</th>
                        <th className="py-2.5 px-3 font-bold border border-[#244833]">City &amp; Area</th>
                        <th className="py-2.5 px-3 font-bold border border-[#244833]">Contact</th>
                        <th className="py-2.5 px-3 font-bold border border-[#244833] text-center whitespace-nowrap">Outlets Channeled</th>
                        <th className="py-2.5 px-3 font-bold border border-[#244833] text-right whitespace-nowrap">Profit Earned</th>
                        <th className="py-2.5 px-3 font-bold border border-[#244833] text-right whitespace-nowrap">Loss / Claims</th>
                        <th className="py-2.5 px-3 font-bold border border-[#244833] text-center whitespace-nowrap">Outlets &amp; PSRs</th>
                        <th className="py-2.5 px-3 font-bold border border-[#244833] text-center whitespace-nowrap">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {salesOfficers.map((so) => {
                        const isStockExpanded = !!expandedStockSoIds[so.id];
                        const breakdown = so.stock_breakdown || [];
                        return (
                          <React.Fragment key={so.id}>
                            <tr className="hover:bg-[#F5FAF7] transition-colors">
                              <td className="py-2.5 px-3 border border-[#C8DCD0]/70 whitespace-nowrap">
                                <div className="font-mono font-bold text-[#193824]">{so.officer_code}</div>
                                <div className="font-black text-[#102618]">{so.name}</div>
                              </td>
                              <td className="py-2.5 px-3 border border-[#C8DCD0]/70">
                                <div className="font-semibold text-[#102618]">{so.city}</div>
                                <div className="text-[10px] text-[#607C6B]">{so.assigned_area}</div>
                              </td>
                              <td className="py-2.5 px-3 border border-[#C8DCD0]/70">
                                <div className="font-mono text-[#365340]">{so.email}</div>
                                <div className="text-[10px] font-mono text-[#607C6B]">{so.phone}</div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold text-[#193824] border border-[#C8DCD0]/70 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setExpandedStockSoIds((prev) => ({ ...prev, [so.id]: !prev[so.id] }))}
                                  title="Toggle detailed stock breakdown"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-[#DEEAE1]/70 transition cursor-pointer"
                                >
                                  <span>{so.outlet_channeled_cases ?? 0} cs</span>
                                  <ChevronDown className={`w-3.5 h-3.5 text-[#588367] transition-transform ${isStockExpanded ? 'rotate-180' : ''}`} />
                                </button>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-black text-[#2E7D46] border border-[#C8DCD0]/70 whitespace-nowrap">
                                ৳{(so.profit_earned ?? 0).toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-[#b91c1c] border border-[#C8DCD0]/70 whitespace-nowrap">
                                ৳{(so.loss_amount ?? 0).toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono text-[#365340] border border-[#C8DCD0]/70 whitespace-nowrap">
                                <div>{so.outlet_count ?? 0} Outlets</div>
                                <div className="text-[10px] text-[#607C6B]">{so.psr_count ?? 0} PSRs</div>
                              </td>
                              <td className="py-2.5 px-3 text-center border border-[#C8DCD0]/70 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DEEAE1] text-[#2E7D46] border border-[#C8DCD0]">
                                  {so.status}
                                </span>
                              </td>
                            </tr>
                            {isStockExpanded && (
                              <tr className="bg-[#F5FAF7]">
                                <td colSpan={8} className="p-3 border border-[#C8DCD0]/70">
                                  <div className="rounded-xl bg-white border border-[#C8DCD0] p-3">
                                    <div className="flex items-center justify-between mb-2">
                                      <span className="text-[11px] font-black text-[#102618] flex items-center gap-1.5">
                                        <Package className="w-3.5 h-3.5 text-[#588367]" />
                                        Detailed Stock Breakdown — {so.name} ({so.officer_code})
                                      </span>
                                      <span className="text-[10px] font-mono text-[#607C6B]">
                                        {breakdown.length} Product{breakdown.length === 1 ? '' : 's'}
                                      </span>
                                    </div>
                                    {breakdown.length === 0 ? (
                                      <div className="text-xs text-[#607C6B] italic py-2">
                                        No product stock records found for this Sales Officer.
                                      </div>
                                    ) : (
                                      <table className="w-full text-left text-[11px] border-collapse">
                                        <thead>
                                          <tr className="bg-[#DEEAE1]/70 text-[#193824]">
                                            <th className="py-1.5 px-2.5 font-bold border border-[#C8DCD0]">Product</th>
                                            <th className="py-1.5 px-2.5 font-bold border border-[#C8DCD0]">Pack / Size</th>
                                            <th className="py-1.5 px-2.5 font-bold border border-[#C8DCD0] text-center">Quantity Sold</th>
                                            <th className="py-1.5 px-2.5 font-bold border border-[#C8DCD0] text-right">Unit Price</th>
                                            <th className="py-1.5 px-2.5 font-bold border border-[#C8DCD0] text-right">Total Price</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {breakdown.map((item) => (
                                            <tr key={`bd-${so.id}-${item.product_id}`} className="hover:bg-[#F5FAF7]">
                                              <td className="py-1.5 px-2.5 border border-[#C8DCD0]/70 font-bold text-[#102618]">
                                                {item.product_name || `${item.brand || ''} ${item.flavor_variant || ''}`.trim() || `Product #${item.product_id}`}
                                              </td>
                                              <td className="py-1.5 px-2.5 border border-[#C8DCD0]/70 text-[#607C6B]">
                                                {item.size_volume || item.category || 'Standard'}
                                              </td>
                                              <td className="py-1.5 px-2.5 border border-[#C8DCD0]/70 text-center font-mono font-bold text-[#102618]">
                                                {item.outlet_channeled_cases ?? item.total_cases ?? 0} cs
                                              </td>
                                              <td className="py-1.5 px-2.5 border border-[#C8DCD0]/70 text-right font-mono text-[#365340]">
                                                ৳{Number(item.unit_price ?? 0).toFixed(2)}
                                              </td>
                                              <td className="py-1.5 px-2.5 border border-[#C8DCD0]/70 text-right font-mono font-black text-[#2E7D46]">
                                                ৳{Number(item.total_price ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: PRODUCT DEMANDS IN DISTRICT */}
        {/* ========================================================================= */}
        {activeTab === 'demands' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-black text-[#102618] tracking-tight flex items-center gap-2">
                <span>Product Demands in {selectedAsm?.district_name} District</span>
                <span className="text-xs bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0] px-2.5 py-0.5 rounded-full font-mono font-bold">
                  {productDemands.length} Products
                </span>
              </h3>
              <p className="text-xs text-[#607C6B]">
                Detailed demand breakdown by category and brand requested across retail outlets in this district.
              </p>
            </div>

            <div className="rounded-3xl bg-white border border-[#C8DCD0] overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#DEEAE1] text-[#193824] font-bold uppercase tracking-wider border-b border-[#C8DCD0]">
                  <tr>
                    <th className="p-3.5">Beverage Product</th>
                    <th className="p-3.5">Category & Brand</th>
                    <th className="p-3.5">Product SKU</th>
                    <th className="p-3.5 text-right">Demanded Cases</th>
                    <th className="p-3.5 text-right">Wholesale Value (৳)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C8DCD0]">
                  {productDemands.map((p) => (
                    <tr key={p.product_id} className="hover:bg-[#F5FAF7] transition">
                      <td className="p-3.5 font-bold text-[#102618] flex items-center gap-2">
                        <Package className="w-3.5 h-3.5 text-[#588367] shrink-0" />
                        <span>{p.product_name}</span>
                      </td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded-full bg-[#DEEAE1] text-[#193824] font-medium text-[11px]">
                          {p.brand} • {p.category}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono text-[#607C6B]">{p.sku}</td>
                      <td className="p-3.5 text-right font-mono font-black text-[#588367] text-sm">
                        {p.total_cases_demanded} cs
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-[#102618]">
                        ৳{Number(p.total_demand_value).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {productDemands.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-[#607C6B] italic">
                        No product demands logged yet in {selectedAsm?.district_name}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: REPORTS SUBMITTED TO RSM */}
        {/* ========================================================================= */}
        {activeTab === 'reports' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-[#102618] tracking-tight flex items-center gap-2">
                  <span>Reports Given to Regional Sales Manager</span>
                  <span className="text-xs bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0] px-2.5 py-0.5 rounded-full font-mono font-bold">
                    {reports.length} Reports
                  </span>
                </h3>
                <p className="text-xs text-[#607C6B]">
                  Consolidated reports transmitted from this ASM to Regional Sales Manager {supervisingRsm?.name} ({selectedAsm?.division} Division).
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-[#193824] hover:bg-[#244833] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Combined Report</span>
              </button>
            </div>

            <div className="space-y-3">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-5 rounded-3xl bg-white border border-[#C8DCD0] hover:border-[#6B9479] transition space-y-3 shadow-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black uppercase px-2.5 py-0.5 rounded-lg bg-[#193824] text-white font-mono shadow-xs">
                        {rep.reporting_period}
                      </span>
                      <span className="text-xs text-[#607C6B]">Division: {rep.division}</span>
                    </div>
                    <span className="text-[11px] font-mono text-[#607C6B]">
                      Submitted: {new Date(rep.submitted_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-[#F5FAF7] border border-[#C8DCD0] font-mono text-xs">
                    <div>
                      <span className="text-[10px] text-[#607C6B] block uppercase">Sales Volume</span>
                      <span className="font-bold text-[#102618]">{rep.total_sales_cases} Cases</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#607C6B] block uppercase">Revenue</span>
                      <span className="font-bold text-[#588367]">৳{Number(rep.total_revenue).toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#607C6B] block uppercase">Overall Profit</span>
                      <span className="font-bold text-[#2E7D46]">৳{Number(rep.overall_profit).toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#607C6B] block uppercase">Overall Loss</span>
                      <span className="font-bold text-[#b91c1c]">৳{Number(rep.overall_loss).toLocaleString()}</span>
                    </div>
                  </div>

                  {rep.notes && (
                    <div className="p-3 rounded-xl bg-[#F5FAF7] text-xs text-[#365340] italic border border-[#C8DCD0]">
                      "{rep.notes}"
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-[#2E7D46] font-bold uppercase tracking-wider flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#2E7D46]" />
                      <span>Transmitted to Regional Sales Manager</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedReportViewer(rep)}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#DEEAE1] text-[#193824] text-xs font-bold transition cursor-pointer flex items-center gap-1 border border-[#C8DCD0] shadow-xs"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#588367]" />
                      <span>View Full Report</span>
                    </button>
                  </div>
                </div>
              ))}

              {reports.length === 0 && (
                <div className="p-10 text-center rounded-3xl bg-white border border-[#C8DCD0] text-[#607C6B] space-y-3 shadow-xs">
                  <FileText className="w-8 h-8 text-[#A9C2AF] mx-auto" />
                  <p className="font-bold text-sm text-[#102618]">No Reports Submitted for {selectedAsm?.district_name} Yet</p>
                  <p className="text-xs">
                    Click "Submit Combined Report to RSM" above to compile this district's sales, product demands, and profit/loss and send it to your RSM.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 5: PSR ROUTE ALLOCATION & REPLACEMENT REQUISITIONS */}
        {/* ========================================================================= */}
        {activeTab === 'psr-requests' && (
          <div className="space-y-6">
            {/* Action Buttons Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <LoadingIndicator loading={Boolean(loading)} iconClassName="w-3.5 h-3.5" />
              <button
                type="button"
                onClick={() => {
                  setReqCount(1);
                  setReqTargetArea(selectedAsm?.district_name ? `${selectedAsm.district_name} Territory` : '');
                  setReqNotes('');
                  setIsRequestPsrModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#102618] font-bold text-xs shadow-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Request PSR from Third-Party</span>
              </button>
              <a
                href="/psr-recruitment"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl bg-[#193824] hover:bg-[#244833] text-white font-semibold text-xs transition-all flex items-center gap-1.5 shadow-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Third-Party Portal</span>
              </a>
            </div>

            {/* Third-Party PSR Recruitment Requests Tracker */}
            <div className="rounded-3xl bg-white border border-[#C8DCD0] shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#C8DCD0]/70 bg-[#F5FAF7] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-[#102618] flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#2E7D46]" />
                    <span>Third-Party PSR Recruitment Requests ({recruitmentRequests.length})</span>
                  </h4>
                  <p className="text-[11px] text-[#607C6B]">
                    Requests sent to the Third-Party Recruitment Agency and PSRs provisioned back to {selectedAsm?.district_name}.
                  </p>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#DEEAE1] text-[#193824]">
                  {recruitmentRequests.filter((r) => r.status === 'FULFILLED').length} Fulfilled • {recruitmentRequests.filter((r) => r.status === 'PENDING').length} Pending
                </span>
              </div>
              {recruitmentRequests.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#607C6B]">
                  No recruitment requests sent yet. Click <strong>Request PSR from Third-Party</strong> above to request new field PSRs.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500 sticky top-0">
                      <tr>
                        <th className="py-2.5 px-4">Request Code</th>
                        <th className="py-2.5 px-4">Target Area</th>
                        <th className="py-2.5 px-4 text-center">Requested</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4">PSR Sent by Third-Party</th>
                        <th className="py-2.5 px-4">Requested On</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recruitmentRequests.map((req) => (
                        <tr key={req.id} className="hover:bg-[#F5FAF7]/60">
                          <td className="py-2.5 px-4 font-mono font-bold text-[#193824]">{req.request_code}</td>
                          <td className="py-2.5 px-4 text-slate-700">{req.target_area || req.district_name || '—'}</td>
                          <td className="py-2.5 px-4 text-center font-mono font-bold">{req.requested_count || 1}</td>
                          <td className="py-2.5 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              req.status === 'FULFILLED'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-100 text-amber-800 border border-amber-200'
                            }`}>
                              {req.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-4">
                            {req.status === 'FULFILLED' ? (
                              <div className="space-y-0.5">
                                <div>
                                  <span className="font-bold text-[#102618]">{req.live_psr_name || req.assigned_psr_name}</span>
                                  <span className="ml-1.5 font-mono text-[10px] text-[#2E7D46] bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                    {req.live_psr_code || req.assigned_psr_code}
                                  </span>
                                </div>
                                <div className="text-[10px]">
                                  {req.live_psr_so_id ? (
                                    <span className="text-emerald-700 font-semibold">
                                      Allocated to route: {req.live_psr_route || 'Assigned'}
                                    </span>
                                  ) : (
                                    <span className="text-amber-700 font-semibold">
                                      Available in ASM pool — ready for route allocation
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">Awaiting Third-Party Agency...</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-slate-500 font-mono text-[11px]">
                            {req.created_at ? new Date(req.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#607C6B] mr-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                <span>Filter Requisitions:</span>
              </span>

              {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => {
                const count = st === 'ALL'
                  ? psrRequests.length
                  : psrRequests.filter((r) => r.status === st).length;
                const isCurrent = psrFilter === st;

                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPsrFilter(st)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      isCurrent
                        ? st === 'PENDING'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : st === 'APPROVED'
                          ? 'bg-[#193824] text-white shadow-xs'
                          : st === 'REJECTED'
                          ? 'bg-rose-700 text-white shadow-xs'
                          : 'bg-slate-900 text-white shadow-xs'
                        : 'bg-white hover:bg-[#DEEAE1] text-[#365340] border border-[#C8DCD0] shadow-xs'
                    }`}
                  >
                    <span>{st === 'ALL' ? 'All Requests' : st}</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${isCurrent ? 'bg-white/25 text-white' : 'bg-[#DEEAE1] text-[#193824]'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Requisitions List */}
            {(() => {
              const displayed = psrRequests.filter((r) => {
                if (psrFilter === 'ALL') return true;
                return r.status === psrFilter;
              });

              if (displayed.length === 0) {
                return (
                  <div className="p-10 text-center rounded-3xl bg-white border border-[#C8DCD0] text-[#607C6B] space-y-2 shadow-xs">
                    <UserCheck className="w-8 h-8 text-[#A9C2AF] mx-auto" />
                    <p className="font-bold text-sm text-[#102618]">
                      No {psrFilter === 'ALL' ? '' : psrFilter} PSR route requisitions found
                    </p>
                    <p className="text-xs">
                      When Sales Officers under {selectedAsm?.district_name} deactivate a PSR, their vacant route replacement requests will appear here.
                    </p>
                  </div>
                );
              }

              return (
                <div className="space-y-4">
                  {displayed.map((reqItem) => {
                    const isPending = reqItem.status === 'PENDING';
                    const isApproved = reqItem.status === 'APPROVED';
                    const isRejected = reqItem.status === 'REJECTED';

                    return (
                      <div
                        key={reqItem.id}
                        className={`rounded-3xl border p-5 shadow-xs transition-all space-y-4 ${
                          isPending
                            ? 'bg-white border-amber-300 ring-2 ring-amber-400/20'
                            : isApproved
                            ? 'bg-white border-[#C8DCD0]'
                            : 'bg-slate-50/70 border-slate-200'
                        }`}
                      >
                        {/* Top Bar: Code, Urgency, Status */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-xs bg-indigo-50 border border-indigo-200 text-indigo-900 px-2.5 py-0.5 rounded-lg">
                              {reqItem.request_code}
                            </span>
                            <span
                              className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                reqItem.urgency === 'CRITICAL'
                                  ? 'bg-rose-100 text-rose-800'
                                  : reqItem.urgency === 'HIGH'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              Urgency: {reqItem.urgency}
                            </span>
                            <span className="text-xs text-slate-400 font-mono">
                              • Submitted {new Date(reqItem.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                            </span>
                          </div>

                          <span
                            className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                              isApproved
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : isRejected
                                ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                : 'bg-amber-100 text-amber-900 border border-amber-300 animate-pulse'
                            }`}
                          >
                            {reqItem.status === 'PENDING' ? 'Awaiting ASM Decision' : reqItem.status}
                          </span>
                        </div>

                        {/* Request Details Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {/* Requesting SO Details */}
                          <div className="p-3.5 rounded-2xl bg-[#F5FAF7] border border-[#C8DCD0] space-y-1 text-xs">
                            <span className="text-[10px] uppercase font-bold text-[#607C6B] block">Requesting Sales Officer:</span>
                            <h5 className="font-extrabold text-sm text-[#102618]">{reqItem.sales_officer_name}</h5>
                            <span className="font-mono text-[10px] text-slate-500 font-semibold">{reqItem.sales_officer_code || 'SO'}</span>
                            <div className="text-[11px] text-[#365340] pt-1">
                              Zone: <strong>{reqItem.assigned_area}, {reqItem.city}</strong>
                            </div>
                          </div>

                          {/* Vacant Sub-Route */}
                          <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-1 text-xs">
                            <span className="text-[10px] uppercase font-bold text-amber-800 block">Requested Sub-Route &amp; PSR Count:</span>
                            <h5 className="font-extrabold text-sm text-amber-950 flex items-center gap-1.5">
                              <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>{reqItem.sub_route}</span>
                            </h5>
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                Number(reqItem.subroute_active_psr_count ?? 0) === 0
                                  ? 'bg-rose-100 text-rose-800 border-rose-200'
                                  : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              }`}>
                                Sub-Route Active PSRs: {reqItem.subroute_active_psr_count ?? 0}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-slate-700 border border-amber-200">
                                SO Active PSRs: {reqItem.so_active_psr_count ?? 0}
                              </span>
                            </div>
                            {reqItem.vacated_psr_name && (
                              <div className="text-[11px] text-amber-900 pt-0.5">
                                Post Vacated by: <strong>{reqItem.vacated_psr_name}</strong> (Deactivated)
                              </div>
                            )}
                          </div>

                          {/* SO Justification */}
                          <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1 text-xs">
                            <span className="text-[10px] uppercase font-bold text-slate-400 block">SO Justification & Impact:</span>
                            <p className="text-xs text-slate-700 italic">
                              "{reqItem.so_notes || 'Field replenishment and routine outlet booking halted.'}"
                            </p>
                          </div>
                        </div>

                        {/* Resolution Details for Approved / Rejected */}
                        {isApproved && (
                          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                              <div>
                                <span className="font-bold text-emerald-950">
                                  Approved & Allocated PSR: <span className="font-mono text-emerald-800">{reqItem.allocated_psr_name}</span>
                                </span>
                                {reqItem.asm_notes && (
                                  <p className="text-[11px] text-emerald-700 mt-0.5">{reqItem.asm_notes}</p>
                                )}
                              </div>
                            </div>
                            <span className="text-[10px] text-emerald-700 font-mono shrink-0">
                              Resolved: {new Date(reqItem.updated_at).toLocaleDateString()}
                            </span>
                          </div>
                        )}

                        {isRejected && (
                          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                              <div>
                                <span className="font-bold text-rose-950">
                                  Requisition Declined by ASM
                                </span>
                                <p className="text-[11px] text-rose-700 mt-0.5">Reason: {reqItem.asm_notes || 'Declined'}</p>
                              </div>
                            </div>
                            <span className="text-[10px] text-rose-700 font-mono shrink-0">
                              Resolved: {new Date(reqItem.updated_at).toLocaleDateString()}
                            </span>
                          </div>
                        )}

                        {/* ASM Decision Action Buttons (Pending Only) */}
                        {isPending && (
                          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => handleOpenRejectModal(reqItem)}
                              className="px-4 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                            >
                              <XCircle className="w-4 h-4 text-rose-600" />
                              <span>Reject Request</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenApproveModal(reqItem)}
                              className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-[#193824] hover:from-emerald-700 hover:to-[#102618] text-white text-xs font-bold transition shadow-md cursor-pointer flex items-center gap-1.5 active:scale-95"
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                              <span>Approve & Allocate PSR to Route →</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 5B: PSR ROSTER (ACTIVATE, DEACTIVATE & REALLOCATE)                   */}
        {/* ========================================================================= */}
        {activeTab === 'psr-roster' && (
          <div className="space-y-6 animate-fade-in">
            <div className="rounded-3xl bg-white border border-[#C8DCD0] shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-[#C8DCD0]/70 bg-[#F5FAF7] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-base font-black text-[#102618] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#2E7D46]" />
                    <span>PSR Roster — Activate, Deactivate &amp; Reallocate ({districtPsrs.length})</span>
                  </h4>
                  <p className="text-xs text-[#607C6B]">
                    Structured roster of all PSRs under {selectedAsm?.district_name} Sales Officers and unassigned recruits.
                  </p>
                </div>
                <select
                  value={psrRosterSoFilter}
                  onChange={(e) => setPsrRosterSoFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#C8DCD0] bg-white text-xs font-semibold text-[#193824]"
                >
                  <option value="ALL">All SOs &amp; Pool ({districtPsrs.length})</option>
                  <option value="UNASSIGNED">Unassigned Pool ({districtPsrs.filter((p) => !p.sales_officer_id || Number(p.sales_officer_id) === 0).length})</option>
                  {salesOfficers.map((so) => (
                    <option key={so.id} value={String(so.id)}>
                      {so.name} ({so.officer_code})
                    </option>
                  ))}
                </select>
              </div>
              {(() => {
                const filteredRoster = districtPsrs.filter((p) => {
                  if (psrRosterSoFilter === 'ALL') return true;
                  if (psrRosterSoFilter === 'UNASSIGNED') return !p.sales_officer_id || Number(p.sales_officer_id) === 0;
                  return String(p.sales_officer_id || '') === psrRosterSoFilter;
                });
                if (filteredRoster.length === 0) {
                  return (
                    <div className="p-8 text-center text-xs text-[#607C6B]">
                      No PSRs found for this filter.
                    </div>
                  );
                }
                return (
                  <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-[#193824] text-[#F0F5F2]">
                          <th className="py-2.5 px-3 font-bold border border-[#244833] whitespace-nowrap">PSR Code &amp; Name</th>
                          <th className="py-2.5 px-3 font-bold border border-[#244833] whitespace-nowrap">Contact</th>
                          <th className="py-2.5 px-3 font-bold border border-[#244833] whitespace-nowrap">Assigned Sales Officer</th>
                          <th className="py-2.5 px-3 font-bold border border-[#244833]">Sub-Route &amp; Area</th>
                          <th className="py-2.5 px-3 font-bold border border-[#244833] text-center whitespace-nowrap">Status</th>
                          <th className="py-2.5 px-3 font-bold border border-[#244833] text-right whitespace-nowrap">ASM Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRoster.map((psrItem) => {
                          const isActive = String(psrItem.status || '').toUpperCase() === 'ACTIVE';
                          const isUnassigned = !psrItem.sales_officer_id || Number(psrItem.sales_officer_id) === 0;
                          return (
                            <tr key={psrItem.id} className="hover:bg-[#F5FAF7] transition-colors">
                              <td className="py-2.5 px-3 border border-[#C8DCD0]/70 whitespace-nowrap">
                                <div className="font-mono font-bold text-[#193824]">{psrItem.psr_code}</div>
                                <div className="font-black text-[#102618]">{psrItem.name}</div>
                              </td>
                              <td className="py-2.5 px-3 border border-[#C8DCD0]/70 whitespace-nowrap">
                                <div className="font-mono text-[#365340]">{psrItem.phone || '—'}</div>
                                <div className="text-[10px] text-[#607C6B]">{psrItem.email || '—'}</div>
                              </td>
                              <td className="py-2.5 px-3 border border-[#C8DCD0]/70">
                                {isUnassigned ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                    Unassigned Pool
                                  </span>
                                ) : (
                                  <div>
                                    <div className="font-bold text-[#102618]">{psrItem.sales_officer_name || `SO #${psrItem.sales_officer_id}`}</div>
                                    {psrItem.sales_officer_code && (
                                      <div className="font-mono text-[10px] text-[#607C6B]">{psrItem.sales_officer_code}</div>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 border border-[#C8DCD0]/70">
                                <div className="font-semibold text-[#102618]">{psrItem.sub_route || 'Unassigned'}</div>
                                <div className="text-[10px] text-[#607C6B]">{psrItem.assigned_area || '—'}</div>
                              </td>
                              <td className="py-2.5 px-3 text-center border border-[#C8DCD0]/70 whitespace-nowrap">
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                  isActive
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    : 'bg-slate-200 text-slate-700 border border-slate-300'
                                }`}>
                                  {psrItem.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right border border-[#C8DCD0]/70 space-x-2 whitespace-nowrap">
                                <button
                                  type="button"
                                  disabled={togglingPsrId === psrItem.id}
                                  onClick={() => handleTogglePsrStatus(psrItem)}
                                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${
                                    isActive
                                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300'
                                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  }`}
                                >
                                  {togglingPsrId === psrItem.id ? '...' : isActive ? 'Deactivate' : 'Activate'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReallocatePsrItem(psrItem);
                                    setReallocSoId(psrItem.sales_officer_id ? String(psrItem.sales_officer_id) : (salesOfficers[0]?.id ? String(salesOfficers[0].id) : ''));
                                    setReallocSubRoute(psrItem.sub_route && psrItem.sub_route !== 'Unassigned' ? psrItem.sub_route : '');
                                  }}
                                  className="px-3 py-1 rounded-lg text-[11px] font-bold bg-[#193824] hover:bg-[#244833] text-white transition cursor-pointer"
                                >
                                  Reallocate
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 6: DISTRICT MAP & LIVE DELIVERY FLEET (STRICTLY SCOPED TO ASM DISTRICT) */}
        {/* ========================================================================= */}
        {activeTab === 'fleet-map' && (
          <div className="space-y-6 animate-fade-in">
            {/* 1. District Map Header */}
            <div className="bg-white rounded-3xl border border-[#C8DCD0] p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#DEEAE1] border border-[#C8DCD0] text-[#193824] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold text-[#102618] text-sm sm:text-base">
                      {selectedAsm?.district_name} District — Supplier Depots, Outlets & Live Fleet Map
                    </h4>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                      Scoped to {selectedAsm?.district_name} Only
                    </span>
                  </div>
                  <p className="text-xs text-[#607C6B]">
                    Viewing {districtSuppliers.length} supplier depot(s), {districtOutlets.length} retail outlet(s), and {fleetDispatches.length} active vehicle dispatch(es) in {selectedAsm?.district_name}.
                  </p>
                </div>
              </div>

              <LoadingIndicator loading={Boolean(loadingFleet)} iconClassName="w-3.5 h-3.5" />
            </div>

            {/* 2. Interactive Delivery Fleet Map */}
            <div className="space-y-4">
              <DeliveryFleetMap
                dispatches={fleetDispatches}
                selectedDispatchId={selectedFleetDispatch?.id}
                onSelectDispatch={(disp) => setSelectedFleetDispatch(disp)}
                allowedOutlets={districtOutlets}
                selectedDistrictId={selectedAsm?.district_id ?? null}
                availableDistricts={
                  selectedAsm
                    ? [
                        {
                          id: selectedAsm.district_id,
                          name: selectedAsm.district_name,
                          division: selectedAsm.division,
                          asmName: selectedAsm.name,
                          asmCode: selectedAsm.code,
                          asmPhone: selectedAsm.phone,
                        },
                      ]
                    : []
                }
                suppliers={districtSuppliers}
                divisionName={selectedAsm?.division}
                currentAsm={selectedAsm}
                height="600px"
              />
            </div>

            {/* 3. District Delivery Teams & Vehicles Roster */}
            <div className="bg-white rounded-3xl border border-[#C8DCD0] p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#C8DCD0] pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0] flex items-center justify-center font-bold text-lg shadow-xs">
                    🚚
                  </div>
                  <div>
                    <h4 className="font-bold text-[#102618] text-base">
                      {selectedAsm?.district_name} District Delivery Teams & Vehicles
                    </h4>
                    <p className="text-xs text-[#607C6B]">
                      {fleetTeams.length} delivery team(s) operating under suppliers & Sales Officers in {selectedAsm?.district_name}.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="text-[#607C6B]">
                    Active Trips: <strong className="text-[#102618]">{fleetDispatches.length} Dispatches</strong>
                  </span>
                  <span className="text-[#607C6B]">
                    Stores in District: <strong className="text-emerald-700">{districtOutlets.length} Outlets</strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {fleetTeams.map((team) => {
                  const activeDisp = fleetDispatches.find(
                    (d) => d.delivery_team_id === team.id || d.vehicle_registration_no === team.vehicle_registration_no
                  );
                  const isMoving = activeDisp && (activeDisp.status === 'IN_TRANSIT' || activeDisp.status === 'BOARDED');
                  return (
                    <div
                      key={team.id}
                      onClick={() => activeDisp && setSelectedFleetDispatch(activeDisp)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                        selectedFleetDispatch?.id === activeDisp?.id && activeDisp
                          ? 'bg-white border-[#193824] shadow-sm ring-2 ring-[#193824]/25'
                          : 'bg-[#F5FAF7] hover:bg-white border-[#C8DCD0] hover:border-[#365340]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <span className="text-[10px] uppercase font-bold tracking-wider text-[#607C6B] block">
                            {team.vehicle_type || 'Delivery Truck'}
                          </span>
                          <h5 className="font-black font-mono text-sm text-[#102618]">
                            {team.vehicle_registration_no || team.team_name}
                          </h5>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                            isMoving
                              ? 'bg-emerald-600 text-white animate-pulse'
                              : activeDisp
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {activeDisp ? activeDisp.status : 'Standby'}
                        </span>
                      </div>

                      <div className="space-y-1 text-xs text-[#365340]">
                        <p className="flex justify-between">
                          <span>Driver:</span>
                          <strong className="text-[#102618]">{team.driver_name || 'Assigned Driver'}</strong>
                        </p>
                        <p className="flex justify-between">
                          <span>Sub-Route:</span>
                          <strong className="text-[#102618] truncate max-w-[140px]">
                            {activeDisp?.sub_route || team.assigned_sub_route || 'District Network'}
                          </strong>
                        </p>
                      </div>
                    </div>
                  );
                })}
                {fleetTeams.length === 0 && (
                  <div className="col-span-full p-8 text-center bg-[#F5FAF7] rounded-2xl border border-dashed border-[#C8DCD0] text-[#607C6B] text-xs">
                    No delivery fleet teams registered for {selectedAsm?.district_name} District yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
          </div>
        </div>
      </main>

      {/* ========================================================================= */}
      {/* MODAL: APPROVE PSR REQUISITION & ALLOCATE PSR */}
      {/* ========================================================================= */}
      {isApproveModalOpen && selectedReqItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-[#C8DCD0] rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-slate-900">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 border border-emerald-300">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#193824] text-white">
                    ASM Route Provisioning
                  </span>
                  <h3 className="text-lg font-black text-slate-900 mt-1">
                    Approve & Allocate PSR to Route
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsApproveModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F5FAF7] border border-[#C8DCD0] text-xs space-y-1.5">
              <div>Requesting SO: <strong>{selectedReqItem.sales_officer_name}</strong> ({selectedReqItem.assigned_area}, {selectedReqItem.city})</div>
              <div className="flex flex-wrap items-center gap-2">
                <span>Vacant Sub-Route: <strong className="text-amber-900 font-mono">{selectedReqItem.sub_route}</strong></span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                  {selectedReqItem.subroute_active_psr_count ?? 0} Active PSRs on Sub-Route
                </span>
              </div>
              {selectedReqItem.vacated_psr_name && (
                <div className="text-[11px] text-slate-500">Former PSR: {selectedReqItem.vacated_psr_name}</div>
              )}
            </div>

            {/* Select Available Unallocated / Third-Party Recruited PSR */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Select Available Pre-Sales Officer:</label>
              {loadingAvailablePsrs ? (
                <div className="p-3 text-center text-xs text-slate-400">Loading PSR fleet...</div>
              ) : (
                <select
                  value={selectedPsrIdToAssign}
                  onChange={(e) => setSelectedPsrIdToAssign(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                >
                  <option value="">
                    {availablePsrs.some((p) => !p.sales_officer_id || Number(p.sales_officer_id) === 0)
                      ? '-- Choose Unallocated / Recruited PSR to Allocate --'
                      : '-- No unallocated PSRs available (Request from Third-Party) --'}
                  </option>
                  {availablePsrs
                    .filter((p) => !p.sales_officer_id || Number(p.sales_officer_id) === 0)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        ★ [Recruited / Unassigned] {p.name} ({p.psr_code}) — Unassigned Pool [{p.status}]
                      </option>
                    ))}
                </select>
              )}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500">
                  Need a new PSR? Request one from the Third-Party Agency.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsApproveModalOpen(false);
                    setReqCount(1);
                    setReqTargetArea(selectedReqItem?.sub_route || selectedAsm?.district_name || '');
                    setReqNotes(`Requested for vacant route ${selectedReqItem?.sub_route || ''}`.trim());
                    setIsRequestPsrModalOpen(true);
                  }}
                  className="text-[11px] font-bold text-[#193824] hover:underline cursor-pointer"
                >
                  + Request from Third-Party
                </button>
              </div>
            </div>

            {/* Sub-Route Allocation Selector (Strictly for Requesting SO) */}
            {(() => {
              const reqSoId = Number(selectedReqItem?.sales_officer_id || 0);
              const reqSoArea = (selectedReqItem?.assigned_area || '').trim().toLowerCase();
              const soPsrSubRoutes = districtPsrs
                .filter((p: any) => reqSoId > 0 && Number(p.sales_officer_id) === reqSoId)
                .flatMap((p: any) => String(p.sub_route || '').split(',').map((s) => s.trim()));
              const soAreaOutletSubRoutes = allOutlets
                .filter((o: any) => {
                  const sameDistrict = !selectedAsm?.district_id || Number(o.district_id) === Number(selectedAsm.district_id);
                  const oArea = (o.area || '').trim().toLowerCase();
                  return sameDistrict && Boolean(reqSoArea) && oArea === reqSoArea;
                })
                .map((o: any) => o.sub_route);

              const subRouteOptions = Array.from(
                new Set<string>(
                  [
                    selectedReqItem?.sub_route,
                    ...soPsrSubRoutes,
                    ...soAreaOutletSubRoutes,
                  ]
                    .map((s) => (typeof s === 'string' ? s.trim() : ''))
                    .filter((s) => Boolean(s) && s.toLowerCase() !== 'unassigned' && s.toLowerCase() !== 'general territory route')
                )
              );

              return (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Allocate to Sub-Route:</label>
                  <select
                    value={targetSubRouteForApprove}
                    onChange={(e) => setTargetSubRouteForApprove(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  >
                    <option value="">-- Choose Sub-Route --</option>
                    {subRouteOptions.map((sr) => (
                      <option key={sr} value={sr}>
                        {sr === selectedReqItem?.sub_route ? `${sr} (Requested by SO)` : sr}
                      </option>
                    ))}
                    <option value="__CUSTOM__">+ Enter Custom Sub-Route...</option>
                  </select>
                  {targetSubRouteForApprove === '__CUSTOM__' && (
                    <input
                      type="text"
                      value={customApproveSubRoute}
                      onChange={(e) => setCustomApproveSubRoute(e.target.value)}
                      placeholder="e.g. Gulshan-Circle North Route"
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    />
                  )}
                </div>
              );
            })()}

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">ASM Deployment Notes:</label>
              <textarea
                value={approvalNotes}
                onChange={(e) => setApprovalNotes(e.target.value)}
                placeholder="Notes for Sales Officer regarding this allocation..."
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                rows={2}
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsApproveModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmApprove}
                disabled={actionLoading || (!isProvisioningNewPsr && !selectedPsrIdToAssign) || (isProvisioningNewPsr && !newPsrName.trim())}
                className="px-5 py-2 rounded-xl bg-[#193824] hover:bg-[#102618] text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {actionLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Confirm & Allocate to Route</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: REJECT PSR REQUISITION */}
      {/* ========================================================================= */}
      {isRejectModalOpen && selectedReqItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-rose-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-slate-900">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 border border-rose-200">
                <XCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Reject PSR Requisition?
                </h3>
                <p className="text-xs text-rose-700">
                  The requesting Sales Officer will be notified with your feedback.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div>Ticket: <strong className="font-mono text-slate-800">{selectedReqItem.request_code}</strong></div>
              <div>Route: <strong>{selectedReqItem.sub_route}</strong></div>
              <div>Sales Officer: <strong>{selectedReqItem.sales_officer_name}</strong></div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Reason for Rejection / Instructions:</label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="State why this allocation cannot be approved at this time..."
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                rows={3}
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsRejectModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                disabled={actionLoading || !rejectionReason.trim()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {actionLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                <span>Confirm Rejection</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Submit Combined Report to RSM */}
      {isSubmitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#193824]/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-[#C8DCD0] rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-5 text-[#102618]">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={asmLogo}
                  alt="ASM Emblem"
                  className="w-12 h-12 rounded-xl object-cover border-2 border-[#C8DCD0] shrink-0 shadow-sm p-0.5 bg-white"
                />
                <div>
                  <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#193824] text-white">
                    Consolidated District Submission
                  </span>
                  <h3 className="text-xl font-black text-[#102618] mt-1">
                    Submit Combined Report to RSM
                  </h3>
                  <p className="text-xs text-[#607C6B]">
                    Recipient: <strong className="text-[#102618]">{supervisingRsm?.name}</strong> ({selectedAsm?.division} Regional Sales Manager)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(false)}
                className="p-1.5 rounded-xl bg-white hover:bg-[#DEEAE1] text-[#607C6B] hover:text-[#193824] border border-[#C8DCD0] transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Live Metrics Preview */}
            <div className="p-4 rounded-2xl bg-[#F5FAF7] border border-[#C8DCD0] space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#193824] block">
                Live Compiled Metrics from Sales Officers & Outlets:
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                <div className="p-2 rounded-xl bg-white border border-[#C8DCD0]">
                  <span className="text-[9px] text-[#607C6B] block uppercase">Sales Volume</span>
                  <span className="font-black text-[#102618]">{summary.total_sales_cases ?? 0} cs</span>
                </div>
                <div className="p-2 rounded-xl bg-white border border-[#C8DCD0]">
                  <span className="text-[9px] text-[#607C6B] block uppercase">Revenue</span>
                  <span className="font-black text-[#588367]">৳{(summary.total_revenue ?? 0).toLocaleString()}</span>
                </div>
                <div className="p-2 rounded-xl bg-white border border-[#C8DCD0]">
                  <span className="text-[9px] text-[#607C6B] block uppercase">Overall Profit</span>
                  <span className="font-black text-[#2E7D46]">৳{(summary.overall_profit ?? 0).toLocaleString()}</span>
                </div>
                <div className="p-2 rounded-xl bg-white border border-[#C8DCD0]">
                  <span className="text-[9px] text-[#607C6B] block uppercase">Overall Loss</span>
                  <span className="font-black text-[#b91c1c]">৳{(summary.overall_loss ?? 0).toLocaleString()}</span>
                </div>
              </div>

              {soSupplierSales.length > 0 && (
                <div className="mt-3 pt-3 border-t border-[#C8DCD0]">
                  <span className="text-[10px] font-bold text-[#193824] uppercase tracking-wider block mb-1.5">
                    Supplier &amp; Sales Officer Breakdown ({soSupplierSales.length} SOs)
                  </span>
                  <div className="max-h-40 overflow-y-auto rounded-xl border border-[#C8DCD0] bg-white">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-[#EEF6F0] text-[9px] font-mono uppercase text-[#607C6B] border-b border-[#C8DCD0]">
                        <tr>
                          <th className="py-1.5 px-2.5">Supplier</th>
                          <th className="py-1.5 px-2.5">Sales Officer</th>
                          <th className="py-1.5 px-2.5 text-right">Cases Sold</th>
                          <th className="py-1.5 px-2.5 text-right">Worth</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4EFE8]">
                        {soSupplierSales.map((item) => (
                          <tr key={item.so_id}>
                            <td className="py-1.5 px-2.5 font-semibold text-[#193824]">{item.supplier_name}</td>
                            <td className="py-1.5 px-2.5 text-[#365340]">
                              {item.so_name} <span className="text-[9px] font-mono text-[#607C6B]">({item.officer_code})</span>
                            </td>
                            <td className="py-1.5 px-2.5 text-right font-mono font-bold text-[#102618]">
                              {Number(item.cases_sold || 0).toLocaleString()} cs
                            </td>
                            <td className="py-1.5 px-2.5 text-right font-mono font-bold text-[#2E7D46]">
                              ৳{Number(item.worth_amount || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmitReport} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#193824] uppercase mb-1">
                  Reporting Period *
                </label>
                <input
                  type="text"
                  required
                  value={reportPeriod}
                  onChange={(e) => setReportPeriod(e.target.value)}
                  placeholder="e.g. November 2026"
                  className="w-full bg-white border border-[#C8DCD0] rounded-xl px-3 py-2 text-xs text-[#102618] focus:outline-none focus:ring-2 focus:ring-[#6B9479] font-bold shadow-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#193824] uppercase mb-1">
                  Operational Commentary / Report Notes *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  placeholder="Summarize product demands, sales officer execution, supply shortages, or field observations..."
                  className="w-full bg-white border border-[#C8DCD0] rounded-xl p-3 text-xs text-[#102618] focus:outline-none focus:ring-2 focus:ring-[#6B9479] leading-relaxed shadow-xs"
                />
              </div>

              {submitSuccessMsg && (
                <div className="p-3 rounded-xl bg-[#DEEAE1] border border-[#C8DCD0] text-[#193824] text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#2E7D46] shrink-0" />
                  <span>{submitSuccessMsg}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#C8DCD0]">
                <button
                  type="button"
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-[#DEEAE1] text-[#365340] font-bold text-xs cursor-pointer border border-[#C8DCD0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-5 py-2.5 rounded-xl bg-[#193824] hover:bg-[#244833] text-white font-black text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  {submittingReport ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>{submittingReport ? 'Transmitting...' : 'Confirm & Transmit to RSM'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: View Specific Report */}
      {selectedReportViewer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#193824]/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-[#C8DCD0] rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto text-[#102618]">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={asmLogo}
                  alt="ASM Emblem"
                  className="w-12 h-12 rounded-xl object-cover border-2 border-[#C8DCD0] shrink-0 shadow-sm p-0.5 bg-white"
                />
                <div>
                  <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#193824] text-white">
                    {selectedReportViewer.district_name} District Report
                  </span>
                  <h3 className="text-xl font-black text-[#102618] mt-1">
                    Transmitted Report Details
                  </h3>
                  <p className="text-xs text-[#607C6B]">
                    Period: {selectedReportViewer.reporting_period} • Submitted: {new Date(selectedReportViewer.submitted_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReportViewer(null)}
                className="p-1.5 rounded-xl bg-white hover:bg-[#DEEAE1] text-[#607C6B] hover:text-[#193824] border border-[#C8DCD0] transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-[#F5FAF7] border border-[#C8DCD0] text-xs font-mono">
              <div>
                <span className="text-[9px] text-[#607C6B] uppercase block">Sales Cases</span>
                <span className="font-black text-[#102618]">{selectedReportViewer.total_sales_cases} cs</span>
              </div>
              <div>
                <span className="text-[9px] text-[#607C6B] uppercase block">Revenue</span>
                <span className="font-black text-[#588367]">৳{Number(selectedReportViewer.total_revenue).toLocaleString()}</span>
              </div>
              <div>
                <span className="text-[9px] text-[#607C6B] uppercase block">Profit</span>
                <span className="font-black text-[#2E7D46]">৳{Number(selectedReportViewer.overall_profit).toLocaleString()}</span>
              </div>
              <div>
                <span className="text-[9px] text-[#607C6B] uppercase block">Loss</span>
                <span className="font-black text-[#b91c1c]">৳{Number(selectedReportViewer.overall_loss).toLocaleString()}</span>
              </div>
            </div>

            {(() => {
              const breakdown = parseSoSupplierSales(selectedReportViewer.so_supplier_sales_json);
              if (breakdown.length === 0) return null;
              const totalCases = breakdown.reduce((sum, r) => sum + Number(r.cases_sold || 0), 0);
              const totalWorth = breakdown.reduce((sum, r) => sum + Number(r.worth_amount || 0), 0);
              return (
                <div className="space-y-1.5">
                  <span className="text-[10px] text-[#193824] uppercase font-bold block">
                    Supplier &amp; Sales Officer Breakdown
                  </span>
                  <div className="overflow-x-auto rounded-2xl border border-[#C8DCD0]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#EEF6F0] text-[10px] font-mono uppercase text-[#607C6B] border-b border-[#C8DCD0]">
                        <tr>
                          <th className="py-2 px-3">Supplier</th>
                          <th className="py-2 px-3">Sales Officer</th>
                          <th className="py-2 px-3">City / Area</th>
                          <th className="py-2 px-3 text-right">Cases Sold</th>
                          <th className="py-2 px-3 text-right">Worth (৳)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4EFE8] bg-white">
                        {breakdown.map((item) => (
                          <tr key={item.so_id} className="hover:bg-[#F5FAF7]">
                            <td className="py-2 px-3 font-bold text-[#193824]">{item.supplier_name}</td>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-[#102618]">{item.so_name}</div>
                              <div className="text-[10px] font-mono text-[#607C6B]">{item.officer_code}</div>
                            </td>
                            <td className="py-2 px-3 text-[11px] text-[#365340]">
                              {[item.city, item.assigned_area].filter(Boolean).join(' • ') || '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#102618]">
                              {Number(item.cases_sold || 0).toLocaleString()} cs
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#2E7D46]">
                              ৳{Number(item.worth_amount || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-[#F5FAF7] border-t border-[#C8DCD0] font-mono text-xs">
                        <tr>
                          <td colSpan={3} className="py-2 px-3 font-bold text-[#193824] uppercase text-[10px]">
                            Total ({breakdown.length} Sales Officers)
                          </td>
                          <td className="py-2 px-3 text-right font-black text-[#102618]">
                            {totalCases.toLocaleString()} cs
                          </td>
                          <td className="py-2 px-3 text-right font-black text-[#2E7D46]">
                            ৳{totalWorth.toLocaleString()}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              );
            })()}

            {selectedReportViewer.notes && (
              <div className="p-3.5 rounded-xl bg-[#F5FAF7] text-xs text-[#365340] border border-[#C8DCD0]">
                <span className="text-[10px] text-[#193824] uppercase font-bold block mb-1">Commentary:</span>
                "{selectedReportViewer.notes}"
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedReportViewer(null)}
                className="px-4 py-2 rounded-xl bg-[#193824] hover:bg-[#244833] text-white text-xs font-bold cursor-pointer shadow-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Request PSR from Third-Party Agency */}
      {isRequestPsrModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full border border-[#C8DCD0] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#193824] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-amber-300" />
                <div>
                  <h3 className="font-bold text-sm uppercase tracking-wide">Request PSR from Third-Party</h3>
                  <p className="text-[11px] text-[#DEEAE1]">{selectedAsm?.name} • {selectedAsm?.district_name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRequestPsrModalOpen(false)}
                className="text-white/70 hover:text-white text-xs font-bold px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSendRecruitmentRequest} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#102618] mb-1">Number of PSRs Needed</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={reqCount}
                  onChange={(e) => setReqCount(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#C8DCD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#2E7D46]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#102618] mb-1">Target Route / Area</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Gulshan-2 & Banani Sub-Route"
                  value={reqTargetArea}
                  onChange={(e) => setReqTargetArea(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#C8DCD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#2E7D46]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#102618] mb-1">Recruitment Notes / Requirements</label>
                <textarea
                  rows={3}
                  placeholder="Specify route experience, vehicle/bike requirement, or urgency..."
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#C8DCD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#2E7D46]"
                />
              </div>
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRequestPsrModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRecruitmentReq}
                  className="px-5 py-2 rounded-xl bg-[#193824] hover:bg-[#244833] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {submittingRecruitmentReq ? 'Sending...' : 'Send Request to Third-Party'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reallocate PSR to Another SO / Sub-Route */}
      {reallocatePsrItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full border border-[#C8DCD0] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#193824] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm uppercase tracking-wide">Reallocate PSR</h3>
                <p className="text-[11px] text-[#DEEAE1]">
                  {reallocatePsrItem.name} ({reallocatePsrItem.psr_code})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReallocatePsrItem(null)}
                className="text-white/70 hover:text-white text-xs font-bold px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleReallocatePsr} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#102618] mb-1">Target Sales Officer *</label>
                <select
                  required
                  value={reallocSoId}
                  onChange={(e) => setReallocSoId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#C8DCD0] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E7D46]"
                >
                  <option value="">-- Select Sales Officer --</option>
                  {salesOfficers.map((so) => (
                    <option key={so.id} value={String(so.id)}>
                      {so.name} ({so.officer_code}) — {so.assigned_area}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#102618] mb-1">Target Sub-Route *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Gulshan-Circle North Route"
                  value={reallocSubRoute}
                  onChange={(e) => setReallocSubRoute(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#C8DCD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#2E7D46]"
                />
              </div>
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReallocatePsrItem(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reallocSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#193824] hover:bg-[#244833] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {reallocSubmitting ? 'Reallocating...' : 'Confirm Reallocation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AsmDashboard;
