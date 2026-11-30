import React, { useState } from 'react';
import {
  UserCheck,
  UserX,
  Users,
  MapPin,
  Phone,
  Mail,
  AlertTriangle,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Send,
  Building2,
  Store,
  RefreshCw,
  Search,
  Filter,
  ShieldAlert,
  ArrowRight,
  TrendingUp,
  Target,
  Sparkles,
} from 'lucide-react';

interface PsrItem {
  id: number;
  psr_code: string;
  name: string;
  phone: string;
  email: string;
  sub_route: string;
  assigned_area: string;
  status: string; // ACTIVE, INACTIVE
  supplier_id?: number;
  supplier_name?: string;
  target_cases?: number;
  achieved_cases?: number;
  outlet_count?: number;
  allotted_outlet_ids?: number[];
  notes?: string;
}

interface VacantRouteItem {
  sub_route: string;
  assigned_area: string;
  city: string;
  vacated_psr_id?: number;
  vacated_psr_name?: string;
  vacated_psr_code?: string;
  outlets_count?: number;
  status: string;
}

interface PsrAllocationRequestItem {
  id: number;
  request_code: string;
  sales_officer_id: number;
  sales_officer_name: string;
  district_name: string;
  city: string;
  assigned_area: string;
  sub_route: string;
  vacated_psr_id?: number;
  vacated_psr_name?: string;
  asm_id?: number;
  asm_name?: string;
  urgency: string;
  so_notes?: string;
  asm_notes?: string;
  status: string; // PENDING, APPROVED, REJECTED
  allocated_psr_id?: number;
  allocated_psr_name?: string;
  created_at: string;
  updated_at: string;
}

interface SalesOfficerPsrFleetSectionProps {
  officer: any;
  psrs: PsrItem[];
  vacantRoutes: VacantRouteItem[];
  psrRequests: PsrAllocationRequestItem[];
  onRefresh: () => void;
  onOpenAllotModal?: (psr: any) => void;
}

