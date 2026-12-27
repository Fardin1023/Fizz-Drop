import React, { useState, useEffect, useMemo } from 'react';
import {
  UserCheck,
  MapPin,
  Phone,
  Mail,
  Search,
  Building2,
  Compass,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';

interface RsmItem {
  id: number;
  code: string;
  name: string;
  email: string;
  phone: string;
  division: string;
  target_sales: number;
  district_count: number;
  asm_count: number;
}

interface SalesOfficerSummary {
  id: number;
  officer_code: string;
  name: string;
  email?: string;
  phone?: string;
  assigned_area?: string;
  monthly_target?: number;
  status?: string;
  cases_sold?: number;
}

interface AsmItem {
  id: number;
  code: string;
  name: string;
  email: string;
  phone: string;
  district_id: number;
  district_name: string;
  division: string;
  rsm_id: number;
  target_sales: number;
  rsm_name: string;
  rsm_code: string;
  so_count?: number;
  sales_officers?: SalesOfficerSummary[];
}

export const SuperadminOfficials: React.FC = () => {
  const [rsms, setRsms] = useState<RsmItem[]>([]);
  const [asms, setAsms] = useState<AsmItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedDivision, setSelectedDivision] = useState<string>('ALL');
  const [expandedRsmIds, setExpandedRsmIds] = useState<Record<number, boolean>>({});
  const [expandedAsmIds, setExpandedAsmIds] = useState<Record<number, boolean>>({});
  const [activeSubSection, setActiveSubSection] = useState<'rsm' | 'asm'>('rsm');
  const [selectedMobileOfficialKey, setSelectedMobileOfficialKey] = useState<string | null>(null);

  const fetchOfficials = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [rsmRes, asmRes] = await Promise.all([
        fetch('http://localhost:8080/api/v1/sales-management/rsm/all'),
        fetch('http://localhost:8080/api/v1/sales-management/asm/with-sos'),
      ]);
      if (!rsmRes.ok || !asmRes.ok) {
        throw new Error('Failed to load RSM and ASM officials data.');
      }
      const rsmData = await rsmRes.json();
      const asmData = await asmRes.json();
      setRsms(Array.isArray(rsmData.rsms) ? rsmData.rsms : []);
      setAsms(Array.isArray(asmData.asms) ? asmData.asms : []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to fetch officials.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOfficials();
  }, []);

  const divisions = useMemo(() => {
    const set = new Set<string>();
    rsms.forEach((r) => {
      if (r.division) set.add(r.division);
    });
    asms.forEach((a) => {
      if (a.division) set.add(a.division);
    });
    return Array.from(set).sort();
  }, [rsms, asms]);

  const asmsByRsmId = useMemo(() => {
    const map = new Map<number, AsmItem[]>();
    asms.forEach((a) => {
      const list = map.get(a.rsm_id) || [];
      list.push(a);
      map.set(a.rsm_id, list);
    });
    return map;
  }, [asms]);

  const filteredRsms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rsms.filter((r) => {
      if (selectedDivision !== 'ALL' && r.division !== selectedDivision) return false;
      if (!q) return true;
      const rsmMatches =
        r.name?.toLowerCase().includes(q) ||
        r.code?.toLowerCase().includes(q) ||
        r.email?.toLowerCase().includes(q) ||
        r.phone?.toLowerCase().includes(q) ||
        r.division?.toLowerCase().includes(q);
      if (rsmMatches) return true;
      const childAsms = asmsByRsmId.get(r.id) || [];
      return childAsms.some(
        (a) =>
          a.name?.toLowerCase().includes(q) ||
          a.code?.toLowerCase().includes(q) ||
          a.email?.toLowerCase().includes(q) ||
          a.phone?.toLowerCase().includes(q) ||
          a.district_name?.toLowerCase().includes(q)
      );
    });
  }, [rsms, asmsByRsmId, selectedDivision, search]);

  const toggleRsmExpand = (rsmId: number) => {
    setExpandedRsmIds((prev) => ({ ...prev, [rsmId]: !prev[rsmId] }));
  };

  const toggleAsmExpand = (asmId: number) => {
    setExpandedAsmIds((prev) => ({ ...prev, [asmId]: !prev[asmId] }));
  };

  const filteredAsms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return asms.filter((a) => {
      if (selectedDivision !== 'ALL' && a.division !== selectedDivision) return false;
      if (!q) return true;
      const asmMatches =
        a.name?.toLowerCase().includes(q) ||
        a.code?.toLowerCase().includes(q) ||
        a.email?.toLowerCase().includes(q) ||
        a.phone?.toLowerCase().includes(q) ||
        a.district_name?.toLowerCase().includes(q) ||
        a.division?.toLowerCase().includes(q) ||
        a.rsm_name?.toLowerCase().includes(q) ||
        a.rsm_code?.toLowerCase().includes(q);
      if (asmMatches) return true;
      return (a.sales_officers || []).some(
        (so) =>
          so.name?.toLowerCase().includes(q) ||
          so.officer_code?.toLowerCase().includes(q) ||
          so.assigned_area?.toLowerCase().includes(q) ||
          so.email?.toLowerCase().includes(q) ||
          so.phone?.toLowerCase().includes(q)
      );
    });
  }, [asms, selectedDivision, search]);

  const formatMoney = (val?: number) => {
    const n = Number(val || 0);
    return `৳${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  };

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <LoadingIndicator label="Loading RSM & ASM Officials..." />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Filters & Section Switcher */}
      <div className="bg-white rounded-3xl border border-[#193824]/15 shadow-sm p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
            <button
              type="button"
              onClick={() => setActiveSubSection('rsm')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                activeSubSection === 'rsm'
                  ? 'bg-[#193824] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>RSM &amp; ASM Overview</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubSection('asm')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                activeSubSection === 'asm'
                  ? 'bg-[#193824] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>ASM &amp; Sales Officers ({asms.length})</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by RSM/ASM name, code, district, region..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#193824]/25 focus:border-[#193824]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setSelectedDivision('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                selectedDivision === 'ALL'
                  ? 'bg-[#193824] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Regions ({divisions.length})
            </button>
            {divisions.map((div) => (
              <button
                key={div}
                onClick={() => setSelectedDivision(div)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  selectedDivision === div
                    ? 'bg-[#193824] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {div}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {errorMsg}
          </div>
        )}
      </div>

      {/* RSM Table with expandable ASM dropdown list */}
      {activeSubSection === 'rsm' && (
      <div className="bg-white rounded-3xl border border-[#193824]/15 shadow-sm overflow-hidden">
        <div className="px-5 py-4 bg-[#F7FAF7] border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#193824] text-white flex items-center justify-center">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-[#102618]">
                Regional Sales Managers (RSM) &amp; Area Sales Managers (ASM)
              </h3>
              <p className="text-[11px] text-slate-500">
                Click an ASM count badge to expand its ASMs; hover on an ASM&apos;s name for email &amp; details
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#193824]/10 text-[#193824] text-xs font-bold font-mono">
            {filteredRsms.length} RSM{filteredRsms.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Mobile Card View (no sideways scrollbar) */}
        <div className="md:hidden divide-y divide-slate-100">
          {filteredRsms.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-xs">
              No officials match the current search or region filter.
            </div>
          ) : (
            filteredRsms.map((rsm) => {
              const q = search.trim().toLowerCase();
              const allChildAsms = asmsByRsmId.get(rsm.id) || [];
              const visibleChildAsms = q
                ? allChildAsms.filter(
                    (a) =>
                      rsm.name?.toLowerCase().includes(q) ||
                      rsm.code?.toLowerCase().includes(q) ||
                      rsm.division?.toLowerCase().includes(q) ||
                      a.name?.toLowerCase().includes(q) ||
                      a.code?.toLowerCase().includes(q) ||
                      a.email?.toLowerCase().includes(q) ||
                      a.phone?.toLowerCase().includes(q) ||
                      a.district_name?.toLowerCase().includes(q)
                  )
                : allChildAsms;
              const isExpanded = !!expandedRsmIds[rsm.id];
              const asmCount = allChildAsms.length || rsm.asm_count || rsm.district_count || 0;
              const rsmDetailKey = `rsm-${rsm.id}`;
              const showRsmDetails = selectedMobileOfficialKey === rsmDetailKey;

              return (
                <div key={rsm.id} className={`p-3.5 space-y-2.5 ${isExpanded ? 'bg-[#F2F7F3]' : 'bg-white'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedMobileOfficialKey(showRsmDetails ? null : rsmDetailKey)
                      }
                      className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-xl bg-[#193824]/10 text-[#193824] flex items-center justify-center font-black text-xs shrink-0">
                        {rsm.name?.charAt(0) || 'R'}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-xs truncate underline decoration-dotted decoration-[#193824]/40 underline-offset-2">
                          {rsm.name}
                        </div>
                        <div className="font-mono text-[10px] font-semibold text-[#193824]">
                          {rsm.code}
                        </div>
                      </div>
                    </button>

                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#193824]/10 text-[#193824] font-bold text-[10px] shrink-0">
                      <MapPin className="w-3 h-3" />
                      {rsm.division}
                    </span>
                  </div>

                  {showRsmDetails && (
                    <div className="rounded-xl bg-white border border-[#193824]/15 p-2.5 text-[11px] space-y-1 shadow-sm">
                      <div className="flex items-center gap-1.5 text-slate-700 break-all">
                        <Mail className="w-3 h-3 text-[#193824] shrink-0" />
                        <span>{rsm.email || '—'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-700 font-mono">
                        <Phone className="w-3 h-3 text-[#193824] shrink-0" />
                        <span>{rsm.phone || '—'}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="text-[11px] text-slate-600">
                      Target:{' '}
                      <span className="font-mono font-bold text-slate-900">
                        {formatMoney(rsm.target_sales)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleRsmExpand(rsm.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono font-bold text-[11px] transition-colors cursor-pointer border ${
                        isExpanded
                          ? 'bg-[#193824] text-white border-[#193824]'
                          : 'bg-[#E9F3EC] text-[#193824] border-[#193824]/20'
                      }`}
                    >
                      <span>{asmCount} ASMs</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-2 rounded-2xl bg-white border border-[#193824]/15 overflow-hidden">
                      <div className="px-3 py-2 bg-[#F4F8F5] border-b border-slate-200 flex items-center justify-between text-[10px] font-bold text-[#102618]">
                        <span>ASMs ({rsm.division})</span>
                        <span className="font-mono text-[#193824]">{visibleChildAsms.length}</span>
                      </div>
                      <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                        {visibleChildAsms.length === 0 ? (
                          <div className="py-4 text-center text-slate-400 text-[11px]">
                            No Area Sales Managers found.
                          </div>
                        ) : (
                          visibleChildAsms.map((asm) => {
                            const asmDetailKey = `asm-${asm.id}`;
                            const showAsmDetails = selectedMobileOfficialKey === asmDetailKey;
                            return (
                              <div key={asm.id} className="p-2.5 space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedMobileOfficialKey(showAsmDetails ? null : asmDetailKey)
                                    }
                                    className="flex items-center gap-1.5 text-left min-w-0 cursor-pointer"
                                  >
                                    <UserCheck className="w-3.5 h-3.5 text-[#193824] shrink-0" />
                                    <div className="min-w-0">
                                      <div className="font-bold text-slate-900 text-xs truncate underline decoration-dotted decoration-[#193824]/40 underline-offset-2">
                                        {asm.name}
                                      </div>
                                      <div className="font-mono text-[10px] text-slate-500">
                                        {asm.code}
                                      </div>
                                    </div>
                                  </button>

                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/70 text-amber-950 font-semibold text-[10px] shrink-0">
                                    <Building2 className="w-3 h-3 text-amber-700" />
                                    {asm.district_name || '—'}
                                  </span>
                                </div>

                                {showAsmDetails && (
                                  <div className="rounded-xl bg-[#FAFDFB] border border-[#193824]/15 p-2 text-[10px] space-y-1">
                                    <div className="flex items-center gap-1.5 text-slate-700 break-all">
                                      <Mail className="w-3 h-3 text-[#193824] shrink-0" />
                                      <span>{asm.email || '—'}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-slate-700 font-mono">
                                      <Phone className="w-3 h-3 text-[#193824] shrink-0" />
                                      <span>{asm.phone || '—'}</span>
                                    </div>
                                    <div className="flex items-center justify-between pt-0.5 border-t border-slate-100 text-slate-600">
                                      <span>Target:</span>
                                      <span className="font-mono font-bold text-slate-900">
                                        {formatMoney(asm.target_sales)}
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-bold">RSM Code &amp; Name</th>
                <th className="py-3 px-4 font-bold">RSM Region (Division)</th>
                <th className="py-3 px-4 font-bold text-center">ASMs Under RSM</th>
                <th className="py-3 px-4 font-bold text-right">RSM Sales Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRsms.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-400 text-xs">
                    No officials match the current search or region filter.
                  </td>
                </tr>
              ) : (
                filteredRsms.map((rsm, rsmIdx) => {
                  const rsmOpenBelow = rsmIdx < 2;
                  const q = search.trim().toLowerCase();
                  const allChildAsms = asmsByRsmId.get(rsm.id) || [];
                  const visibleChildAsms = q
                    ? allChildAsms.filter(
                        (a) =>
                          rsm.name?.toLowerCase().includes(q) ||
                          rsm.code?.toLowerCase().includes(q) ||
                          rsm.division?.toLowerCase().includes(q) ||
                          a.name?.toLowerCase().includes(q) ||
                          a.code?.toLowerCase().includes(q) ||
                          a.email?.toLowerCase().includes(q) ||
                          a.phone?.toLowerCase().includes(q) ||
                          a.district_name?.toLowerCase().includes(q)
                      )
                    : allChildAsms;
                  const isExpanded = !!expandedRsmIds[rsm.id];
                  const asmCount = allChildAsms.length || rsm.asm_count || rsm.district_count || 0;

                  return (
                    <React.Fragment key={rsm.id}>
                      <tr className={`transition-colors ${isExpanded ? 'bg-[#F2F7F3]' : 'hover:bg-slate-50'}`}>
                        <td className="py-3.5 px-4">
                          <div className="relative inline-block group">
                            <div className="flex items-center gap-2.5 cursor-pointer py-0.5">
                              <div className="w-8 h-8 rounded-xl bg-[#193824]/10 text-[#193824] flex items-center justify-center font-black text-xs shrink-0">
                                {rsm.name?.charAt(0) || 'R'}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 text-xs sm:text-sm underline decoration-dotted decoration-[#193824]/40 underline-offset-2 group-hover:text-[#193824]">
                                  {rsm.name}
                                </div>
                                <div className="font-mono text-[11px] font-semibold text-[#193824]">{rsm.code}</div>
                              </div>
                            </div>

                            {/* RSM Hover details popover */}
                            <div
                              className={`hidden group-hover:block absolute left-0 ${
                                rsmOpenBelow ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                              } z-30 w-64 rounded-2xl bg-white border border-[#193824]/20 shadow-xl p-3.5 text-xs pointer-events-none`}
                            >
                              <div className="font-black text-[#102618] text-sm">{rsm.name}</div>
                              <div className="font-mono text-[11px] font-semibold text-[#193824] mb-2">
                                {rsm.code} • {rsm.division} Region
                              </div>
                              <div className="space-y-1.5 border-t border-slate-100 pt-2 text-[11px]">
                                <div className="flex items-center gap-1.5 text-slate-700">
                                  <Mail className="w-3.5 h-3.5 text-[#193824] shrink-0" />
                                  <span className="truncate">{rsm.email || '—'}</span>
                                </div>
                                <div className="flex items-center gap-1.5 text-slate-700 font-mono">
                                  <Phone className="w-3.5 h-3.5 text-[#193824] shrink-0" />
                                  <span>{rsm.phone || '—'}</span>
                                </div>
                                <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-slate-600">
                                  <span>Sales Target:</span>
                                  <span className="font-mono font-bold text-slate-900">
                                    {formatMoney(rsm.target_sales)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#193824]/10 text-[#193824] font-bold text-xs">
                            <MapPin className="w-3.5 h-3.5" />
                            {rsm.division} Region
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => toggleRsmExpand(rsm.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono font-bold text-xs transition-colors cursor-pointer border ${
                              isExpanded
                                ? 'bg-[#193824] text-white border-[#193824]'
                                : 'bg-[#E9F3EC] text-[#193824] border-[#193824]/20 hover:bg-[#DCECE0]'
                            }`}
                          >
                            <span>{asmCount} ASMs</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                          {formatMoney(rsm.target_sales)}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[#FAFDFB]">
                          <td colSpan={4} className="px-4 sm:px-6 py-4 border-t border-[#193824]/10">
                            <div className="rounded-2xl bg-white border border-[#193824]/15 overflow-hidden shadow-sm">
                              <div className="px-4 py-2.5 bg-[#F4F8F5] border-b border-slate-200 flex items-center justify-between text-[11px] font-bold text-[#102618]">
                                <span>
                                  Area Sales Managers under {rsm.name} ({rsm.division} Region)
                                </span>
                                <span className="font-mono text-[#193824]">
                                  {visibleChildAsms.length} ASM{visibleChildAsms.length === 1 ? '' : 's'}
                                </span>
                              </div>
                              <div className="max-h-72 overflow-y-auto overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                  <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-600 border-b border-slate-200">
                                    <tr>
                                      <th className="py-2.5 px-4 font-bold">ASM Name &amp; Code (Hover for Details)</th>
                                      <th className="py-2.5 px-4 font-bold">Located District</th>
                                      <th className="py-2.5 px-4 font-bold text-right">ASM Target</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {visibleChildAsms.length === 0 ? (
                                      <tr>
                                        <td colSpan={3} className="py-6 text-center text-slate-400 text-xs">
                                          No Area Sales Managers found.
                                        </td>
                                      </tr>
                                    ) : (
                                      visibleChildAsms.map((asm, idx) => {
                                        const openBelow = idx < 2;
                                        return (
                                          <tr key={asm.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="py-2.5 px-4">
                                              <div className="relative inline-block group">
                                                <div className="inline-flex items-center gap-2 cursor-pointer py-0.5">
                                                  <UserCheck className="w-3.5 h-3.5 text-[#193824] shrink-0" />
                                                  <div>
                                                    <div className="font-bold text-slate-900 underline decoration-dotted decoration-[#193824]/40 underline-offset-2 group-hover:text-[#193824]">
                                                      {asm.name}
                                                    </div>
                                                    <div className="font-mono text-[11px] text-slate-500">
                                                      {asm.code}
                                                    </div>
                                                  </div>
                                                </div>

                                                {/* Hover details popover */}
                                                <div
                                                  className={`hidden group-hover:block absolute left-0 ${
                                                    openBelow ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                                                  } z-30 w-64 rounded-2xl bg-white border border-[#193824]/20 shadow-xl p-3.5 text-xs pointer-events-none`}
                                                >
                                                  <div className="font-black text-[#102618] text-sm">{asm.name}</div>
                                                  <div className="font-mono text-[11px] font-semibold text-[#193824] mb-2">
                                                    {asm.code} • {asm.district_name} ({asm.division})
                                                  </div>
                                                  <div className="space-y-1.5 border-t border-slate-100 pt-2 text-[11px]">
                                                    <div className="flex items-center gap-1.5 text-slate-700">
                                                      <Mail className="w-3.5 h-3.5 text-[#193824] shrink-0" />
                                                      <span className="truncate">{asm.email || '—'}</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-slate-700 font-mono">
                                                      <Phone className="w-3.5 h-3.5 text-[#193824] shrink-0" />
                                                      <span>{asm.phone || '—'}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-slate-600">
                                                      <span>Sales Target:</span>
                                                      <span className="font-mono font-bold text-slate-900">
                                                        {formatMoney(asm.target_sales)}
                                                      </span>
                                                    </div>
                                                  </div>
                                                </div>
                                              </div>
                                            </td>
                                            <td className="py-2.5 px-4">
                                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-950 font-semibold text-xs">
                                                <Building2 className="w-3.5 h-3.5 text-amber-700" />
                                                {asm.district_name || '—'}
                                              </span>
                                            </td>
                                            <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">
                                              {formatMoney(asm.target_sales)}
                                            </td>
                                          </tr>
                                        );
                                      })
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* ASM & Sales Officers Subsection */}
      {activeSubSection === 'asm' && (
        <div className="bg-white rounded-3xl border border-[#193824]/15 shadow-sm overflow-hidden">
          <div className="px-5 py-4 bg-[#F7FAF7] border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#193824] text-white flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-[#102618]">
                  Area Sales Managers (ASM) &amp; Sales Officers (SO)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Click an ASM&apos;s SO count badge to view all Sales Officers under that ASM
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#193824]/10 text-[#193824] text-xs font-bold font-mono">
              {filteredAsms.length} ASM{filteredAsms.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Mobile Card View (no sideways scrollbar) */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredAsms.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                No Area Sales Managers match the current search or region filter.
              </div>
            ) : (
              filteredAsms.map((asm) => {
                const sos = asm.sales_officers || [];
                const isExpanded = !!expandedAsmIds[asm.id];
                const asmDetailKey = `asm-sub-${asm.id}`;
                const showAsmDetails = selectedMobileOfficialKey === asmDetailKey;
                return (
                  <div key={asm.id} className={`p-3.5 space-y-2.5 ${isExpanded ? 'bg-[#F2F7F3]' : 'bg-white'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedMobileOfficialKey(showAsmDetails ? null : asmDetailKey)}
                        className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4 text-[#193824] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-xs truncate underline decoration-dotted decoration-[#193824]/40 underline-offset-2">
                            {asm.name}
                          </div>
                          <div className="font-mono text-[10px] font-semibold text-[#193824]">{asm.code}</div>
                        </div>
                      </button>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/70 text-amber-950 font-semibold text-[10px] shrink-0">
                        <Building2 className="w-3 h-3 text-amber-700" />
                        {asm.district_name}
                      </span>
                    </div>

                    {showAsmDetails && (
                      <div className="rounded-xl bg-white border border-[#193824]/15 p-2.5 text-[11px] space-y-1 shadow-sm">
                        <div className="flex items-center gap-1.5 text-slate-700 break-all">
                          <Mail className="w-3 h-3 text-[#193824] shrink-0" />
                          <span>{asm.email || '—'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-700 font-mono">
                          <Phone className="w-3 h-3 text-[#193824] shrink-0" />
                          <span>{asm.phone || '—'}</span>
                        </div>
                        <div className="text-slate-600">
                          RSM: <strong className="text-slate-900">{asm.rsm_name}</strong> ({asm.division})
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="text-[11px] text-slate-600">
                        Target: <span className="font-mono font-bold text-slate-900">{formatMoney(asm.target_sales)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleAsmExpand(asm.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono font-bold text-[11px] transition-colors cursor-pointer border ${
                          isExpanded
                            ? 'bg-[#193824] text-white border-[#193824]'
                            : 'bg-[#E9F3EC] text-[#193824] border-[#193824]/20'
                        }`}
                      >
                        <span>{sos.length} SO{sos.length === 1 ? '' : 's'}</span>
                        {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="mt-2 rounded-2xl bg-white border border-[#193824]/15 overflow-hidden">
                        <div className="px-3 py-2 bg-[#F4F8F5] border-b border-slate-200 flex items-center justify-between text-[10px] font-bold text-[#102618]">
                          <span>Sales Officers under {asm.name}</span>
                          <span className="font-mono text-[#193824]">{sos.length}</span>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {sos.length === 0 ? (
                            <div className="py-4 text-center text-slate-400 text-[11px]">
                              No Sales Officers assigned to this ASM yet.
                            </div>
                          ) : (
                            sos.map((so) => (
                              <div key={so.id} className="p-2.5 text-[11px] space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <span className="font-bold text-slate-900">{so.name}</span>{' '}
                                    <span className="font-mono text-[10px] text-[#193824]">({so.officer_code})</span>
                                  </div>
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    {so.status || 'ACTIVE'}
                                  </span>
                                </div>
                                <div className="text-slate-600">Area: {so.assigned_area || '—'}</div>
                                <div className="flex items-center justify-between text-slate-600 font-mono text-[10px]">
                                  <span>Sold: {Number(so.cases_sold || 0).toLocaleString()} cs</span>
                                  <span>Target: {formatMoney(so.monthly_target)}</span>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block max-h-[600px] overflow-y-auto overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-20 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-600 border-b border-slate-200 shadow-xs">
                <tr>
                  <th className="py-3 px-4 font-bold">ASM Code &amp; Name</th>
                  <th className="py-3 px-4 font-bold">District &amp; Region</th>
                  <th className="py-3 px-4 font-bold">Reporting RSM</th>
                  <th className="py-3 px-4 font-bold text-center">SOs Under ASM</th>
                  <th className="py-3 px-4 font-bold text-right">ASM Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAsms.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400 text-xs">
                      No Area Sales Managers match the current search or region filter.
                    </td>
                  </tr>
                ) : (
                  filteredAsms.map((asm, asmIdx) => {
                    const sos = asm.sales_officers || [];
                    const isExpanded = !!expandedAsmIds[asm.id];
                    const openBelow = asmIdx < 2;
                    return (
                      <React.Fragment key={asm.id}>
                        <tr className={`transition-colors ${isExpanded ? 'bg-[#F2F7F3]' : 'hover:bg-slate-50'}`}>
                          <td className="py-3 px-4">
                            <div className="relative inline-block group">
                              <div className="flex items-center gap-2 cursor-pointer py-0.5">
                                <UserCheck className="w-4 h-4 text-[#193824] shrink-0" />
                                <div>
                                  <div className="font-bold text-slate-900 text-xs sm:text-sm underline decoration-dotted decoration-[#193824]/40 underline-offset-2 group-hover:text-[#193824]">
                                    {asm.name}
                                  </div>
                                  <div className="font-mono text-[11px] font-semibold text-[#193824]">{asm.code}</div>
                                </div>
                              </div>
                              <div
                                className={`hidden group-hover:block absolute left-0 ${
                                  openBelow ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                                } z-30 w-64 rounded-2xl bg-white border border-[#193824]/20 shadow-xl p-3.5 text-xs pointer-events-none`}
                              >
                                <div className="font-black text-[#102618] text-sm">{asm.name}</div>
                                <div className="font-mono text-[11px] font-semibold text-[#193824] mb-2">
                                  {asm.code} • {asm.district_name} ({asm.division})
                                </div>
                                <div className="space-y-1.5 border-t border-slate-100 pt-2 text-[11px]">
                                  <div className="flex items-center gap-1.5 text-slate-700">
                                    <Mail className="w-3.5 h-3.5 text-[#193824] shrink-0" />
                                    <span className="truncate">{asm.email || '—'}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-slate-700 font-mono">
                                    <Phone className="w-3.5 h-3.5 text-[#193824] shrink-0" />
                                    <span>{asm.phone || '—'}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-950 font-semibold text-xs">
                              <Building2 className="w-3.5 h-3.5 text-amber-700" />
                              {asm.district_name} ({asm.division})
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-800">{asm.rsm_name}</div>
                            <div className="font-mono text-[11px] text-slate-500">{asm.rsm_code}</div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => toggleAsmExpand(asm.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono font-bold text-xs transition-colors cursor-pointer border ${
                                isExpanded
                                  ? 'bg-[#193824] text-white border-[#193824]'
                                  : 'bg-[#E9F3EC] text-[#193824] border-[#193824]/20 hover:bg-[#DCECE0]'
                              }`}
                            >
                              <span>{sos.length} SO{sos.length === 1 ? '' : 's'}</span>
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                            {formatMoney(asm.target_sales)}
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-[#FAFDFB]">
                            <td colSpan={5} className="px-6 py-4 border-t border-[#193824]/10">
                              <div className="rounded-2xl bg-white border border-[#193824]/15 overflow-hidden shadow-sm">
                                <div className="px-4 py-2.5 bg-[#F4F8F5] border-b border-slate-200 flex items-center justify-between text-[11px] font-bold text-[#102618]">
                                  <span>Sales Officers under {asm.name} ({asm.district_name})</span>
                                  <span className="font-mono text-[#193824]">{sos.length} SO{sos.length === 1 ? '' : 's'}</span>
                                </div>
                                <div className="max-h-64 overflow-y-auto overflow-x-auto">
                                  <table className="w-full text-left text-xs border-collapse">
                                    <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-600 border-b border-slate-200">
                                      <tr>
                                        <th className="py-2.5 px-4 font-bold">SO Code &amp; Name</th>
                                        <th className="py-2.5 px-4 font-bold">Assigned Area</th>
                                        <th className="py-2.5 px-4 font-bold">Contact</th>
                                        <th className="py-2.5 px-4 font-bold text-right">Cases Sold</th>
                                        <th className="py-2.5 px-4 font-bold text-right">Monthly Target</th>
                                        <th className="py-2.5 px-4 font-bold text-center">Status</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {sos.length === 0 ? (
                                        <tr>
                                          <td colSpan={6} className="py-6 text-center text-slate-400 text-xs">
                                            No Sales Officers assigned to this ASM yet.
                                          </td>
                                        </tr>
                                      ) : (
                                        sos.map((so) => (
                                          <tr key={so.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="py-2.5 px-4">
                                              <div className="font-bold text-slate-900">{so.name}</div>
                                              <div className="font-mono text-[11px] font-semibold text-[#193824]">{so.officer_code}</div>
                                            </td>
                                            <td className="py-2.5 px-4 font-medium text-slate-700">
                                              {so.assigned_area || '—'}
                                            </td>
                                            <td className="py-2.5 px-4 text-[11px] text-slate-600 space-y-0.5">
                                              <div className="flex items-center gap-1">
                                                <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                                <span>{so.email || '—'}</span>
                                              </div>
                                              <div className="flex items-center gap-1 font-mono">
                                                <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                                <span>{so.phone || '—'}</span>
                                              </div>
                                            </td>
                                            <td className="py-2.5 px-4 text-right font-mono font-bold text-indigo-800">
                                              {Number(so.cases_sold || 0).toLocaleString()} cs
                                            </td>
                                            <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">
                                              {formatMoney(so.monthly_target)}
                                            </td>
                                            <td className="py-2.5 px-4 text-center">
                                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                {so.status || 'ACTIVE'}
                                              </span>
                                            </td>
                                          </tr>
                                        ))
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
