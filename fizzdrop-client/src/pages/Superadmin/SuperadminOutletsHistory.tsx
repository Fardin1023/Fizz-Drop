import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Store,
  Search,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  PackageCheck,
  ShoppingBag,
  UserCheck,
  Briefcase,
  Truck,
  Calendar,
  X,
} from 'lucide-react';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';

interface OutletHistoryRow {
  outletId: string;
  outletName: string;
  subRoute: string;
  districtName: string;
  psrId: string;
  psrName: string;
  psrCode: string;
  soId: string;
  soName: string;
  soCode: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  ordersCount: number;
  orderedCases: number;
  receivedCases: number;
  returnedCases: number;
  returnedAmount: number;
  totalAmount: number;
  latestActivityAt: number;
  orders: any[];
  returns: any[];
}

const DELIVERED_STATUSES = new Set([
  'DELIVERED',
  'DISPATCHED',
  'DELIVERED_BY_DRIVER',
  'CONFIRMED_BY_OUTLET',
  'CONFIRMED',
  'COMPLETED',
]);

export const SuperadminOutletsHistory: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [rawLogs, setRawLogs] = useState<any>(null);
  const [rawReturns, setRawReturns] = useState<any[]>([]);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('ALL');
  const [selectedSoId, setSelectedSoId] = useState<string>('ALL');
  const [selectedPsrId, setSelectedPsrId] = useState<string>('ALL');
  const [viewFilter, setViewFilter] = useState<'ALL' | 'WITH_ORDERS' | 'WITH_RETURNS'>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [expandedOutlets, setExpandedOutlets] = useState<Record<string, boolean>>({});

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      const logsUrl = params.toString()
        ? `http://localhost:8080/api/admin/commercial-logs?${params.toString()}`
        : 'http://localhost:8080/api/admin/commercial-logs';
      const [logsRes, returnsRes] = await Promise.all([
        fetch(logsUrl, { headers }),
        fetch('http://localhost:8080/api/v1/delivery/returns', { headers }),
      ]);
      if (!logsRes.ok) {
        throw new Error(`Failed to fetch commercial logs (HTTP ${logsRes.status})`);
      }
      const logsJson = await logsRes.json();
      const returnsJson = returnsRes.ok ? await returnsRes.json() : [];
      setRawLogs(logsJson);
      setRawReturns(Array.isArray(returnsJson) ? returnsJson : []);
    } catch (err: any) {
      setError(err.message || 'Failed to load outlets history');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const suppliers: any[] = useMemo(() => rawLogs?.suppliers || [], [rawLogs]);
  const salesOfficers: any[] = useMemo(() => rawLogs?.sales_officers || [], [rawLogs]);
  const psrs: any[] = useMemo(() => rawLogs?.psrs || [], [rawLogs]);

  const outletRows: OutletHistoryRow[] = useMemo(() => {
    if (!rawLogs) return [];
    const outlets: any[] = rawLogs.outlets || [];
    const orders: any[] = rawLogs.psr_orders || [];

    const psrById = new Map<string, any>();
    psrs.forEach((p: any) => psrById.set(String(p.id), p));
    const soById = new Map<string, any>();
    salesOfficers.forEach((s: any) => soById.set(String(s.id), s));
    const supById = new Map<string, any>();
    suppliers.forEach((sp: any) => supById.set(String(sp.id), sp));

    const map = new Map<string, OutletHistoryRow>();

    const ensureOutlet = (oid: string, seed: Partial<OutletHistoryRow>): OutletHistoryRow => {
      let existing = map.get(oid);
      if (!existing) {
        existing = {
          outletId: oid,
          outletName: seed.outletName || `Outlet #${oid}`,
          subRoute: seed.subRoute || '—',
          districtName: seed.districtName || '',
          psrId: seed.psrId || '',
          psrName: seed.psrName || 'Unassigned',
          psrCode: seed.psrCode || '',
          soId: seed.soId || '',
          soName: seed.soName || 'Unassigned',
          soCode: seed.soCode || '',
          supplierId: seed.supplierId || '',
          supplierName: seed.supplierName || 'Unassigned',
          supplierCode: seed.supplierCode || '',
          ordersCount: 0,
          orderedCases: 0,
          receivedCases: 0,
          returnedCases: 0,
          returnedAmount: 0,
          totalAmount: 0,
          latestActivityAt: 0,
          orders: [],
          returns: [],
        };
        map.set(oid, existing);
      }
      return existing;
    };

    outlets.forEach((o: any) => {
      const oid = String(o.outlet_id ?? o.id ?? '');
      if (!oid) return;
      const psr = o.psr_id != null ? psrById.get(String(o.psr_id)) : null;
      const soId = o.sales_officer_id ?? psr?.sales_officer_id;
      const so = soId != null ? soById.get(String(soId)) : null;
      const supId = o.supplier_id ?? so?.supplier_id ?? psr?.supplier_id;
      const sup = supId != null ? supById.get(String(supId)) : null;

      const name = [o.franchise_name, o.branch_name].filter(Boolean).join(' — ') || o.outlet_name || `Outlet #${oid}`;
      ensureOutlet(oid, {
        outletName: name,
        subRoute: o.sub_route || '—',
        districtName: o.district_name || '',
        psrId: o.psr_id != null ? String(o.psr_id) : '',
        psrName: o.psr_name || psr?.name || 'Unassigned',
        psrCode: o.psr_code || psr?.psr_code || '',
        soId: soId != null ? String(soId) : '',
        soName: o.so_name || so?.name || 'Unassigned',
        soCode: o.so_code || so?.officer_code || '',
        supplierId: supId != null ? String(supId) : '',
        supplierName: o.supplier_name || sup?.business_name || 'Unassigned',
        supplierCode: o.supplier_code || sup?.supplier_code || '',
      });
    });

    const deliveredCasesByOutlet = new Map<string, number>();

    orders.forEach((ord: any) => {
      const status = String(ord.status || '').toUpperCase();
      if (status === 'CANCELLED' || status === 'REJECTED') return;
      if (startDate || endDate) {
        const dStr = ord.created_at ? String(ord.created_at).slice(0, 10) : '';
        if (!dStr) return;
        if (startDate && dStr < startDate) return;
        if (endDate && dStr > endDate) return;
      }

      const oid = String(ord.outlet_id ?? '');
      if (!oid) return;

      const psr = ord.psr_id != null ? psrById.get(String(ord.psr_id)) : null;
      const so = ord.sales_officer_id != null ? soById.get(String(ord.sales_officer_id)) : null;
      const sup = ord.supplier_id != null ? supById.get(String(ord.supplier_id)) : null;

      const entry = ensureOutlet(oid, {
        outletName: ord.outlet_name || `Outlet #${oid}`,
        subRoute: ord.sub_route || '—',
        psrId: ord.psr_id != null ? String(ord.psr_id) : '',
        psrName: ord.psr_name || psr?.name || 'Unassigned',
        psrCode: psr?.psr_code || '',
        soId: ord.sales_officer_id != null ? String(ord.sales_officer_id) : '',
        soName: ord.sales_officer_name || so?.name || 'Unassigned',
        soCode: ord.sales_officer_code || so?.officer_code || '',
        supplierId: ord.supplier_id != null ? String(ord.supplier_id) : '',
        supplierName: ord.supplier_name || sup?.business_name || 'Unassigned',
        supplierCode: sup?.supplier_code || '',
      });

      // Backfill hierarchy if missing on outlet seed
      if ((!entry.psrId || entry.psrName === 'Unassigned') && ord.psr_id != null) {
        entry.psrId = String(ord.psr_id);
        entry.psrName = ord.psr_name || psr?.name || entry.psrName;
        entry.psrCode = psr?.psr_code || entry.psrCode;
      }
      if ((!entry.soId || entry.soName === 'Unassigned') && ord.sales_officer_id != null) {
        entry.soId = String(ord.sales_officer_id);
        entry.soName = ord.sales_officer_name || so?.name || entry.soName;
        entry.soCode = ord.sales_officer_code || so?.officer_code || entry.soCode;
      }
      if ((!entry.supplierId || entry.supplierName === 'Unassigned') && ord.supplier_id != null) {
        entry.supplierId = String(ord.supplier_id);
        entry.supplierName = ord.supplier_name || sup?.business_name || entry.supplierName;
        entry.supplierCode = sup?.supplier_code || entry.supplierCode;
      }

      const qty = Number(ord.quantity || 0);
      const amt = Number(ord.total_amount || 0);
      const ordTs = new Date(ord.updated_at || ord.created_at || 0).getTime() || 0;

      entry.ordersCount += 1;
      entry.orderedCases += qty;
      entry.totalAmount += amt;
      if (ordTs > entry.latestActivityAt) entry.latestActivityAt = ordTs;
      entry.orders.push(ord);

      if (DELIVERED_STATUSES.has(status)) {
        deliveredCasesByOutlet.set(oid, (deliveredCasesByOutlet.get(oid) || 0) + qty);
      }
    });

    rawReturns.forEach((ret: any) => {
      if (startDate || endDate) {
        const dStr = ret.returned_at ? String(ret.returned_at).slice(0, 10) : '';
        if (!dStr) return;
        if (startDate && dStr < startDate) return;
        if (endDate && dStr > endDate) return;
      }
      const oid = String(ret.outlet_id ?? '');
      if (!oid) return;
      const so = ret.sales_officer_id != null ? soById.get(String(ret.sales_officer_id)) : null;
      const sup = ret.supplier_id != null ? supById.get(String(ret.supplier_id)) : null;

      const entry = ensureOutlet(oid, {
        outletName: ret.outlet_name || `Outlet #${oid}`,
        soId: ret.sales_officer_id != null ? String(ret.sales_officer_id) : '',
        soName: so?.name || 'Unassigned',
        soCode: so?.officer_code || '',
        supplierId: ret.supplier_id != null ? String(ret.supplier_id) : '',
        supplierName: ret.supplier_name || sup?.business_name || 'Unassigned',
        supplierCode: sup?.supplier_code || '',
      });

      const retCases = Number(ret.returned_cases || 0);
      const retAmt = Number(ret.returned_amount || 0);
      const retTs = new Date(ret.returned_at || 0).getTime() || 0;
      entry.returnedCases += retCases;
      entry.returnedAmount += retAmt;
      if (retTs > entry.latestActivityAt) entry.latestActivityAt = retTs;
      entry.returns.push(ret);
    });

    map.forEach((entry, oid) => {
      const grossDelivered = deliveredCasesByOutlet.get(oid) || 0;
      entry.receivedCases = grossDelivered;
      if (entry.returnedCases > 0) {
        entry.orderedCases += entry.returnedCases;
      }
      entry.orders.sort(
        (a, b) =>
          (new Date(b.updated_at || b.created_at || 0).getTime() || 0) -
          (new Date(a.updated_at || a.created_at || 0).getTime() || 0)
      );
      entry.returns.sort(
        (a, b) =>
          (new Date(b.returned_at || 0).getTime() || 0) -
          (new Date(a.returned_at || 0).getTime() || 0)
      );
    });

    return Array.from(map.values()).sort(
      (a, b) =>
        b.latestActivityAt - a.latestActivityAt ||
        b.orderedCases - a.orderedCases ||
        b.returnedCases - a.returnedCases ||
        a.outletName.localeCompare(b.outletName)
    );
  }, [rawLogs, rawReturns, psrs, salesOfficers, suppliers, startDate, endDate]);

  const filteredRows = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return outletRows.filter((row) => {
      if (selectedSupplierId !== 'ALL' && row.supplierId !== selectedSupplierId) return false;
      if (selectedSoId !== 'ALL' && row.soId !== selectedSoId) return false;
      if (selectedPsrId !== 'ALL' && row.psrId !== selectedPsrId) return false;
      if (viewFilter === 'WITH_ORDERS' && row.ordersCount === 0) return false;
      if (viewFilter === 'WITH_RETURNS' && row.returnedCases === 0) return false;
      if (term) {
        const hay = [
          row.outletName,
          row.subRoute,
          row.districtName,
          row.psrName,
          row.psrCode,
          row.soName,
          row.soCode,
          row.supplierName,
          row.supplierCode,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [outletRows, selectedSupplierId, selectedSoId, selectedPsrId, viewFilter, searchQuery]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => {
        acc.orders += r.ordersCount;
        acc.ordered += r.orderedCases;
        acc.received += r.receivedCases;
        acc.returned += r.returnedCases;
        acc.returnedAmt += r.returnedAmount;
        acc.amount += r.totalAmount;
        return acc;
      },
      { orders: 0, ordered: 0, received: 0, returned: 0, returnedAmt: 0, amount: 0 }
    );
  }, [filteredRows]);

  if (loading && !rawLogs) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingIndicator label="Loading Outlets History..." />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#FFF9F0] border border-[#D9CBB8] rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[#1B4332] text-white shrink-0">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-[#101B14] tracking-tight">
              Outlets History &amp; Delivery Return Ledger
            </h1>
            <p className="text-xs text-[#535E56] mt-0.5">
              Track every retail outlet&apos;s ordered quantity, actual received cases, returned stock to supplier, and assigned PSR, SO &amp; Supplier chain.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-bold transition cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#FFF9F0] border border-[#D9CBB8] rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#535E56]">
            <span>Outlets Shown</span>
            <Store className="w-4 h-4 text-[#1B4332]" />
          </div>
          <div className="text-2xl font-black font-mono text-[#101B14] mt-1">{filteredRows.length}</div>
          <div className="text-[11px] text-[#535E56] mt-0.5">{totals.orders} total orders</div>
        </div>
        <div className="bg-[#FFF9F0] border border-[#D9CBB8] rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#535E56]">
            <span>Total Ordered</span>
            <ShoppingBag className="w-4 h-4 text-[#1B4332]" />
          </div>
          <div className="text-2xl font-black font-mono text-[#101B14] mt-1">
            {totals.ordered.toLocaleString()} <span className="text-xs font-bold">cases</span>
          </div>
          <div className="text-[11px] text-[#535E56] mt-0.5">
            ৳{totals.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="bg-[#FFF9F0] border border-[#D9CBB8] rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#535E56]">
            <span>Total Received</span>
            <PackageCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-800 mt-1">
            {totals.received.toLocaleString()} <span className="text-xs font-bold">cases</span>
          </div>
          <div className="text-[11px] text-[#535E56] mt-0.5">Net accepted by outlets</div>
        </div>
        <div className="bg-[#FFF9F0] border border-[#D9CBB8] rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#535E56]">
            <span>Returned to Supplier</span>
            <RotateCcw className="w-4 h-4 text-amber-700" />
          </div>
          <div className="text-2xl font-black font-mono text-amber-800 mt-1">
            {totals.returned.toLocaleString()} <span className="text-xs font-bold">cases</span>
          </div>
          <div className="text-[11px] text-[#535E56] mt-0.5">
            ৳{totals.returnedAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} returned
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#FFF9F0] border border-[#D9CBB8] rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#535E56] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search outlet, PSR, SO, supplier..."
            className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#D9CBB8] rounded-xl text-[#101B14] placeholder:text-[#8A948C] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/25"
          />
        </div>
        <select
          value={selectedSupplierId}
          onChange={(e) => setSelectedSupplierId(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-[#D9CBB8] rounded-xl text-[#101B14] font-medium focus:outline-none focus:ring-2 focus:ring-[#1B4332]/25"
        >
          <option value="ALL">All Suppliers</option>
          {suppliers.map((s: any) => (
            <option key={s.id} value={String(s.id)}>
              {s.business_name} ({s.supplier_code || `SUP-${s.id}`})
            </option>
          ))}
        </select>
        <select
          value={selectedSoId}
          onChange={(e) => setSelectedSoId(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-[#D9CBB8] rounded-xl text-[#101B14] font-medium focus:outline-none focus:ring-2 focus:ring-[#1B4332]/25"
        >
          <option value="ALL">All Sales Officers (SO)</option>
          {salesOfficers.map((so: any) => (
            <option key={so.id} value={String(so.id)}>
              {so.name} ({so.officer_code || `SO-${so.id}`})
            </option>
          ))}
        </select>
        <select
          value={selectedPsrId}
          onChange={(e) => setSelectedPsrId(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-[#D9CBB8] rounded-xl text-[#101B14] font-medium focus:outline-none focus:ring-2 focus:ring-[#1B4332]/25"
        >
          <option value="ALL">All PSRs</option>
          {psrs.map((p: any) => (
            <option key={p.id} value={String(p.id)}>
              {p.name} ({p.psr_code || `PSR-${p.id}`})
            </option>
          ))}
        </select>
        <select
          value={viewFilter}
          onChange={(e) => setViewFilter(e.target.value as any)}
          className="px-3 py-2 text-xs bg-white border border-[#D9CBB8] rounded-xl text-[#101B14] font-medium focus:outline-none focus:ring-2 focus:ring-[#1B4332]/25"
        >
          <option value="ALL">All Outlets</option>
          <option value="WITH_ORDERS">With Orders Only</option>
          <option value="WITH_RETURNS">With Returns Only</option>
        </select>
        </div>

        {/* Calendar Date Range Filter */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E6DAC8]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#535E56] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#1B4332]" />
            Date Range:
          </span>
          <div className="flex items-center gap-1.5">
            <label className="text-[11px] font-semibold text-[#535E56]">From</label>
            <div className="relative flex items-center">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                onClick={(e) => {
                  try {
                    (e.currentTarget as any).showPicker?.();
                  } catch {}
                }}
                style={{ colorScheme: 'light' }}
                className="pl-2.5 pr-8 py-1.5 text-xs bg-white border border-[#D9CBB8] rounded-xl text-[#101B14] font-mono focus:outline-none focus:ring-2 focus:ring-[#1B4332]/25 cursor-pointer"
              />
              <Calendar className="w-3.5 h-3.5 text-[#1B4332] absolute right-2.5 pointer-events-none" />
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <label className="text-[11px] font-semibold text-[#535E56]">To</label>
            <div className="relative flex items-center">
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                onClick={(e) => {
                  try {
                    (e.currentTarget as any).showPicker?.();
                  } catch {}
                }}
                style={{ colorScheme: 'light' }}
                className="pl-2.5 pr-8 py-1.5 text-xs bg-white border border-[#D9CBB8] rounded-xl text-[#101B14] font-mono focus:outline-none focus:ring-2 focus:ring-[#1B4332]/25 cursor-pointer"
              />
              <Calendar className="w-3.5 h-3.5 text-[#1B4332] absolute right-2.5 pointer-events-none" />
            </div>
          </div>
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#E3EDE5] hover:bg-[#D2E4D6] text-[#1B4332] border border-[#B8CBBE] transition cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Clear Dates</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white border border-[#D9CBB8] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#1B4332] text-white">
                <th className="py-3 px-3 font-bold border border-[#2D5A45]">Outlet &amp; Sub-Route</th>
                <th className="py-3 px-3 font-bold border border-[#2D5A45]">PSR</th>
                <th className="py-3 px-3 font-bold border border-[#2D5A45]">Sales Officer (SO)</th>
                <th className="py-3 px-3 font-bold border border-[#2D5A45]">Supplier</th>
                <th className="py-3 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Orders</th>
                <th className="py-3 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Ordered Qty</th>
                <th className="py-3 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Received Qty</th>
                <th className="py-3 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Returned to Supplier</th>
                <th className="py-3 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Order Value</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 px-4 text-center text-xs text-[#535E56] border border-[#D9CBB8]">
                    No outlet history records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isExpanded = !!expandedOutlets[row.outletId];
                  const hasDetails = row.orders.length > 0 || row.returns.length > 0;
                  return (
                    <React.Fragment key={row.outletId}>
                      <tr
                        onClick={() =>
                          hasDetails &&
                          setExpandedOutlets((prev) => ({
                            ...prev,
                            [row.outletId]: !prev[row.outletId],
                          }))
                        }
                        className={`transition-colors ${hasDetails ? 'hover:bg-[#F5FAF7] cursor-pointer' : 'hover:bg-[#FFFDF9]'}`}
                      >
                        <td className="py-2.5 px-3 border border-[#D9CBB8]">
                          <div className="flex items-center gap-2">
                            {hasDetails ? (
                              isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5 text-[#1B4332] shrink-0" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-[#535E56] shrink-0" />
                              )
                            ) : (
                              <span className="w-3.5 shrink-0" />
                            )}
                            <div>
                              <div className="font-bold text-[#101B14]">{row.outletName}</div>
                              <div className="text-[10px] font-mono text-[#535E56]">
                                {row.subRoute}{row.districtName ? ` • ${row.districtName}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 border border-[#D9CBB8]">
                          <div className="font-semibold text-[#101B14] flex items-center gap-1">
                            <UserCheck className="w-3 h-3 text-[#1B4332] shrink-0" />
                            <span>{row.psrName}</span>
                          </div>
                          {row.psrCode && <div className="text-[10px] font-mono text-[#535E56]">{row.psrCode}</div>}
                        </td>
                        <td className="py-2.5 px-3 border border-[#D9CBB8]">
                          <div className="font-semibold text-[#101B14] flex items-center gap-1">
                            <Briefcase className="w-3 h-3 text-[#1B4332] shrink-0" />
                            <span>{row.soName}</span>
                          </div>
                          {row.soCode && <div className="text-[10px] font-mono text-[#535E56]">{row.soCode}</div>}
                        </td>
                        <td className="py-2.5 px-3 border border-[#D9CBB8]">
                          <div className="font-semibold text-[#101B14] flex items-center gap-1">
                            <Truck className="w-3 h-3 text-[#1B4332] shrink-0" />
                            <span>{row.supplierName}</span>
                          </div>
                          {row.supplierCode && <div className="text-[10px] font-mono text-[#535E56]">{row.supplierCode}</div>}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-[#101B14] border border-[#D9CBB8]">
                          {row.ordersCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#101B14] border border-[#D9CBB8] whitespace-nowrap">
                          {row.orderedCases.toLocaleString()} cases
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-800 border border-[#D9CBB8] whitespace-nowrap">
                          {row.receivedCases.toLocaleString()} cases
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono border border-[#D9CBB8] whitespace-nowrap">
                          {row.returnedCases > 0 ? (
                            <div>
                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold border border-amber-300">
                                {row.returnedCases.toLocaleString()} cases
                              </span>
                              {row.returnedAmount > 0 && (
                                <div className="text-[10px] text-amber-800 mt-0.5">
                                  ৳{row.returnedAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-[#8A948C]">0 cases</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#1B4332] border border-[#D9CBB8] whitespace-nowrap">
                          ৳{row.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>

                      {isExpanded && hasDetails && (
                        <tr className="bg-[#FAFDFB]">
                          <td colSpan={9} className="p-3 border border-[#D9CBB8] space-y-3">
                            {row.orders.length > 0 && (
                              <div className="border border-[#B8CBBE] rounded-lg overflow-hidden bg-white">
                                <div className="bg-[#E3EDE5] px-3 py-1.5 text-[11px] font-black text-[#101B14] uppercase tracking-wider">
                                  Orders Placed by {row.outletName} ({row.orders.length})
                                </div>
                                <table className="w-full text-left text-[11px] border-collapse">
                                  <thead>
                                    <tr className="bg-[#F2F7F4] text-[#101B14] border-b border-[#B8CBBE]">
                                      <th className="py-1.5 px-3 font-bold">Date</th>
                                      <th className="py-1.5 px-3 font-bold">Order Code</th>
                                      <th className="py-1.5 px-3 font-bold">Product</th>
                                      <th className="py-1.5 px-3 font-bold text-right">Ordered Qty</th>
                                      <th className="py-1.5 px-3 font-bold text-right">Amount</th>
                                      <th className="py-1.5 px-3 font-bold text-center">Status</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#E3EDE5]">
                                    {row.orders.map((ord: any, idx: number) => (
                                      <tr key={`${ord.id}-${idx}`} className="hover:bg-[#F5FAF7]">
                                        <td className="py-1.5 px-3 font-mono text-[#535E56] whitespace-nowrap">
                                          {ord.created_at ? new Date(ord.created_at).toLocaleDateString('en-GB') : '—'}
                                        </td>
                                        <td className="py-1.5 px-3 font-mono font-bold text-[#1B4332] whitespace-nowrap">
                                          {ord.order_code}
                                        </td>
                                        <td className="py-1.5 px-3 font-semibold text-[#101B14]">
                                          {ord.product_name}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono font-bold text-[#101B14] whitespace-nowrap">
                                          {Number(ord.quantity || 0).toLocaleString()} cases
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono font-bold text-[#1B4332] whitespace-nowrap">
                                          ৳{Number(ord.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="py-1.5 px-3 text-center whitespace-nowrap">
                                          <span className="px-2 py-0.5 rounded bg-[#E3EDE5] text-[#101B14] font-mono text-[10px] font-bold">
                                            {ord.status}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}

                            {row.returns.length > 0 && (
                              <div className="border border-amber-300 rounded-lg overflow-hidden bg-white">
                                <div className="bg-amber-100 px-3 py-1.5 text-[11px] font-black text-amber-950 uppercase tracking-wider">
                                  Returned to Supplier ({row.returns.length})
                                </div>
                                <table className="w-full text-left text-[11px] border-collapse">
                                  <thead>
                                    <tr className="bg-amber-50 text-amber-950 border-b border-amber-200">
                                      <th className="py-1.5 px-3 font-bold">Date</th>
                                      <th className="py-1.5 px-3 font-bold">Dispatch / Requisition</th>
                                      <th className="py-1.5 px-3 font-bold">Product</th>
                                      <th className="py-1.5 px-3 font-bold text-right">Ordered</th>
                                      <th className="py-1.5 px-3 font-bold text-right">Delivered</th>
                                      <th className="py-1.5 px-3 font-bold text-right">Returned</th>
                                      <th className="py-1.5 px-3 font-bold text-right">Returned Value</th>
                                      <th className="py-1.5 px-3 font-bold">Driver &amp; Vehicle</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-amber-100">
                                    {row.returns.map((ret: any, idx: number) => (
                                      <tr key={`${ret.id}-${idx}`} className="hover:bg-amber-50/60">
                                        <td className="py-1.5 px-3 font-mono text-[#535E56] whitespace-nowrap">
                                          {ret.returned_at ? new Date(ret.returned_at).toLocaleDateString('en-GB') : '—'}
                                        </td>
                                        <td className="py-1.5 px-3 font-mono font-bold text-[#101B14] whitespace-nowrap">
                                          {ret.dispatch_code || ret.requisition_code || '—'}
                                        </td>
                                        <td className="py-1.5 px-3 font-semibold text-[#101B14]">
                                          {ret.product_name}{ret.size_volume ? ` (${ret.size_volume})` : ''}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono">
                                          {Number(ret.ordered_cases || 0).toLocaleString()} cs
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono font-bold text-emerald-800">
                                          {Number(ret.delivered_cases || 0).toLocaleString()} cs
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono font-bold text-amber-900">
                                          {Number(ret.returned_cases || 0).toLocaleString()} cs
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono font-bold text-amber-900">
                                          ৳{Number(ret.returned_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="py-1.5 px-3 text-[#535E56] whitespace-nowrap">
                                          {ret.driver_name || '—'}{ret.vehicle_reg_no ? ` (${ret.vehicle_reg_no})` : ''}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="bg-[#E3EDE5] font-mono text-xs font-black text-[#101B14]">
                  <td colSpan={4} className="py-2.5 px-3 border border-[#D9CBB8] uppercase text-[10px]">
                    SUM TOTAL ({filteredRows.length} Outlets)
                  </td>
                  <td className="py-2.5 px-3 text-center border border-[#D9CBB8]">
                    {totals.orders.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right border border-[#D9CBB8] whitespace-nowrap">
                    {totals.ordered.toLocaleString()} cases
                  </td>
                  <td className="py-2.5 px-3 text-right border border-[#D9CBB8] whitespace-nowrap text-emerald-800">
                    {totals.received.toLocaleString()} cases
                  </td>
                  <td className="py-2.5 px-3 text-right border border-[#D9CBB8] whitespace-nowrap text-amber-900">
                    {totals.returned.toLocaleString()} cases
                  </td>
                  <td className="py-2.5 px-3 text-right border border-[#D9CBB8] whitespace-nowrap text-[#1B4332]">
                    ৳{totals.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