export const SalesOfficerPsrFleetSection: React.FC<SalesOfficerPsrFleetSectionProps> = ({
  officer,
  psrs,
  vacantRoutes,
  psrRequests,
  onRefresh,
  onOpenAllotModal,
}) => {
  const [subTab, setSubTab] = useState<'all' | 'active' | 'vacant' | 'requests'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);
  const [actionErrorMsg, setActionErrorMsg] = useState<string | null>(null);

  // Deactivation Modal State
  const [isDeactivateModalOpen, setIsDeactivateModalOpen] = useState<boolean>(false);
  const [selectedPsrToDeactivate, setSelectedPsrToDeactivate] = useState<PsrItem | null>(null);
  const [deactivationReason, setDeactivationReason] = useState<string>('');
  const [deactivatingLoading, setDeactivatingLoading] = useState<boolean>(false);

  // Requisition to ASM Modal State
  const [isRequisitionModalOpen, setIsRequisitionModalOpen] = useState<boolean>(false);
  const [selectedRouteForReq, setSelectedRouteForReq] = useState<string>('');
  const [selectedVacatedPsrId, setSelectedVacatedPsrId] = useState<number | null>(null);
  const [selectedVacatedPsrName, setSelectedVacatedPsrName] = useState<string>('');
  const [requisitionUrgency, setRequisitionUrgency] = useState<'NORMAL' | 'HIGH' | 'CRITICAL'>('NORMAL');
  const [requisitionNotes, setRequisitionNotes] = useState<string>('');
  const [submittingRequisition, setSubmittingRequisition] = useState<boolean>(false);

  // Filtered lists
  const activePsrs = psrs.filter((p) => (p.status || 'ACTIVE').toUpperCase() === 'ACTIVE');
  const inactivePsrs = psrs.filter((p) => (p.status || 'ACTIVE').toUpperCase() !== 'ACTIVE');

  const filteredPsrs = psrs.filter((p) => {
    if (subTab === 'active' && (p.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') return false;
    if (subTab === 'vacant' && (p.status || 'ACTIVE').toUpperCase() === 'ACTIVE') return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.name?.toLowerCase().includes(q) ||
      p.psr_code?.toLowerCase().includes(q) ||
      p.sub_route?.toLowerCase().includes(q) ||
      p.phone?.toLowerCase().includes(q)
    );
  });

  const pendingRequestsCount = psrRequests.filter((r) => r.status === 'PENDING').length;

  // Handlers
  const openDeactivateModal = (psr: PsrItem) => {
    setSelectedPsrToDeactivate(psr);
    setDeactivationReason(`Underperformance / Route re-allocation for ${psr.sub_route || 'field route'}`);
    setIsDeactivateModalOpen(true);
  };

  const confirmDeactivatePsr = async () => {
    if (!selectedPsrToDeactivate || !officer?.id) return;
    setDeactivatingLoading(true);
    setActionErrorMsg(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-officer/${officer.id}/psr/${selectedPsrToDeactivate.id}/deactivate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: deactivationReason }),
      });
      const data = await res.json();
      if (res.ok) {
        setActionSuccessMsg(data.message || `PSR ${selectedPsrToDeactivate.name} deactivated. Route is now vacant.`);
        setIsDeactivateModalOpen(false);
        setSelectedPsrToDeactivate(null);
        onRefresh();
      } else {
        setActionErrorMsg(data.error || 'Failed to deactivate PSR.');
      }
    } catch (err: any) {
      setActionErrorMsg(err.message || 'Error communicating with server.');
    } finally {
      setDeactivatingLoading(false);
    }
  };

  const handleActivatePsr = async (psrId: number) => {
    if (!officer?.id) return;
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-officer/${officer.id}/psr/${psrId}/activate`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok) {
        setActionSuccessMsg(data.message || 'PSR reactivated successfully.');
        onRefresh();
      } else {
        setActionErrorMsg(data.error || 'Failed to reactivate PSR.');
      }
    } catch (err: any) {
      setActionErrorMsg(err.message || 'Error reactivating PSR.');
    }
  };

  const openRequisitionModal = (subRoute: string, vacatedPsrId?: number, vacatedPsrName?: string) => {
    setSelectedRouteForReq(subRoute);
    setSelectedVacatedPsrId(vacatedPsrId || null);
    setSelectedVacatedPsrName(vacatedPsrName || '');
    setRequisitionUrgency('HIGH');
    setRequisitionNotes(`Replacement PSR requested for vacant route '${subRoute}'. Retail outlets require uninterrupted weekly booking visits.`);
    setIsRequisitionModalOpen(true);
  };

  const confirmRequisitionToAsm = async () => {
    if (!officer?.id || !selectedRouteForReq.trim()) {
      setActionErrorMsg('Please specify the vacant sub-route.');
      return;
    }
    setSubmittingRequisition(true);
    setActionErrorMsg(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-officer/${officer.id}/request-psr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sub_route: selectedRouteForReq,
          vacated_psr_id: selectedVacatedPsrId,
          vacated_psr_name: selectedVacatedPsrName,
          urgency: requisitionUrgency,
          so_notes: requisitionNotes,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setActionSuccessMsg(data.message || 'Requisition transmitted to Area Sales Manager (ASM) successfully!');
        setIsRequisitionModalOpen(false);
        onRefresh();
      } else {
        setActionErrorMsg(data.error || 'Failed to submit requisition.');
      }
    } catch (err: any) {
      setActionErrorMsg(err.message || 'Error submitting requisition.');
    } finally {
      setSubmittingRequisition(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Toast Messages */}
      {actionSuccessMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-bold">{actionSuccessMsg}</span>
          </div>
          <button onClick={() => setActionSuccessMsg(null)} className="font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer">✕</button>
        </div>
      )}

      {actionErrorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-bold">{actionErrorMsg}</span>
          </div>
          <button onClick={() => setActionErrorMsg(null)} className="font-bold text-rose-700 hover:text-rose-900 cursor-pointer">✕</button>
        </div>
      )}

      {/* Operational Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-white via-[#F4F6F8] to-[#E6EBF1] text-slate-900 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 border border-[#C7D0DB]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full border shadow-2xs"
              style={{ backgroundColor: '#E2E8F0', color: '#0F172A', borderColor: '#CBD5E1' }}
            >
              Sales Officer Jurisdiction
            </span>
            <span
              className="text-xs font-bold px-2.5 py-0.5 rounded-full border shadow-2xs"
              style={{ backgroundColor: '#EEF2FF', color: '#312E81', borderColor: '#C7D2FE' }}
            >
              Territory: {officer?.assigned_area || 'Territory Zone'}
            </span>
            <span
              className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full border shadow-2xs"
              style={{ backgroundColor: '#ECFDF5', color: '#065F46', borderColor: '#A7F3D0' }}
            >
              ASM Link Active
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black tracking-tight font-oswald uppercase text-[#0F172A]">
            PSR Fleet & Field Route Allocation Hub
          </h3>
          <p className="text-xs text-slate-600 max-w-3xl leading-relaxed font-medium">
            Supervise dedicated Pre-Sales Representatives under your command. You can inactivate underperforming or departed PSRs to vacate their assigned routes, and requisition replacement PSRs directly from your Area Sales Manager (ASM) to maintain retail store replenishment.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openRequisitionModal(vacantRoutes.length > 0 ? vacantRoutes[0].sub_route : 'Open Field Sub-Route')}
            className="px-4 py-2.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer active:scale-95 border border-[#0F172A]"
          >
            <Send className="w-4 h-4 text-white" />
            <span className="text-white font-bold">Requisition PSR from ASM</span>
          </button>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-3 shadow-xs flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500 block leading-tight">
              Total Fleet
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-base sm:text-lg font-black font-mono text-slate-900">{psrs.length}</span>
              <span className="text-[10.5px] text-slate-500 font-medium truncate">Officers</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-3 shadow-xs flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <UserCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500 block leading-tight">
              Active PSRs
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-base sm:text-lg font-black font-mono text-emerald-700">{activePsrs.length}</span>
              <span className="text-[10.5px] text-slate-500 font-medium truncate">Active</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-3 shadow-xs flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
            <UserX className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500 block leading-tight">
              Deactivated
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-base sm:text-lg font-black font-mono text-rose-700">{inactivePsrs.length}</span>
              <span className="text-[10.5px] text-slate-500 font-medium truncate">Inactive</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-3 shadow-xs flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500 block leading-tight">
              Vacated Routes
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-base sm:text-lg font-black font-mono text-amber-700">{vacantRoutes.length}</span>
              <span className="text-[10.5px] text-slate-500 font-medium truncate">Needs PSR</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-3 shadow-xs flex items-center gap-2.5 min-w-0 col-span-2 sm:col-span-1">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500 block leading-tight">
              ASM Requisitions
            </span>
            <div className="flex items-baseline gap-1 flex-wrap">
              <span className="text-base sm:text-lg font-black font-mono text-blue-700">{psrRequests.length}</span>
              {pendingRequestsCount > 0 && (
                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                  {pendingRequestsCount} Pending
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs & Search */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-3.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('all')}
            style={
              subTab === 'all'
                ? { backgroundColor: '#0F172A', color: '#FFFFFF', borderColor: '#020617' }
                : { backgroundColor: '#F8FAFC', color: '#334155', borderColor: '#CBD5E1' }
            }
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border shadow-2xs"
          >
            <Users className="w-3.5 h-3.5" style={{ color: subTab === 'all' ? '#FFFFFF' : '#475569' }} />
            <span style={{ color: subTab === 'all' ? '#FFFFFF' : '#0F172A' }}>
              All Field PSRs ({psrs.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('active')}
            style={
              subTab === 'active'
                ? { backgroundColor: '#047857', color: '#FFFFFF', borderColor: '#064E3B' }
                : { backgroundColor: '#F0FDF4', color: '#166534', borderColor: '#BBF7D0' }
            }
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border shadow-2xs"
          >
            <UserCheck className="w-3.5 h-3.5" style={{ color: subTab === 'active' ? '#FFFFFF' : '#059669' }} />
            <span style={{ color: subTab === 'active' ? '#FFFFFF' : '#166534' }}>
              Active PSRs ({activePsrs.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('vacant')}
            style={
              subTab === 'vacant'
                ? { backgroundColor: '#D97706', color: '#FFFFFF', borderColor: '#B45309' }
                : { backgroundColor: '#FFFBEB', color: '#92400E', borderColor: '#FDE68A' }
            }
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border shadow-2xs"
          >
            <MapPin className="w-3.5 h-3.5" style={{ color: subTab === 'vacant' ? '#FFFFFF' : '#D97706' }} />
            <span style={{ color: subTab === 'vacant' ? '#FFFFFF' : '#92400E' }}>
              Vacated Routes ({vacantRoutes.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('requests')}
            style={
              subTab === 'requests'
                ? { backgroundColor: '#2563EB', color: '#FFFFFF', borderColor: '#1D4ED8' }
                : { backgroundColor: '#EFF6FF', color: '#1E40AF', borderColor: '#BFDBFE' }
            }
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border shadow-2xs"
          >
            <Clock className="w-3.5 h-3.5" style={{ color: subTab === 'requests' ? '#FFFFFF' : '#2563EB' }} />
            <span style={{ color: subTab === 'requests' ? '#FFFFFF' : '#1E40AF' }}>
              ASM Requisitions ({psrRequests.length})
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PSR, route, phone..."
              className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
            title="Refresh Fleet Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* VACATED ROUTES ALERT & ASM REQUISITION ACTION */}
      {vacantRoutes.length > 0 && subTab !== 'requests' && (
        <div className="rounded-3xl bg-amber-50 border-2 border-amber-300 p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 border border-amber-300">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-amber-950">
                  {vacantRoutes.length} Vacated Sub-Route(s) Requiring Replacement PSR from ASM
                </h4>
                <p className="text-xs text-amber-800">
                  When a PSR is deactivated, their post and allocated route are marked empty. Outlets on these routes will not receive field booking visits until an active PSR is deployed by the Area Sales Manager.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openRequisitionModal(vacantRoutes[0].sub_route, vacantRoutes[0].vacated_psr_id, vacantRoutes[0].vacated_psr_name)}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Request to ASM for Route →</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {vacantRoutes.map((vr, idx) => {
              const matchingReq = psrRequests.find((r) => r.sub_route === vr.sub_route && r.status === 'PENDING');
              return (
                <div key={idx} className="p-4 rounded-2xl bg-white border border-amber-200/90 shadow-2xs space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">
                        VACANT POST
                      </span>
                      <h5 className="font-bold text-xs text-slate-900 mt-1">{vr.sub_route}</h5>
                      <span className="text-[10px] text-slate-500 block">{vr.assigned_area}, {vr.city}</span>
                    </div>
                    <span className="text-[11px] font-bold text-orange-700 bg-orange-50 px-2 py-1 rounded-lg border border-orange-100 shrink-0 font-mono">
                      {vr.outlets_count || 0} Outlets
                    </span>
                  </div>

                  {vr.vacated_psr_name && (
                    <div className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded-xl border border-slate-100 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold">Vacated By:</span>
                      <strong className="text-slate-800">{vr.vacated_psr_name} ({vr.vacated_psr_code || 'PSR'})</strong>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    {matchingReq ? (
                      <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Requisition {matchingReq.request_code} Pending
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openRequisitionModal(vr.sub_route, vr.vacated_psr_id, vr.vacated_psr_name)}
                        className="w-full py-1.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition shadow-xs cursor-pointer text-center"
                      >
                        Request PSR from ASM →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 1 & 2: PSR FLEET CARDS (ALL / ACTIVE / VACANT) */}
      {(subTab === 'all' || subTab === 'active' || subTab === 'vacant') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-700" />
              <span>Assigned Field Representatives ({filteredPsrs.length})</span>
            </h4>
            <span className="text-xs text-slate-500">
              Showing {filteredPsrs.length} of {psrs.length} Pre-Sales Representatives under your command
            </span>
          </div>

          {filteredPsrs.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-white border border-dashed border-slate-200 text-slate-500 text-xs space-y-2">
              <Users className="w-8 h-8 mx-auto text-slate-300" />
              <p className="font-semibold text-slate-700">No Pre-Sales Officers match the selected filter.</p>
              <p className="text-[11px] text-slate-400">Try adjusting your search criteria or switch to All PSRs.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPsrs.map((psr) => {
                const isActive = (psr.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
                const outletsCount = psr.allotted_outlet_ids ? psr.allotted_outlet_ids.length : (psr.outlet_count || 0);
                const targetCases = psr.target_cases || 50;
                const achievedCases = psr.achieved_cases || 0;
                const progressPct = Math.min(100, Math.round((achievedCases / targetCases) * 100));

                return (
                  <div
                    key={psr.id}
                    className={`rounded-2xl border p-4 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-3 bg-white ${
                      isActive ? 'border-slate-200/90' : 'border-rose-200 bg-rose-50/20'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Card Header: Avatar, Name, Status Badge */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs font-mono shrink-0 border ${
                              isActive
                                ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                                : 'bg-rose-100 border-rose-300 text-rose-800'
                            }`}
                          >
                            {psr.psr_code?.replace('PSR-', '') || psr.id}
                          </div>
                          <div>
                            <h5 className="font-bold text-slate-900 text-sm">{psr.name}</h5>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="font-mono text-[10px] text-slate-500 font-semibold">{psr.psr_code}</span>
                              {psr.supplier_name && (
                                <span className="text-[10px] text-slate-400 truncate max-w-[130px]">
                                  • {psr.supplier_name.split(' ')[0]}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            isActive
                              ? 'bg-emerald-100 border-emerald-200 text-emerald-800'
                              : 'bg-rose-100 border-rose-200 text-rose-800'
                          }`}
                        >
                          {isActive ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </div>

                      {/* Route & Contact Details */}
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs">
                        <div className="flex items-start justify-between text-slate-600 gap-1">
                          <span className="text-[10px] uppercase font-bold text-slate-400 shrink-0">Sub-Route:</span>
                          <span className={`font-bold text-right truncate ${isActive ? 'text-slate-900' : 'text-rose-800 line-through'}`}>
                            {psr.sub_route || 'Unassigned Sub-Route'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-600">
                          <span className="text-[10px] uppercase font-bold text-slate-400">Allotted Shops:</span>
                          <span className="font-bold text-orange-700 font-mono">
                            {outletsCount} Outlets
                          </span>
                        </div>
                        {psr.phone && (
                          <div className="flex items-center justify-between text-slate-600">
                            <span className="text-[10px] uppercase font-bold text-slate-400">Phone:</span>
                            <span className="font-mono font-medium text-slate-700">{psr.phone}</span>
                          </div>
                        )}
                        {psr.email && (
                          <div className="flex items-center justify-between text-slate-600">
                            <span className="text-[10px] uppercase font-bold text-slate-400">Email:</span>
                            <span className="font-mono text-[10px] text-slate-600 truncate max-w-[170px]">{psr.email}</span>
                          </div>
                        )}
                      </div>

                      {/* Target Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-700 flex items-center gap-1">
                            <Target className="w-3 h-3 text-indigo-600" />
                            <span>Target Cases</span>
                          </span>
                          <span className="font-mono font-black text-slate-900">
                            {achievedCases} / {targetCases} cs ({progressPct}%)
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              progressPct >= 100
                                ? 'bg-emerald-600'
                                : progressPct >= 50
                                ? 'bg-amber-500'
                                : 'bg-indigo-500'
                            }`}
                            style={{ width: `${Math.min(100, progressPct)}%` }}
                          />
                        </div>
                      </div>

                      {!isActive && (
                        <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] space-y-1">
                          <div className="flex items-center gap-1 font-bold text-amber-950">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                            <span>Route Post Vacated</span>
                          </div>
                          <p className="text-[10px] text-amber-800">
                            This PSR is currently deactivated. Sub-route '{psr.sub_route}' requires a replacement PSR from ASM.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                      {isActive ? (
                        <>
                          {onOpenAllotModal && (
                            <button
                              type="button"
                              onClick={() => onOpenAllotModal(psr)}
                              className="flex-1 py-1.5 px-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold text-xs text-center transition cursor-pointer"
                            >
                              Allot Target
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openDeactivateModal(psr)}
                            className="py-1.5 px-3 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition cursor-pointer active:scale-95 flex items-center gap-1 shrink-0"
                            title="Deactivate this PSR and vacate route"
                          >
                            <UserX className="w-3.5 h-3.5 text-rose-600" />
                            <span>Inactivate PSR</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openRequisitionModal(psr.sub_route, psr.id, psr.name)}
                            className="flex-1 py-1.5 px-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs text-center transition shadow-xs cursor-pointer flex items-center justify-center gap-1"
                          >
                            <Send className="w-3 h-3" />
                            <span>Request to ASM</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleActivatePsr(psr.id)}
                            className="py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700 font-bold text-xs transition cursor-pointer"
                            title="Reactivate this PSR"
                          >
                            Reactivate
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: ASM REQUISITION STATUS TRACKER */}
      {subTab === 'requests' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-700" />
                <span>ASM Requisition History & Status Tracker</span>
              </h4>
              <p className="text-xs text-slate-500">
                Track all replacement and route allocation requests submitted to your Area Sales Manager.
              </p>
            </div>

            <button
              type="button"
              onClick={() => openRequisitionModal(vacantRoutes.length > 0 ? vacantRoutes[0].sub_route : 'Open Field Sub-Route')}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Requisition</span>
            </button>
          </div>

          {psrRequests.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-white border border-dashed border-slate-200 text-slate-500 text-xs space-y-2">
              <Clock className="w-8 h-8 mx-auto text-slate-300" />
              <p className="font-semibold text-slate-700">No PSR allocation requests submitted yet.</p>
              <p className="text-[11px] text-slate-400">
                When a PSR is deactivated or a route is vacant, submit a requisition to your Area Sales Manager (ASM) here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-extrabold border-b border-slate-200">
                  <tr>
                    <th className="p-3.5">Ticket Code</th>
                    <th className="p-3.5">Vacant Sub-Route</th>
                    <th className="p-3.5">Former PSR</th>
                    <th className="p-3.5">Target ASM</th>
                    <th className="p-3.5 text-center">Urgency</th>
                    <th className="p-3.5">SO Justification</th>
                    <th className="p-3.5">ASM Decision & Feedback</th>
                    <th className="p-3.5 text-center">Status</th>
                    <th className="p-3.5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {psrRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="p-3.5 font-mono font-bold text-indigo-900">
                        <span className="bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                          {req.request_code}
                        </span>
                      </td>

                      <td className="p-3.5">
                        <strong className="text-slate-900 block">{req.sub_route}</strong>
                        <span className="text-[10px] text-slate-500">{req.assigned_area}, {req.city}</span>
                      </td>

                      <td className="p-3.5 text-slate-700">
                        {req.vacated_psr_name ? (
                          <span className="font-semibold">{req.vacated_psr_name}</span>
                        ) : (
                          <span className="text-slate-400 italic">None</span>
                        )}
                      </td>

                      <td className="p-3.5 text-slate-700">
                        <span className="font-bold text-slate-800">{req.asm_name || 'Regional ASM'}</span>
                        <span className="text-[10px] text-slate-500 block">District: {req.district_name || 'Assigned'}</span>
                      </td>

                      <td className="p-3.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            req.urgency === 'CRITICAL'
                              ? 'bg-rose-100 text-rose-800'
                              : req.urgency === 'HIGH'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {req.urgency}
                        </span>
                      </td>

                      <td className="p-3.5 text-slate-600 max-w-xs truncate text-[11px]">
                        {req.so_notes || '—'}
                      </td>

                      <td className="p-3.5">
                        {req.status === 'APPROVED' && (
                          <div className="text-[11px] text-emerald-800">
                            <strong>Deployed: {req.allocated_psr_name || 'Active PSR'}</strong>
                            {req.asm_notes && <p className="text-[10px] text-emerald-600">{req.asm_notes}</p>}
                          </div>
                        )}
                        {req.status === 'REJECTED' && (
                          <div className="text-[11px] text-rose-800">
                            <strong>Feedback:</strong> {req.asm_notes || 'Requisition declined'}
                          </div>
                        )}
                        {req.status === 'PENDING' && (
                          <span className="text-slate-400 text-[11px] italic">Awaiting ASM Review</span>
                        )}
                      </td>

                      <td className="p-3.5 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            req.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : req.status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800 animate-pulse'
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>

                      <td className="p-3.5 text-right font-mono text-[11px] text-slate-500">
                        {new Date(req.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: DEACTIVATE PSR CONFIRMATION */}
      {/* ========================================================================= */}
      {isDeactivateModalOpen && selectedPsrToDeactivate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-rose-200 overflow-hidden space-y-4 p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  Deactivate Pre-Sales Representative?
                </h3>
                <p className="text-xs text-rose-700 font-semibold">
                  This will immediately vacate the post and route!
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 text-xs text-slate-700 space-y-2">
              <p>
                You are about to inactivate <strong>{selectedPsrToDeactivate.name}</strong> ({selectedPsrToDeactivate.psr_code}).
              </p>
              <div className="p-2.5 rounded-xl bg-white border border-rose-200 text-[11px] space-y-1">
                <div>Allocated Sub-Route: <strong className="text-rose-900">{selectedPsrToDeactivate.sub_route}</strong></div>
                <div>Allotted Retail Outlets: <strong>{selectedPsrToDeactivate.outlet_count || 0} Shops</strong></div>
              </div>
              <p className="text-[11px] text-rose-800 font-medium">
                ⚠️ Notice: When deactivated, this route becomes empty. You can then submit a requisition ticket to your Area Sales Manager (ASM) to allocate a replacement PSR.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Reason / Deactivation Notes:</label>
              <textarea
                value={deactivationReason}
                onChange={(e) => setDeactivationReason(e.target.value)}
                placeholder="Reason for inactivating PSR..."
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                rows={3}
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsDeactivateModalOpen(false);
                  setSelectedPsrToDeactivate(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeactivatePsr}
                disabled={deactivatingLoading}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {deactivatingLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <UserX className="w-3.5 h-3.5" />}
                <span>Confirm Inactivation</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: REQUISITION PSR FROM ASM */}
      {/* ========================================================================= */}
      {isRequisitionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden space-y-4 p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Send className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  Request PSR from Area Sales Manager (ASM)
                </h3>
                <p className="text-xs text-slate-500">
                  Submit replacement / new PSR requisition for a vacant allocated sub-route.
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Target Vacant Sub-Route:</label>
                <input
                  type="text"
                  value={selectedRouteForReq}
                  onChange={(e) => setSelectedRouteForReq(e.target.value)}
                  placeholder="e.g. Dhanmondi 12/A, Abahani Road"
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 font-semibold"
                />
              </div>

              {selectedVacatedPsrName && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-600 flex items-center justify-between">
                  <span>Vacated Post Previously Held By:</span>
                  <strong className="text-slate-900">{selectedVacatedPsrName}</strong>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Urgency Level:</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['NORMAL', 'HIGH', 'CRITICAL'] as const).map((urg) => (
                    <button
                      key={urg}
                      type="button"
                      onClick={() => setRequisitionUrgency(urg)}
                      className={`p-2 rounded-xl text-center text-xs font-bold transition cursor-pointer border ${
                        requisitionUrgency === urg
                          ? urg === 'CRITICAL'
                            ? 'bg-rose-600 text-white border-rose-600'
                            : urg === 'HIGH'
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {urg}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Requisition Notes & Field Impact:</label>
                <textarea
                  value={requisitionNotes}
                  onChange={(e) => setRequisitionNotes(e.target.value)}
                  placeholder="Explain why this route requires an allocated PSR from ASM..."
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  rows={3}
                />
              </div>

              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-[11px]">
                ℹ️ The Area Sales Manager (ASM) will review your requisition. Upon approval, the ASM will allocate an available PSR to your route, automatically linking retail outlets to the new representative.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsRequisitionModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRequisitionToAsm}
                disabled={submittingRequisition || !selectedRouteForReq.trim()}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {submittingRequisition ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>Transmit Requisition to ASM</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
