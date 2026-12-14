import React, { useMemo, useState } from 'react';
import { Store, Search, GitBranch } from 'lucide-react';

interface SalesOfficerChainSectionProps {
  officer: any;
  supplier: any;
  suppliers: any[];
  psrs: any[];
  outlets: any[];
}

export const SalesOfficerChainSection: React.FC<SalesOfficerChainSectionProps> = ({
  officer,
  supplier,
  suppliers = [],
  psrs = [],
  outlets = [],
}) => {
  const [selectedSupplierFilter, setSelectedSupplierFilter] = useState<string>('ALL');
  const [psrIdInput, setPsrIdInput] = useState<string>('');
  const [appliedPsrIdFilter, setAppliedPsrIdFilter] = useState<string>('');
  const [selectedSubRouteFilter, setSelectedSubRouteFilter] = useState<string>('ALL');
  const [routeTableSearch, setRouteTableSearch] = useState<string>('');

  const supplierLookup = useMemo(() => {
    const map = new Map<number, { id: number; name: string }>();
    suppliers.forEach((s: any) => {
      if (s?.id != null) {
        map.set(Number(s.id), {
          id: Number(s.id),
          name: s.business_name || s.name || `Supplier #${s.id}`,
        });
      }
    });
    if (supplier?.id != null && !map.has(Number(supplier.id))) {
      map.set(Number(supplier.id), {
        id: Number(supplier.id),
        name: supplier.business_name || supplier.name || `Supplier #${supplier.id}`,
      });
    }
    return map;
  }, [suppliers, supplier]);

  const resolveSupplier = (psr?: any) => {
    const rawSupId = psr?.supplier_id ?? psr?.supplierId ?? supplier?.id ?? officer?.supplier_id;
    const supId = rawSupId != null ? Number(rawSupId) : null;
    const fromMap = supId != null ? supplierLookup.get(supId) : undefined;
    const supName =
      psr?.supplier_name ||
      psr?.supplierName ||
      fromMap?.name ||
      supplier?.business_name ||
      officer?.supplier_name ||
      'Unassigned Supplier';
    return {
      supplierId: supId,
      supplierName: supName,
    };
  };

  const uniqueSubRoutes = useMemo(() => {
    const routes = new Set<string>();
    psrs.forEach((p: any) => {
      if (p.sub_route && p.sub_route.trim() && p.sub_route.toLowerCase() !== 'unassigned') {
        routes.add(p.sub_route.trim());
      }
    });
    outlets.forEach((o: any) => {
      const sr = o.sub_route || o.subRoute;
      if (sr && String(sr).trim()) routes.add(String(sr).trim());
    });
    return Array.from(routes).sort((a, b) => a.localeCompare(b));
  }, [psrs, outlets]);

  const chainRows = useMemo(() => {
    const rows: Array<{
      key: string;
      supplierId: number | null;
      supplierName: string;
      psrId: number | null;
      psrCode: string;
      psrName: string;
      psrPhone: string;
      psrStatus: string;
      assignedArea: string;
      subRoute: string;
      outletId: number | null;
      outletName: string;
      outletAddress: string;
      outletPhone: string;
    }> = [];

    const matchedOutletIds = new Set<number>();

    psrs.forEach((p: any) => {
      const psrSubRoute = (p.sub_route || '').trim();
      const { supplierId, supplierName } = resolveSupplier(p);

      const matchingOutlets = outlets.filter((o: any) => {
        const assignedId = o.assigned_psr_id ?? o.assignedPsrId;
        const outletSubRoute = String(o.sub_route || o.subRoute || '').trim();
        if (assignedId != null && Number(assignedId) === Number(p.id)) return true;
        if (
          psrSubRoute &&
          psrSubRoute.toLowerCase() !== 'unassigned' &&
          outletSubRoute &&
          outletSubRoute.toLowerCase() === psrSubRoute.toLowerCase()
        ) {
          return true;
        }
        return false;
      });

      if (matchingOutlets.length > 0) {
        matchingOutlets.forEach((o: any) => {
          const oid = o.outlet_id ?? o.id ?? null;
          if (oid != null) matchedOutletIds.add(Number(oid));
          rows.push({
            key: `psr-${p.id}-outlet-${oid}`,
            supplierId,
            supplierName,
            psrId: p.id,
            psrCode: p.psr_code || `PSR-${p.id}`,
            psrName: p.name || 'Unnamed PSR',
            psrPhone: p.phone || '',
            psrStatus: (p.status || 'ACTIVE').toUpperCase(),
            assignedArea: p.assigned_area || officer?.assigned_area || officer?.assignedArea || '—',
            subRoute: String(o.sub_route || o.subRoute || psrSubRoute || 'Unassigned'),
            outletId: oid,
            outletName: o.outlet_name || o.name || `Outlet #${oid}`,
            outletAddress: o.location_address || o.address || o.location || '—',
            outletPhone: o.contact_phone || o.phone || '—',
          });
        });
      } else {
        rows.push({
          key: `psr-${p.id}-no-outlet`,
          supplierId,
          supplierName,
          psrId: p.id,
          psrCode: p.psr_code || `PSR-${p.id}`,
          psrName: p.name || 'Unnamed PSR',
          psrPhone: p.phone || '',
          psrStatus: (p.status || 'ACTIVE').toUpperCase(),
          assignedArea: p.assigned_area || officer?.assigned_area || officer?.assignedArea || '—',
          subRoute: psrSubRoute || 'Unassigned',
          outletId: null,
          outletName: 'No outlets mapped yet',
          outletAddress: '—',
          outletPhone: '—',
        });
      }
    });

    outlets.forEach((o: any) => {
      const oid = o.outlet_id ?? o.id ?? null;
      if (oid != null && matchedOutletIds.has(Number(oid))) return;
      const { supplierId, supplierName } = resolveSupplier();
      rows.push({
        key: `unassigned-outlet-${oid}`,
        supplierId,
        supplierName,
        psrId: null,
        psrCode: 'UNASSIGNED',
        psrName: 'Unassigned',
        psrPhone: '',
        psrStatus: 'VACANT',
        assignedArea: o.area || o.assigned_area || officer?.assigned_area || officer?.assignedArea || '—',
        subRoute: String(o.sub_route || o.subRoute || 'Unassigned'),
        outletId: oid,
        outletName: o.outlet_name || o.name || `Outlet #${oid}`,
        outletAddress: o.location_address || o.address || o.location || '—',
        outletPhone: o.contact_phone || o.phone || '—',
      });
    });

    return rows;
  }, [psrs, outlets, officer, supplier, suppliers]);

  const supplierFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    chainRows.forEach((r) => {
      if (r.supplierId != null) {
        map.set(String(r.supplierId), `#${r.supplierId} • ${r.supplierName}`);
      } else if (r.supplierName) {
        map.set(r.supplierName, r.supplierName);
      }
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [chainRows]);

  const filteredRows = useMemo(() => {
    const psrFilter = appliedPsrIdFilter.trim().toLowerCase();
    const q = routeTableSearch.trim().toLowerCase();
    return chainRows.filter((row) => {
      if (selectedSupplierFilter !== 'ALL') {
        const rowSupKey = row.supplierId != null ? String(row.supplierId) : row.supplierName;
        if (rowSupKey !== selectedSupplierFilter) return false;
      }
      if (psrFilter) {
        const idStr = row.psrId != null ? String(row.psrId) : '';
        const codeStr = row.psrCode.toLowerCase();
        if (!idStr.includes(psrFilter) && !codeStr.includes(psrFilter)) return false;
      }
      if (selectedSubRouteFilter !== 'ALL') {
        if (row.subRoute.toLowerCase() !== selectedSubRouteFilter.toLowerCase()) return false;
      }
      if (q) {
        const hay = `${row.supplierId ?? ''} ${row.supplierName} ${row.psrId ?? ''} ${row.psrCode} ${row.psrName} ${row.assignedArea} ${row.subRoute} ${row.outletId ?? ''} ${row.outletName} ${row.outletAddress}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [chainRows, selectedSupplierFilter, appliedPsrIdFilter, selectedSubRouteFilter, routeTableSearch]);

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header Card */}
      <div className="rounded-2xl bg-white border border-slate-300 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#1B4332] text-[10px] font-extrabold uppercase tracking-wider">
                <GitBranch className="w-3 h-3" />
                Full Distribution Cycle
              </span>
              {officer && (
                <span className="text-[11px] font-mono text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                  SO: {officer.officer_code || `#${officer.id}`} • {officer.name}
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Store className="w-4 h-4 text-[#1B4332]" />
              Chain of SO — Supplier, PSR, Allocated Sub-Routes &amp; Outlets
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              End-to-end tracking from allocated Supplier through Pre-Sales Representatives (PSRs) and Sub-Routes down to Retail Outlets.
            </p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-[#1B4332] self-start lg:self-auto">
            {filteredRows.length} {filteredRows.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {/* Filter Controls */}
        <div className="p-4 border-b border-slate-200 bg-white grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Supplier
            </label>
            <select
              value={selectedSupplierFilter}
              onChange={(e) => setSelectedSupplierFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-[#1B4332]"
            >
              <option value="ALL">All Suppliers ({supplierFilterOptions.length})</option>
              {supplierFilterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Filter by PSR ID / Code
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={psrIdInput}
                onChange={(e) => setPsrIdInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setAppliedPsrIdFilter(psrIdInput);
                }}
                placeholder="e.g. 14 or PSR-3001"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-[#1B4332]"
              />
              <button
                type="button"
                onClick={() => setAppliedPsrIdFilter(psrIdInput)}
                className="px-3 py-2 rounded-lg text-xs font-bold bg-[#1B4332] text-white hover:bg-[#143326] transition shrink-0 cursor-pointer"
              >
                Apply
              </button>
              {appliedPsrIdFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setPsrIdInput('');
                    setAppliedPsrIdFilter('');
                  }}
                  className="px-2.5 py-2 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300 hover:bg-slate-200 transition shrink-0 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Sub-Route
            </label>
            <select
              value={selectedSubRouteFilter}
              onChange={(e) => setSelectedSubRouteFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-[#1B4332]"
            >
              <option value="ALL">All Sub-Routes ({uniqueSubRoutes.length})</option>
              {uniqueSubRoutes.map((sr) => (
                <option key={sr} value={sr}>
                  {sr}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Keyword Search
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={routeTableSearch}
                onChange={(e) => setRouteTableSearch(e.target.value)}
                placeholder="Search supplier, PSR, outlet..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-[#1B4332]"
              />
            </div>
          </div>
        </div>

        {/* Plain Bordered Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr style={{ backgroundColor: '#1B4332', color: '#FFFFFF' }}>
                <th className="px-3.5 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Supplier</th>
                <th className="px-3.5 py-2.5 font-bold border border-slate-300 whitespace-nowrap">PSR ID &amp; Code</th>
                <th className="px-3.5 py-2.5 font-bold border border-slate-300 whitespace-nowrap">PSR Name</th>
                <th className="px-3.5 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Assigned Area</th>
                <th className="px-3.5 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Allocated Sub-Route</th>
                <th className="px-3.5 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Outlet ID &amp; Name</th>
                <th className="px-3.5 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Address &amp; Contact</th>
                <th className="px-3.5 py-2.5 font-bold border border-slate-300 whitespace-nowrap text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500 border border-slate-300">
                    No Chain of SO records match the active filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.key} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-3.5 py-2.5 border border-slate-300 text-slate-900">
                      <div className="font-semibold">{row.supplierName}</div>
                      {row.supplierId != null && (
                        <div className="text-[10px] font-mono text-slate-500">Supplier #{row.supplierId}</div>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 border border-slate-300 font-mono text-[11px] text-slate-800 whitespace-nowrap">
                      {row.psrId != null ? `#${row.psrId} • ${row.psrCode}` : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 border border-slate-300 font-semibold text-slate-900">
                      <div>{row.psrName}</div>
                      {row.psrPhone && <div className="text-[10px] font-normal text-slate-500">{row.psrPhone}</div>}
                    </td>
                    <td className="px-3.5 py-2.5 border border-slate-300 text-slate-700">
                      {row.assignedArea}
                    </td>
                    <td className="px-3.5 py-2.5 border border-slate-300 font-semibold text-[#1B4332]">
                      {row.subRoute}
                    </td>
                    <td className="px-3.5 py-2.5 border border-slate-300 text-slate-900">
                      {row.outletId != null ? (
                        <div>
                          <span className="font-mono text-[11px] text-slate-500 mr-1.5">#{row.outletId}</span>
                          <span className="font-semibold">{row.outletName}</span>
                        </div>
                      ) : (
                        <span className="italic text-slate-400">{row.outletName}</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 border border-slate-300 text-slate-600 text-[11px]">
                      <div>{row.outletAddress}</div>
                      {row.outletPhone !== '—' && <div className="text-slate-500">{row.outletPhone}</div>}
                    </td>
                    <td className="px-3.5 py-2.5 border border-slate-300 text-center whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          row.psrStatus === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : row.psrStatus === 'VACANT'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {row.psrStatus}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
