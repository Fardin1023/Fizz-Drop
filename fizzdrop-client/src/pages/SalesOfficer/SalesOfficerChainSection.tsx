import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, CheckCircle2, AlertCircle, Save, Edit2, GitBranch, Search } from 'lucide-react';

interface SalesOfficerChainSectionProps {
  officer: any;
  supplier: any;
  suppliers: any[];
  psrs: any[];
  outlets: any[];
  onRefreshData?: () => void;
}

const parseSubRoutes = (raw: string | undefined | null): string[] => {
  if (!raw) return [];
  return Array.from(
    new Set(
      String(raw)
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s.toLowerCase() !== 'general sub-route')
    )
  );
};

export const SalesOfficerChainSection: React.FC<SalesOfficerChainSectionProps> = ({
  officer,
  psrs = [],
  outlets = [],
  onRefreshData,
}) => {
  const [availableSubRoutes, setAvailableSubRoutes] = useState<string[]>([]);
  const [territoryShops, setTerritoryShops] = useState<any[]>([]);
  const [selectedPsrId, setSelectedPsrId] = useState<string>('');
  const [selectedRoutes, setSelectedRoutes] = useState<string[]>([]);
  const [saving, setSaving] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const loadSubrouteMetadata = () => {
    const fallbackRoutes = new Set<string>();
    if (officer?.assigned_area) {
      const area = String(officer.assigned_area).trim();
      if (area) {
        fallbackRoutes.add(`${area}-Circle North Route`);
        fallbackRoutes.add(`${area}-Avenue South Route`);
        fallbackRoutes.add(`${area}-Commercial Center Route`);
        fallbackRoutes.add(`${area}-Retail Market Route`);
      }
    }
    outlets.forEach((o: any) => {
      if (o?.sub_route && String(o.sub_route).trim()) {
        fallbackRoutes.add(String(o.sub_route).trim());
      }
    });
    psrs.forEach((p: any) => {
      parseSubRoutes(p?.sub_route).forEach((r) => fallbackRoutes.add(r));
    });

    if (!officer?.id) {
      setAvailableSubRoutes(Array.from(fallbackRoutes));
      setTerritoryShops(outlets);
      return;
    }

    fetch(`http://localhost:8080/api/v1/psr/subroute-shops?salesOfficerId=${officer.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const merged = new Set<string>(fallbackRoutes);
        if (data && Array.isArray(data.sub_routes)) {
          data.sub_routes.forEach((r: any) => {
            if (r && String(r).trim()) merged.add(String(r).trim());
          });
        }
        setAvailableSubRoutes(Array.from(merged));
        if (data && Array.isArray(data.all_shops)) {
          setTerritoryShops(data.all_shops);
        } else {
          setTerritoryShops(outlets);
        }
      })
      .catch(() => {
        setAvailableSubRoutes(Array.from(fallbackRoutes));
        setTerritoryShops(outlets);
      });
  };

  // Load all sub-routes and shops available in this SO's territory
  useEffect(() => {
    loadSubrouteMetadata();
  }, [officer?.id, officer?.assigned_area, outlets, psrs]);

  // Default selected PSR when psrs load
  useEffect(() => {
    if (!selectedPsrId && psrs.length > 0) {
      const first = psrs[0];
      setSelectedPsrId(String(first.id));
      setSelectedRoutes(parseSubRoutes(first.sub_route));
    }
  }, [psrs, selectedPsrId]);

  const handleSelectPsr = (psrIdStr: string) => {
    setSelectedPsrId(psrIdStr);
    setSuccessMsg(null);
    setErrorMsg(null);
    const found = psrs.find((p: any) => String(p.id) === psrIdStr);
    setSelectedRoutes(found ? parseSubRoutes(found.sub_route) : []);
  };

  const toggleRoute = (routeName: string) => {
    setSelectedRoutes((prev) =>
      prev.includes(routeName) ? prev.filter((r) => r !== routeName) : [...prev, routeName]
    );
  };

  const handleSaveSubRoutes = async () => {
    if (!selectedPsrId) {
      setErrorMsg('Please select a PSR first.');
      return;
    }
    setSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/psr/${selectedPsrId}/assign-subroutes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sub_routes: selectedRoutes }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to assign sub-routes.');
      }
      const psrObj = psrs.find((p: any) => String(p.id) === selectedPsrId);
      setSuccessMsg(
        `Assigned ${selectedRoutes.length} sub-route(s) to ${psrObj?.name || `PSR #${selectedPsrId}`}.`
      );
      loadSubrouteMetadata();
      if (onRefreshData) onRefreshData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to save sub-routes.');
    } finally {
      setSaving(false);
    }
  };

  const filteredPsrs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return psrs;
    return psrs.filter((p: any) => {
      const hay = [p.id, p.psr_code, p.name, p.phone, p.sub_route]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [psrs, searchQuery]);

  const getOutletCountForRoutes = (routes: string[], psrId: number) => {
    const routeSet = new Set(routes.map((r) => r.toLowerCase()));
    const shopList = territoryShops.length > 0 ? territoryShops : outlets;
    return shopList.filter((o: any) => {
      if (o?.assigned_psr_id != null && Number(o.assigned_psr_id) === psrId) return true;
      if (o?.sub_route && routeSet.has(String(o.sub_route).trim().toLowerCase())) return true;
      return false;
    }).length;
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Assign Multiple Sub-Routes to PSR Card */}
      <div className="rounded-2xl bg-white border border-slate-300 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#1B4332] text-[10px] font-extrabold uppercase tracking-wider">
                <GitBranch className="w-3 h-3" />
                Multi-Route Assignment
              </span>
              {officer && (
                <span className="text-[11px] font-mono text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                  SO: {officer.officer_code || `#${officer.id}`} • {officer.assigned_area}
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              Subroutes — Assign Multiple Sub-Routes to PSR
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Select a PSR under your territory and check one or more sub-routes to assign to them.
            </p>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            {/* Step 1: Select PSR */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Select PSR Under You
              </label>
              <select
                value={selectedPsrId}
                onChange={(e) => handleSelectPsr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 cursor-pointer"
              >
                {psrs.length === 0 ? (
                  <option value="">No PSRs assigned</option>
                ) : (
                  psrs.map((p: any) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name} ({p.psr_code || `PSR #${p.id}`})
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Step 2: Check Multiple Sub-Routes */}
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Select Sub-Routes ({selectedRoutes.length} selected)
              </label>
              {availableSubRoutes.length === 0 ? (
                <div className="p-3 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500">
                  No sub-routes found in your territory.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {availableSubRoutes.map((route) => {
                    const checked = selectedRoutes.includes(route);
                    return (
                      <label
                        key={route}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                          checked
                            ? 'bg-emerald-50 border-[#1B4332] text-[#1B4332] font-bold'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRoute(route)}
                          className="w-4 h-4 text-[#1B4332] rounded border-gray-300 cursor-pointer"
                        />
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{route}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleSaveSubRoutes}
              disabled={saving || !selectedPsrId}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-emerald-900 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving Sub-Routes...' : 'Save Sub-Routes for PSR'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* PSR Sub-Routes Record Table */}
      <div className="rounded-2xl bg-white border border-slate-300 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              PSR Assigned Sub-Routes Record ({filteredPsrs.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Overview of all PSRs under you and their assigned sub-routes.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PSR name, ID, sub-route..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 bg-white text-slate-900"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr style={{ backgroundColor: '#1B4332', color: '#FFFFFF' }}>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] whitespace-nowrap">PSR ID &amp; Code</th>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45]">PSR Name</th>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45]">Assigned Sub-Routes</th>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Sub-Routes</th>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Outlets</th>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredPsrs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500 border border-slate-300">
                    No PSRs found under this Sales Officer.
                  </td>
                </tr>
              ) : (
                filteredPsrs.map((p: any) => {
                  const routes = parseSubRoutes(p.sub_route);
                  const outletCount = getOutletCountForRoutes(routes, Number(p.id));
                  return (
                    <tr key={p.id} className="hover:bg-emerald-50/40 transition-colors">
                      <td className="px-3.5 py-2.5 border border-slate-300 font-mono font-bold text-[#1B4332] whitespace-nowrap">
                        #{p.id} • {p.psr_code || `PSR-${p.id}`}
                      </td>
                      <td className="px-3.5 py-2.5 border border-slate-300">
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        {p.phone && <div className="text-[10px] font-mono text-slate-500">{p.phone}</div>}
                      </td>
                      <td className="px-3.5 py-2.5 border border-slate-300">
                        {routes.length === 0 ? (
                          <span className="text-[11px] text-slate-400 italic">Unassigned</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {routes.map((r) => (
                              <span
                                key={r}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-[#1B4332]"
                              >
                                <MapPin className="w-3 h-3 shrink-0" />
                                {r}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 border border-slate-300 text-center font-mono font-bold text-slate-900">
                        {routes.length}
                      </td>
                      <td className="px-3.5 py-2.5 border border-slate-300 text-center font-mono font-bold text-[#1B4332]">
                        {outletCount}
                      </td>
                      <td className="px-3.5 py-2.5 border border-slate-300 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSelectPsr(String(p.id))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-100 border border-slate-300 text-[11px] font-bold text-slate-800 cursor-pointer transition"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit Sub-Routes</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
