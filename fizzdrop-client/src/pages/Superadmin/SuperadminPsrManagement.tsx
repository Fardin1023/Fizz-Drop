import React, { useState, useEffect, useMemo } from 'react';
import {
  Store,
  UserCheck,
  User,
  Phone,
  Mail,
  MapPin,
  Building2,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Edit2,
  Trash2,
  KeyRound,
  Eye,
  EyeOff,
  Layers,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Compass,
  Check,
  X
} from 'lucide-react';

export interface PsrItem {
  id: number;
  psr_code: string;
  name: string;
  phone: string;
  email: string;
  sales_officer_id: number;
  sales_officer_name?: string;
  sales_officer_code?: string;
  supplier_id?: number;
  supplier_name?: string;
  sub_route: string;
  assigned_area: string;
  status: string;
  notes?: string;
  outlet_count?: number;
  active_orders_count?: number;
  pending_refunds_count?: number;
  created_at?: string;
}

export interface SalesOfficerOption {
  id: number;
  officer_code: string;
  name: string;
  assigned_area: string;
  city: string;
  phone: string;
  email?: string;
  supplier_id?: number;
}

export interface SupplierOption {
  id: number;
  business_name: string;
  division_name?: string;
  depot_address?: string;
  phone_number?: string;
}

export const SuperadminPsrManagement: React.FC = () => {
  const [psrs, setPsrs] = useState<PsrItem[]>([]);
  const [salesOfficers, setSalesOfficers] = useState<SalesOfficerOption[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedOfficerFilter, setSelectedOfficerFilter] = useState('ALL');
  const [selectedSupplierFilter, setSelectedSupplierFilter] = useState('ALL');
  const [selectedAreaFilter, setSelectedAreaFilter] = useState('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('ALL');
  const [selectedPsrDropdownId, setSelectedPsrDropdownId] = useState<string>('');

  // Modal State for Create / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPsr, setEditingPsr] = useState<PsrItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('Psr123!');
  const [formPhone, setFormPhone] = useState('');
  const [formSalesOfficerId, setFormSalesOfficerId] = useState<number | string>('');
  const [formSupplierId, setFormSupplierId] = useState<number | string>('');
  const [formArea, setFormArea] = useState('');
  const [formSubRoute, setFormSubRoute] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Reassign Quick Modal
  const [reassignModalPsr, setReassignModalPsr] = useState<PsrItem | null>(null);
  const [reassignTargetOfficerId, setReassignTargetOfficerId] = useState<number | string>('');
  const [reassignTargetSupplierId, setReassignTargetSupplierId] = useState<number | string>('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [psrRes, soRes, supRes] = await Promise.all([
        fetch('http://localhost:8080/api/v1/psr/all'),
        fetch('http://localhost:8080/api/v1/sales-officers'),
        fetch('http://localhost:8080/api/v1/suppliers'),
      ]);

      if (psrRes.ok) {
        const psrData = await psrRes.json();
        setPsrs(Array.isArray(psrData) ? psrData : []);
      }
      if (soRes.ok) {
        const soData = await soRes.json();
        setSalesOfficers(Array.isArray(soData) ? soData : []);
        if (soData.length > 0 && !formSalesOfficerId) {
          setFormSalesOfficerId(soData[0].id);
          setFormArea(soData[0].assigned_area);
        }
      }
      if (supRes.ok) {
        const supData = await supRes.json();
        const supArr = Array.isArray(supData) ? supData : [];
        setSuppliers(supArr);
        if (supArr.length > 0 && !formSupplierId) {
          setFormSupplierId(supArr[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load PSR management data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('fizzdrop_realtime_events');
      channel.onmessage = (event) => {
        const t = event.data?.type;
        if (t === 'NEW_PSR_ORDER' || t === 'NEW_PSR_REFUND' || t === 'SO_ORDER_APPROVED' || t === 'PSR_ASSIGNED' || t === 'PSR_CREATED') {
          fetchData();
        }
      };
    } catch (e) {}

    return () => {
      if (channel) channel.close();
    };
  }, []);

  const openCreateModal = () => {
    setEditingPsr(null);
    setFormName('');
    setFormEmail('');
    setFormPassword('Psr123!');
    setFormPhone('+880181');
    setFormSalesOfficerId('');
    setFormArea('');
    setFormSupplierId('');
    setFormSubRoute('');
    setFormNotes('');
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsModalOpen(true);
  };

  const openEditModal = (psr: PsrItem) => {
    setEditingPsr(psr);
    setFormName(psr.name);
    setFormEmail(psr.email || '');
    setFormPassword('');
    setFormPhone(psr.phone);
    setFormSalesOfficerId(psr.sales_officer_id);
    setFormSupplierId(psr.supplier_id || (suppliers[0] ? suppliers[0].id : ''));
    setFormArea(psr.assigned_area);
    setFormSubRoute(psr.sub_route);
    setFormNotes(psr.notes || '');
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsModalOpen(true);
  };

  const handleOfficerChange = (officerId: number | string) => {
    setFormSalesOfficerId(officerId);
    const so = salesOfficers.find((o) => String(o.id) === String(officerId));
    if (so) {
      setFormArea(so.assigned_area);
      if (so.supplier_id && !formSupplierId) {
        setFormSupplierId(so.supplier_id);
      }
    }
  };

  const handleSavePsr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formPhone.trim() || !formEmail.trim()) {
      setErrorMsg('Please complete all required fields (Name, Phone, Email).');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const payload: any = {
      name: formName.trim(),
      phone: formPhone.trim(),
      email: formEmail.trim().toLowerCase(),
      sub_route: formSubRoute.trim() || 'General Territory Route',
      assigned_area: formArea.trim() || 'Central Territory',
      notes: formNotes.trim(),
    };
    if (formSalesOfficerId) {
      payload.sales_officer_id = Number(formSalesOfficerId);
    }
    if (formSupplierId) {
      payload.supplier_id = Number(formSupplierId);
    }
    if (formPassword.trim()) {
      payload.password = formPassword.trim();
    }

    try {
      const url = editingPsr
        ? `http://localhost:8080/api/v1/psr/${editingPsr.id}`
        : 'http://localhost:8080/api/v1/psr';
      const method = editingPsr ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || resData.message || 'Operation failed');
      }

      setSuccessMsg(
        editingPsr
          ? `PSR account for ${formName} successfully updated!`
          : `New PSR account for ${formName} created successfully!`
      );

      setTimeout(() => {
        setIsModalOpen(false);
        fetchData();
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error saving Pre-Sales Officer account.');
    } finally {
      setSubmitting(false);
    }
  };

  // Quick Reassign Sales Officer & Supplier
  const handleQuickReassign = async () => {
    if (!reassignModalPsr) return;

    setSubmitting(true);
    try {
      const payload: any = {};
      if (reassignTargetOfficerId) payload.sales_officer_id = Number(reassignTargetOfficerId);
      if (reassignTargetSupplierId) payload.supplier_id = Number(reassignTargetSupplierId);

      const res = await fetch(`http://localhost:8080/api/v1/psr/${reassignModalPsr.id}/assign-sales-officer`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || resJson.message || 'Failed to reassign');

      setReassignModalPsr(null);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Error reassigning Sales Officer & Supplier');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (psr: PsrItem) => {
    const newStatus = psr.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await fetch(`http://localhost:8080/api/v1/psr/${psr.id}/toggle-status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setSuccessMsg(`Status for ${psr.name} (${psr.psr_code || 'PSR-' + psr.id}) set to ${newStatus}.`);
        fetchData();
        setTimeout(() => setSuccessMsg(null), 3500);
      } else {
        const fallbackRes = await fetch(`http://localhost:8080/api/v1/psr/${psr.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus }),
        });
        if (fallbackRes.ok) {
          setSuccessMsg(`Status for ${psr.name} (${psr.psr_code || 'PSR-' + psr.id}) set to ${newStatus}.`);
          fetchData();
          setTimeout(() => setSuccessMsg(null), 3500);
        }
      }
    } catch (err) {
      console.error('Failed to toggle status:', err);
      setErrorMsg('Failed to update PSR active/inactive status in database.');
      setTimeout(() => setErrorMsg(null), 3500);
    }
  };

  // Distinct filter lists
  const distinctAreas = useMemo(() => {
    const set = new Set<string>();
    psrs.forEach((p) => {
      if (p.assigned_area) set.add(p.assigned_area);
    });
    return Array.from(set);
  }, [psrs]);

  // Counts for Total, Active, Inactive
  const totalPsrsCount = psrs.length;
  const activePsrsCount = useMemo(() => psrs.filter((p) => (p.status || '').toUpperCase() === 'ACTIVE').length, [psrs]);
  const inactivePsrsCount = useMemo(() => psrs.filter((p) => (p.status || '').toUpperCase() === 'INACTIVE').length, [psrs]);

  // Selected PSR Item (from dropdown or specific incremental ID match)
  const selectedPsrItem = useMemo(() => {
    if (selectedPsrDropdownId) {
      return psrs.find((p) => String(p.id) === selectedPsrDropdownId) || null;
    }
    if (search.trim()) {
      const term = search.trim().toLowerCase();
      return psrs.find((p) => (p.psr_code || '').toLowerCase() === term || p.name.toLowerCase() === term) || null;
    }
    return null;
  }, [selectedPsrDropdownId, search, psrs]);

  // Filtered PSR list
  const filteredPsrs = useMemo(() => {
    return psrs.filter((p) => {
      const term = search.toLowerCase();
      const matchesSearch =
        !term ||
        p.name.toLowerCase().includes(term) ||
        (p.psr_code || '').toLowerCase().includes(term) ||
        (p.email || '').toLowerCase().includes(term) ||
        p.phone.toLowerCase().includes(term) ||
        p.sub_route.toLowerCase().includes(term) ||
        (p.sales_officer_name || '').toLowerCase().includes(term);

      const matchesDropdown =
        !selectedPsrDropdownId || String(p.id) === selectedPsrDropdownId;

      const matchesOfficer =
        selectedOfficerFilter === 'ALL' || String(p.sales_officer_id) === String(selectedOfficerFilter);
      const matchesSupplier =
        selectedSupplierFilter === 'ALL' || String(p.supplier_id) === String(selectedSupplierFilter);
      const matchesArea =
        selectedAreaFilter === 'ALL' || p.assigned_area.toLowerCase() === selectedAreaFilter.toLowerCase();
      const matchesStatus =
        selectedStatusFilter === 'ALL' || p.status.toUpperCase() === selectedStatusFilter.toUpperCase();

      return matchesSearch && matchesDropdown && matchesOfficer && matchesSupplier && matchesArea && matchesStatus;
    });
  }, [psrs, search, selectedPsrDropdownId, selectedOfficerFilter, selectedSupplierFilter, selectedAreaFilter, selectedStatusFilter]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1. Header & Overview Card (Current PSR Theme: Soft Sky Blue / Slate) */}
      <div className="rounded-3xl bg-gradient-to-r from-[#d6ecff] via-[#e8f4ff] to-[#f7fbff] p-5 sm:p-6 shadow-sm border border-[#c4dde9] flex flex-col xl:flex-row xl:items-center justify-between gap-4 text-[#0F172A]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider bg-[#f7fbff] text-[#0F172A] border border-[#c4dde9] px-2.5 py-0.5 rounded-full">
              Superadmin Field Management
            </span>
            <span className="text-xs bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#0284c7] animate-pulse" />
              Multi-Route Retail Beat
            </span>
          </div>
          <h2 className="text-2xl font-black tracking-tight text-[#0F172A]">
            Pre-Sales Officers (PSR) & Territory Assignment
          </h2>
          <p className="text-xs text-[#334155] max-w-2xl leading-relaxed">
            Create field Pre-Sales Representative accounts, assign each representative to a designated Territory Sales Officer, and define dedicated sub-route beats for shop order booking and refund inspections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={fetchData}
            className="p-2.5 rounded-2xl bg-white hover:bg-slate-50 text-[#0F172A] border border-[#c4dde9] transition-colors cursor-pointer shadow-xs"
            title="Refresh PSR Accounts"
          >
            <RefreshCw className={`w-4 h-4 text-[#0284c7] ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-2xl bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4 text-white" />
            <span>Create New PSR Account</span>
          </button>
        </div>
      </div>

      {/* Global Action Notifications */}
      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="text-xs font-semibold">{successMsg}</span>
          </div>
          <button
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-700 hover:text-emerald-950 text-xs font-bold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-300 text-red-900 flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <span className="text-xs font-semibold">{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg(null)}
            className="text-red-700 hover:text-red-950 text-xs font-bold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Key Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#c4dde9] rounded-2xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Field PSRs</span>
            <span className="text-2xl font-black text-slate-900 font-mono mt-0.5 block">{psrs.length}</span>
            <span className="text-[11px] text-emerald-600 font-medium">Active in territory</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#e8f4ff] border border-[#c4dde9] text-[#0284c7] flex items-center justify-center">
            <Store className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#c4dde9] rounded-2xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Assigned Sales Officers</span>
            <span className="text-2xl font-black text-blue-700 font-mono mt-0.5 block">{salesOfficers.length}</span>
            <span className="text-[11px] text-slate-400">Across Dhaka division</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#c4dde9] rounded-2xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Sub-Route Beats</span>
            <span className="text-2xl font-black text-sky-700 font-mono mt-0.5 block">
              {new Set(psrs.map((p) => p.sub_route)).size}
            </span>
            <span className="text-[11px] text-sky-600 font-medium">Field corridors</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#d6ecff] border border-[#c4dde9] text-[#0284c7] flex items-center justify-center">
            <Compass className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#c4dde9] rounded-2xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Outlets Under Route</span>
            <span className="text-2xl font-black text-emerald-700 font-mono mt-0.5 block">
              {psrs.reduce((acc, p) => acc + (p.outlet_count || 0), 0)}
            </span>
            <span className="text-[11px] text-emerald-600 font-medium">Mapped retail shops</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3. Dedicated Subsection: PSR Status, Incremental ID Filter & Live Activation Console */}
      <div className="rounded-3xl bg-white border border-[#c4dde9] p-5 shadow-xs space-y-4">
        {/* Subsection Header with Live Stats & Active/Inactive Toggle Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#e8f4ff] border border-[#c4dde9] flex items-center justify-center text-[#0284c7] shrink-0 shadow-2xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-oswald text-base font-bold uppercase tracking-wide text-[#0F172A]">
                  PSR Registry Status & Incremental Directory
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold bg-[#d6ecff] text-[#0284c7] border border-[#c4dde9]">
                  PSR-4001+
                </span>
              </div>
              <p className="text-xs text-[#334155]">
                Filter by active/inactive status, select by incremental ID, and quickly activate or deactivate accounts in Oracle DB.
              </p>
            </div>
          </div>

          {/* Metric Badges & Status Filter Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 p-1.5 rounded-2xl border border-slate-200 text-xs">
            {/* ALL Filter */}
            <button
              type="button"
              onClick={() => setSelectedStatusFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer ${
                selectedStatusFilter === 'ALL'
                  ? 'bg-[#0284c7] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <span>Total PSRs:</span>
              <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                selectedStatusFilter === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
              }`}>
                {totalPsrsCount}
              </span>
            </button>

            {/* ACTIVE Filter */}
            <button
              type="button"
              onClick={() => setSelectedStatusFilter('ACTIVE')}
              className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer ${
                selectedStatusFilter === 'ACTIVE'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Active:</span>
              <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                selectedStatusFilter === 'ACTIVE' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
              }`}>
                {activePsrsCount}
              </span>
            </button>

            {/* INACTIVE Filter */}
            <button
              type="button"
              onClick={() => setSelectedStatusFilter('INACTIVE')}
              className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer ${
                selectedStatusFilter === 'INACTIVE'
                  ? 'bg-slate-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-slate-400" />
              <span>Inactive:</span>
              <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                selectedStatusFilter === 'INACTIVE' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
              }`}>
                {inactivePsrsCount}
              </span>
            </button>
          </div>
        </div>

        {/* Incremental ID Dropdown & Search Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Dropdown for PSRs (with Incremental ID) */}
          <div className="lg:col-span-2 space-y-1">
            <label className="text-[11px] font-bold text-slate-700 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#0284c7]" />
                Select PSR by Name & Incremental ID (Dropdown):
              </span>
              {selectedPsrDropdownId && (
                <button
                  type="button"
                  onClick={() => setSelectedPsrDropdownId('')}
                  className="text-[10px] text-red-600 hover:underline font-bold cursor-pointer"
                >
                  Clear Selection
                </button>
              )}
            </label>
            <select
              value={selectedPsrDropdownId}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedPsrDropdownId(val);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0284c7] focus:outline-none font-medium text-slate-800 cursor-pointer shadow-2xs"
            >
              <option value="">-- All Pre-Sales Representatives (or filter by ID) --</option>
              {psrs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.psr_code || `PSR-400${p.id}`}) — {p.status} ({p.assigned_area})
                </option>
              ))}
            </select>
          </div>

          {/* 2. Incremental ID & Route Search */}
          <div className="lg:col-span-2 space-y-1">
            <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-[#0284c7]" />
              Search Incremental ID (PSR-4xxx), Name, or Route:
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Search PSR-4001, Jony Mia, route, or sales officer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284c7] bg-slate-50 font-medium text-slate-800 shadow-2xs"
              />
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Secondary Filters: Sales Officer, Wholesale Supplier, Area */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <Filter className="w-3 h-3 text-slate-400" />
            Territory Filters:
          </span>

          {/* Filter by Sales Officer */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs">
            <UserCheck className="w-3.5 h-3.5 text-blue-600" />
            <select
              value={selectedOfficerFilter}
              onChange={(e) => setSelectedOfficerFilter(e.target.value)}
              className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Sales Officers</option>
              {salesOfficers.map((so) => (
                <option key={so.id} value={so.id}>
                  {so.name} ({so.assigned_area})
                </option>
              ))}
            </select>
          </div>

          {/* Filter by Wholesale Supplier */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs">
            <Building2 className="w-3.5 h-3.5 text-indigo-600" />
            <select
              value={selectedSupplierFilter}
              onChange={(e) => setSelectedSupplierFilter(e.target.value)}
              className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Suppliers</option>
              {suppliers.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.business_name}
                </option>
              ))}
            </select>
          </div>

          {/* Filter by Area */}
          {distinctAreas.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs">
              <MapPin className="w-3.5 h-3.5 text-red-500" />
              <select
                value={selectedAreaFilter}
                onChange={(e) => setSelectedAreaFilter(e.target.value)}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Areas</option>
                {distinctAreas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Reset Filters */}
          {(selectedOfficerFilter !== 'ALL' || selectedSupplierFilter !== 'ALL' || selectedAreaFilter !== 'ALL' || selectedStatusFilter !== 'ALL' || selectedPsrDropdownId || search) && (
            <button
              type="button"
              onClick={() => {
                setSelectedOfficerFilter('ALL');
                setSelectedSupplierFilter('ALL');
                setSelectedAreaFilter('ALL');
                setSelectedStatusFilter('ALL');
                setSelectedPsrDropdownId('');
                setSearch('');
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 transition cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>

        {/* Selected / Highlighted PSR Quick Action Card */}
        {selectedPsrItem && (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[#e8f4ff] via-[#f7fbff] to-white border border-[#c4dde9] flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm animate-fade-in">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-white text-[#0284c7] border border-[#c4dde9] flex items-center justify-center shrink-0 shadow-xs">
                <Store className="w-6 h-6" />
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-extrabold text-[#0284c7] px-2.5 py-0.5 rounded-lg bg-white border border-[#c4dde9] shadow-2xs">
                    {selectedPsrItem.psr_code || `PSR-400${selectedPsrItem.id}`}
                  </span>
                  <span className="font-extrabold text-slate-900 text-sm sm:text-base">
                    {selectedPsrItem.name}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      selectedPsrItem.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-slate-100 text-slate-700 border-slate-300'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${
                      selectedPsrItem.status === 'ACTIVE' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                    }`} />
                    {selectedPsrItem.status}
                  </span>
                </div>

                <div className="text-xs text-slate-600 flex items-center gap-x-4 gap-y-1 flex-wrap">
                  <span className="flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                    SO: <strong className="text-slate-800">{selectedPsrItem.sales_officer_name || 'Assigned Officer'}</strong> ({selectedPsrItem.sales_officer_code || `SO-${selectedPsrItem.sales_officer_id}`})
                  </span>
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                    Supplier: <strong className="text-slate-800">{selectedPsrItem.supplier_name || 'Central Supplier'}</strong>
                  </span>
                  <span className="flex items-center gap-1">
                    <Compass className="w-3.5 h-3.5 text-sky-600" />
                    Route: <strong className="text-slate-800">{selectedPsrItem.sub_route || 'Route'}</strong> ({selectedPsrItem.assigned_area})
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-slate-700">{selectedPsrItem.phone}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Direct Activation / Deactivation Action Button */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleToggleStatus(selectedPsrItem)}
                className={`px-4 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-2 cursor-pointer shadow-sm active:scale-95 ${
                  selectedPsrItem.status === 'ACTIVE'
                    ? 'bg-amber-500 hover:bg-amber-600 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
                title={selectedPsrItem.status === 'ACTIVE' ? 'Click to Deactivate PSR in Database' : 'Click to Activate PSR in Database'}
              >
                {selectedPsrItem.status === 'ACTIVE' ? (
                  <>
                    <EyeOff className="w-4 h-4 text-white" />
                    <span>Deactivate PSR</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-white" />
                    <span>Activate PSR</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => openEditModal(selectedPsrItem)}
                className="p-2 rounded-xl border border-slate-200 hover:bg-white text-slate-700 transition cursor-pointer shadow-2xs"
                title="Edit PSR profile"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. PSR Directory Table */}
      <div className="rounded-3xl bg-white border border-slate-200/90 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-oswald text-base font-bold uppercase tracking-wide text-slate-900">
              Pre-Sales Representatives Registry ({filteredPsrs.length})
            </h3>
            <p className="text-xs text-slate-500">
              All field personnel assigned to territory sales officers with active sub-routes.
            </p>
          </div>
        </div>

        {filteredPsrs.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs space-y-2">
            <Store className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-semibold text-slate-600">No Pre-Sales Officers found</p>
            <p>Try clearing filters or click "Create New PSR Account".</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">PSR Code</th>
                  <th className="p-3">Representative Name</th>
                  <th className="p-3">Contact Info</th>
                  <th className="p-3">Assigned Sales Officer</th>
                  <th className="p-3">Allocated Supplier</th>
                  <th className="p-3">Designated Sub-Route</th>
                  <th className="p-3">Territory Area</th>
                  <th className="p-3 text-center">Outlets</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPsrs.map((psr) => {
                  const isActive = psr.status === 'ACTIVE';
                  return (
                    <tr key={psr.id} className="hover:bg-slate-50/70 transition">
                      <td className="p-3">
                        <span className="font-mono font-bold text-[#0284c7] px-2 py-0.5 rounded bg-[#e8f4ff] border border-[#c4dde9]">
                          {psr.psr_code}
                        </span>
                      </td>

                      <td className="p-3">
                        <div className="font-bold text-slate-900 text-sm">{psr.name}</div>
                        {psr.notes && (
                          <div className="text-[10px] text-slate-400 italic max-w-xs truncate" title={psr.notes}>
                            {psr.notes}
                          </div>
                        )}
                      </td>

                      <td className="p-3 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{psr.phone}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                          <Mail className="w-3 h-3 text-slate-300" />
                          <span>{psr.email}</span>
                        </div>
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                            <UserCheck className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block">
                              {psr.sales_officer_name || 'Assigned Officer'}
                            </span>
                            <span className="text-[10px] font-mono text-blue-600 block">
                              {psr.sales_officer_code || `SO-${psr.sales_officer_id}`}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                            <Building2 className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block truncate max-w-[150px]" title={psr.supplier_name || 'Dhaka Metropolitan'}>
                              {psr.supplier_name || 'Central Supplier'}
                            </span>
                            <span className="text-[10px] font-mono text-indigo-600 block">
                              Depot #{psr.supplier_id || 1}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="p-3">
                        <span className="font-semibold text-slate-800 block max-w-xs truncate" title={psr.sub_route}>
                          {psr.sub_route}
                        </span>
                      </td>

                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                          {psr.assigned_area}
                        </span>
                      </td>

                      <td className="p-3 text-center">
                        <span className="font-mono font-bold text-slate-800">
                          {psr.outlet_count ?? 0}
                        </span>
                      </td>

                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(psr)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition border shadow-2xs ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                          }`}
                          title={isActive ? 'Click to Deactivate' : 'Click to Activate'}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                          <span>{psr.status}</span>
                        </button>
                      </td>

                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Direct Quick Activate / Deactivate Action */}
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(psr)}
                            className={`px-2 py-1 rounded-lg font-bold text-[11px] transition flex items-center gap-1 cursor-pointer border shadow-2xs ${
                              isActive
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                            }`}
                            title={isActive ? 'Deactivate PSR account' : 'Activate PSR account'}
                          >
                            {isActive ? <EyeOff className="w-3 h-3 text-amber-700" /> : <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                            <span>{isActive ? 'Deactivate' : 'Activate'}</span>
                          </button>

                          {/* Reassign Sales Officer & Supplier Trigger */}
                          <button
                            type="button"
                            onClick={() => {
                              setReassignModalPsr(psr);
                              setReassignTargetOfficerId(psr.sales_officer_id);
                              setReassignTargetSupplierId(psr.supplier_id || (suppliers[0] ? suppliers[0].id : ''));
                            }}
                            className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] transition flex items-center gap-1 cursor-pointer"
                            title="Reassign to another Sales Officer or Supplier"
                          >
                            <UserCheck className="w-3 h-3" />
                            <span>Reallocate</span>
                          </button>

                          {/* Edit PSR Trigger */}
                          <button
                            type="button"
                            onClick={() => openEditModal(psr)}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition cursor-pointer"
                            title="Edit PSR profile"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: CREATE / EDIT PRE-SALES OFFICER */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-[#c4dde9] shadow-2xl overflow-hidden animate-scale-up">
            <div className="px-6 py-5 bg-gradient-to-r from-[#d6ecff] via-[#e8f4ff] to-[#f7fbff] text-[#0F172A] border-b border-[#c4dde9] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white border border-[#c4dde9] flex items-center justify-center text-[#0284c7]">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-oswald text-lg font-bold uppercase tracking-wide text-[#0F172A]">
                    {editingPsr ? 'Edit Pre-Sales Officer' : 'Provision New Pre-Sales Officer'}
                  </h3>
                  <p className="text-xs text-[#334155]">
                    Assign field personnel to Territory Sales Officer & sub-route.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-[#0F172A] hover:bg-black/5 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSavePsr} className="p-6 space-y-4 text-xs">
              {successMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{successMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Full Name */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Representative Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kabir Hossain"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284c7] font-medium"
                />
              </div>

              {/* Phone & Email */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Mobile Phone *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="+8801819001101"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284c7] font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="kabir.psr@fizzdrop.com"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284c7] font-medium"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {editingPsr ? 'New Password (Leave blank to keep unchanged)' : 'Initial Password *'}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Psr123!"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284c7] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Territory Area & Designated Sub-Route */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Territory Area
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Gulshan"
                    value={formArea}
                    onChange={(e) => setFormArea(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284c7] font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Designated Sub-Route *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Gulshan 2 - Circle North Sub-Route"
                    value={formSubRoute}
                    onChange={(e) => setFormSubRoute(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284c7] font-medium"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Field Operations Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Assigned to morning convenience store beat along North Circle..."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold shadow-md shadow-sky-600/20 transition cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingPsr ? 'Save Changes' : 'Create PSR Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: QUICK REASSIGN SALES OFFICER */}
      {reassignModalPsr && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl p-6 space-y-4 text-xs animate-scale-up">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-blue-600" />
                <h3 className="font-oswald text-base font-bold uppercase tracking-wide text-slate-900">
                  Reallocate Sales Officer & Supplier
                </h3>
              </div>
              <button
                onClick={() => setReassignModalPsr(null)}
                className="text-slate-400 hover:text-slate-600 text-base font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="font-bold text-slate-900 text-sm">{reassignModalPsr.name}</p>
              <p className="text-slate-500">
                Code: <span className="font-mono font-bold text-[#0284c7]">{reassignModalPsr.psr_code}</span> • Sub-Route: {reassignModalPsr.sub_route}
              </p>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200/60 mt-1">
                <span className="text-slate-600">Current SO: <strong className="text-blue-700">{reassignModalPsr.sales_officer_name || 'Assigned Officer'}</strong></span>
                <span className="text-slate-600">Current Supplier: <strong className="text-indigo-700">{reassignModalPsr.supplier_name || 'Central Supplier'}</strong></span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Select Sales Officer *
                </label>
                <select
                  value={reassignTargetOfficerId}
                  onChange={(e) => setReassignTargetOfficerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                >
                  {salesOfficers.map((so) => (
                    <option key={so.id} value={so.id}>
                      {so.name} ({so.officer_code}) — {so.assigned_area} ({so.city})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Select Wholesale Supplier *
                </label>
                <select
                  value={reassignTargetSupplierId}
                  onChange={(e) => setReassignTargetSupplierId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
                >
                  {suppliers.map((sup) => (
                    <option key={sup.id} value={sup.id}>
                      {sup.business_name} (Depot #{sup.id})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReassignModalPsr(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleQuickReassign}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/20 transition cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Reassigning...' : 'Confirm Allocation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default SuperadminPsrManagement;
