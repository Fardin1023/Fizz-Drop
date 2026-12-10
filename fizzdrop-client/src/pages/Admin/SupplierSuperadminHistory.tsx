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
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatOunces } from '../../utils/formatOunces';

interface LinkedSalesOfficer {
  id: number;
  name: string;
  officer_code: string;
}

interface SupplierOption {
  id: number;
  name: string;
}

interface SalesOfficerOption {
  id: number;
  name: string;
  officer_code: string;
  supplier_ids: number[];
}

interface SupplierHistoryRow {
  requisition_id: number;
  requisition_code: string;
  supplier_id: number;
  supplier_name: string;
  sales_officers: LinkedSalesOfficer[];
  purchase_date: string;
  status: string;
  product_id: number;
  product_name: string;
  brand: string;
  size_volume: string;
  sku: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

const MONTH_OPTIONS = [
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

const formatMoney = (val: number | string | undefined | null): string => {
  const num = Number(val ?? 0);
  return isNaN(num) ? '0.00' : num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const SupplierSuperadminHistory: React.FC = () => {
  const { token, user } = useAuth();
  const [rows, setRows] = useState<SupplierHistoryRow[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [salesOfficers, setSalesOfficers] = useState<SalesOfficerOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('ALL');
  const [selectedSoId, setSelectedSoId] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedProductName, setSelectedProductName] = useState<string>('ALL');
  const [selectedSize, setSelectedSize] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Calendar popover state
  const [openCalendar, setOpenCalendar] = useState<'start' | 'end' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  const fetchSupplierHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const uid = user?.user_id || 4;
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

      const [commRes, reqRes, mySoRes, prodRes] = await Promise.all([
        fetch('http://localhost:8080/api/admin/commercial-logs', { headers }).catch(() => null),
        fetch(`http://localhost:8080/api/v1/supplier/requisitions?userId=${uid}`, { headers }),
        fetch(`http://localhost:8080/api/v1/supplier/sales-officers?userId=${uid}`, { headers }).catch(() => null),
        fetch(`http://localhost:8080/api/products?userId=${uid}`),
      ]);

      if (!reqRes.ok && (!commRes || !commRes.ok)) {
        throw new Error(`Failed to fetch Supplier purchase history (HTTP ${reqRes.status})`);
      }

      const commData = commRes && commRes.ok ? await commRes.json() : null;
      const reqData = reqRes.ok ? await reqRes.json() : [];
      const mySoData = mySoRes && mySoRes.ok ? await mySoRes.json() : null;
      const prodData = prodRes.ok ? await prodRes.json() : [];

      const priceMap = new Map<number, number>();
      const sizeMap = new Map<number, string>();
      if (Array.isArray(prodData)) {
        prodData.forEach((p: any) => {
          const pid = Number(p.product_id);
          const sp = Number(p.supplier_price ?? p.base_price ?? 0);
          if (pid && !isNaN(sp)) priceMap.set(pid, sp);
          if (pid && p.size_volume) sizeMap.set(pid, String(p.size_volume));
        });
      }

      // Build Supplier Map
      const supplierMap = new Map<number, string>();
      const mySupplierId = Number(mySoData?.supplier_id || 0);
      const mySupplierName = String(mySoData?.business_name || '');
      if (mySupplierId && mySupplierName) {
        supplierMap.set(mySupplierId, mySupplierName);
      }
      if (Array.isArray(commData?.suppliers)) {
        commData.suppliers.forEach((s: any) => {
          const sid = Number(s.supplier_id ?? s.id);
          const sname = String(s.supplier_name ?? s.business_name ?? `Supplier #${sid}`);
          if (sid) supplierMap.set(sid, sname);
        });
      }

      // Build Sales Officer Map & Supplier -> SalesOfficers index
      const rawSos: any[] = [];
      if (Array.isArray(commData?.sales_officers)) {
        rawSos.push(...commData.sales_officers);
      }
      if (Array.isArray(mySoData?.sales_officers)) {
        rawSos.push(...mySoData.sales_officers);
      } else if (Array.isArray(mySoData)) {
        rawSos.push(...mySoData);
      }

      const soById = new Map<number, SalesOfficerOption>();
      rawSos.forEach((s: any) => {
        const id = Number(s.id ?? s.ID);
        if (!id) return;
        const name = String(s.name ?? s.NAME ?? `Sales Officer #${id}`);
        const officer_code = String(s.officer_code ?? s.OFFICER_CODE ?? `SO-${id}`);
        const supIds = new Set<number>(soById.get(id)?.supplier_ids || []);
        if (s.supplier_id != null && Number(s.supplier_id) > 0) {
          supIds.add(Number(s.supplier_id));
        }
        const allocStr = s.allocated_supplier_ids ?? s.ALLOCATED_SUPPLIER_IDS;
        if (allocStr) {
          String(allocStr)
            .split(',')
            .map((v) => Number(v.trim()))
            .filter((n) => !isNaN(n) && n > 0)
            .forEach((n) => supIds.add(n));
        }
        if (Array.isArray(s.allocated_suppliers)) {
          s.allocated_suppliers.forEach((asup: any) => {
            const asid = Number(asup?.id ?? asup?.supplier_id);
            if (asid > 0) supIds.add(asid);
          });
        }
        soById.set(id, {
          id,
          name,
          officer_code,
          supplier_ids: Array.from(supIds),
        });
      });

      const soList = Array.from(soById.values()).sort((a, b) => a.name.localeCompare(b.name));
      setSalesOfficers(soList);

      const supplierToSos = new Map<number, LinkedSalesOfficer[]>();
      soList.forEach((so) => {
        so.supplier_ids.forEach((sid) => {
          const list = supplierToSos.get(sid) || [];
          if (!list.some((x) => x.id === so.id)) {
            list.push({ id: so.id, name: so.name, officer_code: so.officer_code });
          }
          supplierToSos.set(sid, list);
        });
      });

      // Merge ledger rows from commercial-logs (all suppliers) + live supplier requisitions
      const rowKeyMap = new Map<string, SupplierHistoryRow>();

      if (Array.isArray(commData?.supplier_purchase_ledger)) {
        commData.supplier_purchase_ledger.forEach((item: any) => {
          const reqId = Number(item.requisition_id ?? item.REQUISITION_ID ?? 0);
          const pid = Number(item.product_id ?? item.PRODUCT_ID ?? 0);
          const sid = Number(item.supplier_id ?? item.SUPPLIER_ID ?? (mySupplierId || 1));
          const sname = String(
            item.supplier_name ?? item.SUPPLIER_NAME ?? supplierMap.get(sid) ?? `Supplier #${sid}`
          );
          if (sid && sname) supplierMap.set(sid, sname);

          const qty = Number(item.quantity ?? item.QUANTITY ?? 0);
          const unitPrice = Number(item.unit_price ?? item.UNIT_PRICE ?? priceMap.get(pid) ?? 0);
          const totalPrice = Number(item.total_price ?? item.TOTAL_PRICE ?? qty * unitPrice);
          const sizeVol = String(item.size_volume ?? item.SIZE_VOLUME ?? sizeMap.get(pid) ?? 'Standard');
          const key = `${reqId}-${pid}`;

          rowKeyMap.set(key, {
            requisition_id: reqId,
            requisition_code: String(item.requisition_code ?? item.REQUISITION_CODE ?? `REQ-${reqId}`),
            supplier_id: sid,
            supplier_name: sname,
            sales_officers: supplierToSos.get(sid) || [],
            purchase_date: String(item.purchase_date ?? item.PURCHASE_DATE ?? ''),
            status: String(item.status ?? item.STATUS ?? 'APPROVED'),
            product_id: pid,
            product_name: String(item.product_name ?? item.PRODUCT_NAME ?? `Product #${pid}`).trim(),
            brand: String(item.brand ?? item.BRAND ?? ''),
            size_volume: sizeVol,
            sku: String(item.sku ?? item.SKU ?? `SKU-${pid}`),
            quantity: qty,
            unit_price: unitPrice,
            total_price: totalPrice,
          });
        });
      }

      if (Array.isArray(reqData)) {
        reqData.forEach((req: any) => {
          const reqId = Number(req.id);
          const sid = Number(req.supplier_id || mySupplierId || 1);
          const sname = String(
            req.supplier_name || supplierMap.get(sid) || mySupplierName || `Supplier #${sid}`
          );
          if (sid && sname) supplierMap.set(sid, sname);

          const items = Array.isArray(req.items) ? req.items : [];
          items.forEach((it: any) => {
            const pid = Number(it.product_id);
            const qty = Number(it.approved_quantity ?? it.requested_quantity ?? 0);
            const unitPrice = priceMap.get(pid) ?? Number(it.base_price ?? 0);
            const prodName = `${it.brand || ''} ${it.flavor_variant || ''}`.trim() || `Product #${pid}`;
            const sizeVol = String(it.size_volume || sizeMap.get(pid) || 'Standard');
            const key = `${reqId}-${pid}`;

            rowKeyMap.set(key, {
              requisition_id: reqId,
              requisition_code: String(req.requisition_code || `REQ-${req.id}`),
              supplier_id: sid,
              supplier_name: sname,
              sales_officers: supplierToSos.get(sid) || [],
              purchase_date: String(req.created_at || ''),
              status: String(req.status || 'PENDING'),
              product_id: pid,
              product_name: prodName,
              brand: String(it.brand || ''),
              size_volume: sizeVol,
              sku: String(it.sku || `SKU-${pid}`),
              quantity: qty,
              unit_price: unitPrice,
              total_price: qty * unitPrice,
            });
          });
        });
      }

      const supplierList: SupplierOption[] = Array.from(supplierMap.entries())
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name));
      setSuppliers(supplierList);

      const merged = Array.from(rowKeyMap.values()).sort((a, b) =>
        (b.purchase_date || '').localeCompare(a.purchase_date || '')
      );
      setRows(merged);
    } catch (err: any) {
      console.error('Error loading Supplier history:', err);
      setError(err.message || 'Unable to load Supplier purchase history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSupplierHistory();
  }, [user?.user_id]);

