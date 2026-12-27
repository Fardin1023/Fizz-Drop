import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserPlus,
  Users,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  Search,
  RefreshCw,
  Eye,
  EyeOff,
  Building2,
  MapPin,
  Phone,
  Mail,
  Store,
  X,
} from 'lucide-react';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';

interface RecruitmentRequest {
  id: number;
  request_code: string;
  asm_id: number;
  asm_code: string;
  asm_name: string;
  district_id: number;
  district_name: string;
  division: string;
  requested_count: number;
  target_area: string;
  notes: string;
  status: string;
  assigned_psr_id?: number;
  assigned_psr_code?: string;
  assigned_psr_name?: string;
  created_at: string;
  fulfilled_at?: string;
}

interface PsrItem {
  id: number;
  psr_code: string;
  name: string;
  email?: string;
  phone: string;
  sales_officer_id?: number;
  sales_officer_name?: string;
  supplier_id?: number;
  supplier_name?: string;
  assigned_area: string;
  sub_route: string;
  status: string;
  notes?: string;
}

export const PsrRecruitmentPortal: React.FC = () => {
  const [activeSection, setActiveSection] = useState<'requests' | 'newly-created' | 'existing'>('requests');
  const [requests, setRequests] = useState<RecruitmentRequest[]>([]);
  const [psrs, setPsrs] = useState<PsrItem[]>([]);
  const [salesOfficers, setSalesOfficers] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'FULFILLED'>('ALL');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create / Send PSR Modal State (shifted from Superadmin)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeRequest, setActiveRequest] = useState<RecruitmentRequest | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('+880181');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('Psr123!');
  const [formSalesOfficerId, setFormSalesOfficerId] = useState<string | number>('');
  const [formSupplierId, setFormSupplierId] = useState<string | number>('');
  const [formArea, setFormArea] = useState('');
  const [formSubRoute, setFormSubRoute] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [reqRes, psrRes, soRes, supRes] = await Promise.all([
        fetch('http://localhost:8080/api/v1/sales-management/psr-recruitment/requests'),
        fetch('http://localhost:8080/api/v1/psr/all'),
        fetch('http://localhost:8080/api/v1/sales-officers'),
        fetch('http://localhost:8080/api/v1/suppliers'),
      ]);
      if (reqRes.ok) {
        const rd = await reqRes.json();
        setRequests(Array.isArray(rd) ? rd : []);
      }
      if (psrRes.ok) {
        const pd = await psrRes.json();
        setPsrs(Array.isArray(pd) ? pd : pd.psrs || pd.data || []);
      }
      if (soRes.ok) {
        const sd = await soRes.json();
        setSalesOfficers(Array.isArray(sd) ? sd : sd.sales_officers || sd.data || []);
      }
      if (supRes.ok) {
        const sud = await supRes.json();
        setSuppliers(Array.isArray(sud) ? sud : sud.suppliers || sud.data || []);
      }
    } catch {
      setErrorMsg('Failed to connect to backend server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('fizzdrop_realtime_events');
      bc.onmessage = (ev) => {
        if (ev.data?.type === 'ASM_PSR_RECRUITMENT_REQUESTED') {
          fetchAll();
        }
      };
    } catch {}
    return () => {
      if (bc) bc.close();
    };
  }, [fetchAll]);

  const openCreateModal = (reqItem: RecruitmentRequest | null = null) => {
    setActiveRequest(reqItem);
    setFormName('');
    setFormPhone('+880181');
    setFormEmail('');
    setFormPassword('Psr123!');
    setFormSalesOfficerId('');
    setFormSupplierId('');
    setFormArea(reqItem?.target_area || reqItem?.district_name || '');
    setFormSubRoute(reqItem?.target_area ? `${reqItem.target_area}-Route` : '');
    setFormNotes(
      reqItem
        ? `Recruited for ${reqItem.asm_name} (${reqItem.asm_code}) — ${reqItem.district_name} [${reqItem.request_code}]`
        : ''
    );
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleOfficerChange = (officerId: string) => {
    setFormSalesOfficerId(officerId);
    const so = salesOfficers.find((o) => String(o.id) === String(officerId));
    if (so) {
      if (!formArea) setFormArea(so.assigned_area || '');
      if (so.supplier_id && !formSupplierId) setFormSupplierId(so.supplier_id);
    }
  };

  const handleCreateAndSendPsr = async (e: React.FormEvent) => {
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
      sub_route: formSubRoute.trim() || 'Unassigned',
      assigned_area: formArea.trim() || 'Unassigned',
      notes: formNotes.trim(),
    };
    if (formSalesOfficerId) payload.sales_officer_id = Number(formSalesOfficerId);
    if (formSupplierId) payload.supplier_id = Number(formSupplierId);
    if (formPassword.trim()) payload.password = formPassword.trim();

    try {
      const res = await fetch('http://localhost:8080/api/v1/psr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || resData.message || 'Failed to create PSR account.');
      }

      const createdPsr = resData.psr || resData.data || resData;
      const createdId = createdPsr?.id;
      const createdCode = createdPsr?.psr_code || '';
      const createdName = createdPsr?.name || formName.trim();

      if (activeRequest) {
        await fetch(
          `http://localhost:8080/api/v1/sales-management/psr-recruitment/requests/${activeRequest.id}/fulfill`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              psrId: createdId,
              psrCode: createdCode,
              psrName: createdName,
            }),
          }
        );
      }

      try {
        const ch = new BroadcastChannel('fizzdrop_realtime_events');
        ch.postMessage({ type: 'PSR_RECRUITED_FOR_ASM', asm_id: activeRequest?.asm_id });
        ch.close();
      } catch {}

      setSuccessMsg(
        activeRequest
          ? `PSR ${createdName} (${createdCode}) created and sent to ASM ${activeRequest.asm_name}!`
          : `New PSR account for ${createdName} created successfully!`
      );
      setIsModalOpen(false);
      setActiveRequest(null);
      fetchAll();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error creating PSR account.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'ALL' && (r.status || '').toUpperCase() !== statusFilter) return false;
      if (!q) return true;
      return (
        r.request_code?.toLowerCase().includes(q) ||
        r.asm_name?.toLowerCase().includes(q) ||
        r.asm_code?.toLowerCase().includes(q) ||
        r.district_name?.toLowerCase().includes(q) ||
        r.target_area?.toLowerCase().includes(q) ||
        (r.assigned_psr_name || '').toLowerCase().includes(q)
      );
    });
  }, [requests, statusFilter, search]);

  const pendingCount = requests.filter((r) => (r.status || '').toUpperCase() === 'PENDING').length;

  const { newlyCreatedPsrs, existingPsrs } = useMemo(() => {
    const recruitedPsrIds = new Set(
      requests
        .map((r) => r.assigned_psr_id)
        .filter((id): id is number => typeof id === 'number' && id > 0)
    );
    const newlyCreated = psrs.filter(
      (p) => recruitedPsrIds.has(p.id) || !p.sales_officer_id || Number(p.sales_officer_id) === 0
    );
    const newlyCreatedIdSet = new Set(newlyCreated.map((p) => p.id));
    const existing = psrs.filter((p) => !newlyCreatedIdSet.has(p.id));
    return { newlyCreatedPsrs: newlyCreated, existingPsrs: existing };
  }, [psrs, requests]);

  const navItems: Array<{
    id: 'requests' | 'newly-created' | 'existing';
    label: string;
    subtitle: string;
    count: number;
    icon: React.ReactNode;
  }> = [
    {
      id: 'requests',
      label: 'ASM PSR Requests',
      subtitle: `${pendingCount} Pending`,
      count: requests.length,
      icon: <Send className="w-4 h-4" />,
    },
    {
      id: 'newly-created',
      label: 'Newly Created PSRs',
      subtitle: 'Recruited / Unassigned',
      count: newlyCreatedPsrs.length,
      icon: <UserPlus className="w-4 h-4" />,
    },
    {
      id: 'existing',
      label: 'Existing PSRs',
      subtitle: 'Active Field Fleet',
      count: existingPsrs.length,
      icon: <Users className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#0F172A]">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#c4dde9] px-4 sm:px-8 py-4 shadow-2xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0284c7] text-white flex items-center justify-center shadow-sm">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#0F172A] tracking-tight">
                PSR Recruitment &amp; Provisioning Console
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <LoadingIndicator loading={loading} iconClassName="w-4 h-4" />
            <button
              type="button"
              onClick={fetchAll}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-[#c4dde9] text-xs font-bold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal(null)}
              className="px-4 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create New PSR Account</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 flex flex-col lg:flex-row gap-6 items-start">
        {/* Side Navbar */}
        <aside className="w-full lg:w-64 shrink-0 lg:sticky lg:top-24 bg-white rounded-3xl border border-[#c4dde9] shadow-xs p-3 space-y-1.5">
          <div className="px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
            Recruitment Sections
          </div>
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl text-left transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0284c7] text-white shadow-sm'
                    : 'text-[#0F172A] hover:bg-[#F0F7FC]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={isActive ? 'text-white' : 'text-[#0284c7]'}>{item.icon}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{item.label}</div>
                    <div className={`text-[10px] truncate ${isActive ? 'text-sky-100' : 'text-slate-500'}`}>
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-sky-50 text-[#0284c7] border border-[#c4dde9]'
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </aside>

        <main className="flex-1 min-w-0 w-full space-y-6">
        {successMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg(null)} className="underline font-bold cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {errorMsg && !isModalOpen && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg(null)} className="underline font-bold cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* Section 1: Incoming ASM PSR Requests */}
        {activeSection === 'requests' && (
        <div className="bg-white rounded-3xl border border-[#c4dde9] shadow-xs overflow-hidden">
          <div className="p-5 bg-[#F7FBFF] border-b border-[#c4dde9] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-[#0F172A]">
                  Incoming ASM PSR Requests
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                  {pendingCount} Pending
                </span>
              </div>
              <p className="text-xs text-[#475569] mt-0.5">
                Area Sales Managers request new PSRs here. Create and send a PSR directly to fulfill their request.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ASM, district, code..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
              </div>
              {(['ALL', 'PENDING', 'FULFILLED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                    statusFilter === st
                      ? 'bg-[#0284c7] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[420px] overflow-y-auto overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-bold">Request Code &amp; Date</th>
                  <th className="py-3 px-4 font-bold">Requesting ASM</th>
                  <th className="py-3 px-4 font-bold">District &amp; Area</th>
                  <th className="py-3 px-4 font-bold text-center">Qty</th>
                  <th className="py-3 px-4 font-bold">Notes</th>
                  <th className="py-3 px-4 font-bold text-center">Status</th>
                  <th className="py-3 px-4 font-bold text-right">Action / Assigned PSR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400 text-xs">
                      No ASM PSR recruitment requests found.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => {
                    const isPending = (req.status || '').toUpperCase() === 'PENDING';
                    return (
                      <tr key={req.id} className="hover:bg-sky-50/40 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-mono font-bold text-[#0F172A]">{req.request_code}</div>
                          <div className="text-[10px] text-slate-500">
                            {req.created_at ? new Date(req.created_at).toLocaleString('en-GB') : '—'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{req.asm_name}</div>
                          <div className="font-mono text-[11px] text-[#0284c7]">{req.asm_code}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-1 font-semibold text-slate-800">
                            <Building2 className="w-3.5 h-3.5 text-amber-700" />
                            {req.district_name} ({req.division})
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3" />
                            {req.target_area || '—'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-slate-900">
                          {req.requested_count || 1} PSR
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs">{req.notes || '—'}</td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              isPending
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            }`}
                          >
                            {isPending ? <Clock className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                            {req.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isPending ? (
                            <button
                              type="button"
                              onClick={() => openCreateModal(req)}
                              className="px-3 py-1.5 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Create &amp; Send PSR</span>
                            </button>
                          ) : (
                            <div className="text-right">
                              <div className="font-bold text-emerald-800">{req.assigned_psr_name || 'Assigned'}</div>
                              <div className="font-mono text-[10px] text-slate-500">{req.assigned_psr_code || ''}</div>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Section 2 & 3: Newly Created PSRs & Existing PSRs */}
        {(activeSection === 'newly-created' || activeSection === 'existing') && (() => {
          const sections = [
            {
              key: 'newly-created' as const,
              title: `Newly Created PSRs (${newlyCreatedPsrs.length})`,
              subtitle: 'PSRs newly recruited through this portal or awaiting ASM route allocation.',
              emptyText: 'No newly created PSRs yet. Create one above or fulfill an ASM request.',
              items: newlyCreatedPsrs,
              badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
            },
            {
              key: 'existing' as const,
              title: `Existing PSRs (${existingPsrs.length})`,
              subtitle: 'Existing Pre-Sales Officers currently operating on assigned SO routes.',
              emptyText: 'No existing PSRs found.',
              items: existingPsrs,
              badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
            },
          ].filter((s) => s.key === activeSection);

          return sections.map((sec) => (
            <div key={sec.key} className="bg-white rounded-3xl border border-[#c4dde9] shadow-xs overflow-hidden">
              <div className="p-5 bg-[#F7FBFF] border-b border-[#c4dde9] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Users className="w-5 h-5 text-[#0284c7]" />
                  <div>
                    <h2 className="text-base font-black text-[#0F172A]">{sec.title}</h2>
                    <p className="text-xs text-[#475569]">{sec.subtitle}</p>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${sec.badgeClass}`}>
                  {sec.items.length} PSR{sec.items.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="max-h-[340px] overflow-y-auto overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4 font-bold">PSR Code &amp; Name</th>
                      <th className="py-3 px-4 font-bold">Contact</th>
                      <th className="py-3 px-4 font-bold">Assigned Area &amp; Sub-Route</th>
                      <th className="py-3 px-4 font-bold">Reporting SO</th>
                      <th className="py-3 px-4 font-bold text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sec.items.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                          {sec.emptyText}
                        </td>
                      </tr>
                    ) : (
                      sec.items.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4">
                            <div className="font-bold text-slate-900">{p.name}</div>
                            <div className="font-mono text-[11px] font-semibold text-[#0284c7]">{p.psr_code}</div>
                          </td>
                          <td className="py-2.5 px-4 text-[11px] text-slate-600">
                            <div className="flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-400" />
                              <span>{p.email || '—'}</span>
                            </div>
                            <div className="flex items-center gap-1 font-mono">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{p.phone || '—'}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-slate-800">{p.assigned_area}</div>
                            <div className="text-[11px] text-slate-500">{p.sub_route}</div>
                          </td>
                          <td className="py-2.5 px-4 text-slate-700">{p.sales_officer_name || 'Unassigned'}</td>
                          <td className="py-2.5 px-4 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                (p.status || '').toUpperCase() === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ));
        })()}
        </main>
      </div>

      {/* MODAL: PROVISION NEW PRE-SALES OFFICER */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-[#c4dde9] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-5 bg-gradient-to-r from-[#d6ecff] via-[#e8f4ff] to-[#f7fbff] text-[#0F172A] border-b border-[#c4dde9] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white border border-[#c4dde9] flex items-center justify-center text-[#0284c7]">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-oswald text-lg font-bold uppercase tracking-wide text-[#0F172A]">
                    {activeRequest ? `Recruit & Send PSR to ${activeRequest.asm_name}` : 'Provision New Pre-Sales Officer'}
                  </h3>
                  <p className="text-xs text-[#334155]">
                    {activeRequest
                      ? `Fulfilling ${activeRequest.request_code} (${activeRequest.district_name})`
                      : 'Create a new PSR account and assign territory details.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-[#0F172A] hover:bg-black/5 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAndSendPsr} className="p-6 space-y-3.5 text-xs">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Representative Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kabir Hossain"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile Phone *</label>
                  <input
                    type="text"
                    required
                    placeholder="+8801819001101"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="kabir.psr@fizzdrop.com"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Initial Password *</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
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

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? 'Saving...'
                    : activeRequest
                    ? 'Create & Send PSR to ASM'
                    : 'Create PSR Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PsrRecruitmentPortal;
