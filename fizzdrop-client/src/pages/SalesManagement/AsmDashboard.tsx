import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import React, { useState, useEffect, useMemo } from 'react';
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
  UserX,
  XCircle,
  AlertTriangle,
  Activity,
  Navigation,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import asmLogo from '../../assets/img/asm-logo.jpg';
import DeliveryFleetMap, { type VehicleDispatch } from '../../components/Map/DeliveryFleetMap';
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

  // Approval & Rejection Modals State
  const [isApproveModalOpen, setIsApproveModalOpen] = useState<boolean>(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState<boolean>(false);
  const [selectedReqItem, setSelectedReqItem] = useState<any | null>(null);
  const [selectedPsrIdToAssign, setSelectedPsrIdToAssign] = useState<string>('');
  const [isProvisioningNewPsr, setIsProvisioningNewPsr] = useState<boolean>(false);
  const [newPsrName, setNewPsrName] = useState<string>('');
  const [newPsrPhone, setNewPsrPhone] = useState<string>('');
  const [newPsrEmail, setNewPsrEmail] = useState<string>('');
  const [approvalNotes, setApprovalNotes] = useState<string>('');
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [actionToast, setActionToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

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
  const fetchAsmData = async (asmId: number) => {
    setLoading(true);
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
        setPendingPsrCount(data.pending_psr_requests_count || 0);
      }
    } catch (err) {
      console.error('Error loading ASM dashboard:', err);
    } finally {
      setLoading(false);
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

  useEffect(() => {
    if (selectedAsmId) {
      fetchAsmData(selectedAsmId);
      const params = new URLSearchParams(searchParams);
      params.set('asmId', String(selectedAsmId));
      setSearchParams(params, { replace: true });
    }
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
            {/* Logged-in District / ASM Identity */}
            {selectedAsm && (
              <div className="bg-white text-[#193824] text-xs font-bold rounded-xl border border-[#C8DCD0] px-3.5 py-2 shadow-xs">
                {selectedAsm.district_name} District • {selectedAsm.name} ({selectedAsm.code})
              </div>
            )}

            <LoadingIndicator loading={Boolean(loading)} iconClassName="w-4 h-4" />

            <Link
              to={supervisingRsm ? `/rsm?rsmId=${supervisingRsm.id}` : '/rsm'}
              className="px-3.5 py-2 rounded-xl bg-[#193824] hover:bg-[#244833] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer active:scale-95"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#DEEAE1]" />
              <span>Regional Manager (RSM)</span>
            </Link>

            <Link
              to="/sales-officer"
              className="px-3 py-2 rounded-xl bg-white hover:bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0] text-xs font-bold transition flex items-center gap-1 shadow-xs"
            >
              <span>SO Portal</span>
              <ExternalLink className="w-3 h-3 text-[#607C6B]" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Banner: Assigned District ASM Identity & Supervising RSM */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-white via-[#F5FAF7] to-[#DEEAE1] text-[#102618] border border-[#C8DCD0] p-6 sm:p-7 shadow-xs space-y-4">
          <div className="absolute right-0 top-0 -mt-10 -mr-10 w-72 h-72 rounded-full bg-[#A9C2AF]/20 blur-3xl pointer-events-none" />
          <div className="absolute left-1/3 bottom-0 -mb-10 w-60 h-60 rounded-full bg-[#DEEAE1]/60 blur-3xl pointer-events-none" />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
            <div className="flex items-start sm:items-center gap-4">
              <img
                src={asmLogo}
                alt="Area Sales Manager Emblem"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shadow-sm border-2 border-[#C8DCD0] shrink-0 bg-white"
              />
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-black uppercase px-2.5 py-0.5 rounded-lg bg-[#193824] text-[#F0F5F2] shadow-xs">
                    {selectedAsm?.code || 'ASM'}
                  </span>
                  <span className="text-xs bg-white text-[#193824] border border-[#C8DCD0] px-2.5 py-0.5 rounded-lg font-bold flex items-center gap-1 shadow-xs">
                    <MapPin className="w-3 h-3 text-[#588367]" />
                    {selectedAsm?.district_name || 'District'} District
                  </span>
                  <span className="text-xs bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0] px-2 py-0.5 rounded-lg font-bold">
                    {selectedAsm?.division || 'Division'} Division
                  </span>
                  {supervisingRsm && (
                    <span className="text-xs bg-white text-[#193824] border border-[#C8DCD0] px-2.5 py-0.5 rounded-lg font-bold shadow-xs">
                      Supervising RSM: <strong className="text-[#588367]">{supervisingRsm.name}</strong> ({supervisingRsm.code})
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#102618] tracking-tight">
                  {selectedAsm?.name || 'Area Sales Manager'}
                </h2>
                <p className="text-xs text-[#365340] max-w-2xl flex flex-wrap items-center gap-3">
                  <span>Email: <strong className="text-[#193824] font-semibold">{selectedAsm?.email}</strong></span>
                  <span>•</span>
                  <span>Phone: <strong className="text-[#193824] font-semibold">{selectedAsm?.phone}</strong></span>
                  <span>•</span>
                  <span>Cities / Upazilas: <strong className="text-[#588367] font-bold">{cities.length}</strong></span>
                  <span>•</span>
                  <span>Field Sales Officers: <strong className="text-[#588367] font-bold">{salesOfficers.length}</strong></span>
                </p>
              </div>
            </div>

            {/* Quick Action: Compile & Submit Combined Report to RSM */}
            <div className="flex items-center gap-2 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(true)}
                className="px-5 py-3 rounded-2xl bg-[#193824] hover:bg-[#244833] text-white text-xs font-black shadow-md flex items-center gap-2 transition cursor-pointer active:scale-95"
              >
                <Send className="w-4 h-4 text-[#DEEAE1]" />
                <span>Submit Combined Report to RSM</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4 Animated KPI Cards (Sales, Demands, Profit, Loss) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: District Sales */}
          <div className="p-5 rounded-3xl bg-white border border-[#C8DCD0] shadow-xs relative overflow-hidden group hover:border-[#6B9479] transition-all duration-300">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#607C6B]">Total District Sales</span>
              <div className="w-9 h-9 rounded-xl bg-[#DEEAE1] text-[#193824] flex items-center justify-center">
                <Truck className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black font-mono text-[#102618] tracking-tight">
                  {(summary.total_sales_cases ?? 0).toLocaleString()}
                </span>
                <span className="text-xs text-[#607C6B] font-medium">Cases</span>
              </div>
              <p className="text-xs text-[#588367] font-mono font-bold mt-1">
                ৳{(summary.total_revenue ?? 0).toLocaleString()} Revenue
              </p>
            </div>
            <div className="mt-3 pt-3 border-t border-[#C8DCD0] flex items-center justify-between text-[10px] text-[#607C6B]">
              <span>Target: ৳{targetAmount.toLocaleString()}</span>
              <span className="text-[#193824] font-bold">{achievementPct}% Achieved</span>
            </div>
          </div>

          {/* Card 2: Product Demands */}
          <div className="p-5 rounded-3xl bg-white border border-[#C8DCD0] shadow-xs relative overflow-hidden group hover:border-[#6B9479] transition-all duration-300">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#607C6B]">Product Demands</span>
              <div className="w-9 h-9 rounded-xl bg-[#DEEAE1] text-[#193824] flex items-center justify-center">
                <Package className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black font-mono text-[#102618] tracking-tight">
                  {(summary.total_product_demands_cases ?? 0).toLocaleString()}
                </span>
                <span className="text-xs text-[#607C6B] font-medium">Cases Req.</span>
              </div>
              <p className="text-xs text-[#588367] font-mono font-bold mt-1">
                {productDemands.length} Beverage Lines
              </p>
            </div>
            <div className="mt-3 pt-3 border-t border-[#C8DCD0] flex items-center justify-between text-[10px] text-[#607C6B]">
              <span>Channeled by SOs</span>
              <span className="text-[#193824] font-bold">{summary.total_outlets ?? 0} Outlets</span>
            </div>
          </div>

          {/* Card 3: Overall Profit */}
          <div className="p-5 rounded-3xl bg-white border border-[#C8DCD0] shadow-xs relative overflow-hidden group hover:border-[#6B9479] transition-all duration-300">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#607C6B]">Overall Profit</span>
              <div className="w-9 h-9 rounded-xl bg-[#DEEAE1] text-[#193824] flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black font-mono text-[#2E7D46] tracking-tight">
                  ৳{(summary.overall_profit ?? 0).toLocaleString()}
                </span>
              </div>
              <p className="text-xs text-[#365340] font-medium mt-1">
                District Wholesale Profit Margin
              </p>
            </div>
            <div className="mt-3 pt-3 border-t border-[#C8DCD0] flex items-center justify-between text-[10px] text-[#607C6B]">
              <span>Wholesale Margin</span>
              <span className="text-[#193824] font-bold font-mono">12.5% avg</span>
            </div>
          </div>

          {/* Card 4: Overall Loss */}
          <div className="p-5 rounded-3xl bg-white border border-[#C8DCD0] shadow-xs relative overflow-hidden group hover:border-[#6B9479] transition-all duration-300">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#607C6B]">Overall Loss</span>
              <div className="w-9 h-9 rounded-xl bg-[#DEEAE1] text-[#193824] flex items-center justify-center">
                <TrendingDown className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black font-mono text-[#b91c1c] tracking-tight">
                  ৳{(summary.overall_loss ?? 0).toLocaleString()}
                </span>
              </div>
              <p className="text-xs text-[#607C6B] font-medium mt-1">
                Returns, Damaged & Refund Claims
              </p>
            </div>
            <div className="mt-3 pt-3 border-t border-[#C8DCD0] flex items-center justify-between text-[10px] text-[#607C6B]">
              <span>District Risk Status</span>
              <span className="text-[#193824] font-bold font-mono">Settled</span>
            </div>
          </div>
        </div>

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

        {/* Tab Navigation Pill Bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#C8DCD0] pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('officers')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'officers'
                ? 'bg-[#193824] text-[#F0F5F2] shadow-md'
                : 'bg-white hover:bg-[#DEEAE1] text-[#365340] hover:text-[#193824] border border-[#C8DCD0] shadow-xs'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Cities & Sales Officers ({salesOfficers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'activity'
                ? 'bg-[#193824] text-[#F0F5F2] shadow-md'
                : 'bg-white hover:bg-[#DEEAE1] text-[#365340] hover:text-[#193824] border border-[#C8DCD0] shadow-xs'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Live SO Activity Feed ({soActivities.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('demands')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'demands'
                ? 'bg-[#193824] text-[#F0F5F2] shadow-md'
                : 'bg-white hover:bg-[#DEEAE1] text-[#365340] hover:text-[#193824] border border-[#C8DCD0] shadow-xs'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Product Demands ({productDemands.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'reports'
                ? 'bg-[#193824] text-[#F0F5F2] shadow-md'
                : 'bg-white hover:bg-[#DEEAE1] text-[#365340] hover:text-[#193824] border border-[#C8DCD0] shadow-xs'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Reports Submitted to RSM ({reports.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('psr-requests')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'psr-requests'
                ? 'bg-[#193824] text-[#F0F5F2] shadow-md'
                : 'bg-white hover:bg-[#DEEAE1] text-[#365340] hover:text-[#193824] border border-[#C8DCD0] shadow-xs'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>PSR Route Allocations ({psrRequests.length})</span>
            {pendingPsrCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-900 animate-pulse">
                {pendingPsrCount} Pending
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fleet-map')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'fleet-map'
                ? 'bg-[#193824] text-[#F0F5F2] shadow-md'
                : 'bg-white hover:bg-[#DEEAE1] text-[#365340] hover:text-[#193824] border border-[#C8DCD0] shadow-xs'
            }`}
          >
            <Navigation className="w-4 h-4" />
            <span>District Map & Fleet</span>
          </button>
        </div>

        {/* ========================================================================= */}
        {/* TAB 1: CITIES & SALES OFFICERS (SO) */}
        {/* ========================================================================= */}
        {activeTab === 'officers' && (
          <div className="space-y-6">
            {/* Cities in this District */}
            <div className="p-4 rounded-3xl bg-white border border-[#C8DCD0] shadow-xs space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#607C6B] block">
                Cities / Upazilas in {selectedAsm?.district_name} District:
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {cities.map((c, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1.5 rounded-xl bg-[#DEEAE1]/70 border border-[#C8DCD0] text-xs font-bold text-[#193824] flex items-center gap-1.5"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#588367]" />
                    <span>{c.city}</span>
                    {c.outlets_count > 0 && (
                      <span className="text-[10px] text-[#588367] font-mono">({c.outlets_count} outlets)</span>
                    )}
                  </span>
                ))}
              </div>
            </div>

            {/* Sales Officers List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-[#102618] tracking-tight">
                    Sales Officers under {selectedAsm?.district_name}
                  </h3>
                  <p className="text-xs text-[#607C6B]">
                    The ASM monitors each Sales Officer's stock demands, buffer reservations, and retail sales.
                  </p>
                </div>
                <Link
                  to="/sales-officer"
                  className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#DEEAE1] text-[#193824] text-xs font-bold transition flex items-center gap-1.5 border border-[#C8DCD0] shadow-xs"
                >
                  <span>Open SO Dashboard</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#607C6B]" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {salesOfficers.map((so) => (
                  <div
                    key={so.id}
                    className="p-5 rounded-3xl bg-white border border-[#C8DCD0] hover:border-[#6B9479] hover:shadow-xs transition space-y-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-[#588367] text-xs font-bold">
                          <MapPin className="w-3.5 h-3.5 text-[#588367]" />
                          <span>{so.city} • {so.assigned_area}</span>
                        </div>
                        <h4 className="text-base font-black text-[#102618] tracking-tight mt-0.5">
                          {so.name}
                        </h4>
                      </div>
                      <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded-lg bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0]">
                        {so.officer_code}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#607C6B]">
                      {so.email} • {so.phone}
                    </p>

                    {/* SO Matrix */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-2xl bg-[#F5FAF7] border border-[#C8DCD0] text-xs font-mono">
                      <div>
                        <span className="text-[9px] text-[#607C6B] block uppercase">Stock Req.</span>
                        <span className="font-bold text-[#102618]">{so.total_purchased_cases} cs</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-[#607C6B] block uppercase">Outlets Channeled</span>
                        <span className="font-bold text-[#588367]">{so.outlet_channeled_cases} cs</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-[#607C6B] block uppercase">Profit Earned</span>
                        <span className="font-bold text-[#2E7D46]">৳{Number(so.profit_earned).toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-[#607C6B] block uppercase">Loss / Claims</span>
                        <span className="font-bold text-[#b91c1c]">৳{Number(so.loss_amount).toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#607C6B] pt-1">
                      <span>{so.outlet_count} Retail Outlets</span>
                      <span>•</span>
                      <span>{so.psr_count} Pre-Sales Reps (PSR)</span>
                      <span>•</span>
                      <span className="text-[#2E7D46] font-bold">{so.status}</span>
                    </div>
                  </div>
                ))}

                {salesOfficers.length === 0 && (
                  <div className="col-span-full p-8 text-center rounded-3xl bg-white border border-[#C8DCD0] text-[#607C6B] italic shadow-xs">
                    No Sales Officers deployed yet for {selectedAsm?.district_name}. New SOs created in Superadmin will automatically appear here under this ASM.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: LIVE SO ACTIVITY FEED */}
        {/* ========================================================================= */}
        {activeTab === 'activity' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-black text-[#102618] tracking-tight flex items-center gap-2">
                <span>Whatever the SO Does, the ASM Gets a Report of That</span>
                <span className="text-xs bg-[#DEEAE1] text-[#193824] border border-[#C8DCD0] px-2.5 py-0.5 rounded-full font-mono font-bold">
                  Live Feed
                </span>
              </h3>
              <p className="text-xs text-[#607C6B]">
                Real-time activity audit log of stock requests, buffer orders, outlet dispatches, and field sales in this district.
              </p>
            </div>

            <div className="space-y-2.5">
              {soActivities.map((act, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-white border border-[#C8DCD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#6B9479] hover:shadow-xs transition shadow-xs"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[#DEEAE1] text-[#193824]">
                      {act.activity_type === 'SO_REQUISITION' ? (
                        <Truck className="w-4 h-4 text-[#193824]" />
                      ) : (
                        <Package className="w-4 h-4 text-[#193824]" />
                      )}
                    </div>

                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-[#102618]">{act.product_name || 'Beverage Product'}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#DEEAE1] text-[#193824] font-mono font-semibold">
                          {act.brand} • {act.category}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#F5FAF7] border border-[#C8DCD0] text-[#607C6B]">
                          {act.code}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#607C6B]">
                        Officer: <strong className="text-[#102618]">{act.so_name}</strong> ({act.assigned_area}, {act.city})
                        {act.is_so_purchase && ' • Direct SO Buffer Stock Purchase'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center sm:flex-col sm:items-end justify-between text-xs font-mono">
                    <span className="font-black text-[#588367] text-sm">{act.quantity} Cases</span>
                    <span className="text-[10px] text-[#607C6B]">
                      {act.activity_time ? new Date(act.activity_time).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'Recently'}
                    </span>
                  </div>
                </div>
              ))}

              {soActivities.length === 0 && (
                <div className="p-8 text-center rounded-3xl bg-white border border-[#C8DCD0] text-[#607C6B] italic shadow-xs">
                  No recent activities recorded for Sales Officers in {selectedAsm?.district_name}.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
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
            {/* Operational Info Banner */}
            <div className="rounded-3xl bg-gradient-to-r from-[#193824] via-[#2D5A3D] to-[#193824] text-white p-6 shadow-md border border-[#C8DCD0]/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider bg-white/20 text-white px-2.5 py-0.5 rounded-full">
                    ASM Administrative Authority
                  </span>
                  <span className="text-xs bg-[#DEEAE1]/20 text-[#DEEAE1] font-semibold px-2 py-0.5 rounded-full border border-white/20">
                    District: {selectedAsm?.district_name}
                  </span>
                  <span className="text-[11px] bg-amber-400 text-slate-900 font-bold px-2 py-0.5 rounded-full">
                    {pendingPsrCount} Requisition(s) Pending Review
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  Field PSR Route Requisition & Deployment Console
                </h3>
                <p className="text-xs text-[#DEEAE1] max-w-3xl leading-relaxed">
                  When a Sales Officer deactivates an underperforming PSR under them, that field route and post are rendered empty. As Area Sales Manager, you review their requisition, approve the deployment by assigning an available or newly recruited PSR to the SO's route, or decline with feedback.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <LoadingIndicator loading={Boolean(loading)} iconClassName="w-3.5 h-3.5" />
              </div>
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
                            <span className="text-[10px] uppercase font-bold text-amber-800 block">Vacant Field Sub-Route:</span>
                            <h5 className="font-extrabold text-sm text-amber-950 flex items-center gap-1.5">
                              <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>{reqItem.sub_route}</span>
                            </h5>
                            {reqItem.vacated_psr_name && (
                              <div className="text-[11px] text-amber-900 pt-1">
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
              <div>Vacant Sub-Route: <strong className="text-amber-900 font-mono">{selectedReqItem.sub_route}</strong></div>
              {selectedReqItem.vacated_psr_name && (
                <div className="text-[11px] text-slate-500">Former PSR: {selectedReqItem.vacated_psr_name}</div>
              )}
            </div>

            {/* Selection: Existing Pool PSR vs New Recruit */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">How will you fill this route post?</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsProvisioningNewPsr(false)}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition cursor-pointer text-left ${
                    !isProvisioningNewPsr
                      ? 'bg-[#193824] text-white border-[#193824] shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Users className="w-4 h-4 mb-1" />
                  <div>Select Existing PSR</div>
                  <span className="text-[10px] opacity-80 font-normal">Re-assign from fleet</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsProvisioningNewPsr(true)}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition cursor-pointer text-left ${
                    isProvisioningNewPsr
                      ? 'bg-[#193824] text-white border-[#193824] shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Plus className="w-4 h-4 mb-1" />
                  <div>Recruit New PSR</div>
                  <span className="text-[10px] opacity-80 font-normal">Create & deploy new agent</span>
                </button>
              </div>
            </div>

            {/* If selecting existing PSR */}
            {!isProvisioningNewPsr && (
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
                    <option value="">-- Choose PSR to Allocate --</option>
                    {availablePsrs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.psr_code}) — Current: {p.sub_route || 'Unassigned'} [{p.status}]
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {/* If recruiting new PSR */}
            {isProvisioningNewPsr && (
              <div className="space-y-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">New PSR Full Name:</label>
                  <input
                    type="text"
                    value={newPsrName}
                    onChange={(e) => setNewPsrName(e.target.value)}
                    placeholder="e.g. Faruk Hossain"
                    className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 font-semibold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">Phone Number:</label>
                    <input
                      type="text"
                      value={newPsrPhone}
                      onChange={(e) => setNewPsrPhone(e.target.value)}
                      placeholder="+880 1911-XXXXXX"
                      className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">Email Address:</label>
                    <input
                      type="text"
                      value={newPsrEmail}
                      onChange={(e) => setNewPsrEmail(e.target.value)}
                      placeholder="psr.faruk@fizzdrop.com"
                      className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 font-mono"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-slate-500">
                  A unique PSR Code (e.g. PSR-4105) will be automatically provisioned for this representative.
                </p>
              </div>
            )}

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
    </div>
  );
};

export default AsmDashboard;
