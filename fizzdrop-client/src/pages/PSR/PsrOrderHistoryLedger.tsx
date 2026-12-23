import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  Search,
  X,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Gift,
} from 'lucide-react';
import { formatOunces, calculateTotalOunces } from '../../utils/formatOunces';

interface PsrOrderHistoryLedgerProps {
  orders: any[];
  outlets: any[];
  products: any[];
}

const formatMoney = (val: number | string | undefined | null): string => {
  const num = Number(val ?? 0);
  return isNaN(num)
    ? '0.00'
    : num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const PsrOrderHistoryLedger: React.FC<PsrOrderHistoryLedgerProps> = ({
  orders,
  outlets,
  products,
}) => {
  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedOutletId, setSelectedOutletId] = useState<string>('ALL');
  const [selectedProductId, setSelectedProductId] = useState<string>('ALL');
  const [selectedSize, setSelectedSize] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [openCalendar, setOpenCalendar] = useState<'start' | 'end' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());
  const [expandedOrderKeys, setExpandedOrderKeys] = useState<Record<string, boolean>>({});
  const [freeClaimsByOrderCode, setFreeClaimsByOrderCode] = useState<Record<string, any>>({});

  useEffect(() => {
    let active = true;
    const loadClaims = () => {
      fetch('http://localhost:8080/api/v1/psr/free-stock-claims')
        .then((r) => (r.ok ? r.json() : []))
        .then((claims) => {
          if (!active) return;
          const map: Record<string, any> = {};
          if (Array.isArray(claims)) {
            claims.forEach((c: any) => {
              if (c?.order_code && Number(c?.free_quantity || 0) > 0) {
                map[String(c.order_code).trim()] = c;
              }
            });
          }
          setFreeClaimsByOrderCode(map);
        })
        .catch(() => {});
    };
    loadClaims();

    const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('fizzdrop_realtime_events') : null;
    if (ch) {
      ch.onmessage = (ev) => {
        const t = ev?.data?.type;
        if (t === 'NEW_PSR_ORDER' || t === 'FLEET_DELIVERY_DISPATCHED' || t === 'FLEET_STOP_DELIVERED') {
          loadClaims();
        }
      };
    }
    return () => {
      active = false;
      ch?.close();
    };
  }, [orders]);

  const productMetaMap = useMemo(() => {
    const m = new Map<number, { name: string; size_volume: string; sku: string }>();
    (products || []).forEach((p: any) => {
      const pid = Number(p.product_id);
      if (pid) {
        m.set(pid, {
          name: String(p.product_name || `${p.brand || ''} ${p.flavor_variant || ''}`.trim() || `Product #${pid}`),
          size_volume: String(p.size_volume || 'Standard'),
          sku: String(p.sku || `SKU-${pid}`),
        });
      }
    });
    return m;
  }, [products]);

  const rows = useMemo(() => {
    return (orders || []).map((o: any, idx: number) => {
      const pid = Number(o.product_id ?? o.PRODUCT_ID ?? 0);
      const pMeta = productMetaMap.get(pid);
      const qty = Number(o.quantity ?? o.QUANTITY ?? 0);
      const unitPrice = Number(o.unit_price ?? o.UNIT_PRICE ?? 0);
      const totalAmount = Number(o.total_amount ?? o.TOTAL_AMOUNT ?? qty * unitPrice);
      return {
        key: `${o.id ?? o.ID ?? o.order_code ?? idx}-${pid}`,
        order_code: String(o.order_code ?? o.ORDER_CODE ?? `ORD-${o.id ?? idx}`),
        order_date: String(o.created_at ?? o.CREATED_AT ?? o.created_date ?? ''),
        outlet_id: Number(o.outlet_id ?? o.OUTLET_ID ?? 0),
        outlet_name: String(o.outlet_name ?? o.OUTLET_NAME ?? `Outlet #${o.outlet_id ?? ''}`),
        product_id: pid,
        product_name: String(o.product_name ?? o.PRODUCT_NAME ?? pMeta?.name ?? `Product #${pid}`),
        size_volume: String(o.size_volume ?? o.SIZE_VOLUME ?? pMeta?.size_volume ?? 'Standard'),
        sku: String(o.sku ?? o.SKU ?? pMeta?.sku ?? `SKU-${pid}`),
        quantity: qty,
        unit_price: unitPrice,
        total_amount: totalAmount,
        status: String(o.status ?? o.STATUS ?? 'SUBMITTED').toUpperCase(),
      };
    });
  }, [orders, productMetaMap]);

  const handleDatePreset = (preset: 'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH') => {
    setDatePreset(preset);
    setOpenCalendar(null);
    const now = new Date();
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    const formatDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (preset === 'ALL') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'TODAY') {
      const today = formatDate(now);
      setStartDate(today);
      setEndDate(today);
    } else if (preset === 'YESTERDAY') {
      const yest = new Date();
      yest.setDate(now.getDate() - 1);
      const yStr = formatDate(yest);
      setStartDate(yStr);
      setEndDate(yStr);
    } else if (preset === 'WEEK') {
      const pastWeek = new Date();
      pastWeek.setDate(now.getDate() - 7);
      setStartDate(formatDate(pastWeek));
      setEndDate(formatDate(now));
    } else if (preset === 'MONTH') {
      const pastMonth = new Date();
      pastMonth.setDate(now.getDate() - 30);
      setStartDate(formatDate(pastMonth));
      setEndDate(formatDate(now));
    }
  };

  const sizeOptions = useMemo(() => {
    return Array.from(new Set(rows.map((r) => r.size_volume).filter(Boolean))).sort();
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (selectedOutletId !== 'ALL' && String(r.outlet_id) !== selectedOutletId) return false;
      if (selectedProductId !== 'ALL' && String(r.product_id) !== selectedProductId) return false;
      if (selectedSize !== 'ALL' && r.size_volume !== selectedSize) return false;
      if (startDate || endDate) {
        const dStr = r.order_date ? r.order_date.slice(0, 10) : '';
        if (!dStr) return false;
        if (startDate && dStr < startDate) return false;
        if (endDate && dStr > endDate) return false;
      }
      if (q) {
        const hay = [
          r.order_code,
          r.outlet_name,
          r.product_name,
          r.sku,
          r.size_volume,
          r.status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, selectedOutletId, selectedProductId, selectedSize, startDate, endDate, searchQuery]);

  const groupedOrders = useMemo(() => {
    const map = new Map<
      string,
      {
        group_key: string;
        order_code: string;
        order_date: string;
        outlet_id: number;
        outlet_name: string;
        items: typeof filteredRows;
        total_cases: number;
        free_cases: number;
        total_oz: number;
        total_amount: number;
        status: string;
        free_items: Array<{ product_id: number; product_name: string; size_volume: string; sku: string; cases: number }>;
      }
    >();
    const seenClaimsByGroup = new Map<string, Set<string>>();
    filteredRows.forEach((r) => {
      const m = r.order_code.match(/^(OUT-REQ-[^-]+|PSR-ORD-[^-]+)-\d+$/i);
      const baseCode = m ? m[1] : r.order_code;
      const gKey = `${baseCode}__${r.outlet_id}`;
      let grp = map.get(gKey);
      if (!grp) {
        grp = {
          group_key: gKey,
          order_code: baseCode,
          order_date: r.order_date,
          outlet_id: r.outlet_id,
          outlet_name: r.outlet_name,
          items: [],
          total_cases: 0,
          free_cases: 0,
          total_oz: 0,
          total_amount: 0,
          status: r.status,
          free_items: [],
        };
        map.set(gKey, grp);
        seenClaimsByGroup.set(gKey, new Set<string>());
      }
      grp.items.push(r);
      grp.total_cases += Number(r.quantity || 0);
      grp.total_oz += calculateTotalOunces(r.quantity, r.size_volume);
      grp.total_amount += Number(r.total_amount || 0);

      const claim = freeClaimsByOrderCode[r.order_code.trim()] || freeClaimsByOrderCode[baseCode.trim()];
      if (claim && Number(claim.free_quantity || 0) > 0) {
        const claimKey = String(claim.id ?? claim.order_code ?? r.order_code);
        const seenClaims = seenClaimsByGroup.get(gKey)!;
        if (!seenClaims.has(claimKey)) {
          seenClaims.add(claimKey);
          const freePid = Number(claim.free_product_id || 0);
          const freeCases = Number(claim.free_quantity || 0);
          const freeName = String(claim.free_product_name || `Product #${freePid}`);
          const pMeta = productMetaMap.get(freePid);
          const freeSize = pMeta?.size_volume || 'Standard';
          const existingFreeItem = grp.free_items.find((fi) => fi.product_id === freePid);
          if (existingFreeItem) {
            existingFreeItem.cases += freeCases;
          } else {
            grp.free_items.push({
              product_id: freePid,
              product_name: freeName,
              size_volume: freeSize,
              sku: pMeta?.sku || `SKU-${freePid}`,
              cases: freeCases,
            });
          }
          grp.free_cases += freeCases;
          grp.total_oz += calculateTotalOunces(freeCases, freeSize);
        }
      }
    });
    return Array.from(map.values());
  }, [filteredRows, freeClaimsByOrderCode, productMetaMap]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => {
        acc.cases += Number(r.quantity || 0);
        acc.oz += calculateTotalOunces(r.quantity, r.size_volume);
        acc.worth += Number(r.total_amount || 0);
        return acc;
      },
      { cases: 0, oz: 0, worth: 0 }
    );
  }, [filteredRows]);

  const hasActiveFilters =
    selectedOutletId !== 'ALL' ||
    selectedProductId !== 'ALL' ||
    selectedSize !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedOutletId('ALL');
    setSelectedProductId('ALL');
    setSelectedSize('ALL');
    setStartDate('');
    setEndDate('');
    setDatePreset('ALL');
    setSearchQuery('');
    setOpenCalendar(null);
  };

  const handleExportCSV = () => {
    const headers = [
      'Order Date',
      'Order Code',
      'Outlet Name',
      'Product Name',
      'Size',
      'Quantity (Cases)',
      'Rate (Unit Price BDT)',
      'Total Amount (BDT)',
      'Status',
    ];
    let csv = 'data:text/csv;charset=utf-8,' + headers.map((h) => `"${h}"`).join(',') + '\n';
    filteredRows.forEach((r) => {
      csv += [
        r.order_date ? new Date(r.order_date).toLocaleDateString('en-GB') : '',
        r.order_code,
        r.outlet_name,
        r.product_name,
        `${formatOunces(r.size_volume)} (${r.size_volume})`,
        r.quantity,
        Number(r.unit_price || 0).toFixed(2),
        Number(r.total_amount || 0).toFixed(2),
        r.status,
      ]
        .map((c) => `"${c}"`)
        .join(',') + '\n';
    });
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute('download', `psr-order-history-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* Segmented Date Buttons + Filter Controls (Commercial Ledger Style) */}
      <div className="bg-white rounded-2xl border border-[#c4dde9] shadow-xs p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="inline-flex rounded-lg border border-[#c4dde9] bg-white overflow-hidden self-start">
            {([
              { key: 'ALL', label: 'View All' },
              { key: 'TODAY', label: 'Today' },
              { key: 'YESTERDAY', label: 'Yesterday' },
              { key: 'WEEK', label: 'Week' },
              { key: 'MONTH', label: 'Month' },
            ] as const).map((item, idx) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleDatePreset(item.key)}
                className={`px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  idx > 0 ? 'border-l border-[#c4dde9]' : ''
                } ${
                  datePreset === item.key
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-white text-[#0F172A] hover:bg-[#d6ecff]/60'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {hasActiveFilters && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#0284c7]" /> Filtered View
              </span>
            )}
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#d6ecff]/50 text-[#0F172A] font-semibold text-xs border border-[#c4dde9] transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#0284c7]" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* 3 Dropdown Filters + Search */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold text-[#475569] uppercase tracking-wider mb-1">
              Outlet Store
            </label>
            <select
              value={selectedOutletId}
              onChange={(e) => setSelectedOutletId(e.target.value)}
              className="w-full bg-[#f7fbff] border border-[#c4dde9] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20 cursor-pointer"
            >
              <option value="ALL">All Outlets ({outlets.length})</option>
              {outlets.map((o: any) => (
                <option key={o.outlet_id} value={String(o.outlet_id)}>
                  {o.outlet_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#475569] uppercase tracking-wider mb-1">
              Product
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full bg-[#f7fbff] border border-[#c4dde9] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20 cursor-pointer"
            >
              <option value="ALL">All Products ({productMetaMap.size})</option>
              {Array.from(productMetaMap.entries()).map(([pid, meta]) => (
                <option key={pid} value={String(pid)}>
                  {meta.name} ({meta.sku})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#475569] uppercase tracking-wider mb-1">
              Product Size
            </label>
            <select
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              className="w-full bg-[#f7fbff] border border-[#c4dde9] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20 cursor-pointer"
            >
              <option value="ALL">All Sizes ({sizeOptions.length})</option>
              {sizeOptions.map((sz) => (
                <option key={sz} value={sz}>
                  {formatOunces(sz)} ({sz})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#475569] uppercase tracking-wider mb-1">
              Search Keyword
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Order code, outlet, product..."
                className="w-full pl-8 pr-7 py-1.5 bg-[#f7fbff] border border-[#c4dde9] rounded-xl text-xs text-[#0F172A] placeholder-[#64748B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Visual Calendar Picker */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="relative flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold text-[#475569] uppercase tracking-wider flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#0284c7]" /> Dates:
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
                  ? 'bg-[#d6ecff] border-[#0284c7] text-[#0F172A] font-bold'
                  : 'bg-white border-[#c4dde9] text-[#0F172A] hover:bg-[#f7fbff]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#0284c7]" />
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

            <span className="text-[#64748B] text-xs font-semibold">to</span>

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
                  ? 'bg-[#d6ecff] border-[#0284c7] text-[#0F172A] font-bold'
                  : 'bg-white border-[#c4dde9] text-[#0F172A] hover:bg-[#f7fbff]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#0284c7]" />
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

            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                  setDatePreset('ALL');
                  setOpenCalendar(null);
                }}
                title="Clear date selection"
                className="p-1.5 rounded-lg bg-white border border-[#c4dde9] text-[#64748B] hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {openCalendar && (
              <div className="absolute left-0 top-full mt-2 z-50 w-72 rounded-2xl bg-white border border-[#c4dde9] shadow-xl p-3.5">
                <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))
                    }
                    className="p-1 rounded-lg bg-[#f7fbff] border border-[#c4dde9] text-[#0F172A] hover:bg-[#d6ecff] cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <div className="text-xs font-black text-[#0F172A]">
                      {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </div>
                    <div className="text-[10px] font-semibold text-[#0284c7]">
                      {openCalendar === 'start' ? 'Pick Start Date' : 'Pick End Date'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))
                    }
                    className="p-1 rounded-lg bg-[#f7fbff] border border-[#c4dde9] text-[#0F172A] hover:bg-[#d6ecff] cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#64748B] mb-1">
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
                              ? 'bg-[#0F172A] text-white'
                              : inRange
                              ? 'bg-[#d6ecff] text-[#0F172A]'
                              : 'bg-[#f7fbff] text-[#0F172A] hover:bg-[#d6ecff]/60'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    }
                    return cells;
                  })()}
                </div>

                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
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
                    className="text-[11px] font-bold text-[#0284c7] hover:underline cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenCalendar(null)}
                    className="text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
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
              onClick={handleResetFilters}
              className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>
      </div>

      {/* Plain Bordered Table (Commercial Ledger Style) */}
      <div className="bg-white rounded-2xl border border-[#c4dde9] shadow-xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-[#0F172A]">
              Outlet Order History
            </h2>
            <p className="text-[11px] text-[#475569]">
              Shows which outlet ordered how many cases of which product and at what rate.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-[#0F172A] bg-[#d6ecff]/70 px-2.5 py-1 rounded-lg border border-[#c4dde9]">
            {groupedOrders.length} orders • {totals.cases.toLocaleString()} cases • ৳{formatMoney(totals.worth)}
          </span>
        </div>

        <div className="overflow-x-auto border border-[#c4dde9]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#0F172A] text-white">
                <th className="py-2.5 px-3 font-bold border border-[#334155] whitespace-nowrap">Order Date</th>
                <th className="py-2.5 px-3 font-bold border border-[#334155] whitespace-nowrap">Order Code</th>
                <th className="py-2.5 px-3 font-bold border border-[#334155]">Outlet Store</th>
                <th className="py-2.5 px-3 font-bold border border-[#334155]">Order Quantity</th>
                <th className="py-2.5 px-3 font-bold border border-[#334155] text-right whitespace-nowrap">Quantity Oz</th>
                <th className="py-2.5 px-3 font-bold border border-[#334155] text-right whitespace-nowrap">Rate (Unit)</th>
                <th className="py-2.5 px-3 font-bold border border-[#334155] text-right whitespace-nowrap">Total Amount</th>
                <th className="py-2.5 px-3 font-bold border border-[#334155] text-center whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody>
              {groupedOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 px-4 text-center text-xs text-[#64748B] border border-[#c4dde9]">
                    No outlet order records match the selected filters.
                  </td>
                </tr>
              ) : (
                groupedOrders.map((grp) => {
                  const isBulk = grp.items.length > 1;
                  const isExpanded = !!expandedOrderKeys[grp.group_key];
                  const first = grp.items[0];
                  return (
                    <React.Fragment key={grp.group_key}>
                      <tr className="hover:bg-[#f7fbff] transition-colors">
                        <td className="py-2 px-3 font-mono text-[#0F172A] border border-[#c4dde9] whitespace-nowrap">
                          {grp.order_date ? new Date(grp.order_date).toLocaleDateString('en-GB') : '—'}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-[#0284c7] border border-[#c4dde9] whitespace-nowrap">
                          {grp.order_code}
                        </td>
                        <td className="py-2 px-3 font-semibold text-[#0F172A] border border-[#c4dde9]">
                          {grp.outlet_name}
                        </td>
                        <td className="py-2 px-3 border border-[#c4dde9] whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOrderKeys((prev) => ({
                                ...prev,
                                [grp.group_key]: !prev[grp.group_key],
                              }))
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#e8f4ff] hover:bg-[#d6ecff] border border-[#c4dde9] text-xs font-mono font-bold text-[#0F172A] cursor-pointer transition"
                            title="Click to view product name, size & price breakdown"
                          >
                            <span>
                              {grp.total_cases.toLocaleString()} cases
                              {isBulk ? ` (${grp.items.length} products)` : ''}
                              {grp.free_cases > 0 ? ` (+${grp.free_cases} FREE)` : ''}
                            </span>
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#0284c7] border border-[#c4dde9] whitespace-nowrap">
                          {grp.total_oz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-[#475569] border border-[#c4dde9] whitespace-nowrap">
                          {isBulk ? 'Per-item' : `৳${formatMoney(first.unit_price)}`}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#0F172A] border border-[#c4dde9] whitespace-nowrap">
                          ৳{formatMoney(grp.total_amount)}
                        </td>
                        <td className="py-2 px-3 text-center border border-[#c4dde9] whitespace-nowrap">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9]">
                            {grp.status}
                          </span>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[#f7fbff]">
                          <td colSpan={8} className="p-3 border border-[#c4dde9]">
                            <div className="rounded-xl bg-white border border-[#c4dde9] overflow-hidden">
                              <div className="px-3 py-2 bg-[#e8f4ff] border-b border-[#c4dde9] flex items-center justify-between text-[11px] font-bold text-[#0F172A]">
                                <span>
                                  Order Breakdown — {grp.order_code} ({grp.outlet_name})
                                </span>
                                <span className="font-mono">
                                  {grp.total_cases} cases • Total: ৳{formatMoney(grp.total_amount)}
                                </span>
                              </div>
                              <table className="w-full text-left text-[11px] border-collapse">
                                <thead className="bg-slate-50 text-[10px] uppercase text-slate-600 border-b border-slate-200">
                                  <tr>
                                    <th className="py-1.5 px-3">Product</th>
                                    <th className="py-1.5 px-3">Size &amp; SKU</th>
                                    <th className="py-1.5 px-3 text-right">Cases</th>
                                    <th className="py-1.5 px-3 text-right">Rate / Case</th>
                                    <th className="py-1.5 px-3 text-right">Subtotal</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {grp.items.map((it) => (
                                    <tr key={it.key} className="hover:bg-slate-50">
                                      <td className="py-1.5 px-3 font-semibold text-[#0F172A]">{it.product_name}</td>
                                      <td className="py-1.5 px-3 font-mono text-slate-500">
                                        {formatOunces(it.size_volume)} ({it.size_volume}) • {it.sku}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono font-bold text-[#0F172A]">
                                        {it.quantity.toLocaleString()} cs
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono text-slate-600">
                                        ৳{formatMoney(it.unit_price)}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono font-bold text-[#0284c7]">
                                        ৳{formatMoney(it.total_amount)}
                                      </td>
                                    </tr>
                                  ))}
                                  {grp.free_items.map((fit, fi) => (
                                    <tr key={`${grp.group_key}-free-${fit.product_id}-${fi}`} className="bg-amber-50/70">
                                      <td className="py-1.5 px-3 font-semibold text-amber-950 flex items-center gap-1.5">
                                        <Gift className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                        <span>{fit.product_name}</span>
                                        <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[9px] font-mono font-black uppercase">
                                          FREE OFFER
                                        </span>
                                      </td>
                                      <td className="py-1.5 px-3 font-mono text-amber-900">
                                        {formatOunces(fit.size_volume)} ({fit.size_volume}) • {fit.sku}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono font-bold text-amber-900">
                                        +{fit.cases.toLocaleString()} bottles FREE
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono text-amber-800">৳0.00</td>
                                      <td className="py-1.5 px-3 text-right font-mono font-bold text-amber-900">৳0.00</td>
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
            {groupedOrders.length > 0 && (
              <tfoot>
                <tr className="bg-[#f7fbff] font-mono text-xs font-black text-[#0F172A]">
                  <td colSpan={3} className="py-2 px-3 border border-[#c4dde9] uppercase text-[10px]">
                    Total ({groupedOrders.length} orders)
                  </td>
                  <td className="py-2 px-3 border border-[#c4dde9] whitespace-nowrap">
                    {totals.cases.toLocaleString()} cases
                  </td>
                  <td className="py-2 px-3 text-right border border-[#c4dde9] whitespace-nowrap text-[#0284c7]">
                    {totals.oz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                  </td>
                  <td className="py-2 px-3 border border-[#c4dde9]" />
                  <td className="py-2 px-3 text-right border border-[#c4dde9] whitespace-nowrap">
                    ৳{formatMoney(totals.worth)}
                  </td>
                  <td className="py-2 px-3 border border-[#c4dde9]" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

export default PsrOrderHistoryLedger;
