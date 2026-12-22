import React, { useState, useEffect, useMemo } from 'react';
import { Gift, Search, Filter, RefreshCw, CheckCircle2, Clock, Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface FreeClaimRow {
  id: number;
  order_code: string;
  psr_id: number;
  psr_name: string;
  outlet_id: number;
  outlet_name: string;
  supplier_id: number;
  supplier_name: string;
  purchased_product_name: string;
  purchased_quantity: number;
  free_product_id: number;
  free_product_name: string;
  free_quantity: number;
  status: string;
  compensated_requisition_code?: string;
  created_at?: string;
  compensated_at?: string;
}

export const SupplierFreeLogsSection: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [claims, setClaims] = useState<FreeClaimRow[]>([]);
  const [supplierName, setSupplierName] = useState<string>('Supplier Depot');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING_COMPENSATION' | 'COMPENSATED'>('ALL');
  const [outletFilter, setOutletFilter] = useState<string>('ALL');
  const [productFilter, setProductFilter] = useState<string>('ALL');
  const [psrFilter, setPsrFilter] = useState<string>('ALL');

  // Calendar / Date filter (All, Day, Month, Year)
  const [dateMode, setDateMode] = useState<'ALL' | 'DAY' | 'MONTH' | 'YEAR'>('ALL');
  const [selectedDay, setSelectedDay] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  const fetchFreeLogs = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const uid = user?.user_id || 4;
      const token = localStorage.getItem('fizzdrop_token');
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

      const profileRes = await fetch(`http://localhost:8080/api/v1/supplier/wallet?userId=${uid}`, { headers });
      let supId: number | null = null;
      if (profileRes.ok) {
        const pData = await profileRes.json();
        if (pData?.supplier_id) supId = Number(pData.supplier_id);
        if (pData?.business_name) setSupplierName(pData.business_name);
      }

      const url = supId
        ? `http://localhost:8080/api/v1/psr/free-stock-claims?supplierId=${supId}`
        : 'http://localhost:8080/api/v1/psr/free-stock-claims';
      const res = await fetch(url, { headers });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setClaims(
            data.map((c: any) => ({
              id: Number(c.id || 0),
              order_code: String(c.order_code || ''),
              psr_id: Number(c.psr_id || 0),
              psr_name: String(c.psr_name || `PSR #${c.psr_id || ''}`),
              outlet_id: Number(c.outlet_id || 0),
              outlet_name: String(c.outlet_name || `Outlet #${c.outlet_id || ''}`),
              supplier_id: Number(c.supplier_id || 0),
              supplier_name: String(c.supplier_name || ''),
              purchased_product_name: String(c.purchased_product_name || '—'),
              purchased_quantity: Number(c.purchased_quantity || 0),
              free_product_id: Number(c.free_product_id || 0),
              free_product_name: String(c.free_product_name || 'Free Stock'),
              free_quantity: Number(c.free_quantity || 0),
              status: String(c.status || 'PENDING_COMPENSATION').toUpperCase(),
              compensated_requisition_code: c.compensated_requisition_code || undefined,
              created_at: c.created_at || undefined,
              compensated_at: c.compensated_at || undefined,
            }))
          );
        }
      }
    } catch {
      // keep existing state on transient error
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchFreeLogs(false);
    const interval = setInterval(() => fetchFreeLogs(true), 10000);
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel('fizzdrop_realtime_events');
      ch.onmessage = (e) => {
        const t = e?.data?.type;
        if (
          t === 'NEW_PSR_ORDER' ||
          t === 'REQUISITION_ACTION' ||
          t === 'STOCK_DISPATCHED' ||
          t === 'SUPPLIER_WALLET_UPDATED' ||
          t === 'FLEET_STOP_DELIVERED'
        ) {
          fetchFreeLogs(true);
        }
      };
    } catch {}
    return () => {
      clearInterval(interval);
      ch?.close();
    };
  }, [user?.user_id]);

  const distinctOutlets = useMemo(() => {
    return Array.from(new Set(claims.map((c) => c.outlet_name).filter(Boolean))).sort();
  }, [claims]);

  const distinctProducts = useMemo(() => {
    return Array.from(new Set(claims.map((c) => c.free_product_name).filter(Boolean))).sort();
  }, [claims]);

  const distinctPsrs = useMemo(() => {
    return Array.from(new Set(claims.map((c) => c.psr_name).filter(Boolean))).sort();
  }, [claims]);

  const availableYears = useMemo(() => {
    const yrs = new Set<number>([new Date().getFullYear()]);
    claims.forEach((c) => {
      if (c.created_at) {
        const d = new Date(c.created_at);
        if (!isNaN(d.getTime())) yrs.add(d.getFullYear());
      }
    });
    return Array.from(yrs).sort((a, b) => b - a);
  }, [claims]);

  const filteredClaims = useMemo(() => {
    return claims.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (outletFilter !== 'ALL' && c.outlet_name !== outletFilter) return false;
      if (productFilter !== 'ALL' && c.free_product_name !== productFilter) return false;
      if (psrFilter !== 'ALL' && c.psr_name !== psrFilter) return false;
      if (dateMode !== 'ALL') {
        if (!c.created_at) return false;
        const d = new Date(c.created_at);
        if (isNaN(d.getTime())) return false;
        const y = d.getFullYear();
        const m = d.getMonth();
        const dayStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        if (dateMode === 'DAY' && dayStr !== selectedDay) return false;
        if (dateMode === 'MONTH' && (y !== selectedYear || m !== selectedMonth)) return false;
        if (dateMode === 'YEAR' && y !== selectedYear) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = [
          c.order_code,
          c.outlet_name,
          c.psr_name,
          c.purchased_product_name,
          c.free_product_name,
          c.compensated_requisition_code,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [claims, statusFilter, outletFilter, productFilter, psrFilter, dateMode, selectedDay, selectedMonth, selectedYear, searchQuery]);

  const totals = useMemo(() => {
    return filteredClaims.reduce(
      (acc, c) => {
        acc.given += c.free_quantity;
        if (c.status === 'COMPENSATED') acc.compensated += c.free_quantity;
        else acc.pending += c.free_quantity;
        return acc;
      },
      { given: 0, compensated: 0, pending: 0 }
    );
  }, [filteredClaims]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'ALL' ||
    outletFilter !== 'ALL' ||
    productFilter !== 'ALL' ||
    psrFilter !== 'ALL' ||
    dateMode !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setOutletFilter('ALL');
    setProductFilter('ALL');
    setPsrFilter('ALL');
    setDateMode('ALL');
    setCalendarOpen(false);
  };

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string; day: number } | null> = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        dateStr: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      });
    }
    return cells;
  }, [calendarMonth]);

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-mono font-bold uppercase">
              Free Logs
            </span>
            <span className="text-xs font-mono text-slate-500">{supplierName}</span>
          </div>
          <h2 className="text-lg font-black text-slate-900 mt-1">
            Free Stock Given to Outlets &amp; Superadmin Compensations
          </h2>
          <p className="text-xs text-slate-500">
            Real-time log of free bottles deducted from your depot for outlet offers and compensated by Superadmin.
          </p>
        </div>

        {(loading || refreshing) && (
          <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 border border-slate-200 self-start sm:self-auto">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Syncing...</span>
          </span>
        )}
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-[10px] font-mono font-bold uppercase">
            <span>Free Given to Outlets</span>
            <Gift className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 mt-1">{totals.given} cases</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{filteredClaims.length} order record(s)</div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-700 text-[10px] font-mono font-bold uppercase">
            <span>Compensated by Superadmin</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black font-mono text-[#1B4332] mt-1">{totals.compensated} cases</div>
          <div className="text-[11px] text-emerald-700 mt-0.5">Restored to depot stock</div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-amber-700 text-[10px] font-mono font-bold uppercase">
            <span>Pending Compensation</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black font-mono text-amber-700 mt-1">{totals.pending} cases</div>
          <div className="text-[11px] text-amber-700 mt-0.5">Awaiting Superadmin allotment</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mr-1">
          <Filter className="w-3.5 h-3.5 text-[#1B4332]" />
          <span>Filters:</span>
        </div>

        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search order code, outlet, PSR, product..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#1B4332]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 cursor-pointer"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING_COMPENSATION">Pending Compensation</option>
          <option value="COMPENSATED">Compensated</option>
        </select>

        <select
          value={outletFilter}
          onChange={(e) => setOutletFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 cursor-pointer"
        >
          <option value="ALL">All Outlets ({distinctOutlets.length})</option>
          {distinctOutlets.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>

        <select
          value={productFilter}
          onChange={(e) => setProductFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 cursor-pointer"
        >
          <option value="ALL">All Free Products ({distinctProducts.length})</option>
          {distinctProducts.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          value={psrFilter}
          onChange={(e) => setPsrFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 cursor-pointer"
        >
          <option value="ALL">All PSRs ({distinctPsrs.length})</option>
          {distinctPsrs.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        {/* Calendar Filter (All / Day / Month / Year) */}
        <div className="relative flex flex-wrap items-center gap-1.5">
          <select
            value={dateMode}
            onChange={(e) => {
              const mode = e.target.value as 'ALL' | 'DAY' | 'MONTH' | 'YEAR';
              setDateMode(mode);
              setCalendarOpen(mode === 'DAY');
            }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <option value="ALL">All Dates</option>
            <option value="DAY">Particular Day</option>
            <option value="MONTH">Particular Month</option>
            <option value="YEAR">Particular Year</option>
          </select>

          {dateMode === 'DAY' && (
            <button
              type="button"
              onClick={() => setCalendarOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-mono font-bold text-[#1B4332] cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>
                {new Date(selectedDay + 'T00:00:00').toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </button>
          )}

          {dateMode === 'MONTH' && (
            <>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-bold text-[#1B4332] cursor-pointer"
              >
                {monthNames.map((mn, idx) => (
                  <option key={mn} value={idx}>
                    {mn}
                  </option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-mono font-bold text-[#1B4332] cursor-pointer"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </>
          )}

          {dateMode === 'YEAR' && (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-mono font-bold text-[#1B4332] cursor-pointer"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          )}

          {calendarOpen && dateMode === 'DAY' && (
            <div className="absolute right-0 top-full mt-2 z-40 w-64 rounded-2xl bg-white border border-slate-200 shadow-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                  }
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-bold text-slate-900">
                  {monthNames[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                    }
                    className="p-1 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarOpen(false)}
                    className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {calendarDays.map((cell, idx) =>
                  !cell ? (
                    <div key={`empty-${idx}`} />
                  ) : (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => {
                        setSelectedDay(cell.dateStr);
                        setCalendarOpen(false);
                      }}
                      className={`py-1 rounded-lg font-mono text-[11px] cursor-pointer transition ${
                        cell.dateStr === selectedDay
                          ? 'bg-[#1B4332] text-white font-bold'
                          : 'hover:bg-emerald-50 text-slate-800'
                      }`}
                    >
                      {cell.day}
                    </button>
                  )
                )}
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                    setSelectedDay(today);
                    setCalendarMonth(now);
                    setCalendarOpen(false);
                  }}
                  className="font-bold text-[#1B4332] hover:underline cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarOpen(false)}
                  className="text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-bold text-rose-600 hover:underline px-2 py-1 cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#1B4332] text-white">
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Date</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Order Code</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Outlet</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">PSR</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Purchased Product</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Free Product Given</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Free Qty</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Compensated Ref</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-xs text-slate-500 border border-slate-200">
                    Loading free stock logs...
                  </td>
                </tr>
              ) : filteredClaims.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-xs text-slate-500 border border-slate-200">
                    No free stock log records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredClaims.map((c) => {
                  const isComp = c.status === 'COMPENSATED';
                  return (
                    <tr key={c.id} className="hover:bg-emerald-50/40 transition-colors">
                      <td className="py-2 px-3 font-mono text-slate-700 border border-slate-200 whitespace-nowrap">
                        {c.created_at ? new Date(c.created_at).toLocaleDateString('en-GB') : '—'}
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-[#1B4332] border border-slate-200 whitespace-nowrap">
                        {c.order_code || '—'}
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-900 border border-slate-200">
                        {c.outlet_name}
                      </td>
                      <td className="py-2 px-3 text-slate-700 border border-slate-200">{c.psr_name}</td>
                      <td className="py-2 px-3 text-slate-700 border border-slate-200">
                        {c.purchased_product_name} ({c.purchased_quantity} cs)
                      </td>
                      <td className="py-2 px-3 font-bold text-emerald-800 border border-slate-200">
                        {c.free_product_name}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-black text-amber-700 border border-slate-200 whitespace-nowrap">
                        +{c.free_quantity} btl
                      </td>
                      <td className="py-2 px-3 text-center border border-slate-200 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                            isComp
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {isComp ? 'COMPENSATED' : 'PENDING'}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-700 border border-slate-200 whitespace-nowrap">
                        {isComp ? c.compensated_requisition_code || 'Compensated' : 'Pending'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredClaims.length > 0 && (
              <tfoot>
                <tr className="bg-slate-50 font-bold text-xs">
                  <td colSpan={6} className="py-2.5 px-3 border border-slate-200 text-slate-700">
                    Total ({filteredClaims.length} record{filteredClaims.length === 1 ? '' : 's'})
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200 text-right font-mono font-black text-slate-900">
                    +{totals.given} cs
                  </td>
                  <td colSpan={2} className="py-2.5 px-3 border border-slate-200 font-mono text-[11px] text-slate-600">
                    Compensated: {totals.compensated} cs • Pending: {totals.pending} cs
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
