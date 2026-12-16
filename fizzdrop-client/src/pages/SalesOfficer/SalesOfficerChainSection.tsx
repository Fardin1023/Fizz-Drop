import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, CheckCircle2, AlertCircle, Save, GitBranch, Search, Edit2, ChevronDown, ChevronUp } from 'lucide-react';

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
  const [draftRoutesByPsr, setDraftRoutesByPsr] = useState<Record<string, string[]>>({});
  const [openEditPsrId, setOpenEditPsrId] = useState<string | null>(null);
  const [savingPsrId, setSavingPsrId] = useState<string | null>(null);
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

  useEffect(() => {
    loadSubrouteMetadata();
  }, [officer?.id, officer?.assigned_area, outlets, psrs]);

  useEffect(() => {
    const next: Record<string, string[]> = {};
    psrs.forEach((p: any) => {
      next[String(p.id)] = parseSubRoutes(p.sub_route);
    });
    setDraftRoutesByPsr(next);
  }, [psrs]);

  const toggleRouteForPsr = (psrIdStr: string, routeName: string) => {
    setSuccessMsg(null);
    setErrorMsg(null);
    setDraftRoutesByPsr((prev) => {
      const current = prev[psrIdStr] || [];
      const updated = current.includes(routeName)
        ? current.filter((r) => r !== routeName)
        : [...current, routeName];
      return { ...prev, [psrIdStr]: updated };
    });
  };

  const handleSavePsrSubRoutes = async (psrIdStr: string, psrName: string) => {
    const routesToSave = draftRoutesByPsr[psrIdStr] || [];
    setSavingPsrId(psrIdStr);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/psr/${psrIdStr}/assign-subroutes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sub_routes: routesToSave }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to assign sub-routes.');
      }
      setSuccessMsg(`Assigned ${routesToSave.length} sub-route(s) to ${psrName || `PSR #${psrIdStr}`}.`);
      setOpenEditPsrId(null);
      loadSubrouteMetadata();
      if (onRefreshData) onRefreshData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to save sub-routes.');
    } finally {
      setSavingPsrId(null);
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
    <div className="animate-fade-in">
      {/* Unified Single Card & Table: Assign Multiple Sub-Routes + PSR Assigned Sub-Routes Record */}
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
              Subroutes — PSR Sub-Route Assignment &amp; Record ({filteredPsrs.length})
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Select one or more sub-routes directly for each PSR under you and click Save.
            </p>
          </div>
          <div className="relative w-full sm:w-64 shrink-0">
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

        {(successMsg || errorMsg) && (
          <div className="px-4 pt-3 space-y-2">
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
          </div>
        )}

        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr style={{ backgroundColor: '#1B4332', color: '#FFFFFF' }}>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] whitespace-nowrap">PSR ID &amp; Code</th>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] whitespace-nowrap">PSR Name</th>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45]">Assigned Sub-Routes</th>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Sub-Routes</th>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Outlets</th>
                <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Save</th>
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
                  const psrIdStr = String(p.id);
                  const savedRoutes = parseSubRoutes(p.sub_route);
                  const draftRoutes = draftRoutesByPsr[psrIdStr] ?? savedRoutes;
                  const outletCount = getOutletCountForRoutes(draftRoutes, Number(p.id));
                  const isDirty =
                    draftRoutes.length !== savedRoutes.length ||
                    draftRoutes.some((r) => !savedRoutes.includes(r));
                  const isSaving = savingPsrId === psrIdStr;
                  const isEditOpen = openEditPsrId === psrIdStr;

                  const assignedToOtherPsrs = new Set<string>();
                  psrs.forEach((other: any) => {
                    const otherId = String(other.id);
                    if (otherId === psrIdStr) return;
                    const otherRoutes = draftRoutesByPsr[otherId] ?? parseSubRoutes(other.sub_route);
                    otherRoutes.forEach((r) => assignedToOtherPsrs.add(r));
                  });
                  const selectableRoutes = availableSubRoutes.filter(
                    (r) => draftRoutes.includes(r) || !assignedToOtherPsrs.has(r)
                  );

                  return (
                    <tr key={p.id} className="hover:bg-emerald-50/30 transition-colors">
                      <td className="px-3.5 py-2.5 border border-slate-300 font-mono font-bold text-[#1B4332] whitespace-nowrap align-top">
                        #{p.id} • {p.psr_code || `PSR-${p.id}`}
                      </td>
                      <td className="px-3.5 py-2.5 border border-slate-300 whitespace-nowrap align-top">
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        {p.phone && <div className="text-[10px] font-mono text-slate-500">{p.phone}</div>}
                      </td>
                      <td className="px-3.5 py-2.5 border border-slate-300 align-top">
                        <button
                          type="button"
                          onClick={() => setOpenEditPsrId((prev) => (prev === psrIdStr ? null : psrIdStr))}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
                            isEditOpen
                              ? 'bg-[#1B4332] text-white border-[#1B4332]'
                              : 'bg-slate-100 hover:bg-emerald-100 text-slate-800 border-slate-300'
                          }`}
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit ({draftRoutes.length})</span>
                          {isEditOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>

                        {isEditOpen && (
                          <div className="mt-2 p-2.5 rounded-xl bg-slate-50 border border-slate-300 space-y-2">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              Available Sub-Routes in Area
                            </div>
                            {selectableRoutes.length === 0 ? (
                              <div className="text-[11px] text-slate-500 italic">
                                No unassigned sub-routes available in this area.
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {selectableRoutes.map((route) => {
                                  const checked = draftRoutes.includes(route);
                                  return (
                                    <label
                                      key={route}
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer transition select-none ${
                                        checked
                                          ? 'bg-emerald-50 border-[#1B4332] text-[#1B4332] font-bold'
                                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggleRouteForPsr(psrIdStr, route)}
                                        className="w-3.5 h-3.5 text-[#1B4332] rounded border-gray-300 cursor-pointer"
                                      />
                                      <MapPin className="w-3 h-3 shrink-0" />
                                      <span>{route}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 border border-slate-300 text-center font-mono font-bold text-slate-900 align-top">
                        {draftRoutes.length}
                      </td>
                      <td className="px-3.5 py-2.5 border border-slate-300 text-center font-mono font-bold text-[#1B4332] align-top">
                        {outletCount}
                      </td>
                      <td className="px-3.5 py-2.5 border border-slate-300 text-right whitespace-nowrap align-top">
                        <button
                          type="button"
                          onClick={() => handleSavePsrSubRoutes(psrIdStr, p.name)}
                          disabled={isSaving}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${
                            isDirty
                              ? 'bg-[#1B4332] hover:bg-emerald-900 text-white shadow-xs'
                              : 'bg-slate-100 hover:bg-emerald-100 text-slate-800 border border-slate-300'
                          }`}
                        >
                          <Save className="w-3 h-3" />
                          <span>{isSaving ? 'Saving...' : 'Save'}</span>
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