  const handleDatePreset = (preset: 'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH') => {
    setDatePreset(preset);
    setOpenCalendar(null);
    const now = new Date();
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    const formatDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (preset === 'ALL') {
      setStartDate('');
      setEndDate('');
    } else {
      setSelectedMonth('ALL');
      setSelectedYear('ALL');
      if (preset === 'TODAY') {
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
    }
  };

  const availableSuppliers = useMemo(() => {
    if (selectedSoId === 'ALL') return suppliers;
    const so = salesOfficers.find((s) => String(s.id) === selectedSoId);
    if (!so) return suppliers;
    return suppliers.filter((sup) => so.supplier_ids.includes(sup.id));
  }, [suppliers, salesOfficers, selectedSoId]);

  const availableSalesOfficers = useMemo(() => {
    if (selectedSupplierId === 'ALL') return salesOfficers;
    const sid = Number(selectedSupplierId);
    return salesOfficers.filter((so) => so.supplier_ids.includes(sid));
  }, [salesOfficers, selectedSupplierId]);

  const yearOptions = useMemo(() => {
    const years = new Set<string>();
    const currentYr = String(new Date().getFullYear());
    years.add(currentYr);
    rows.forEach((r) => {
      if (r.purchase_date && r.purchase_date.length >= 4) {
        const y = r.purchase_date.slice(0, 4);
        if (/^\d{4}$/.test(y)) years.add(y);
      }
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [rows]);

  const productNameOptions = useMemo(() => {
    return Array.from(new Set(rows.map((r) => r.product_name).filter(Boolean))).sort();
  }, [rows]);

  const productSizeOptions = useMemo(() => {
    return Array.from(new Set(rows.map((r) => r.size_volume).filter(Boolean))).sort();
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (selectedSupplierId !== 'ALL' && String(r.supplier_id) !== selectedSupplierId) return false;
      if (selectedSoId !== 'ALL') {
        const matchesSo = r.sales_officers.some((so) => String(so.id) === selectedSoId);
        if (!matchesSo) return false;
      }
      if (selectedProductName !== 'ALL' && r.product_name !== selectedProductName) return false;
      if (selectedSize !== 'ALL' && r.size_volume !== selectedSize) return false;

      if (selectedYear !== 'ALL' || selectedMonth !== 'ALL') {
        const dStr = r.purchase_date ? r.purchase_date.slice(0, 10) : '';
        if (dStr.length < 7) return false;
        const yr = dStr.slice(0, 4);
        const mo = dStr.slice(5, 7);
        if (selectedYear !== 'ALL' && yr !== selectedYear) return false;
        if (selectedMonth !== 'ALL' && mo !== selectedMonth) return false;
      }

      if (startDate || endDate) {
        const dStr = r.purchase_date ? r.purchase_date.slice(0, 10) : '';
        if (!dStr) return false;
        if (startDate && dStr < startDate) return false;
        if (endDate && dStr > endDate) return false;
      }

      if (q) {
        const soNames = r.sales_officers.map((so) => `${so.name} ${so.officer_code}`).join(' ');
        const hay = [
          r.requisition_code,
          r.supplier_name,
          soNames,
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
  }, [
    rows,
    selectedSupplierId,
    selectedSoId,
    selectedMonth,
    selectedYear,
    selectedProductName,
    selectedSize,
    startDate,
    endDate,
    searchQuery,
  ]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => {
        acc.cases += Number(r.quantity || 0);
        acc.worth += Number(r.total_price || 0);
        return acc;
      },
      { cases: 0, worth: 0 }
    );
  }, [filteredRows]);

  const hasActiveFilters =
    selectedSupplierId !== 'ALL' ||
    selectedSoId !== 'ALL' ||
    selectedMonth !== 'ALL' ||
    selectedYear !== 'ALL' ||
    selectedProductName !== 'ALL' ||
    selectedSize !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedSupplierId('ALL');
    setSelectedSoId('ALL');
    setSelectedMonth('ALL');
    setSelectedYear('ALL');
    setSelectedProductName('ALL');
    setSelectedSize('ALL');
    setStartDate('');
    setEndDate('');
    setDatePreset('ALL');
    setSearchQuery('');
    setOpenCalendar(null);
  };

  const selectedSoObj = useMemo(
    () => (selectedSoId === 'ALL' ? null : salesOfficers.find((s) => String(s.id) === selectedSoId) || null),
    [salesOfficers, selectedSoId]
  );

  const selectedSupplierObj = useMemo(
    () => (selectedSupplierId === 'ALL' ? null : suppliers.find((s) => String(s.id) === selectedSupplierId) || null),
    [suppliers, selectedSupplierId]
  );

  const activePeriodLabel = useMemo(() => {
    const mObj = MONTH_OPTIONS.find((m) => m.value === selectedMonth);
    if (mObj && selectedYear !== 'ALL') return `${mObj.label} ${selectedYear}`;
    if (mObj) return mObj.label;
    if (selectedYear !== 'ALL') return `Year ${selectedYear}`;
    if (startDate || endDate) return `${startDate || '...'} to ${endDate || '...'}`;
    return 'All Time';
  }, [selectedMonth, selectedYear, startDate, endDate]);

  const formatRowSalesOfficers = (row: SupplierHistoryRow): string => {
    if (selectedSoObj) {
      return `${selectedSoObj.name} (${selectedSoObj.officer_code})`;
    }
    if (row.sales_officers.length === 0) {
      return 'Unassigned SO';
    }
    return row.sales_officers.map((so) => `${so.name} (${so.officer_code})`).join(', ');
  };

  const handleExportCSV = () => {
    const headers = [
      'Purchase Date',
      'Requisition Code',
      'Supplier',
      'Sales Officer',
      'Product Name',
      'SKU',
      'Product Size',
      'Stocks Purchased (Cases)',
      'Unit Price (BDT)',
      'Amount Spent (BDT)',
      'Status',
    ];
    let csv = 'data:text/csv;charset=utf-8,' + headers.map((h) => `"${h}"`).join(',') + '\n';
    filteredRows.forEach((r) => {
      const row = [
        r.purchase_date ? new Date(r.purchase_date).toLocaleDateString('en-GB') : '',
        r.requisition_code,
        r.supplier_name,
        formatRowSalesOfficers(r),
        r.product_name,
        r.sku,
        `${formatOunces(r.size_volume)} (${r.size_volume})`,
        r.quantity,
        Number(r.unit_price || 0).toFixed(2),
        Number(r.total_price || 0).toFixed(2),
        r.status,
      ];
      csv += row.map((c) => `"${c}"`).join(',') + '\n';
    });
    // Append sum total row to CSV as well
    csv +=
      [
        `"SUM TOTAL (${activePeriodLabel})"`,
        `""`,
        `"${selectedSupplierObj ? selectedSupplierObj.name : 'All Matching Suppliers'}"`,
        `"${selectedSoObj ? `${selectedSoObj.name} (${selectedSoObj.officer_code})` : 'All Matching Sales Officers'}"`,
        `""`,
        `""`,
        `""`,
        `"${totals.cases}"`,
        `""`,
        `"${Number(totals.worth).toFixed(2)}"`,
        `""`,
      ].join(',') + '\n';

    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute('download', `supplier-history-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar: Date Presets, Supplier, Sales Officer, Month, Year, Product, Size & Calendar */}
      <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-xs p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          {/* Segmented Bar: View All | Today | Yesterday | Week | Month */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white overflow-hidden self-start">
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
            <button
              type="button"
              onClick={fetchSupplierHistory}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-zinc-800 font-semibold text-xs border border-slate-200 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Row 1 Filters: Sales Officer, Supplier, Month, Year */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Sales Officer
            </label>
            <select
              value={selectedSoId}
              onChange={(e) => {
                const nextSo = e.target.value;
                setSelectedSoId(nextSo);
                if (nextSo !== 'ALL' && selectedSupplierId !== 'ALL') {
                  const so = salesOfficers.find((s) => String(s.id) === nextSo);
                  if (so && !so.supplier_ids.includes(Number(selectedSupplierId))) {
                    setSelectedSupplierId('ALL');
                  }
                }
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All Sales Officers ({availableSalesOfficers.length})</option>
              {availableSalesOfficers.map((so) => (
                <option key={so.id} value={String(so.id)}>
                  {so.name} ({so.officer_code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Supplier
            </label>
            <select
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All Suppliers ({availableSuppliers.length})</option>
              {availableSuppliers.map((sup) => (
                <option key={sup.id} value={String(sup.id)}>
                  {sup.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Month
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                if (e.target.value !== 'ALL') {
                  setStartDate('');
                  setEndDate('');
                  setDatePreset('CUSTOM');
                } else if (selectedYear === 'ALL') {
                  setDatePreset('ALL');
                }
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All Months</option>
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Year
            </label>
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(e.target.value);
                if (e.target.value !== 'ALL') {
                  setStartDate('');
                  setEndDate('');
                  setDatePreset('CUSTOM');
                } else if (selectedMonth === 'ALL') {
                  setDatePreset('ALL');
                }
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All Years</option>
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 2 Filters: Product Name, Product Size, Search */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Product Name
            </label>
            <select
              value={selectedProductName}
              onChange={(e) => setSelectedProductName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All Products ({productNameOptions.length})</option>
              {productNameOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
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
              <option value="ALL">All Sizes ({productSizeOptions.length})</option>
              {productSizeOptions.map((sz) => (
                <option key={sz} value={sz}>
                  {formatOunces(sz)} ({sz})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Search Keyword
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search supplier, sales officer, requisition code, product, or SKU..."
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
              <Calendar className="w-3.5 h-3.5 text-[#1B4332]" /> Custom Dates:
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
                            setSelectedMonth('ALL');
                            setSelectedYear('ALL');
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
                      setSelectedMonth('ALL');
                      setSelectedYear('ALL');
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

      {/* Plain Bordered Table with Supplier, Sales Officer, Stock Amount, Spend & Sum Total Footer */}
      <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-zinc-900">Supplier History</h2>
            <p className="text-[11px] text-slate-500">
              Stocks purchased from Superadmin by supplier for each Sales Officer, including monthly/yearly total spend.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
            {filteredRows.length} records • {totals.cases.toLocaleString()} cases • ৳{formatMoney(totals.worth)}
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading Supplier purchase history...</div>
        ) : error ? (
          <div className="py-8 text-center text-xs text-rose-600">{error}</div>
        ) : (
          <div className="overflow-x-auto border border-slate-300">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#1B4332] text-white">
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Purchase Date</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Requisition</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Supplier</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sales Officer</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Product &amp; Size</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">
                    Stocks Purchased
                  </th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">
                    Unit Price
                  </th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">
                    Amount Spent
                  </th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-300">
                      No Supplier purchase records match the selected Sales Officer, Supplier, or Month/Year filters.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, idx) => {
                    const displaySos = selectedSoObj ? [selectedSoObj] : row.sales_officers;
                    return (
                      <tr
                        key={`${row.requisition_id}-${row.product_id}-${idx}`}
                        className="hover:bg-emerald-50/40 transition-colors"
                      >
                        <td className="py-2 px-3 font-mono text-zinc-900 border border-slate-300 whitespace-nowrap">
                          {row.purchase_date
                            ? new Date(row.purchase_date).toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                          {row.requisition_code}
                        </td>
                        <td className="py-2 px-3 border border-slate-300 font-semibold text-zinc-900">
                          {row.supplier_name}
                        </td>
                        <td className="py-2 px-3 border border-slate-300">
                          {displaySos.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {displaySos.map((so) => (
                                <span
                                  key={so.id}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-zinc-900 border border-slate-200 text-[11px] font-semibold"
                                >
                                  <span>{so.name}</span>
                                  <span className="font-mono text-[10px] text-[#1B4332]">({so.officer_code})</span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Unassigned SO</span>
                          )}
                        </td>
                        <td className="py-2 px-3 border border-slate-300">
                          <div className="font-semibold text-zinc-900">{row.product_name}</div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {row.sku} • {formatOunces(row.size_volume)} ({row.size_volume})
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-zinc-900 border border-slate-300 whitespace-nowrap">
                          {row.quantity.toLocaleString()} cases
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 border border-slate-300 whitespace-nowrap">
                          ৳{formatMoney(row.unit_price)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                          ৳{formatMoney(row.total_price)}
                        </td>
                        <td className="py-2 px-3 text-center border border-slate-300 whitespace-nowrap">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200">
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {filteredRows.length > 0 && (
                <tfoot>
                  <tr className="bg-emerald-50 font-mono text-xs font-black text-zinc-900">
                    <td colSpan={5} className="py-2.5 px-3 border border-slate-300">
                      <span className="uppercase text-[11px] text-[#1B4332]">SUM TOTAL</span>
                      <span className="ml-2 font-sans font-semibold text-[11px] text-slate-700">
                        ({selectedSupplierObj ? selectedSupplierObj.name : 'All Matching Suppliers'} •{' '}
                        {selectedSoObj ? `${selectedSoObj.name} (${selectedSoObj.officer_code})` : 'All Matching Sales Officers'} •{' '}
                        {activePeriodLabel})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right border border-slate-300 whitespace-nowrap text-zinc-900">
                      {totals.cases.toLocaleString()} cases
                    </td>
                    <td className="py-2.5 px-3 border border-slate-300" />
                    <td className="py-2.5 px-3 text-right border border-slate-300 whitespace-nowrap text-[#1B4332] text-sm">
                      ৳{formatMoney(totals.worth)}
                    </td>
                    <td className="py-2.5 px-3 border border-slate-300" />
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

export default SupplierSuperadminHistory;
