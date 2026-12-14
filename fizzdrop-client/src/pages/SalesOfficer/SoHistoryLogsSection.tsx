import React, { useMemo, useState } from 'react';
import { History, Search, Calendar, RotateCcw } from 'lucide-react';
import { formatOunces } from '../../utils/formatOunces';

interface SoHistoryLogsSectionProps {
  officer: any;
  supplier: any;
  suppliers: any[];
  psrs: any[];
  outlets: any[];
  products: any[];
  psrOrders: any[];
}

export const SoHistoryLogsSection: React.FC<SoHistoryLogsSectionProps> = ({
  officer,
  supplier,
  suppliers = [],
  psrs = [],
  outlets = [],
  products = [],
  psrOrders = [],
}) => {
  const [psrIdInput, setPsrIdInput] = useState<string>('');
  const [appliedPsrId, setAppliedPsrId] = useState<string>('');
  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH'>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedSupplier, setSelectedSupplier] = useState<string>('ALL');
  const [selectedSubRoute, setSelectedSubRoute] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const supplierMap = useMemo(() => {
    const map = new Map<number, string>();
    suppliers.forEach((s: any) => {
      if (s?.id != null) {
        map.set(Number(s.id), s.business_name || s.name || `Supplier #${s.id}`);
      }
    });
    if (supplier?.id != null && !map.has(Number(supplier.id))) {
      map.set(Number(supplier.id), supplier.business_name || supplier.name || `Supplier #${supplier.id}`);
    }
    return map;
  }, [suppliers, supplier]);

  const psrMap = useMemo(() => {
    const map = new Map<number, any>();
    psrs.forEach((p: any) => {
      if (p?.id != null) map.set(Number(p.id), p);
    });
    return map;
  }, [psrs]);

  const outletMap = useMemo(() => {
    const map = new Map<number, any>();
    outlets.forEach((o: any) => {
      const oid = o.outlet_id ?? o.id;
      if (oid != null) map.set(Number(oid), o);
    });
    return map;
  }, [outlets]);

  const productMap = useMemo(() => {
    const map = new Map<number, any>();
    products.forEach((p: any) => {
      const pid = p.product_id ?? p.id;
      if (pid != null) map.set(Number(pid), p);
    });
    return map;
  }, [products]);

  const historyRows = useMemo(() => {
    return psrOrders.map((ord: any, idx: number) => {
      const psrId = ord.psr_id != null ? Number(ord.psr_id) : null;
      const psrObj = psrId != null ? psrMap.get(psrId) : psrs.find((p: any) => p.name === ord.psr_name);

      const outletId = ord.outlet_id != null ? Number(ord.outlet_id) : null;
      const outletObj = outletId != null ? outletMap.get(outletId) : undefined;

      const productId = ord.product_id != null ? Number(ord.product_id) : null;
      const prodObj = productId != null ? productMap.get(productId) : undefined;

      const supIdRaw = ord.supplier_id ?? psrObj?.supplier_id ?? supplier?.id ?? officer?.supplier_id;
      const supplierId = supIdRaw != null ? Number(supIdRaw) : null;
      const supplierName =
        ord.supplier_name ||
        psrObj?.supplier_name ||
        (supplierId != null ? supplierMap.get(supplierId) : undefined) ||
        supplier?.business_name ||
        officer?.supplier_name ||
        'Assigned Supplier';

      const quantity = Number(ord.quantity ?? ord.cases ?? 0);
      const totalWorth = Number(ord.total_amount ?? ord.total_price ?? 0);
      const unitRate =
        Number(ord.unit_price ?? ord.rate ?? 0) ||
        (quantity > 0 && totalWorth > 0 ? totalWorth / quantity : Number(prodObj?.outlet_price ?? 0));
      const computedWorth = totalWorth > 0 ? totalWorth : unitRate * quantity;

      const sizeVolume = ord.size_volume || prodObj?.size_volume || '';
      const productName =
        ord.product_name ||
        (prodObj ? `${prodObj.brand || ''} ${prodObj.flavor_variant || ''}`.trim() : '') ||
        `Product #${productId ?? '—'}`;

      const subRoute =
        ord.sub_route ||
        outletObj?.sub_route ||
        psrObj?.sub_route ||
        'Unassigned';

      const rawDate = ord.created_at || ord.order_date || ord.updated_at || '';
      const dateObj = rawDate ? new Date(rawDate) : null;
      const validDate = dateObj && !isNaN(dateObj.getTime()) ? dateObj : null;

      return {
        key: `${ord.id ?? idx}-${ord.order_code ?? ''}-${productId ?? ''}`,
        orderCode: ord.order_code || `ORD-${ord.id ?? idx + 1}`,
        rawDate,
        dateObj: validDate,
        dateDisplay: validDate ? validDate.toLocaleDateString('en-GB') : '—',
        productId,
        productName,
        sku: ord.sku || prodObj?.sku || '',
        sizeVolume,
        quantity,
        ozDisplay: formatOunces(sizeVolume, quantity) || '—',
        unitRate,
        totalWorth: computedWorth,
        outletId,
        outletName: ord.outlet_name || outletObj?.outlet_name || outletObj?.name || 'Retail Outlet',
        subRoute: String(subRoute),
        psrId: psrId ?? psrObj?.id ?? null,
        psrCode: ord.psr_code || psrObj?.psr_code || (psrId != null ? `PSR-${psrId}` : '—'),
        psrName: ord.psr_name || psrObj?.name || 'Field PSR',
        supplierId,
        supplierName,
        status: String(ord.status || 'SUBMITTED_TO_SO').toUpperCase(),
      };
    });
  }, [psrOrders, psrMap, psrs, outletMap, productMap, supplierMap, supplier, officer]);

  const supplierOptions = useMemo(() => {
    const map = new Map<string, string>();
    historyRows.forEach((r) => {
      if (r.supplierId != null) {
        map.set(String(r.supplierId), `#${r.supplierId} • ${r.supplierName}`);
      } else {
        map.set(r.supplierName, r.supplierName);
      }
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [historyRows]);

  const subRouteOptions = useMemo(() => {
    const set = new Set<string>();
    historyRows.forEach((r) => {
      if (r.subRoute && r.subRoute !== 'Unassigned') set.add(r.subRoute);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [historyRows]);

  const statusOptions = useMemo(() => {
    const set = new Set<string>();
    historyRows.forEach((r) => {
      if (r.status) set.add(r.status);
    });
    return Array.from(set).sort();
  }, [historyRows]);

  const filteredRows = useMemo(() => {
    const psrFilter = appliedPsrId.trim().toLowerCase();
    const q = searchQuery.trim().toLowerCase();

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - 7);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const customStart = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const customEnd = endDate ? new Date(`${endDate}T23:59:59`) : null;

    return historyRows.filter((row) => {
      if (psrFilter) {
        const idStr = row.psrId != null ? String(row.psrId) : '';
        const codeStr = row.psrCode.toLowerCase();
        if (!idStr.includes(psrFilter) && !codeStr.includes(psrFilter)) return false;
      }

      if (selectedSupplier !== 'ALL') {
        const key = row.supplierId != null ? String(row.supplierId) : row.supplierName;
        if (key !== selectedSupplier) return false;
      }

      if (selectedSubRoute !== 'ALL') {
        if (row.subRoute.toLowerCase() !== selectedSubRoute.toLowerCase()) return false;
      }

      if (selectedStatus !== 'ALL') {
        if (row.status !== selectedStatus) return false;
      }

      if (datePreset !== 'ALL') {
        if (!row.dateObj) return false;
        if (datePreset === 'TODAY' && row.dateObj < startOfToday) return false;
        if (
          datePreset === 'YESTERDAY' &&
          (row.dateObj < startOfYesterday || row.dateObj >= startOfToday)
        ) {
          return false;
        }
        if (datePreset === 'WEEK' && row.dateObj < startOfWeek) return false;
        if (datePreset === 'MONTH' && row.dateObj < startOfMonth) return false;
      }

      if (customStart && (!row.dateObj || row.dateObj < customStart)) return false;
      if (customEnd && (!row.dateObj || row.dateObj > customEnd)) return false;

      if (q) {
        const hay = `${row.orderCode} ${row.productId ?? ''} ${row.productName} ${row.sku} ${row.sizeVolume} ${row.outletId ?? ''} ${row.outletName} ${row.subRoute} ${row.psrId ?? ''} ${row.psrCode} ${row.psrName} ${row.supplierId ?? ''} ${row.supplierName} ${row.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    historyRows,
    appliedPsrId,
    selectedSupplier,
    selectedSubRoute,
    selectedStatus,
    datePreset,
    startDate,
    endDate,
    searchQuery,
  ]);

  const totalCases = useMemo(
    () => filteredRows.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0),
    [filteredRows]
  );

  const totalWorth = useMemo(
    () => filteredRows.reduce((sum, r) => sum + (Number(r.totalWorth) || 0), 0),
    [filteredRows]
  );

  const hasActiveFilters =
    appliedPsrId !== '' ||
    datePreset !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    selectedSupplier !== 'ALL' ||
    selectedSubRoute !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    searchQuery !== '';

  const resetAllFilters = () => {
    setPsrIdInput('');
    setAppliedPsrId('');
    setDatePreset('ALL');
    setStartDate('');
    setEndDate('');
    setSelectedSupplier('ALL');
    setSelectedSubRoute('ALL');
    setSelectedStatus('ALL');
    setSearchQuery('');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="rounded-2xl bg-white border border-slate-300 shadow-xs overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#1B4332] text-[10px] font-extrabold uppercase tracking-wider">
                <History className="w-3 h-3" />
                Purchase &amp; Order Audit
              </span>
              {officer && (
                <span className="text-[11px] font-mono text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                  SO: {officer.officer_code || `#${officer.id}`} • {officer.name}
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              History Logs — Outlet Product Purchases
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Detailed log of every product purchased by outlets, unit rate, quantity, PSR, sub-route, and supplying distributor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-[#1B4332]">
              {filteredRows.length} records • {totalCases.toLocaleString()} cases • ৳{totalWorth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-700 hover:bg-slate-200 transition cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Date Preset Bar & Custom Date Range */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/40 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'TODAY', 'YESTERDAY', 'WEEK', 'MONTH'] as const).map((preset) => {
              const labels: Record<typeof preset, string> = {
                ALL: 'View All',
                TODAY: 'Today',
                YESTERDAY: 'Yesterday',
                WEEK: 'Last 7 Days',
                MONTH: 'This Month',
              };
              const isActive = datePreset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDatePreset(preset)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    isActive
                      ? 'bg-[#1B4332] text-white border-[#1B4332]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {labels[preset]}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Start Date"
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-[#1B4332]"
              />
            </div>
            <span className="text-xs text-slate-500 font-semibold">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End Date"
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-[#1B4332]"
            />
          </div>
        </div>

        {/* Multi-Filter Controls */}
        <div className="p-4 border-b border-slate-200 bg-white grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Filter by PSR ID / Code
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={psrIdInput}
                onChange={(e) => setPsrIdInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setAppliedPsrId(psrIdInput);
                }}
                placeholder="e.g. 14 or PSR-3001"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-[#1B4332]"
              />
              <button
                type="button"
                onClick={() => setAppliedPsrId(psrIdInput)}
                className="px-3 py-2 rounded-lg text-xs font-bold bg-[#1B4332] text-white hover:bg-[#143326] transition shrink-0 cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Supplier
            </label>
            <select
              value={selectedSupplier}
              onChange={(e) => setSelectedSupplier(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-[#1B4332]"
            >
              <option value="ALL">All Suppliers ({supplierOptions.length})</option>
              {supplierOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Sub-Route
            </label>
            <select
              value={selectedSubRoute}
              onChange={(e) => setSelectedSubRoute(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-[#1B4332]"
            >
              <option value="ALL">All Sub-Routes ({subRouteOptions.length})</option>
              {subRouteOptions.map((sr) => (
                <option key={sr} value={sr}>
                  {sr}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-[#1B4332]"
            >
              <option value="ALL">All Statuses</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Keyword Search
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Product, outlet, order code..."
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
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Date &amp; Order</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Product &amp; Size</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap text-right">Quantity</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap text-right">Quantity Oz</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap text-right">Rate (Unit)</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap text-right">Total Worth</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Outlet</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Sub-Route</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap">PSR</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Supplier</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-slate-500 border border-slate-300">
                    No history log records match the active filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.key} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-3 py-2.5 border border-slate-300 whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{row.dateDisplay}</div>
                      <div className="text-[10px] font-mono text-slate-500">{row.orderCode}</div>
                    </td>
                    <td className="px-3 py-2.5 border border-slate-300 text-slate-900">
                      <div className="font-semibold">
                        {row.productId != null && (
                          <span className="font-mono text-[11px] text-slate-500 mr-1">#{row.productId}</span>
                        )}
                        {row.productName}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {row.sizeVolume ? `${row.sizeVolume}` : ''}
                        {row.sizeVolume && row.sku ? ' • ' : ''}
                        {row.sku ? <span className="font-mono">{row.sku}</span> : ''}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 border border-slate-300 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {row.quantity.toLocaleString()} cases
                    </td>
                    <td className="px-3 py-2.5 border border-slate-300 text-right font-mono text-slate-700 whitespace-nowrap">
                      {row.ozDisplay}
                    </td>
                    <td className="px-3 py-2.5 border border-slate-300 text-right font-mono text-slate-800 whitespace-nowrap">
                      ৳{row.unitRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-2.5 border border-slate-300 text-right font-mono font-bold text-[#1B4332] whitespace-nowrap">
                      ৳{row.totalWorth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-2.5 border border-slate-300 text-slate-900">
                      <div className="font-semibold">{row.outletName}</div>
                      {row.outletId != null && (
                        <div className="text-[10px] font-mono text-slate-500">Outlet #{row.outletId}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 border border-slate-300 font-semibold text-[#1B4332]">
                      {row.subRoute}
                    </td>
                    <td className="px-3 py-2.5 border border-slate-300 text-slate-900">
                      <div className="font-semibold">{row.psrName}</div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {row.psrId != null ? `#${row.psrId} • ${row.psrCode}` : row.psrCode}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 border border-slate-300 text-slate-900">
                      <div className="font-semibold">{row.supplierName}</div>
                      {row.supplierId != null && (
                        <div className="text-[10px] font-mono text-slate-500">Supplier #{row.supplierId}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 border border-slate-300 text-center whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-[#1B4332] uppercase">
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="bg-emerald-50/70 font-bold text-slate-900">
                  <td colSpan={2} className="px-3 py-2.5 border border-slate-300 text-[11px] uppercase tracking-wider">
                    Total ({filteredRows.length} {filteredRows.length === 1 ? 'record' : 'records'})
                  </td>
                  <td className="px-3 py-2.5 border border-slate-300 text-right font-mono whitespace-nowrap">
                    {totalCases.toLocaleString()} cases
                  </td>
                  <td className="px-3 py-2.5 border border-slate-300 text-right text-slate-400">—</td>
                  <td className="px-3 py-2.5 border border-slate-300 text-right text-slate-400">—</td>
                  <td className="px-3 py-2.5 border border-slate-300 text-right font-mono text-[#1B4332] whitespace-nowrap">
                    ৳{totalWorth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td colSpan={5} className="px-3 py-2.5 border border-slate-300" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
