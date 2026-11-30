import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Building2,
  Users,
  CheckCircle2,
  RefreshCw,
  Search,
  ChevronRight,
  Database,
  ArrowRight,
  MapPin,
  Sparkles,
  Info,
  Check,
  AlertTriangle,
  UserCheck,
  Trash2,
  Lock
} from 'lucide-react';

interface SupplierItem {
  id: number;
  business_name: string;
  supplier_code?: string;
  division_name?: string;
  district_name?: string;
  assigned_officer_id?: number | null;
  assigned_officer_name?: string | null;
  warehouse_address?: string;
  status?: string;
}

interface PsrItem {
  id: number;
  name: string;
  psr_code?: string;
  phone: string;
  territory?: string;
  sub_route?: string;
  sales_officer_id?: number | null;
  sales_officer_name?: string | null;
  sales_officer_code?: string | null;
  asm_id?: number | null;
  asm_code?: string | null;
  asm_name?: string | null;
  supplier_name?: string | null;
  supplier_code?: string | null;
  is_fixed_to_so?: boolean;
  chain_label?: string;
  status?: string;
}

interface SalesOfficerItem {
  id: number;
  name: string;
  officer_code?: string;
  email: string;
  phone: string;
  assigned_area: string;
  city: string;
  district_id?: number | null;
  asm_id?: number | null;
  asm_name?: string | null;
  supplier_id?: number | null;
  supplier_name?: string | null;
  primary_supplier_id?: number | null;
  primary_supplier_name?: string | null;
  primary_supplier_code?: string | null;
  allocated_supplier_ids?: string;
  allocated_suppliers?: SupplierItem[];
  supplier_ids?: number[];
  associated_suppliers?: SupplierItem[];
  asm_code?: string | null;
  rsm_id?: number | null;
  rsm_name?: string | null;
  rsm_code?: string | null;
  division?: string | null;
  assigned_psrs?: PsrItem[];
}

interface RsmItem {
  id: number;
  code?: string;
  name: string;
  division?: string;
  phone?: string;
  email?: string;
}

interface AsmItem {
  id: number;
  name: string;
  code?: string;
  phone?: string;
  rsm_id?: number;
  rsm_name?: string;
  rsm_code?: string;
  district_name?: string;
  division?: string;
}

interface OverviewData {
  summary?: {
    total_sales_officers?: number;
    total_suppliers?: number;
    total_psrs?: number;
    total_asms?: number;
    assigned_psrs_count?: number;
    unassigned_psrs_count?: number;
    officers_with_suppliers_count?: number;
    officers_without_suppliers_count?: number;
  };
  sales_officers: SalesOfficerItem[];
  suppliers: SupplierItem[];
  psrs: PsrItem[];
  asms?: AsmItem[];
  rsms?: RsmItem[];
}

export const SuperadminAccessRights: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [purging, setPurging] = useState<boolean>(false);
  const [data, setData] = useState<OverviewData | null>(null);
  const [activeTab, setActiveTab] = useState<'matrix' | 'table' | 'asms'>('matrix');

  // Interactive Dropdown Selection State
  const [selectedSoId, setSelectedSoId] = useState<number | ''>('');
  const [selectedRsmId, setSelectedRsmId] = useState<number | ''>('');
  const [selectedAsmId, setSelectedAsmId] = useState<number | ''>('');
  const [selectedSupplierIds, setSelectedSupplierIds] = useState<number[]>([]);
  const [selectedPrimarySupplierId, setSelectedPrimarySupplierId] = useState<number | ''>('');
  const [selectedPsrIds, setSelectedPsrIds] = useState<number[]>([]);

  // Feedback & Action state
  const [saving, setSaving] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Search filter for summary table
  const [searchQuery, setSearchQuery] = useState<string>('');

  const fetchOverview = async () => {
    try {
      setLoading(true);
      const res = await fetch('http://localhost:8080/api/v1/access-rights/overview');
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      const json = await res.json();
      setData(json);
      setErrorMsg(null);
    } catch (err: any) {
      console.error('Failed to load access rights overview:', err);
      setErrorMsg('Failed to load system access rights data. Check backend connectivity.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  // When SO changes in the dropdown, pre-fill with their existing assignments
  useEffect(() => {
    if (!selectedSoId || !data) {
      setSelectedSupplierIds([]);
      setSelectedPrimarySupplierId('');
      setSelectedPsrIds([]);
      setSelectedAsmId('');
      setSelectedRsmId('');
      return;
    }

    const currentSo = data.sales_officers.find(o => o.id === Number(selectedSoId));
    if (currentSo) {
      // ASM and RSM prefill
      if (currentSo.asm_id) {
        setSelectedAsmId(currentSo.asm_id);
        const linkedAsm = data.asms?.find(a => a.id === currentSo.asm_id);
        if (linkedAsm?.rsm_id) {
          setSelectedRsmId(linkedAsm.rsm_id);
        } else if (currentSo.rsm_id) {
          setSelectedRsmId(currentSo.rsm_id);
        }
      } else {
        setSelectedAsmId('');
        setSelectedRsmId(currentSo.rsm_id || '');
      }

      let existingSuppliers: number[] = [];
      if (currentSo.supplier_ids && currentSo.supplier_ids.length > 0) {
        existingSuppliers = currentSo.supplier_ids.map(Number);
      } else if (currentSo.allocated_supplier_ids) {
        existingSuppliers = currentSo.allocated_supplier_ids
          .split(',')
          .map(s => Number(s.trim()))
          .filter(n => !isNaN(n) && n > 0);
      } else if (currentSo.primary_supplier_id || currentSo.supplier_id) {
        existingSuppliers = [Number(currentSo.primary_supplier_id || currentSo.supplier_id)];
      }

      setSelectedSupplierIds(existingSuppliers);
      const primId = currentSo.primary_supplier_id || currentSo.supplier_id || (existingSuppliers.length > 0 ? existingSuppliers[0] : '');
      setSelectedPrimarySupplierId(primId ? Number(primId) : '');

      // Existing PSRs assigned to this SO
      const existingPsrs = (data.psrs || [])
        .filter(p => p.sales_officer_id === currentSo.id)
        .map(p => p.id);
      setSelectedPsrIds(existingPsrs);
    }
  }, [selectedSoId, data]);

  const handleConfirmAssignment = async () => {
    if (!selectedSoId) {
      setErrorMsg('Please select a Sales Officer first from the dropdown.');
      return;
    }

    try {
      setSaving(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const payload = {
        sales_officer_id: Number(selectedSoId),
        asm_id: selectedAsmId ? Number(selectedAsmId) : null,
        primary_supplier_id: selectedPrimarySupplierId ? Number(selectedPrimarySupplierId) : null,
        supplier_ids: selectedSupplierIds,
        psr_ids: selectedPsrIds
      };

      const res = await fetch('http://localhost:8080/api/v1/access-rights/confirm-assignment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const resData = await res.json();

      if (res.ok && resData?.success) {
        setSuccessMsg(
          `Allotment confirmed and saved in Database! Assigned ${selectedSupplierIds.length} Supplier(s) and ${selectedPsrIds.length} PSR(s) to Sales Officer.`
        );
        await fetchOverview();
      } else {
        setErrorMsg(resData?.message || 'Failed to confirm assignment.');
      }
    } catch (err: any) {
      console.error('Error confirming assignment:', err);
      setErrorMsg(err.message || 'Database error occurred while confirming assignment.');
    } finally {
      setSaving(false);
    }
  };

  const handlePurgeData = async () => {
    if (!window.confirm("Are you sure you want to remove all Supplier, Sales Officer, and PSR details from the database for fresh input testing? ASM and RSM seed data will remain intact.")) {
      return;
    }
    try {
      setPurging(true);
      setErrorMsg(null);
      const res = await fetch('http://localhost:8080/api/v1/access-rights/purge-all-data', {
        method: 'POST'
      });
      const resData = await res.json();
      if (res.ok && resData?.success) {
        setSuccessMsg(resData.message || "Successfully purged all Supplier, SO, and PSR details for fresh input testing!");
        setSelectedSoId('');
        setSelectedSupplierIds([]);
        setSelectedPrimarySupplierId('');
        setSelectedPsrIds([]);
        await fetchOverview();
      } else {
        setErrorMsg(resData?.message || "Failed to purge database records.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to communicate with backend for database purge.");
    } finally {
      setPurging(false);
    }
  };

  const summary = {
    total_asms: data?.summary?.total_asms || data?.asms?.length || 64,
    total_sales_officers: data?.summary?.total_sales_officers || data?.sales_officers?.length || 0,
    total_suppliers: data?.summary?.total_suppliers || data?.suppliers?.length || 0,
    total_psrs: data?.summary?.total_psrs || data?.psrs?.length || 0,
    assigned_psrs_count: data?.summary?.assigned_psrs_count ?? (data?.psrs?.filter(p => p.sales_officer_id)?.length || 0),
    unassigned_psrs_count: data?.summary?.unassigned_psrs_count ?? (data?.psrs?.filter(p => !p.sales_officer_id)?.length || 0),
    officers_with_suppliers_count: data?.summary?.officers_with_suppliers_count ?? (data?.sales_officers?.filter(o => o.primary_supplier_id || o.supplier_id || (o.supplier_ids && o.supplier_ids.length > 0) || (o.allocated_suppliers && o.allocated_suppliers.length > 0))?.length || 0),
  };

  const selectedSo = data?.sales_officers?.find(o => o.id === Number(selectedSoId));

  const filteredOfficers = data?.sales_officers.filter(o => {
    const q = searchQuery.toLowerCase();
    const officerMatch =
      o.name.toLowerCase().includes(q) ||
      (o.officer_code && o.officer_code.toLowerCase().includes(q)) ||
      o.assigned_area.toLowerCase().includes(q) ||
      o.city.toLowerCase().includes(q);
    const supplierMatch = (o.associated_suppliers || o.allocated_suppliers)?.some((s: any) =>
      s.business_name?.toLowerCase().includes(q) ||
      (s.supplier_code && s.supplier_code.toLowerCase().includes(q))
    );
    const psrMatch = o.assigned_psrs?.some(p =>
      p.name.toLowerCase().includes(q) ||
      (p.psr_code && p.psr_code.toLowerCase().includes(q))
    );
    return officerMatch || supplierMatch || psrMatch;
  });

  return (
    <div className="space-y-2 max-w-7xl mx-auto px-1 sm:px-2 pb-1">
      {/* Ultra-Compact Page Header & Telemetry */}
      <div
        className="access-rights-hero rounded-xl px-3 py-2 text-white shadow-sm relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #2C3E50 0%, #34495E 60%, #475D73 100%)',
          borderColor: '#7F8C8D',
          borderWidth: 1,
          color: '#FFFFFF'
        }}
      >
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-white/10 border border-white/20 shrink-0"
              style={{ color: '#FFFFFF' }}
            >
              <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" />
              Governance
            </span>
            <h1
              className="text-xs sm:text-sm font-extrabold tracking-tight truncate"
              style={{ color: '#FFFFFF' }}
            >
              Access Rights & Hierarchy Assignment
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handlePurgeData}
              disabled={loading || purging}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-all shadow-xs active:scale-95 text-red-900 bg-red-100 hover:bg-red-200 border border-red-300 cursor-pointer"
              title="Purge Supplier, SO, and PSR details for fresh input testing"
            >
              <Trash2 className="w-2.5 h-2.5 text-red-600" />
              {purging ? 'Purging...' : 'Purge Data'}
            </button>
            <button
              onClick={fetchOverview}
              disabled={loading}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-all shadow-xs active:scale-95 text-slate-800 bg-[#BDC3C7] hover:bg-white cursor-pointer"
            >
              <RefreshCw className={`w-2.5 h-2.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Ultra-Compact Single-Row Telemetry Strip */}
        {data && (
          <div className="grid grid-cols-4 gap-1.5 mt-1.5 pt-1.5 border-t border-white/10">
            <div className="bg-black/30 rounded-md px-2 py-1 border border-white/15 flex items-center justify-between gap-1">
              <div className="min-w-0 leading-tight">
                <span className="text-[10px] font-semibold block truncate" style={{ color: '#E2E8F0' }}>ASMs</span>
                <span className="text-[8px] font-mono text-emerald-300">ASM-1001+</span>
              </div>
              <span className="text-xs sm:text-sm font-black" style={{ color: '#FFFFFF' }}>{summary.total_asms}</span>
            </div>

            <div className="bg-black/30 rounded-md px-2 py-1 border border-white/15 flex items-center justify-between gap-1">
              <div className="min-w-0 leading-tight">
                <span className="text-[10px] font-semibold block truncate" style={{ color: '#E2E8F0' }}>Sales Officers</span>
                <span className="text-[8px] font-mono text-sky-300">SO-2001+</span>
              </div>
              <span className="text-xs sm:text-sm font-black" style={{ color: '#FFFFFF' }}>{summary.total_sales_officers}</span>
            </div>

            <div className="bg-black/30 rounded-md px-2 py-1 border border-white/15 flex items-center justify-between gap-1">
              <div className="min-w-0 leading-tight">
                <span className="text-[10px] font-semibold block truncate" style={{ color: '#E2E8F0' }}>Suppliers</span>
                <span className="text-[8px] font-mono text-amber-300">Sup-3001+</span>
              </div>
              <span className="text-xs sm:text-sm font-black" style={{ color: '#FFFFFF' }}>{summary.total_suppliers}</span>
            </div>

            <div className="bg-black/30 rounded-md px-2 py-1 border border-white/15 flex items-center justify-between gap-1">
              <div className="min-w-0 leading-tight">
                <span className="text-[10px] font-semibold block truncate" style={{ color: '#E2E8F0' }}>PSRs</span>
                <span className="text-[8px] font-mono text-purple-300">PSR-4001+</span>
              </div>
              <span className="text-xs sm:text-sm font-black" style={{ color: '#FFFFFF' }}>{summary.total_psrs}</span>
            </div>
          </div>
        )}
      </div>

      {/* Single-Line Compact Tabs */}
      <div className="flex items-center gap-1 border-b border-[#BDC3C7]/60 pb-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab('matrix')}
          className={`flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'matrix'
              ? 'bg-[#34495E] text-white shadow-xs'
              : 'text-[#34495E] hover:bg-[#BDC3C7]/40'
          }`}
        >
          <UserCheck className="w-3 h-3" />
          Dropdown Assignment
        </button>
        <button
          onClick={() => setActiveTab('table')}
          className={`flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'table'
              ? 'bg-[#34495E] text-white shadow-xs'
              : 'text-[#34495E] hover:bg-[#BDC3C7]/40'
          }`}
        >
          <Database className="w-3 h-3" />
          Confirmed Allotments
        </button>
        <button
          onClick={() => setActiveTab('asms')}
          className={`flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'asms'
              ? 'bg-[#34495E] text-white shadow-xs'
              : 'text-[#34495E] hover:bg-[#BDC3C7]/40'
          }`}
        >
          <MapPin className="w-3 h-3" />
          ASM Registry ({data?.asms?.length || 64})
        </button>
      </div>

      {/* Notification Alerts */}
      {successMsg && (
        <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span className="text-xs font-medium">{successMsg}</span>
          </div>
          <button
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-700 hover:text-emerald-900 text-[10px] font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-800 flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span className="text-xs font-medium">{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg(null)}
            className="text-red-700 hover:text-red-900 text-[10px] font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: INTERACTIVE DROPDOWN ASSIGNMENT CONSOLE (COMPACT SINGLE-VIEWPORT LAYOUT) */}
      {activeTab === 'matrix' && (
        <div className="bg-white rounded-xl border border-[#BDC3C7] shadow-sm p-3 space-y-2.5">
          {/* Console Header */}
          <div className="border-b border-[#BDC3C7]/50 pb-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <h2 className="text-xs font-extrabold text-[#2C3E50] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              Configure Access Rights via Dropdown Console
            </h2>
            <div className="text-[10px] px-2 py-0.5 rounded-md bg-[#34495E]/5 border border-[#34495E]/20 text-[#34495E] font-medium flex items-center gap-1 shrink-0">
              <Info className="w-3 h-3 text-[#34495E]" />
              <span>IDs: ASM-1xxx • SO-2xxx • Supplier-3xxx • PSR-4xxx</span>
            </div>
          </div>

          {/* 3-Column Compact Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
            {/* COLUMN 1: Sales Officer & ASM/RSM Hierarchy Allocation */}
            <div className="p-2.5 rounded-lg bg-[#F4F6F7]/80 border border-[#BDC3C7]/70 space-y-2 flex flex-col justify-between">
              <div className="space-y-2">
                {/* 1. Target Sales Officer */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#34495E]">
                    1. Target Sales Officer (SO) *
                  </label>
                  <select
                    value={selectedSoId}
                    onChange={(e) => setSelectedSoId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-2 py-1 rounded-md border border-[#7F8C8D]/50 bg-white text-[#2C3E50] font-semibold text-[11px] focus:border-[#34495E] focus:outline-none cursor-pointer"
                  >
                    <option value="">
                      {(!data?.sales_officers || data.sales_officers.length === 0)
                        ? '-- No Sales Officers yet --'
                        : '-- Choose Sales Officer --'}
                    </option>
                    {data?.sales_officers.map(so => (
                      <option key={so.id} value={so.id}>
                        {so.name} ({so.officer_code || `SO-200${so.id}`}) — {so.assigned_area}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Regional Sales Manager (RSM) Filter */}
                <div className="space-y-0.5">
                  <label className="text-[9.5px] font-bold text-[#34495E] flex items-center justify-between">
                    <span>Regional Sales Manager (RSM):</span>
                    {selectedRsmId && (
                      <button
                        type="button"
                        onClick={() => setSelectedRsmId('')}
                        className="text-[9px] text-[#7F8C8D] hover:underline cursor-pointer"
                      >
                        All Regions
                      </button>
                    )}
                  </label>
                  <select
                    value={selectedRsmId}
                    onChange={(e) => {
                      const rId = e.target.value ? Number(e.target.value) : '';
                      setSelectedRsmId(rId);
                      // If current selected ASM doesn't belong to this RSM, clear selected ASM
                      if (rId && selectedAsmId) {
                        const asm = data?.asms?.find(a => a.id === Number(selectedAsmId));
                        if (asm && asm.rsm_id && asm.rsm_id !== rId) {
                          setSelectedAsmId('');
                        }
                      }
                    }}
                    className="w-full px-2 py-1 rounded-md border border-[#7F8C8D]/50 bg-white text-[#2C3E50] font-semibold text-[11px] focus:border-[#34495E] focus:outline-none cursor-pointer"
                  >
                    <option value="">-- All Regions / Division --</option>
                    {data?.rsms?.map(rsm => (
                      <option key={rsm.id} value={rsm.id}>
                        {rsm.name} ({rsm.region_code || `RSM-${rsm.id}`}) — {rsm.division || rsm.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Area Sales Manager (ASM) Selection */}
                <div className="space-y-0.5">
                  <label className="text-[9.5px] font-bold text-[#34495E] flex items-center justify-between">
                    <span>Allocated Area Sales Manager (ASM) *:</span>
                    <span className="text-[9px] font-mono text-emerald-700 font-bold">
                      {selectedAsmId ? `ASM-10${selectedAsmId < 10 ? '0' + selectedAsmId : selectedAsmId}` : 'Unassigned'}
                    </span>
                  </label>
                  <select
                    value={selectedAsmId}
                    onChange={(e) => {
                      const aId = e.target.value ? Number(e.target.value) : '';
                      setSelectedAsmId(aId);
                      if (aId) {
                        const asm = data?.asms?.find(a => a.id === aId);
                        if (asm?.rsm_id) {
                          setSelectedRsmId(asm.rsm_id);
                        }
                      }
                    }}
                    className="w-full px-2 py-1 rounded-md border border-[#7F8C8D]/50 bg-white text-[#2C3E50] font-semibold text-[11px] focus:border-[#34495E] focus:outline-none cursor-pointer"
                  >
                    <option value="">-- Choose ASM for this SO --</option>
                    {(data?.asms || [])
                      .filter(asm => !selectedRsmId || asm.rsm_id === Number(selectedRsmId))
                      .map(asm => (
                        <option key={asm.id} value={asm.id}>
                          {asm.name} ({asm.code || `ASM-${1000 + asm.id}`}) — {asm.district_name || 'District'}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {selectedSo ? (
                <div className="p-2 rounded-md bg-white border border-[#BDC3C7] text-[10px] space-y-1 text-[#2C3E50]">
                  <div className="flex justify-between">
                    <span className="text-[#7F8C8D]">SO Code:</span>
                    <span className="font-mono font-bold text-[#34495E]">{selectedSo.officer_code || `SO-200${selectedSo.id}`}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#7F8C8D]">Territory Zone:</span>
                    <span className="font-semibold truncate max-w-[140px]">{selectedSo.assigned_area}, {selectedSo.city}</span>
                  </div>
                  <div className="flex justify-between items-center border-t border-[#BDC3C7]/40 pt-1 mt-0.5">
                    <span className="text-[#7F8C8D]">Assigned ASM:</span>
                    <span className="font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 truncate max-w-[140px]">
                      {selectedAsmId
                        ? (data?.asms?.find(a => a.id === Number(selectedAsmId))?.name || `ASM-${1000 + Number(selectedAsmId)}`)
                        : (selectedSo.asm_name || 'None')}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[#7F8C8D]">Region (RSM):</span>
                    <span className="font-medium text-slate-700 truncate max-w-[140px]">
                      {selectedRsmId
                        ? (data?.rsms?.find(r => r.id === Number(selectedRsmId))?.name || `Region #${selectedRsmId}`)
                        : (selectedSo.rsm_name || 'General')}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-2 rounded-md bg-white/70 border border-dashed border-[#BDC3C7] text-[10px] text-[#7F8C8D] text-center">
                  Select a Sales Officer above to allocate to ASM & link depots.
                </div>
              )}
            </div>

            {/* COLUMN 2: Supplier Depots Dropdown (Multi-Supplier) */}
            <div className="p-2.5 rounded-lg bg-[#F4F6F7]/80 border border-[#BDC3C7]/70 space-y-1.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-[#34495E]">
                    2. Supplier Depots *
                  </label>
                  <div className="flex items-center gap-1.5 text-[9px]">
                    <span className="text-[#7F8C8D]">Selected: <strong className="text-[#34495E]">{selectedSupplierIds.length}</strong></span>
                    {selectedSupplierIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSupplierIds([]);
                          setSelectedPrimarySupplierId('');
                        }}
                        className="text-red-600 hover:underline font-bold cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-0.5">
                  <label className="text-[9px] font-bold text-[#2C3E50] flex items-center gap-1">
                    <Building2 className="w-2.5 h-2.5 text-[#34495E]" />
                    Primary Depot (Required):
                  </label>
                  <select
                    value={selectedPrimarySupplierId}
                    onChange={(e) => {
                      const supId = e.target.value ? Number(e.target.value) : '';
                      setSelectedPrimarySupplierId(supId);
                      if (supId && !selectedSupplierIds.includes(Number(supId))) {
                        setSelectedSupplierIds(prev => [...prev, Number(supId)]);
                      }
                    }}
                    className="w-full px-2 py-1 rounded-md border border-[#7F8C8D]/50 bg-white text-[#2C3E50] font-semibold text-[11px] focus:border-[#34495E] focus:outline-none cursor-pointer"
                  >
                    <option value="">
                      {(!data?.suppliers || data.suppliers.length === 0)
                        ? '-- No Suppliers yet (Supplier-3001+) --'
                        : '-- Choose Primary Depot --'}
                    </option>
                    {data?.suppliers.map(sup => (
                      <option key={sup.id} value={sup.id}>
                        {sup.business_name} ({sup.supplier_code || `Supplier-300${sup.id}`})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-0.5">
                  <label className="text-[9px] font-bold text-[#7F8C8D]">
                    Additional Depots (Multi-Supplier):
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : null;
                      if (val && !selectedSupplierIds.includes(val)) {
                        setSelectedSupplierIds(prev => [...prev, val]);
                        if (!selectedPrimarySupplierId) {
                          setSelectedPrimarySupplierId(val);
                        }
                      }
                    }}
                    className="w-full px-2 py-1 rounded-md border border-[#BDC3C7] bg-white text-[#2C3E50] font-medium text-[11px] focus:border-[#34495E] focus:outline-none cursor-pointer"
                  >
                    <option value="">-- Add additional depot... --</option>
                    {data?.suppliers.map(sup => (
                      <option
                        key={sup.id}
                        value={sup.id}
                        disabled={selectedSupplierIds.includes(sup.id)}
                      >
                        {sup.business_name} ({sup.supplier_code || `Supplier-300${sup.id}`}) {selectedSupplierIds.includes(sup.id) ? '✓' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedSupplierIds.length > 0 ? (
                <div className="flex flex-wrap gap-1 pt-0.5 max-h-14 overflow-y-auto">
                  {selectedSupplierIds.map(supId => {
                    const sup = data?.suppliers.find(s => s.id === supId);
                    const isPrimary = selectedPrimarySupplierId === supId;
                    return (
                      <div
                        key={supId}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-semibold ${
                          isPrimary
                            ? 'bg-[#34495E] text-white border-[#2C3E50]'
                            : 'bg-white text-[#2C3E50] border-[#BDC3C7]'
                        }`}
                      >
                        <span className="truncate max-w-[90px]">{sup ? sup.business_name : `#${supId}`}</span>
                        {!isPrimary && (
                          <button
                            type="button"
                            onClick={() => setSelectedPrimarySupplierId(supId)}
                            className="underline text-[#34495E] hover:text-black font-bold cursor-pointer"
                            title="Set as Primary"
                          >
                            ★
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const updated = selectedSupplierIds.filter(id => id !== supId);
                            setSelectedSupplierIds(updated);
                            if (isPrimary) {
                              setSelectedPrimarySupplierId(updated.length > 0 ? updated[0] : '');
                            }
                          }}
                          className={`hover:font-bold cursor-pointer ${isPrimary ? 'text-white/80 hover:text-white' : 'text-red-500 hover:text-red-700'}`}
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-1.5 rounded-md bg-white/70 border border-dashed border-[#BDC3C7] text-[10px] text-[#7F8C8D] text-center">
                  Choose primary and optional additional depots.
                </div>
              )}
            </div>

            {/* COLUMN 3: Pre-Sales Reps (PSR) Multi-Select & Chain Allocation */}
            <div className="p-2.5 rounded-lg bg-[#F4F6F7]/80 border border-[#BDC3C7]/70 space-y-1.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-[#34495E]">
                    3. Pre-Sales Reps (PSR)
                  </label>
                  <div className="flex items-center gap-1.5 text-[9px]">
                    <button
                      type="button"
                      onClick={() => {
                        if (!data?.psrs) return;
                        const available = data.psrs
                          .filter(p => !p.sales_officer_id || (selectedSoId && p.sales_officer_id === Number(selectedSoId)))
                          .map(p => p.id);
                        setSelectedPsrIds(available);
                      }}
                      className="font-bold text-[#34495E] hover:underline cursor-pointer"
                      title="Select all unassigned PSRs and PSRs already under this SO"
                    >
                      All Avail
                    </button>
                    <span className="text-[#BDC3C7]">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedPsrIds([])}
                      className="font-bold text-[#7F8C8D] hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                    <span className="text-[#BDC3C7]">|</span>
                    <span className="text-[#7F8C8D]">
                      <strong className="text-[#34495E]">{selectedPsrIds.length}</strong>
                    </span>
                  </div>
                </div>

                <div className="text-[9px] px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200/70 flex items-center gap-1 font-medium">
                  <Lock className="w-2.5 h-2.5 text-amber-700 shrink-0" />
                  <span className="truncate">Chain: ASM ➔ SO ➔ SUP, PSR (PSR is fixed to SO)</span>
                </div>

                <select
                  value=""
                  onChange={(e) => {
                    const psrId = e.target.value ? Number(e.target.value) : null;
                    if (psrId && !selectedPsrIds.includes(psrId)) {
                      setSelectedPsrIds(prev => [...prev, psrId]);
                    }
                  }}
                  className="w-full px-2 py-1 rounded-md border border-[#7F8C8D]/50 bg-white text-[#2C3E50] font-semibold text-[11px] focus:border-[#34495E] focus:outline-none cursor-pointer"
                >
                  <option value="">
                    {(!data?.psrs || data.psrs.length === 0)
                      ? '-- No PSRs yet (PSR-4001+) --'
                      : '-- Choose PSR to Allot --'}
                  </option>
                  {data?.psrs.map(psr => {
                    const isAdded = selectedPsrIds.includes(psr.id);
                    const isFixedToOtherSo = Boolean(
                      psr.sales_officer_id &&
                      selectedSoId &&
                      psr.sales_officer_id !== Number(selectedSoId)
                    );
                    const isFixedToThisSo = Boolean(
                      selectedSoId &&
                      psr.sales_officer_id === Number(selectedSoId)
                    );

                    return (
                      <option
                        key={psr.id}
                        value={psr.id}
                        disabled={isAdded || isFixedToOtherSo}
                        className={isFixedToOtherSo ? 'text-slate-400 bg-slate-100 italic' : ''}
                      >
                        {isFixedToOtherSo
                          ? `🔒 ${psr.name} (${psr.psr_code || `PSR-400${psr.id}`}) — Fixed to ${psr.sales_officer_code || `SO-${psr.sales_officer_id}`}`
                          : isFixedToThisSo
                          ? `⭐ ${psr.name} (${psr.psr_code || `PSR-400${psr.id}`}) — Fixed to this SO ${isAdded ? '✓' : ''}`
                          : `🟢 ${psr.name} (${psr.psr_code || `PSR-400${psr.id}`}) — Available (${psr.sub_route || 'Route'}) ${isAdded ? '✓' : ''}`
                        }
                      </option>
                    );
                  })}
                </select>
              </div>

              {selectedPsrIds.length > 0 ? (
                <div className="flex flex-wrap gap-1 pt-0.5 max-h-14 overflow-y-auto">
                  {selectedPsrIds.map(psrId => {
                    const psr = data?.psrs.find(p => p.id === psrId);
                    return (
                      <div
                        key={psrId}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[#BDC3C7] bg-white text-[9px] font-semibold text-[#2C3E50]"
                      >
                        <Lock className="w-2.5 h-2.5 text-purple-600 shrink-0" />
                        <span className="font-mono text-[8px] text-purple-700 bg-purple-50 px-0.5 rounded border border-purple-200">
                          {psr?.psr_code || `PSR-400${psrId}`}
                        </span>
                        <span className="truncate max-w-[80px]">{psr ? psr.name : `#${psrId}`}</span>
                        <span className="text-[7.5px] font-bold text-emerald-800 bg-emerald-50 px-1 py-0.2 rounded">
                          Fixed
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedPsrIds(prev => prev.filter(id => id !== psrId))}
                          className="text-red-500 hover:text-red-700 font-bold cursor-pointer ml-0.5"
                          title="Unassign PSR from this SO"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-2 rounded-md bg-white/70 border border-dashed border-[#BDC3C7] text-[10px] text-[#7F8C8D] text-center">
                  Select available PSRs to lock them into this SO's hierarchy chain.
                </div>
              )}
            </div>
          </div>

          {/* COMPACT CONFIRM & PERSIST BAR */}
          <div className="pt-2 border-t border-[#BDC3C7]/50 flex items-center justify-between gap-2 bg-[#F4F6F7] px-3 py-1.5 rounded-lg">
            <div className="flex items-center gap-1.5 text-[11px] text-[#2C3E50]">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="font-bold">Ready to Commit:</span>
              <span className="text-[#7F8C8D] text-[10px] hidden sm:inline">Updates SO, Suppliers & PSR links in Oracle DB.</span>
            </div>

            <button
              type="button"
              onClick={handleConfirmAssignment}
              disabled={saving || !selectedSoId}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-lg font-extrabold text-xs text-white shadow-xs transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              style={{
                backgroundColor: '#34495E',
                boxShadow: '0 2px 8px 0 rgba(52, 73, 94, 0.25)'
              }}
            >
              {saving ? (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  Confirm & Save Assignment in Database
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: CONFIRMED DATABASE ALLOTMENTS TABLE */}
      {activeTab === 'table' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#BDC3C7]">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-3 text-[#7F8C8D]" />
              <input
                type="text"
                placeholder="Search by SO Name, SO-Code, Supplier, or PSR..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-[#BDC3C7] focus:border-[#34495E] focus:outline-none"
              />
            </div>
            <div className="text-xs font-semibold text-[#7F8C8D]">
              Showing {filteredOfficers?.length || 0} of {data?.sales_officers.length || 0} Sales Officers
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#BDC3C7] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#34495E] text-white font-bold border-b border-[#34495E]">
                    <th className="py-3 px-4">Sales Officer & Code</th>
                    <th className="py-3 px-4">Territory / Area</th>
                    <th className="py-3 px-4">Assigned ASM & RSM</th>
                    <th className="py-3 px-4">Primary Supplier Depot</th>
                    <th className="py-3 px-4">Authorized Multi-Suppliers</th>
                    <th className="py-3 px-4">Allotted PSRs (PSR-4xxx)</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#BDC3C7]/40 text-[#2C3E50]">
                  {filteredOfficers && filteredOfficers.length > 0 ? (
                    filteredOfficers.map(so => (
                      <tr key={so.id} className="hover:bg-[#F4F6F7] transition-colors">
                        <td className="py-3.5 px-4 font-bold">
                          <div className="text-sm text-[#2C3E50]">{so.name}</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200">
                              {so.officer_code || `SO-200${so.id}`}
                            </span>
                            <span className="text-[11px] text-[#7F8C8D]">{so.phone}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#34495E]">
                            {so.assigned_area}
                          </div>
                          <div className="text-[11px] text-[#7F8C8D]">{so.city}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          {so.asm_name ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                {so.asm_name} ({so.asm_code || (so.asm_id ? `ASM-${1000 + so.asm_id}` : 'ASM')})
                              </span>
                              <div className="text-[10px] text-slate-500 font-medium pl-1">
                                {so.rsm_name ? `${so.rsm_name} (${so.division || 'Region'})` : 'National Territory'}
                              </div>
                            </div>
                          ) : (
                            <span className="text-amber-600 font-medium text-[11px] italic">Unassigned ASM</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {so.primary_supplier_name || so.supplier_name ? (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold text-[11px]">
                              <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{so.primary_supplier_name || so.supplier_name}</span>
                              <span className="font-mono text-[10px] bg-white px-1 rounded border border-emerald-300">
                                {so.primary_supplier_code || (so.supplier_id ? `Supplier-${3000 + so.supplier_id}` : 'Supplier-3001')}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[#7F8C8D] italic">None designated</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {(so.associated_suppliers && so.associated_suppliers.length > 0) || (so.allocated_suppliers && so.allocated_suppliers.length > 0) ? (
                            <div className="flex flex-wrap gap-1">
                              {(so.associated_suppliers || so.allocated_suppliers)!.map((s: any) => (
                                <span
                                  key={s.id}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-[#7F8C8D]/15 text-[#34495E] border border-[#BDC3C7]"
                                >
                                  {s.business_name} ({s.supplier_code || `Supplier-300${s.id}`})
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[#7F8C8D] italic">No extra suppliers</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {so.assigned_psrs && so.assigned_psrs.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {so.assigned_psrs.map(p => (
                                <span
                                  key={p.id}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-50 text-purple-900 border border-purple-200"
                                  title={`Fixed Hierarchy: ASM-1xxx ➔ ${so.code || `SO-200${so.id}`} ➔ ${p.psr_code || `PSR-400${p.id}`}`}
                                >
                                  <Lock className="w-2.5 h-2.5 text-purple-700 shrink-0" />
                                  <span>{p.name} ({p.psr_code || `PSR-400${p.id}`})</span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[#7F8C8D] italic">0 PSRs assigned</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap min-w-[80px]">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSoId(so.id);
                              setActiveTab('matrix');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#34495E] text-white hover:bg-[#2C3E50] transition-all shadow-xs"
                          >
                            Edit
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#7F8C8D]">
                        No sales officers currently in Database. Add a Sales Officer to begin assigning access rights.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ASM REGISTRY (64 DISTRICTS) */}
      {activeTab === 'asms' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-[#BDC3C7] shadow-sm">
            <h3 className="text-base font-extrabold text-[#2C3E50] flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-600" />
              Area Sales Managers (ASM) - All 64 Districts
            </h3>
            <p className="text-xs text-[#7F8C8D] mt-1">
              Every ASM has been provisioned with their incremental identifier (<code className="text-[#34495E] font-bold">ASM-1001</code> through <code className="text-[#34495E] font-bold">ASM-1064</code>) and links back to the Regional Sales Managers (RSM).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {data?.asms?.map(asm => (
              <div
                key={asm.id}
                className="p-3.5 bg-white rounded-xl border border-[#BDC3C7] hover:border-[#34495E] transition-all shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-[#2C3E50] truncate">{asm.name}</span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                      {asm.code || `ASM-${1000 + asm.id}`}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-[#7F8C8D] space-y-0.5">
                    <div>District: <strong className="text-[#34495E]">{asm.district_name || 'Assigned District'}</strong></div>
                    <div>Reporting RSM: <strong className="text-[#2C3E50]">{asm.rsm_name || 'Regional Manager'}</strong></div>
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-[#BDC3C7]/40 text-[10px] text-[#7F8C8D] flex justify-between">
                  <span>Phone: {asm.phone}</span>
                  <span className="text-emerald-700 font-bold">● Active</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperadminAccessRights;
