import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Search,
  X,
  FileSpreadsheet,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ArrowRightLeft,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatOunces, formatTotalOunces, calculateTotalOunces } from '../../utils/formatOunces';

interface SupplierToSoLogRow {
  id: number;
  requisition_code: string;
  sale_date: string;
  supplier_id: number;
  supplier_code: string;
  supplier_name: string;
  so_id: number;
  so_code: string;
  so_name: string;
  so_area: string;
  district_id: number;
  district_name: string;
  product_id: number;
  product_name: string;
  size_volume: string;
  sku: string;
  quantity: number;
  unit_price: number;
  total_amount: number;
  status: string;
  urgency: string;
}

interface SupplierOption {
  id: number;
  supplier_code: string;
  business_name: string;
}

interface SalesOfficerOption {
  id: number;
  officer_code: string;
  name: string;
  supplier_id: number;
  district_id: number;
  district_name: string;
}

interface DistrictOption {
  district_id: number;
  district_name: string;
}

const formatMoney = (val: number | string | undefined | null): string => {
  const num = Number(val ?? 0);
  return isNaN(num) ? '0.00' : num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const SuperadminSupplierToSoLogs: React.FC = () => {
  const { token } = useAuth();
  const [logs, setLogs] = useState<SupplierToSoLogRow[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [salesOfficers, setSalesOfficers] = useState<SalesOfficerOption[]>([]);
  const [districts, setDistricts] = useState<DistrictOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>('ALL');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('ALL');
  const [selectedSoId, setSelectedSoId] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Calendar popover state
  const [openCalendar, setOpenCalendar] = useState<'start' | 'end' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  const fetchLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch('http://localhost:8080/api/admin/supplier-to-so-logs', { headers });
      if (!res.ok) {
        throw new Error(`Failed to fetch Supplier to SO Logs (HTTP ${res.status})`);
      }
      const data = await res.json();

      const rawLogs = Array.isArray(data.logs) ? data.logs : [];
      const normalizedLogs: SupplierToSoLogRow[] = rawLogs.map((r: any) => ({
        id: Number(r.id ?? r.ID ?? 0),
        requisition_code: String(r.requisition_code ?? r.REQUISITION_CODE ?? ''),
        sale_date: String(r.sale_date ?? r.SALE_DATE ?? ''),
        supplier_id: Number(r.supplier_id ?? r.SUPPLIER_ID ?? 0),
        supplier_code: String(r.supplier_code ?? r.SUPPLIER_CODE ?? `SUP-${r.supplier_id ?? r.SUPPLIER_ID ?? ''}`),
        supplier_name: String(r.supplier_name ?? r.SUPPLIER_NAME ?? 'Supplier'),
        so_id: Number(r.so_id ?? r.SO_ID ?? 0),
        so_code: String(r.so_code ?? r.SO_CODE ?? `SO-${r.so_id ?? r.SO_ID ?? ''}`),
        so_name: String(r.so_name ?? r.SO_NAME ?? 'Sales Officer'),
        so_area: String(r.so_area ?? r.SO_AREA ?? ''),
        district_id: Number(r.district_id ?? r.DISTRICT_ID ?? 0),
        district_name: String(r.district_name ?? r.DISTRICT_NAME ?? 'Dhaka'),
        product_id: Number(r.product_id ?? r.PRODUCT_ID ?? 0),
        product_name: String(r.product_name ?? r.PRODUCT_NAME ?? 'Product'),
        size_volume: String(r.size_volume ?? r.SIZE_VOLUME ?? 'Standard'),
        sku: String(r.sku ?? r.SKU ?? ''),
        quantity: Number(r.quantity ?? r.QUANTITY ?? 0),
        unit_price: Number(r.unit_price ?? r.UNIT_PRICE ?? 0),
        total_amount: Number(r.total_amount ?? r.TOTAL_AMOUNT ?? 0),
        status: String(r.status ?? r.STATUS ?? 'PENDING'),
        urgency: String(r.urgency ?? r.URGENCY ?? 'NORMAL'),
      }));
      setLogs(normalizedLogs);

      const rawSups = Array.isArray(data.suppliers) ? data.suppliers : [];
      setSuppliers(
        rawSups.map((s: any) => ({
          id: Number(s.id ?? s.ID ?? 0),
          supplier_code: String(s.supplier_code ?? s.SUPPLIER_CODE ?? `SUP-${s.id ?? s.ID ?? ''}`),
          business_name: String(s.business_name ?? s.BUSINESS_NAME ?? `Supplier #${s.id ?? s.ID}`),
        }))
      );

      const rawSos = Array.isArray(data.sales_officers) ? data.sales_officers : [];
      setSalesOfficers(
        rawSos.map((so: any) => ({
          id: Number(so.id ?? so.ID ?? 0),
          officer_code: String(so.officer_code ?? so.OFFICER_CODE ?? `SO-${so.id ?? so.ID ?? ''}`),
          name: String(so.name ?? so.NAME ?? `SO #${so.id ?? so.ID}`),
          supplier_id: Number(so.supplier_id ?? so.SUPPLIER_ID ?? 0),
          district_id: Number(so.district_id ?? so.DISTRICT_ID ?? 0),
          district_name: String(so.district_name ?? so.DISTRICT_NAME ?? ''),
        }))
      );

      const rawDists = Array.isArray(data.districts) ? data.districts : [];
      setDistricts(
        rawDists.map((d: any) => ({
          district_id: Number(d.district_id ?? d.DISTRICT_ID ?? 0),
          district_name: String(d.district_name ?? d.DISTRICT_NAME ?? ''),
        }))
      );
    } catch (err: any) {
      console.error('Error loading Supplier to SO Logs:', err);
      setError(err.message || 'Unable to load Supplier to SO sales logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('fizzdrop_realtime_events');
      bc.onmessage = (event) => {
        if (
          event.data?.type === 'SO_STOCK_PURCHASED' ||
          event.data?.type === 'SO_REQUISITION_DISPATCHED' ||
          event.data?.type === 'SUPPLIER_DISPATCHED_TO_SO'
        ) {
          fetchLogs();
        }
      };
    } catch {}
    return () => {
      if (bc) bc.close();
    };
  }, []);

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

  const statusOptions = useMemo(() => {
    return Array.from(new Set(logs.map((l) => l.status).filter(Boolean))).sort();
  }, [logs]);

  const availableSos = useMemo(() => {
    return salesOfficers.filter((so) => {
      if (selectedSupplierId !== 'ALL' && String(so.supplier_id) !== selectedSupplierId) return false;
      if (selectedDistrictId !== 'ALL' && String(so.district_id) !== selectedDistrictId) return false;
      return true;
    });
  }, [salesOfficers, selectedSupplierId, selectedDistrictId]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((r) => {
      if (selectedDistrictId !== 'ALL' && String(r.district_id) !== selectedDistrictId) return false;
      if (selectedSupplierId !== 'ALL' && String(r.supplier_id) !== selectedSupplierId) return false;
      if (selectedSoId !== 'ALL' && String(r.so_id) !== selectedSoId) return false;
      if (selectedStatus !== 'ALL' && r.status !== selectedStatus) return false;

      if (startDate || endDate) {
        const dStr = r.sale_date ? r.sale_date.slice(0, 10) : '';
        if (!dStr) return false;
        if (startDate && dStr < startDate) return false;
        if (endDate && dStr > endDate) return false;
      }

      if (q) {
        const hay = [
          r.requisition_code,
          r.supplier_name,
          r.supplier_code,
          `SUP-${r.supplier_id}`,
          String(r.supplier_id),
          r.so_name,
          r.so_code,
          String(r.so_id),
          r.district_name,
          r.product_name,
          r.sku,
          r.status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, selectedDistrictId, selectedSupplierId, selectedSoId, selectedStatus, startDate, endDate, searchQuery]);

  const totals = useMemo(() => {
    return filteredLogs.reduce(
      (acc, r) => {
        acc.cases += Number(r.quantity || 0);
        acc.oz += calculateTotalOunces(r.quantity, r.size_volume);
        acc.amount += Number(r.total_amount || 0);
        return acc;
      },
      { cases: 0, oz: 0, amount: 0 }
    );
  }, [filteredLogs]);

  const hasActiveFilters =
    selectedDistrictId !== 'ALL' ||
    selectedSupplierId !== 'ALL' ||
    selectedSoId !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedDistrictId('ALL');
    setSelectedSupplierId('ALL');
    setSelectedSoId('ALL');
    setSelectedStatus('ALL');
    setStartDate('');
    setEndDate('');
    setDatePreset('ALL');
    setSearchQuery('');
    setOpenCalendar(null);
  };

  const handleExportCSV = () => {
    const headers = [
      'Sale Date',
      'Requisition Code',
      'District',
      'Supplier ID',
      'Supplier Code',
      'Supplier Name',
      'SO ID',
      'SO Code',
      'SO Name',
      'Product Name',
      'Size',
      'Quantity (Cases)',
      'Unit Price (BDT)',
      'Total Amount (BDT)',
      'Status',
    ];
    let csv = 'data:text/csv;charset=utf-8,' + headers.map((h) => `"${h}"`).join(',') + '\n';
    filteredLogs.forEach((r) => {
      const row = [
        r.sale_date ? new Date(r.sale_date).toLocaleDateString('en-GB') : '',
        r.requisition_code,
        r.district_name,
        r.supplier_id,
        r.supplier_code,
        r.supplier_name,
        r.so_id,
        r.so_code,
        r.so_name,
        r.product_name,
        `${formatOunces(r.size_volume)} (${r.size_volume})`,
        r.quantity,
        Number(r.unit_price || 0).toFixed(2),
        Number(r.total_amount || 0).toFixed(2),
        r.status,
      ];
      csv += row.map((c) => `"${c}"`).join(',') + '\n';
    });
    csv +=
      [
        `"SUM TOTAL"`,
        `""`,
        `""`,
        `""`,
        `""`,
        `""`,
        `""`,
        `""`,
        `""`,
        `""`,
        `""`,
        `"${totals.cases}"`,
        `""`,
        `"${Number(totals.amount).toFixed(2)}"`,
        `""`,
      ].join(',') + '\n';

    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute('download', `supplier-to-so-logs-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar: Time, District, Supplier ID, SO ID, Status & Keyword */}
      <div className="bg-[#FFF9F0] rounded-2xl border border-[#D9CBB8] shadow-xs p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8DCCB]">
          {/* Time Presets */}
          <div className="inline-flex rounded-lg border border-[#D9CBB8] bg-white overflow-hidden self-start">
            {(
              [
                { key: 'ALL', label: 'View All' },
                { key: 'TODAY', label: 'Today' },
                { key: 'YESTERDAY', label: 'Yesterday' },
                { key: 'WEEK', label: 'Week' },
                { key: 'MONTH', label: 'Month' },
              ] as const
            ).map((item, idx) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleDatePreset(item.key)}
                className={`px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  idx > 0 ? 'border-l border-[#D9CBB8]' : ''
                } ${
                  datePreset === item.key
                    ? 'bg-[#1E3A2F] text-white'
                    : 'bg-white text-[#19241D] hover:bg-[#F2E6D5]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {hasActiveFilters && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EBF3ED] text-[#1E3A2F] border border-[#B8CBBE] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#1E3A2F]" /> Filtered View
              </span>
            )}
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F2E6D5] text-[#19241D] font-semibold text-xs border border-[#D9CBB8] transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#1E3A2F]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={fetchLogs}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F2E6D5] text-[#19241D] font-semibold text-xs border border-[#D9CBB8] transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Controls: District, Supplier ID, SO ID, Status, Search */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold text-[#4A5850] uppercase tracking-wider mb-1">
              District
            </label>
            <select
              value={selectedDistrictId}
              onChange={(e) => {
                setSelectedDistrictId(e.target.value);
                setSelectedSoId('ALL');
              }}
              className="w-full bg-white border border-[#D9CBB8] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#19241D] focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]/20 cursor-pointer"
            >
              <option value="ALL">All Districts ({districts.length})</option>
              {districts.map((d) => (
                <option key={d.district_id} value={String(d.district_id)}>
                  {d.district_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#4A5850] uppercase tracking-wider mb-1">
              Supplier ID
            </label>
            <select
              value={selectedSupplierId}
              onChange={(e) => {
                setSelectedSupplierId(e.target.value);
                setSelectedSoId('ALL');
              }}
              className="w-full bg-white border border-[#D9CBB8] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#19241D] focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]/20 cursor-pointer"
            >
              <option value="ALL">All Suppliers ({suppliers.length})</option>
              {suppliers.map((sup) => (
                <option key={sup.id} value={String(sup.id)}>
                  {sup.supplier_code} • {sup.business_name} (ID: {sup.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#4A5850] uppercase tracking-wider mb-1">
              SO ID
            </label>
            <select
              value={selectedSoId}
              onChange={(e) => setSelectedSoId(e.target.value)}
              className="w-full bg-white border border-[#D9CBB8] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#19241D] focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]/20 cursor-pointer"
            >
              <option value="ALL">All Sales Officers ({availableSos.length})</option>
              {availableSos.map((so) => (
                <option key={so.id} value={String(so.id)}>
                  {so.officer_code} • {so.name} (ID: {so.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#4A5850] uppercase tracking-wider mb-1">
              Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full bg-white border border-[#D9CBB8] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#19241D] focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]/20 cursor-pointer"
            >
              <option value="ALL">All Statuses ({statusOptions.length})</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#4A5850] uppercase tracking-wider mb-1">
              Search Keyword
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Supplier ID, SO ID, product, code..."
                className="w-full pl-8 pr-7 py-1.5 bg-white border border-[#D9CBB8] rounded-xl text-xs text-[#19241D] placeholder-[#8A948D] focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#19241D] cursor-pointer"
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
            <span className="text-[10px] font-bold text-[#4A5850] uppercase tracking-wider flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#1E3A2F]" /> Time Range:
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
                  ? 'bg-[#EBF3ED] border-[#1E3A2F] text-[#19241D] font-bold'
                  : 'bg-white border-[#D9CBB8] text-[#19241D] hover:bg-[#F2E6D5]/60'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#1E3A2F]" />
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
                  ? 'bg-[#EBF3ED] border-[#1E3A2F] text-[#19241D] font-bold'
                  : 'bg-white border-[#D9CBB8] text-[#19241D] hover:bg-[#F2E6D5]/60'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#1E3A2F]" />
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
                className="p-1.5 rounded-lg bg-white border border-[#D9CBB8] text-[#64748B] hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {openCalendar && (
              <div className="absolute left-0 top-full mt-2 z-50 w-72 rounded-2xl bg-white border border-[#D9CBB8] shadow-xl p-3.5">
                <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))
                    }
                    className="p-1 rounded-lg bg-[#FFF9F0] border border-[#D9CBB8] text-[#19241D] hover:bg-[#EBF3ED] cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <div className="text-xs font-black text-[#19241D]">
                      {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </div>
                    <div className="text-[10px] font-semibold text-[#1E3A2F]">
                      {openCalendar === 'start' ? 'Pick Start Date' : 'Pick End Date'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))
                    }
                    className="p-1 rounded-lg bg-[#FFF9F0] border border-[#D9CBB8] text-[#19241D] hover:bg-[#EBF3ED] cursor-pointer"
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
                              ? 'bg-[#1E3A2F] text-white'
                              : inRange
                              ? 'bg-[#CFE0D2] text-[#19241D]'
                              : 'bg-[#FFF9F0] text-[#19241D] hover:bg-[#EBF3ED]'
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
                    className="text-[11px] font-bold text-[#1E3A2F] hover:underline cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenCalendar(null)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-[#19241D] cursor-pointer"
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
              className="text-xs font-bold text-rose-700 hover:underline cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>
      </div>

      {/* Plain Bordered Table */}
      <div className="bg-[#FFF9F0] rounded-2xl border border-[#D9CBB8] shadow-xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-[#19241D] flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-[#1E3A2F]" />
              <span>Supplier to SO Logs</span>
            </h2>
            <p className="text-[11px] text-[#4A5850]">
              Exact breakdown of products sold by each Supplier to each Sales Officer with unit price, total amount, and district.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-[#1E3A2F] bg-[#EBF3ED] px-2.5 py-1 rounded-lg border border-[#B8CBBE]">
            {filteredLogs.length} records • {totals.cases.toLocaleString()} cases • ৳{formatMoney(totals.amount)}
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-[#4A5850]">Loading Supplier to SO sales logs...</div>
        ) : error ? (
          <div className="py-8 text-center text-xs text-rose-700">{error}</div>
        ) : (
          <div className="overflow-x-auto border border-[#D9CBB8] bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#1E3A2F] text-[#FFF9F0]">
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Requisition</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">District</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Supplier (ID)</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sales Officer (ID)</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Product &amp; Size</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Quantity</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Quantity Oz</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Unit Price</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Total Amount</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 px-4 text-center text-xs text-[#4A5850] border border-[#D9CBB8]">
                      No Supplier to SO sales records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((row) => (
                    <tr key={row.id} className="hover:bg-[#FAF5EE] transition-colors">
                      <td className="py-2 px-3 font-mono text-[#19241D] border border-[#D9CBB8] whitespace-nowrap">
                        {row.sale_date
                          ? new Date(row.sale_date).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-[#1E3A2F] border border-[#D9CBB8] whitespace-nowrap">
                        {row.requisition_code}
                      </td>
                      <td className="py-2 px-3 border border-[#D9CBB8] font-semibold text-[#19241D] whitespace-nowrap">
                        {row.district_name}
                      </td>
                      <td className="py-2 px-3 border border-[#D9CBB8]">
                        <div className="font-semibold text-[#19241D]">{row.supplier_name}</div>
                        <div className="text-[10px] font-mono text-[#4A5850]">
                          {row.supplier_code} (ID: {row.supplier_id})
                        </div>
                      </td>
                      <td className="py-2 px-3 border border-[#D9CBB8]">
                        <div className="font-semibold text-[#19241D]">{row.so_name}</div>
                        <div className="text-[10px] font-mono text-[#1E3A2F]">
                          {row.so_code} (ID: {row.so_id})
                        </div>
                      </td>
                      <td className="py-2 px-3 border border-[#D9CBB8]">
                        <div className="font-semibold text-[#19241D]">{row.product_name}</div>
                        <div className="text-[10px] font-mono text-[#4A5850]">
                          {row.sku ? `${row.sku} • ` : ''}
                          {formatOunces(row.size_volume)} ({row.size_volume})
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-[#19241D] border border-[#D9CBB8] whitespace-nowrap">
                        {row.quantity.toLocaleString()} cases
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-[#1E3A2F] border border-[#D9CBB8] whitespace-nowrap">
                        {formatTotalOunces(row.quantity, row.size_volume)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-[#4A5850] border border-[#D9CBB8] whitespace-nowrap">
                        ৳{formatMoney(row.unit_price)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-black text-[#1E3A2F] border border-[#D9CBB8] whitespace-nowrap">
                        ৳{formatMoney(row.total_amount)}
                      </td>
                      <td className="py-2 px-3 text-center border border-[#D9CBB8] whitespace-nowrap">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#EBF3ED] text-[#1E3A2F] border border-[#B8CBBE]">
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {filteredLogs.length > 0 && (
                <tfoot>
                  <tr className="bg-[#EBF3ED] font-mono text-xs font-black text-[#19241D]">
                    <td colSpan={6} className="py-2.5 px-3 border border-[#D9CBB8] uppercase text-[11px] text-[#1E3A2F]">
                      SUM TOTAL ({filteredLogs.length} Records)
                    </td>
                    <td className="py-2.5 px-3 text-right border border-[#D9CBB8] whitespace-nowrap">
                      {totals.cases.toLocaleString()} cases
                    </td>
                    <td className="py-2.5 px-3 text-right border border-[#D9CBB8] whitespace-nowrap text-[#1E3A2F]">
                      {totals.oz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                    </td>
                    <td className="py-2.5 px-3 border border-[#D9CBB8]" />
                    <td className="py-2.5 px-3 text-right border border-[#D9CBB8] whitespace-nowrap text-[#1E3A2F] text-sm">
                      ৳{formatMoney(totals.amount)}
                    </td>
                    <td className="py-2.5 px-3 border border-[#D9CBB8]" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default SuperadminSupplierToSoLogs;
