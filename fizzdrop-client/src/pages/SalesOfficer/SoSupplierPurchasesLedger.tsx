import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Search,
  X,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { formatOunces, formatTotalOunces } from '../../utils/formatOunces';

interface SoSupplierPurchasesLedgerProps {
  purchases: any[];
  suppliers: any[];
  products: any[];
}

const formatMoney = (val: number | string | undefined | null): string => {
  const num = Number(val ?? 0);
  return isNaN(num)
    ? '0.00'
    : num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const SoSupplierPurchasesLedger: React.FC<SoSupplierPurchasesLedgerProps> = ({
  purchases,
  suppliers,
  products,
}) => {
  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('ALL');
  const [selectedProductId, setSelectedProductId] = useState<string>('ALL');
  const [selectedSize, setSelectedSize] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [openCalendar, setOpenCalendar] = useState<'start' | 'end' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  const rows = useMemo(() => {
    return (purchases || []).map((p: any) => ({
      id: Number(p.id ?? p.ID ?? 0),
      requisition_code: String(p.requisition_code ?? p.REQUISITION_CODE ?? `SO-REQ-${p.id ?? ''}`),
      product_id: Number(p.product_id ?? p.PRODUCT_ID ?? 0),
      product_name: String(p.product_name ?? p.PRODUCT_NAME ?? `Product #${p.product_id ?? ''}`),
      size_volume: String(p.size_volume ?? p.SIZE_VOLUME ?? 'Standard'),
      sku: String(p.sku ?? p.SKU ?? `SKU-${p.product_id ?? ''}`),
      supplier_id: Number(p.supplier_id ?? p.SUPPLIER_ID ?? 0),
      supplier_name: String(p.supplier_name ?? p.SUPPLIER_NAME ?? 'Regional Supplier'),
      quantity: Number(p.quantity ?? p.QUANTITY ?? 0),
      unit_price: Number(p.unit_price ?? p.UNIT_PRICE ?? 0),
      total_amount: Number(p.total_amount ?? p.TOTAL_AMOUNT ?? 0),
      status: String(p.status ?? p.STATUS ?? 'PENDING').toUpperCase(),
      purchase_date: String(p.purchase_date ?? p.PURCHASE_DATE ?? p.created_date ?? ''),
    }));
  }, [purchases]);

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

  const supplierOptions = useMemo(() => {
    const map = new Map<number, string>();
    (suppliers || []).forEach((s: any) => {
      const id = Number(s.id ?? s.supplier_id);
      if (id) map.set(id, String(s.business_name || s.supplier_name || `Supplier #${id}`));
    });
    rows.forEach((r) => {
      if (r.supplier_id && !map.has(r.supplier_id)) map.set(r.supplier_id, r.supplier_name);
    });
    return Array.from(map.entries());
  }, [suppliers, rows]);

  const sizeOptions = useMemo(() => {
    return Array.from(new Set(rows.map((r) => r.size_volume).filter(Boolean))).sort();
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (selectedSupplierId !== 'ALL' && String(r.supplier_id) !== selectedSupplierId) return false;
      if (selectedProductId !== 'ALL' && String(r.product_id) !== selectedProductId) return false;
      if (selectedSize !== 'ALL' && r.size_volume !== selectedSize) return false;
      if (startDate || endDate) {
        const dStr = r.purchase_date ? r.purchase_date.slice(0, 10) : '';
        if (!dStr) return false;
        if (startDate && dStr < startDate) return false;
        if (endDate && dStr > endDate) return false;
      }
      if (q) {
        const hay = [
          r.requisition_code,
          r.supplier_name,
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
  }, [rows, selectedSupplierId, selectedProductId, selectedSize, startDate, endDate, searchQuery]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => {
        acc.cases += Number(r.quantity || 0);
        acc.worth += Number(r.total_amount || 0);
        return acc;
      },
      { cases: 0, worth: 0 }
    );
  }, [filteredRows]);

  const hasActiveFilters =
    selectedSupplierId !== 'ALL' ||
    selectedProductId !== 'ALL' ||
    selectedSize !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedSupplierId('ALL');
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
      'Purchase Date',
      'Order Code',
      'Supplier',
      'Product',
      'Size',
      'Quantity (Cases)',
      'Unit Rate (BDT)',
      'Total Amount (BDT)',
      'Status',
    ];
    let csv = 'data:text/csv;charset=utf-8,' + headers.map((h) => `"${h}"`).join(',') + '\n';
    filteredRows.forEach((r) => {
      csv += [
        r.purchase_date ? new Date(r.purchase_date).toLocaleDateString('en-GB') : '',
        r.requisition_code,
        r.supplier_name,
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
    link.setAttribute('download', `so-supplier-purchases-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Segmented Date Buttons + Filter Controls */}
      <div className="bg-white rounded-2xl border border-[#C8DCD0] shadow-xs p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white overflow-hidden self-start">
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
                  idx > 0 ? 'border-l border-slate-200' : ''
                } ${
                  datePreset === item.key
                    ? 'bg-[#1B4332] text-white'
                    : 'bg-white text-zinc-800 hover:bg-emerald-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {hasActiveFilters && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-700" /> Filtered View
              </span>
            )}
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-zinc-800 font-semibold text-xs border border-slate-200 transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* 3 Dropdown Filters + Search: Supplier, Product, Size */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Supplier
            </label>
            <select
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All Suppliers ({supplierOptions.length})</option>
              {supplierOptions.map(([id, name]) => (
                <option key={id} value={String(id)}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Product
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All Products ({products.length})</option>
              {products.map((p: any) => (
                <option key={p.product_id} value={String(p.product_id)}>
                  {p.product_name || `${p.brand || ''} ${p.flavor_variant || ''}`.trim()} ({p.sku})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Product Size
            </label>
            <select
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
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
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Search Keyword
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Order code, supplier, product..."
                className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-zinc-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Visual Calendar Picker Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="relative flex items-center gap-2 flex-wrap">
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
                  : 'bg-white border-slate-200 text-zinc-800 hover:bg-emerald-50/50'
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
                  : 'bg-white border-slate-200 text-zinc-800 hover:bg-emerald-50/50'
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
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {openCalendar && (
              <div className="absolute left-0 top-full mt-2 z-50 w-72 rounded-2xl bg-white border border-slate-200 shadow-xl p-3.5">
                <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100">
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

      {/* Plain Bordered Table */}
      <div className="bg-white rounded-2xl border border-[#C8DCD0] shadow-xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-zinc-900">
              Supplier Purchases — Products Bought from Suppliers
            </h2>
            <p className="text-[11px] text-slate-500">
              Shows which product was purchased from which supplier, at what amount, and on which day.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
            {filteredRows.length} orders • {totals.cases.toLocaleString()} cases • ৳{formatMoney(totals.worth)}
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-300">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#1B4332] text-white">
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Purchase Date</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Order Code</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Purchased From Supplier</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Product &amp; Size</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Quantity</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Quantity Oz</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Unit Rate</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Total Amount</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-300">
                    No supplier purchase records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.id} className="hover:bg-emerald-50/40 transition-colors">
                    <td className="py-2 px-3 font-mono text-zinc-900 border border-slate-300 whitespace-nowrap">
                      {row.purchase_date ? new Date(row.purchase_date).toLocaleDateString('en-GB') : '—'}
                    </td>
                    <td className="py-2 px-3 font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                      {row.requisition_code}
                    </td>
                    <td className="py-2 px-3 font-semibold text-zinc-900 border border-slate-300">
                      {row.supplier_name}
                    </td>
                    <td className="py-2 px-3 border border-slate-300">
                      <div className="font-semibold text-zinc-900">{row.product_name}</div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {formatOunces(row.size_volume)} ({row.size_volume}) • {row.sku}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-zinc-900 border border-slate-300 whitespace-nowrap">
                      {row.quantity.toLocaleString()} cases
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                      {formatTotalOunces(row.quantity, row.size_volume)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-600 border border-slate-300 whitespace-nowrap">
                      ৳{formatMoney(row.unit_price)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                      ৳{formatMoney(row.total_amount)}
                    </td>
                    <td className="py-2 px-3 text-center border border-slate-300 whitespace-nowrap">
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200">
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="bg-emerald-50 font-mono text-xs font-black text-zinc-900">
                  <td colSpan={4} className="py-2 px-3 border border-slate-300 uppercase text-[10px]">
                    Total ({filteredRows.length} purchases)
                  </td>
                  <td className="py-2 px-3 text-right border border-slate-300 whitespace-nowrap">
                    {totals.cases.toLocaleString()} cases
                  </td>
                  <td className="py-2 px-3 border border-slate-300" />
                  <td className="py-2 px-3 border border-slate-300" />
                  <td className="py-2 px-3 text-right border border-slate-300 whitespace-nowrap">
                    ৳{formatMoney(totals.worth)}
                  </td>
                  <td className="py-2 px-3 border border-slate-300" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

export default SoSupplierPurchasesLedger;
