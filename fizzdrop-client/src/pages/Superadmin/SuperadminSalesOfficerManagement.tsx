import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  UserCheck,
  MapPin,
  Phone,
  Mail,
  KeyRound,
  Trash2,
  Edit2,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Building2,
  Compass,
  Store,
  RefreshCw,
  Eye,
  EyeOff,
  ShieldCheck,
  ChevronDown,
  Layers,
} from 'lucide-react';
import { CITY_AREAS_MAP, getAvailableAreasForCity, parseAllocatedAreas } from '../../constants/cityAreas';

export interface SalesOfficerItem {
  id: number;
  officer_code: string;
  name: string;
  email?: string;
  phone: string;
  supplier_id: number;
  district_id?: number;
  city: string;
  assigned_area: string;
  status: string;
  notes?: string;
  supplier_name?: string;
  outlet_count?: number;
  created_at?: string;
  user_id?: number;
  monthly_target?: number;
  allocated_supplier_ids?: string;
  allocated_suppliers?: any[];
}

export interface SupplierSummary {
  id: number;
  business_name: string;
  district_name?: string;
  division_name?: string;
  allocated_areas?: string;
}

export const SuperadminSalesOfficerManagement: React.FC = () => {
  const [officers, setOfficers] = useState<SalesOfficerItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedSupplierFilter, setSelectedSupplierFilter] = useState('ALL');
  const [selectedCityFilter, setSelectedCityFilter] = useState('ALL');
  const [selectedAreaFilter, setSelectedAreaFilter] = useState('ALL');
  const [selectedPsrFilter, setSelectedPsrFilter] = useState('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('ALL');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOfficer, setEditingOfficer] = useState<SalesOfficerItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('Officer123!');
  const [formPhone, setFormPhone] = useState('');
  const [formSupplierId, setFormSupplierId] = useState<number | string>('');
  const [formAllocatedSupplierIds, setFormAllocatedSupplierIds] = useState<number[]>([]);
  const [formCity, setFormCity] = useState('');
  const [formArea, setFormArea] = useState('');
  const [formMonthlyTarget, setFormMonthlyTarget] = useState('2000000');
  const [formStatus, setFormStatus] = useState('ACTIVE');
  const [formNotes, setFormNotes] = useState('');

  const [psrCountBySo, setPsrCountBySo] = useState<Record<number, number>>({});

  const fetchData = async () => {
    setLoading(true);
    try {
      const [officersRes, suppliersRes, psrRes] = await Promise.all([
        fetch('http://localhost:8080/api/v1/sales-officers'),
        fetch('http://localhost:8080/api/v1/suppliers'),
        fetch('http://localhost:8080/api/v1/psr/all'),
      ]);

      if (officersRes.ok) {
        const data = await officersRes.json();
        setOfficers(Array.isArray(data) ? data : []);
      }
      if (psrRes.ok) {
        const pData = await psrRes.json();
        const counts: Record<number, number> = {};
        if (Array.isArray(pData)) {
          for (const p of pData) {
            const soId = Number(p.sales_officer_id ?? p.salesOfficerId);
            if (!Number.isNaN(soId) && soId > 0) {
              counts[soId] = (counts[soId] || 0) + 1;
            }
          }
        }
        setPsrCountBySo(counts);
      }
      if (suppliersRes.ok) {
        const data = await suppliersRes.json();
        const supList = Array.isArray(data) ? data : [];
        setSuppliers(supList);
        if (supList.length > 0 && !formSupplierId) {
          setFormSupplierId(supList[0].id);
        }
      }
    } catch (e) {
      console.error('Error fetching sales officer management data:', e);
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
        if (
          t === 'SO_CREATED' ||
          t === 'SO_ORDER_APPROVED' ||
          t === 'SO_STOCK_REQUEST_FOR_OUTLET' ||
          t === 'SALES_OFFICER_PURCHASE_CONFIRMED' ||
          t === 'SO_STOCK_DELIVERY_CONFIRMED'
        ) {
          fetchData();
        }
      };
    } catch (e) {}

    return () => {
      if (channel) channel.close();
    };
  }, []);

  // Selected supplier object for form dropdowns
  const selectedSupplierObj = useMemo(() => {
    return suppliers.find((s) => String(s.id) === String(formSupplierId)) || suppliers[0];
  }, [suppliers, formSupplierId]);

  const allocatedMap = useMemo(() => {
    return parseAllocatedAreas(selectedSupplierObj?.allocated_areas);
  }, [selectedSupplierObj]);

  const allocatedCities = useMemo(() => {
    const allDistricts = Object.keys(CITY_AREAS_MAP);
    const extraKeys = Object.keys(allocatedMap).filter(
      (k) => !allDistricts.some((d) => d.toLowerCase() === k.toLowerCase())
    );
    return [...allDistricts, ...extraKeys].sort((a, b) => a.localeCompare(b));
  }, [allocatedMap]);

  const availableAreasForSelectedCity = useMemo(() => {
    const cityAreas = getAvailableAreasForCity(formCity);
    const supplierAreas = allocatedMap[formCity] || [];
    const merged = Array.from(new Set([...supplierAreas, ...cityAreas]));
    return merged.length > 0 ? merged : cityAreas;
  }, [allocatedMap, formCity]);

  // When formSupplierId changes, update formCity and formArea
  const handleSupplierChange = (supId: string | number) => {
    setFormSupplierId(supId);
    const sup = suppliers.find((s) => String(s.id) === String(supId));
    if (sup) {
      const map = parseAllocatedAreas(sup.allocated_areas);
      const cities = Object.keys(map);
      const firstCity = cities.length > 0 ? cities[0] : (sup.district_name || 'Dhaka');
      setFormCity(firstCity);
      const supplierAreas = map[firstCity] || [];
      const cityAreas = getAvailableAreasForCity(firstCity);
      const areas = Array.from(new Set([...supplierAreas, ...cityAreas]));
      setFormArea(areas.length > 0 ? areas[0] : 'Central');
    }
  };

  // When formCity changes, update formArea
  const handleCityChange = (newCity: string) => {
    setFormCity(newCity);
    const supplierAreas = allocatedMap[newCity] || [];
    const cityAreas = getAvailableAreasForCity(newCity);
    const areas = Array.from(new Set([...supplierAreas, ...cityAreas]));
    setFormArea(areas.length > 0 ? areas[0] : 'Central');
  };

  const toggleAllocatedSupplier = (supId: number) => {
    setFormAllocatedSupplierIds((prev) => {
      let next: number[];
      if (prev.includes(supId)) {
        if (prev.length <= 1) {
          return prev; // keep at least one supplier
        }
        next = prev.filter((id) => id !== supId);
      } else {
        next = [...prev, supId];
      }
      if (!next.includes(Number(formSupplierId)) && next.length > 0) {
        handleSupplierChange(next[0]);
      }
      return next;
    });
  };

  const handleOpenCreateModal = () => {
    setEditingOfficer(null);
    setFormName('');
    setFormEmail('');
    setFormPassword('Officer123!');
    setFormPhone('');
    setFormMonthlyTarget('2000000');
    setFormStatus('ACTIVE');
    setFormNotes('');
    setFormCity('Dhaka');
    setFormArea('Gulshan');
    setFormSupplierId('');
    setFormAllocatedSupplierIds([]);
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (so: SalesOfficerItem) => {
    setEditingOfficer(so);
    setFormName(so.name);
    setFormEmail(so.email || '');
    setFormPassword('');
    setFormPhone(so.phone);
    setFormSupplierId(so.supplier_id);
    setFormCity(so.city);
    setFormArea(so.assigned_area);
    setFormMonthlyTarget(String(so.monthly_target || 2000000));
    setFormStatus(so.status);
    setFormNotes(so.notes || '');
    setErrorMsg(null);

    const initialAllocated = so.allocated_supplier_ids
      ? so.allocated_supplier_ids
          .split(',')
          .map((id) => Number(id.trim()))
          .filter((n) => !isNaN(n) && n > 0)
      : [so.supplier_id];
    setFormAllocatedSupplierIds(initialAllocated.length > 0 ? initialAllocated : [so.supplier_id]);

    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setErrorMsg('Officer full name is required');
      return;
    }
    if (!formPhone.trim()) {
      setErrorMsg('Contact phone number is required');
      return;
    }
    if (!formArea.trim()) {
      setErrorMsg('Assigned municipal area is required');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const isEdit = Boolean(editingOfficer);
    const url = isEdit
      ? `http://localhost:8080/api/v1/sales-officers/${editingOfficer?.id}`
      : 'http://localhost:8080/api/v1/sales-officers';
    const method = isEdit ? 'PUT' : 'POST';

    const payload: any = {
      name: formName.trim(),
      phone: formPhone.trim(),
      email: formEmail.trim() || undefined,
      city: formCity || 'Dhaka',
      assigned_area: formArea || 'Central',
      monthly_target: parseFloat(formMonthlyTarget) || 2000000,
      status: formStatus,
      notes: formNotes.trim() || undefined,
    };

    if (formSupplierId) {
      payload.supplier_id = Number(formSupplierId);
    }
    if (formAllocatedSupplierIds.length > 0) {
      payload.allocated_supplier_ids = formAllocatedSupplierIds.join(',');
    }

    if (formPassword.trim()) {
      payload.password = formPassword.trim();
    }

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to save Sales Officer');
      }

      setSuccessMsg(
        isEdit
          ? `Sales Officer ${data.name} (${data.officer_code}) updated successfully!`
          : `Sales Officer Account created for ${data.name} (${data.officer_code})! Login credentials provisioned.`
      );
      setIsModalOpen(false);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error communicating with server');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (so: SalesOfficerItem) => {
    if (
      !window.confirm(
        `Are you sure you want to deactivate and remove Sales Officer "${so.name}" (${so.officer_code})? Wholesale deliveries to ${so.assigned_area} will need reassignment.`
      )
    ) {
      return;
    }

    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-officers/${so.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setSuccessMsg(`Sales Officer ${so.name} (${so.officer_code}) removed.`);
        fetchData();
      } else {
        const data = await res.json();
        setErrorMsg(data.message || 'Failed to remove Sales Officer');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Connection error');
    }
  };

  // Unique filter lists
  const uniqueCities = Array.from(new Set(officers.map((so) => so.city).filter(Boolean))).sort();
  const uniqueAreas = Array.from(
    new Set(
      officers
        .filter((so) => selectedCityFilter === 'ALL' || so.city.toLowerCase() === selectedCityFilter.toLowerCase())
        .map((so) => so.assigned_area)
        .filter(Boolean)
    )
  ).sort();

  const filteredOfficers = useMemo(() => {
    return officers.filter((so) => {
      const term = search.toLowerCase();
      const matchesSearch =
        !term ||
        so.name.toLowerCase().includes(term) ||
        so.officer_code.toLowerCase().includes(term) ||
        (so.email && so.email.toLowerCase().includes(term)) ||
        (so.phone && so.phone.includes(term)) ||
        so.city.toLowerCase().includes(term) ||
        so.assigned_area.toLowerCase().includes(term) ||
        (so.supplier_name && so.supplier_name.toLowerCase().includes(term));

      const matchesSupplier =
        selectedSupplierFilter === 'ALL' || String(so.supplier_id) === String(selectedSupplierFilter);

      const matchesCity =
        selectedCityFilter === 'ALL' || so.city.toLowerCase() === selectedCityFilter.toLowerCase();

      const matchesArea =
        selectedAreaFilter === 'ALL' || so.assigned_area.toLowerCase() === selectedAreaFilter.toLowerCase();

      const psrCount = psrCountBySo[so.id] || 0;
      const matchesPsr =
        selectedPsrFilter === 'ALL' ||
        (selectedPsrFilter === 'HAS_PSR' && psrCount > 0) ||
        (selectedPsrFilter === 'NO_PSR' && psrCount === 0);

      const matchesStatus =
        selectedStatusFilter === 'ALL' || so.status.toUpperCase() === selectedStatusFilter.toUpperCase();

      return matchesSearch && matchesSupplier && matchesCity && matchesArea && matchesPsr && matchesStatus;
    });
  }, [officers, psrCountBySo, search, selectedSupplierFilter, selectedCityFilter, selectedAreaFilter, selectedPsrFilter, selectedStatusFilter]);

  // Key KPI Metrics
  const totalOfficers = officers.length;
  const activeOfficers = officers.filter((o) => o.status === 'ACTIVE').length;
  const totalOutletsCovered = officers.reduce((sum, o) => sum + (o.outlet_count || 0), 0);
  const coveredAreasCount = new Set(officers.map((o) => `${o.city}_${o.assigned_area}`)).size;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Toast Messages */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-bold">{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="font-bold text-emerald-700 hover:text-emerald-900 ml-3">✕</button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-bold">{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="font-bold text-rose-700 hover:text-rose-900 ml-3">✕</button>
        </div>
      )}

      {/* 1. Compact Single-Line Sales Officer Bar (KPIs & title hidden on mobile) */}
      <div className="flex flex-wrap items-center justify-between gap-2 md:rounded-2xl md:bg-white md:border md:border-slate-200/90 md:px-4 md:py-2.5 md:shadow-xs">
        <div className="hidden md:flex flex-wrap items-center gap-2">
          <span className="font-oswald text-sm font-bold uppercase tracking-wide text-zinc-900 mr-1">
            Sales Officers
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono inline-flex items-center gap-1.5">
            <span className="text-slate-500">Total:</span>
            <strong className="text-blue-700 font-bold">{totalOfficers}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono inline-flex items-center gap-1.5">
            <span className="text-slate-500">Active:</span>
            <strong className="text-emerald-600 font-bold">{activeOfficers}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono inline-flex items-center gap-1.5">
            <span className="text-slate-500">Zones:</span>
            <strong className="text-amber-600 font-bold">{coveredAreasCount}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono inline-flex items-center gap-1.5">
            <span className="text-slate-500">Outlets:</span>
            <strong className="text-indigo-700 font-bold">{totalOutletsCovered}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <button
            onClick={handleOpenCreateModal}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs shadow-sm flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Sales Officer Account</span>
          </button>

          <LoadingIndicator loading={Boolean(loading)} iconClassName="w-4 h-4" />
        </div>
      </div>

      {/* 3. Sales Officers Table with Integrated Filter Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
        {/* Table Filter Toolbar */}
        <div className="p-4 border-b border-slate-200/80 bg-slate-50/70 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, code, email, area, supplier..."
                className="w-full pl-8 pr-4 py-1.5 rounded-xl bg-white border border-slate-200 focus:border-blue-500 text-xs text-slate-800 placeholder-slate-400 outline-none transition-all"
              />
            </div>

            <span className="text-xs font-mono text-slate-500">
              Showing <strong className="text-blue-700">{filteredOfficers.length}</strong> of {officers.length} Sales Officers
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">
              <Filter className="w-3 h-3 text-blue-600" />
              <span>Filters:</span>
            </div>

            {/* Supplier Filter */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200">
              <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-slate-400 font-medium">Supplier:</span>
              <select
                value={selectedSupplierFilter}
                onChange={(e) => setSelectedSupplierFilter(e.target.value)}
                className="bg-transparent text-slate-800 font-semibold focus:outline-none cursor-pointer max-w-[160px]"
              >
                <option value="ALL">All ({suppliers.length})</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.business_name}
                  </option>
                ))}
              </select>
            </div>

            {/* City Filter */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200">
              <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="text-slate-400 font-medium">City:</span>
              <select
                value={selectedCityFilter}
                onChange={(e) => {
                  setSelectedCityFilter(e.target.value);
                  setSelectedAreaFilter('ALL');
                }}
                className="bg-transparent text-slate-800 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="ALL">All ({uniqueCities.length})</option>
                {uniqueCities.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Area Filter */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200">
              <Compass className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="text-slate-400 font-medium">Area:</span>
              <select
                value={selectedAreaFilter}
                onChange={(e) => setSelectedAreaFilter(e.target.value)}
                className="bg-transparent text-slate-800 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="ALL">All ({uniqueAreas.length})</option>
                {uniqueAreas.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>

            {/* PSR Coverage Filter */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200">
              <UserCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="text-slate-400 font-medium">PSRs:</span>
              <select
                value={selectedPsrFilter}
                onChange={(e) => setSelectedPsrFilter(e.target.value)}
                className="bg-transparent text-slate-800 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="ALL">All</option>
                <option value="HAS_PSR">With PSRs</option>
                <option value="NO_PSR">No PSRs (0)</option>
              </select>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200">
              <span className="text-slate-400 font-medium">Status:</span>
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                className="bg-transparent text-slate-800 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="ALL">All</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>

            {(selectedSupplierFilter !== 'ALL' ||
              selectedCityFilter !== 'ALL' ||
              selectedAreaFilter !== 'ALL' ||
              selectedPsrFilter !== 'ALL' ||
              selectedStatusFilter !== 'ALL' ||
              search) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedSupplierFilter('ALL');
                  setSelectedCityFilter('ALL');
                  setSelectedAreaFilter('ALL');
                  setSelectedPsrFilter('ALL');
                  setSelectedStatusFilter('ALL');
                  setSearch('');
                }}
                className="text-[11px] font-semibold text-rose-600 hover:text-rose-800 ml-auto cursor-pointer px-2 py-1 rounded-lg hover:bg-rose-50"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Table Content */}
        {loading ? (
          <div className="py-20 text-center text-xs text-slate-500 space-y-2">
            <div className="w-7 h-7 border-3 border-blue-600/30 border-t-blue-600 rounded-full animate-spin mx-auto" />
            <span className="font-mono">Loading Sales Officers directory...</span>
          </div>
        ) : filteredOfficers.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Users className="w-12 h-12 mx-auto mb-2 text-slate-300" />
            <p className="font-bold text-slate-700 text-sm">No Sales Officers Found</p>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              Adjust your filters or click &quot;Create Sales Officer Account&quot; above to provision a territory representative.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-200/80">
              {filteredOfficers.map((so) => (
                <div key={`m-so-${so.id}`} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                        {so.officer_code.split('-')[1] || 'SO'}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                            {so.officer_code}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">#{so.id}</span>
                        </div>
                        <div className="font-bold text-sm text-teal-700">{so.name}</div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        so.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      {so.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 space-y-1">
                    <div className="font-mono">{so.email || `${so.officer_code.toLowerCase()}@fizzdrop.com`} • {so.phone}</div>
                    <div>
                      <span className="text-slate-400">Supplier:</span>{' '}
                      <strong className="text-slate-800">{so.supplier_name || `Supplier #${so.supplier_id}`}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Territory:</span>{' '}
                      <strong className="text-blue-800">{so.city}</strong> • <strong className="text-amber-800">{so.assigned_area}</strong>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-bold">
                        {psrCountBySo[so.id] || 0} PSRs
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                        ৳{Number(so.monthly_target || 2000000).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(so)}
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-blue-600"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(so)}
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 text-slate-500 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Tabular Grid */}
            <div className="hidden md:block max-h-[480px] overflow-y-auto overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 border-collapse">
                <thead className="sticky top-0 z-10 shadow-2xs">
                  <tr className="bg-slate-100/90 text-[10px] uppercase font-bold text-slate-600 tracking-wider">
                    <th className="px-3.5 py-3 border-b border-r border-slate-200 whitespace-nowrap">Code</th>
                    <th className="px-3.5 py-3 border-b border-r border-slate-200 whitespace-nowrap">Sales Officer</th>
                    <th className="px-3.5 py-3 border-b border-r border-slate-200 whitespace-nowrap">Linked Supplier</th>
                    <th className="px-3.5 py-3 border-b border-r border-slate-200 whitespace-nowrap">City &amp; Area</th>
                    <th className="px-3.5 py-3 border-b border-r border-slate-200 text-center whitespace-nowrap">PSRs</th>
                    <th className="px-3.5 py-3 border-b border-r border-slate-200 text-right whitespace-nowrap">Monthly Target</th>
                    <th className="px-3.5 py-3 border-b border-r border-slate-200 text-center whitespace-nowrap">Status</th>
                    <th className="px-3.5 py-3 border-b border-slate-200 text-center whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredOfficers.map((so, idx) => {
                    const allIds = so.allocated_supplier_ids
                      ? so.allocated_supplier_ids.split(',').map((x) => x.trim()).filter(Boolean)
                      : [String(so.supplier_id)];
                    const isLastRow = idx >= filteredOfficers.length - 2 && filteredOfficers.length > 2;
                    return (
                      <tr key={so.id} className="hover:bg-blue-50/30 transition-colors">
                        <td className="px-3.5 py-3 border-r border-slate-200/80 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-800">{so.officer_code}</div>
                          <div className="text-[10px] text-slate-400 font-mono">ID #{so.id}</div>
                        </td>
                        <td className="px-3.5 py-3 border-r border-slate-200/80 whitespace-nowrap">
                          <div className="relative inline-block group">
                            <span className="font-bold text-sm text-teal-700 underline decoration-dotted decoration-teal-400 underline-offset-4 cursor-help">
                              {so.name}
                            </span>
                            <div
                              className={`absolute left-0 ${
                                isLastRow ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                              } z-40 w-64 rounded-xl bg-white text-slate-900 p-3 shadow-xl border border-slate-300 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-150 space-y-1.5`}
                            >
                              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                                Contact &amp; Login Details
                              </div>
                              <div className="font-mono text-[11px] font-semibold text-slate-900 flex items-center gap-1.5">
                                <Mail className="w-3 h-3 shrink-0 text-emerald-700" />
                                <span className="truncate">{so.email || `${so.officer_code.toLowerCase()}@fizzdrop.com`}</span>
                              </div>
                              <div className="font-mono text-[11px] font-semibold text-slate-800 flex items-center gap-1.5">
                                <Phone className="w-3 h-3 shrink-0 text-blue-700" />
                                <span>{so.phone}</span>
                              </div>
                              <div className="font-mono text-[10px] font-bold text-amber-800 flex items-center gap-1.5 pt-1 border-t border-slate-200">
                                <KeyRound className="w-3 h-3 shrink-0 text-amber-700" />
                                <span>Pass: Officer123!</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3.5 py-3 border-r border-slate-200/80">
                          <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span>{so.supplier_name || `Supplier #${so.supplier_id}`}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            <span className="text-[10px] text-slate-400">Allotted ({allIds.length}):</span>
                            {allIds.map((sid) => (
                              <span key={sid} className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                #{sid}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 border-r border-slate-200/80 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200">
                              <MapPin className="w-2.5 h-2.5 text-blue-600" />
                              {so.city}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                              <Compass className="w-2.5 h-2.5 text-amber-600" />
                              {so.assigned_area}
                            </span>
                          </div>
                        </td>
                        <td className="px-3.5 py-3 border-r border-slate-200/80 text-center whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 font-mono">
                            <UserCheck className="w-3 h-3 text-blue-600" />
                            {psrCountBySo[so.id] || 0} {(psrCountBySo[so.id] || 0) === 1 ? 'PSR' : 'PSRs'}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 border-r border-slate-200/80 text-right whitespace-nowrap">
                          <span className="font-mono font-bold text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-xl inline-block">
                            ৳{Number(so.monthly_target || 2000000).toLocaleString()}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 border-r border-slate-200/80 text-center whitespace-nowrap">
                          <span
                            className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${
                              so.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border border-slate-200'
                            }`}
                          >
                            {so.status}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(so)}
                              className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                              title="Edit Officer & Territory"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-blue-600" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(so)}
                              className="p-1.5 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                              title="Deactivate Officer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* 5. CREATE / EDIT SALES OFFICER MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden my-8 animate-scale-up">
            {/* Header */}
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-oswald text-lg font-bold tracking-wide uppercase">
                    {editingOfficer ? `Edit Sales Officer: ${editingOfficer.name}` : 'Provision Sales Officer Account'}
                  </h3>
                  <p className="text-xs text-blue-200/80">
                    {editingOfficer
                      ? 'Modify assignment, credentials, or reallocate territory'
                      : 'Create login credentials and allocate municipal zone under an authorized supplier'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl text-blue-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span className="font-bold">{errorMsg}</span>
                </div>
              )}

              {/* Full Name */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Officer Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Tariq Rahman"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-semibold"
                />
              </div>

              {/* Email & Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Official Login Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="officer@fizzdrop.com"
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {editingOfficer ? 'Update Password (optional)' : 'Login Password *'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder={editingOfficer ? 'Leave blank to keep current' : 'Officer123!'}
                      className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-mono pr-8"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Phone & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Contact Phone Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+880 1711-002201"
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-mono font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Officer Account Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-semibold"
                  >
                    <option value="ACTIVE">ACTIVE (Authorized to Distribute)</option>
                    <option value="INACTIVE">INACTIVE (Suspended)</option>
                  </select>
                </div>
              </div>

              {/* City & Municipal Area */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Assigned City *
                  </label>
                  <select
                    value={formCity}
                    onChange={(e) => handleCityChange(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-semibold"
                  >
                    {allocatedCities.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Assigned Municipal Area *
                    </label>
                    <span className="text-[10px] text-amber-700 font-semibold">1 Area per Officer</span>
                  </div>
                  <select
                    value={formArea}
                    onChange={(e) => setFormArea(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-semibold"
                  >
                    {availableAreasForSelectedCity.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Monthly Purchasing Target */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Monthly Purchase Target (৳) *
                  </label>
                  <span className="text-[10px] text-indigo-700 font-semibold font-mono">
                    Wholesale Budget from Supplier
                  </span>
                </div>
                <input
                  type="number"
                  min="1000"
                  step="1000"
                  required
                  value={formMonthlyTarget}
                  onChange={(e) => setFormMonthlyTarget(e.target.value)}
                  placeholder="e.g. 2000000"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-mono font-bold text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">
                  The sales officer must purchase this total value of beverage stock from the supplier by the end of the month.
                </p>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Assignment Scope & Operational Notes
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="e.g. Primary territory contact for supermarket retail branches..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              {/* Footer Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs shadow-md shadow-blue-600/20 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{editingOfficer ? 'Save Changes' : 'Create Account & Grant Access'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperadminSalesOfficerManagement;
