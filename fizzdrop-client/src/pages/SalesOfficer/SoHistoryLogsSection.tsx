import React, { useMemo, useState } from 'react';
import { History, Search, Calendar, RotateCcw, ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react';
import { formatTotalOunces, calculateTotalOunces } from '../../utils/formatOunces';

interface SoHistoryLogsSectionProps {
  officer: any;
  supplier: any;
  suppliers: any[];
  psrs: any[];
  outlets: any[];
  products: any[];
  psrOrders: any[];
  requisitions?: any[];
  distributions?: any[];
}

export const SoHistoryLogsSection: React.FC<SoHistoryLogsSectionProps> = ({
  officer,
  supplier,
  suppliers = [],
  psrs = [],
  outlets = [],
  products = [],
  psrOrders = [],
  requisitions = [],
  distributions = [],
}) => {
  const [psrIdInput, setPsrIdInput] = useState<string>('');
  const [appliedPsrId, setAppliedPsrId] = useState<string>('');
  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [openCalendar, setOpenCalendar] = useState<'start' | 'end' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedSupplier, setSelectedSupplier] = useState<string>('ALL');
  const [selectedSubRoute, setSelectedSubRoute] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedOrderKeys, setExpandedOrderKeys] = useState<Record<string, boolean>>({});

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
    const buildRow = (ord: any, idx: number, sourcePrefix: string) => {
      const outletId = ord.outlet_id != null ? Number(ord.outlet_id) : (ord.OUTLET_ID != null ? Number(ord.OUTLET_ID) : null);
      const outletObj = outletId != null ? outletMap.get(outletId) : undefined;

      const subRouteRaw =
        ord.sub_route ||
        ord.SUB_ROUTE ||
        outletObj?.sub_route ||
        '';

      const explicitPsrId = ord.psr_id ?? ord.PSR_ID ?? outletObj?.assigned_psr_id ?? null;
      const psrIdNum = explicitPsrId != null ? Number(explicitPsrId) : null;
      const psrObj =
        (psrIdNum != null ? psrMap.get(psrIdNum) : undefined) ||
        (ord.psr_name ? psrs.find((p: any) => p.name === ord.psr_name) : undefined) ||
        (subRouteRaw
          ? psrs.find(
              (p: any) =>
                p.sub_route &&
                String(p.sub_route).trim().toLowerCase() === String(subRouteRaw).trim().toLowerCase()
            )
          : undefined);

      const productId = ord.product_id != null ? Number(ord.product_id) : (ord.PRODUCT_ID != null ? Number(ord.PRODUCT_ID) : null);
      const prodObj = productId != null ? productMap.get(productId) : undefined;

      const supIdRaw =
        ord.supplier_id ??
        ord.SUPPLIER_ID ??
        psrObj?.supplier_id ??
        supplier?.id ??
        officer?.supplier_id;
      const supplierId = supIdRaw != null ? Number(supIdRaw) : null;
      const supplierName =
        ord.supplier_name ||
        ord.SUPPLIER_NAME ||
        psrObj?.supplier_name ||
        (supplierId != null ? supplierMap.get(supplierId) : undefined) ||
        supplier?.business_name ||
        officer?.supplier_name ||
        'Assigned Supplier';

      const quantity = Number(ord.quantity ?? ord.QUANTITY ?? ord.cases ?? 0);
      const totalWorth = Number(ord.total_amount ?? ord.TOTAL_AMOUNT ?? ord.total_price ?? ord.total_revenue ?? ord.TOTAL_REVENUE ?? 0);
      const unitRate =
        Number(ord.unit_price ?? ord.UNIT_PRICE ?? ord.sale_price ?? ord.SALE_PRICE ?? ord.rate ?? 0) ||
        (quantity > 0 && totalWorth > 0 ? totalWorth / quantity : Number(prodObj?.outlet_price ?? 0));
      const computedWorth = totalWorth > 0 ? totalWorth : unitRate * quantity;

      const sizeVolume = ord.size_volume || ord.SIZE_VOLUME || prodObj?.size_volume || '';
      const productName =
        ord.product_name ||
        ord.PRODUCT_NAME ||
        (prodObj ? `${prodObj.brand || ''} ${prodObj.flavor_variant || ''}`.trim() : '') ||
        `Product #${productId ?? '—'}`;

      const subRoute = subRouteRaw || psrObj?.sub_route || 'Unassigned';

      const rawDate =
        ord.created_at ||
        ord.CREATED_AT ||
        ord.created_date ||
        ord.CREATED_DATE ||
        ord.distribution_date ||
        ord.DISTRIBUTION_DATE ||
        ord.updated_date ||
        ord.UPDATED_DATE ||
        ord.order_date ||
        '';
      const dateObj = rawDate ? new Date(rawDate) : null;
      const validDate = dateObj && !isNaN(dateObj.getTime()) ? dateObj : null;

      const resolvedPsrId = psrIdNum ?? psrObj?.id ?? null;

      return {
        key: `${sourcePrefix}-${ord.id ?? ord.ID ?? idx}-${ord.order_code ?? ord.requisition_code ?? ''}-${productId ?? ''}`,
        orderCode: String(ord.order_code || ord.requisition_code || ord.REQUISITION_CODE || `${sourcePrefix.toUpperCase()}-${ord.id ?? ord.ID ?? idx + 1}`),
        rawDate,
        dateObj: validDate,
        dateDisplay: validDate ? validDate.toLocaleDateString('en-GB') : '—',
        productId,
        productName,
        sku: ord.sku || ord.SKU || prodObj?.sku || '',
        sizeVolume,
        quantity,
        ozDisplay: formatTotalOunces(quantity, sizeVolume) || '—',
        unitRate,
        totalWorth: computedWorth,
        outletId,
        outletName: ord.outlet_name || ord.OUTLET_NAME || outletObj?.outlet_name || outletObj?.name || 'Retail Outlet',
        subRoute: String(subRoute),
        psrId: resolvedPsrId,
        psrCode: ord.psr_code || psrObj?.psr_code || (resolvedPsrId != null ? `PSR-${resolvedPsrId}` : '—'),
        psrName: ord.psr_name || psrObj?.name || outletObj?.assigned_psr_name || 'Unassigned PSR',
        supplierId,
        supplierName,
        status: String(ord.status ?? ord.STATUS ?? 'SUBMITTED_TO_SO').toUpperCase(),
      };
    };

    const combined: ReturnType<typeof buildRow>[] = [];
    const seenKeys = new Set<string>();
    const seenCodes = new Set<string>();

    // 1. PSR Orders
    psrOrders.forEach((ord: any, idx: number) => {
      const row = buildRow(ord, idx, 'psr');
      const dedupe = `${row.orderCode}-${row.productId ?? ''}-${row.outletId ?? ''}`;
      if (!seenKeys.has(dedupe)) {
        seenKeys.add(dedupe);
        seenCodes.add(row.orderCode);
        combined.push(row);
      }
    });

    // 2. Outlet Requisitions (OUT-REQ-*, OUT-OFFER-*, etc.)
    (requisitions || []).forEach((r: any, idx: number) => {
      const code = String(r.requisition_code ?? r.REQUISITION_CODE ?? '');
      const oid = Number(r.outlet_id ?? r.OUTLET_ID ?? 0);
      const isOutletOrder = oid > 0 && (!code.startsWith('SO-REQ-') || code.startsWith('OUT-'));
      if (!isOutletOrder) return;
      const status = String(r.status ?? r.STATUS ?? 'PENDING').toUpperCase();
      if (status.includes('CANCELLED')) return;

      const row = buildRow(r, idx, 'req');
      const dedupe = `${row.orderCode}-${row.productId ?? ''}-${row.outletId ?? ''}`;
      if (!seenKeys.has(dedupe)) {
        seenKeys.add(dedupe);
        seenCodes.add(row.orderCode);
        combined.push(row);
      }
    });

    // 3. Outlet Distributions (DIST-*)
    (distributions || []).forEach((d: any, idx: number) => {
      const notes = String(d.notes ?? d.NOTES ?? '');
      if (notes && Array.from(seenCodes).some((c) => c && notes.includes(c))) return;
      const row = buildRow(
        {
          ...d,
          order_code: `DIST-${d.id ?? d.ID ?? idx + 1}`,
          status: 'DELIVERED',
        },
        idx,
        'dist'
      );
      const dedupe = `${row.orderCode}-${row.productId ?? ''}-${row.outletId ?? ''}`;
      if (!seenKeys.has(dedupe)) {
        seenKeys.add(dedupe);
        combined.push(row);
      }
    });

    combined.sort((a, b) => (b.rawDate || '').localeCompare(a.rawDate || ''));
    return combined;
  }, [psrOrders, requisitions, distributions, psrMap, psrs, outletMap, productMap, supplierMap, supplier, officer]);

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

  const groupedHistory = useMemo(() => {
    const map = new Map<
      string,
      {
        groupKey: string;
        orderCode: string;
        dateDisplay: string;
        outletId: number | null;
        outletName: string;
        subRoute: string;
        psrId: number | null;
        psrCode: string;
        psrName: string;
        supplierId: number | null;
        supplierName: string;
        status: string;
        totalCases: number;
        totalOz: number;
        totalWorth: number;
        items: typeof filteredRows;
      }
    >();
    filteredRows.forEach((r) => {
      const m = String(r.orderCode || '').match(/^(OUT-REQ-[^-]+)-\d+$/i);
      const baseCode = m ? m[1] : String(r.orderCode || '');
      const gKey = `${baseCode}__${r.outletId ?? r.outletName}`;
      let grp = map.get(gKey);
      if (!grp) {
        grp = {
          groupKey: gKey,
          orderCode: baseCode,
          dateDisplay: r.dateDisplay,
          outletId: r.outletId,
          outletName: r.outletName,
          subRoute: r.subRoute,
          psrId: r.psrId,
          psrCode: r.psrCode,
          psrName: r.psrName,
          supplierId: r.supplierId,
          supplierName: r.supplierName,
          status: r.status,
          totalCases: 0,
          totalOz: 0,
          totalWorth: 0,
          items: [],
        };
        map.set(gKey, grp);
      }
      grp.items.push(r);
      grp.totalCases += Number(r.quantity || 0);
      grp.totalOz += calculateTotalOunces(r.quantity, r.sizeVolume);
      grp.totalWorth += Number(r.totalWorth || 0);
    });
    return Array.from(map.values());
  }, [filteredRows]);

  const totalOz = useMemo(
    () => filteredRows.reduce((sum, r) => sum + calculateTotalOunces(r.quantity, r.sizeVolume), 0),
    [filteredRows]
  );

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

          <div className="relative flex items-center gap-2 flex-wrap justify-end">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#1B4332]" /> Dates:
            </span>

            <button
              type="button"
              onClick={() => {
                if (startDate) {
                  const [y, m] = startDate.split('-').map(Number);
                  if (y && m) setCalendarMonth(new Date(y, m - 1, 1));
                }
                setOpenCalendar(openCalendar === 'start' ? null : 'start');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                openCalendar === 'start'
                  ? 'bg-emerald-50 border-[#1B4332] text-zinc-900 font-bold'
                  : 'bg-white border-slate-300 text-zinc-800 hover:bg-emerald-50/50'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#1B4332]" />
              <span>
                {startDate
                  ? new Date(startDate + 'T00:00:00').toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Select Start Date'}
              </span>
            </button>

            <span className="text-slate-400 text-xs font-semibold">to</span>

            <button
              type="button"
              onClick={() => {
                if (endDate) {
                  const [y, m] = endDate.split('-').map(Number);
                  if (y && m) setCalendarMonth(new Date(y, m - 1, 1));
                }
                setOpenCalendar(openCalendar === 'end' ? null : 'end');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                openCalendar === 'end'
                  ? 'bg-emerald-50 border-[#1B4332] text-zinc-900 font-bold'
                  : 'bg-white border-slate-300 text-zinc-800 hover:bg-emerald-50/50'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#1B4332]" />
              <span>
                {endDate
                  ? new Date(endDate + 'T00:00:00').toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Select End Date'}
              </span>
            </button>

            {openCalendar && (
              <div className="absolute right-0 top-full mt-2 z-50 w-72 bg-white rounded-2xl border border-emerald-200 shadow-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))
                    }
                    className="p-1 rounded-lg bg-slate-50 border border-slate-200 text-zinc-800 hover:bg-emerald-50 cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <div className="text-xs font-black text-zinc-900">
                      {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </div>
                    <div className="text-[10px] font-semibold text-[#1B4332]">
                      {openCalendar === 'start' ? 'Pick Start Date' : 'Pick End Date'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))
                    }
                    className="p-1 rounded-lg bg-slate-50 border border-slate-200 text-zinc-800 hover:bg-emerald-50 cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500 mb-1">
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                    <div key={d} className="py-1">
                      {d}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {(() => {
                    const year = calendarMonth.getFullYear();
                    const month = calendarMonth.getMonth();
                    const firstDay = new Date(year, month, 1).getDay();
                    const daysInMonth = new Date(year, month + 1, 0).getDate();
                    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
                    const cells: React.ReactNode[] = [];
                    for (let i = 0; i < firstDay; i++) {
                      cells.push(<div key={`empty-${i}`} />);
                    }
                    for (let day = 1; day <= daysInMonth; day++) {
                      const iso = `${year}-${pad(month + 1)}-${pad(day)}`;
                      const isStart = startDate === iso;
                      const isEnd = endDate === iso;
                      const inRange = Boolean(startDate && endDate && iso > startDate && iso < endDate);
                      cells.push(
                        <button
                          key={iso}
                          type="button"
                          onClick={() => {
                            if (openCalendar === 'start') {
                              setStartDate(iso);
                              if (endDate && iso > endDate) setEndDate(iso);
                            } else {
                              setEndDate(iso);
                              if (startDate && iso < startDate) setStartDate(iso);
                            }
                            setDatePreset('CUSTOM');
                            setOpenCalendar(null);
                          }}
                          className={`py-1.5 rounded-lg font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                            isStart || isEnd
                              ? 'bg-[#1B4332] text-white'
                              : inRange
                              ? 'bg-emerald-100 text-emerald-950'
                              : 'bg-slate-50 text-zinc-800 hover:bg-emerald-50'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    }
                    return cells;
                  })()}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
                      const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
                      if (openCalendar === 'start') setStartDate(todayIso);
                      else setEndDate(todayIso);
                      setDatePreset('CUSTOM');
                      setOpenCalendar(null);
                    }}
                    className="text-[11px] font-bold text-[#1B4332] hover:underline cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenCalendar(null)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-zinc-900 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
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
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Outlet</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Order Quantity</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap text-right">Quantity Oz</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap text-right">Rate (Unit)</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap text-right">Total Worth</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Sub-Route</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap">PSR</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap">Supplier</th>
                <th className="px-3 py-2.5 font-bold border border-slate-300 whitespace-nowrap text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {groupedHistory.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-500 border border-slate-300">
                    No history log records match the active filters.
                  </td>
                </tr>
              ) : (
                groupedHistory.map((grp) => {
                  const isBulk = grp.items.length > 1;
                  const isExpanded = !!expandedOrderKeys[grp.groupKey];
                  const first = grp.items[0];
                  return (
                    <React.Fragment key={grp.groupKey}>
                      <tr className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-3 py-2.5 border border-slate-300 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{grp.dateDisplay}</div>
                          <div className="text-[10px] font-mono text-slate-500">{grp.orderCode}</div>
                        </td>
                        <td className="px-3 py-2.5 border border-slate-300 text-slate-900">
                          <div className="font-semibold">{grp.outletName}</div>
                          {grp.outletId != null && (
                            <div className="text-[10px] font-mono text-slate-500">Outlet #{grp.outletId}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 border border-slate-300 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOrderKeys((prev) => ({
                                ...prev,
                                [grp.groupKey]: !prev[grp.groupKey],
                              }))
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-mono font-bold text-[#1B4332] cursor-pointer transition"
                            title="Click to view product name, size & price breakdown"
                          >
                            <span>
                              {grp.totalCases.toLocaleString()} cases
                              {isBulk ? ` (${grp.items.length} products)` : ''}
                            </span>
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 border border-slate-300 text-right font-mono font-bold text-[#1B4332] whitespace-nowrap">
                          {grp.totalOz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                        </td>
                        <td className="px-3 py-2.5 border border-slate-300 text-right font-mono text-slate-800 whitespace-nowrap">
                          {isBulk ? 'Per-item' : `৳${first.unitRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                        </td>
                        <td className="px-3 py-2.5 border border-slate-300 text-right font-mono font-bold text-[#1B4332] whitespace-nowrap">
                          ৳{grp.totalWorth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-3 py-2.5 border border-slate-300 font-semibold text-[#1B4332]">
                          {grp.subRoute}
                        </td>
                        <td className="px-3 py-2.5 border border-slate-300 text-slate-900">
                          <div className="font-semibold">{grp.psrName}</div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {grp.psrId != null ? `#${grp.psrId} • ${grp.psrCode}` : grp.psrCode}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 border border-slate-300 text-slate-900">
                          <div className="font-semibold">{grp.supplierName}</div>
                          {grp.supplierId != null && (
                            <div className="text-[10px] font-mono text-slate-500">Supplier #{grp.supplierId}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 border border-slate-300 text-center whitespace-nowrap">
                          <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-[#1B4332] uppercase">
                            {grp.status}
                          </span>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-emerald-50/30">
                          <td colSpan={10} className="p-3 border border-slate-300">
                            <div className="rounded-xl bg-white border border-emerald-200 overflow-hidden">
                              <div className="px-3 py-2 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between text-[11px] font-bold text-[#1B4332]">
                                <span>Order Breakdown — {grp.orderCode} ({grp.outletName})</span>
                                <span className="font-mono">
                                  {grp.totalCases.toLocaleString()} cases • Total: ৳{grp.totalWorth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                              <table className="w-full text-left text-[11px] border-collapse">
                                <thead className="bg-slate-50 text-[10px] uppercase text-slate-600 border-b border-slate-200">
                                  <tr>
                                    <th className="py-1.5 px-3">Product</th>
                                    <th className="py-1.5 px-3">Size &amp; SKU</th>
                                    <th className="py-1.5 px-3 text-right">Cases</th>
                                    <th className="py-1.5 px-3 text-right">Quantity Oz</th>
                                    <th className="py-1.5 px-3 text-right">Rate / Case</th>
                                    <th className="py-1.5 px-3 text-right">Subtotal</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {grp.items.map((it) => (
                                    <tr key={it.key} className="hover:bg-slate-50">
                                      <td className="py-1.5 px-3 font-semibold text-slate-900">
                                        {it.productId != null && <span className="font-mono text-slate-500 mr-1">#{it.productId}</span>}
                                        {it.productName}
                                      </td>
                                      <td className="py-1.5 px-3 font-mono text-slate-500">
                                        {it.sizeVolume || '—'}{it.sku ? ` • ${it.sku}` : ''}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">
                                        {it.quantity.toLocaleString()} cs
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono text-slate-700">
                                        {it.ozDisplay}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono text-slate-700">
                                        ৳{it.unitRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono font-bold text-[#1B4332]">
                                        ৳{it.totalWorth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
            {groupedHistory.length > 0 && (
              <tfoot>
                <tr className="bg-emerald-50/70 font-bold text-slate-900">
                  <td colSpan={2} className="px-3 py-2.5 border border-slate-300 text-[11px] uppercase tracking-wider">
                    Total ({groupedHistory.length} {groupedHistory.length === 1 ? 'order' : 'orders'})
                  </td>
                  <td className="px-3 py-2.5 border border-slate-300 font-mono whitespace-nowrap">
                    {totalCases.toLocaleString()} cases
                  </td>
                  <td className="px-3 py-2.5 border border-slate-300 text-right font-mono text-[#1B4332] whitespace-nowrap">
                    {totalOz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                  </td>
                  <td className="px-3 py-2.5 border border-slate-300 text-right text-slate-400">—</td>
                  <td className="px-3 py-2.5 border border-slate-300 text-right font-mono text-[#1B4332] whitespace-nowrap">
                    ৳{totalWorth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td colSpan={4} className="px-3 py-2.5 border border-slate-300" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
