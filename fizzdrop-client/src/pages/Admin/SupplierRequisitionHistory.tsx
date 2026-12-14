import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Package,
  Truck,
  Users,
  Search,
  X,
  FileSpreadsheet,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatOunces, formatTotalOunces, calculateTotalOunces } from '../../utils/formatOunces';

interface SupplierRequisitionHistoryProps {
  onNewRequisitionClick?: () => void;
}

interface SoPurchaseRow {
  id: number;
  requisition_code: string;
  purchase_date: string;
  sales_officer_id: number;
  sales_officer_name: string;
  sales_officer_code: string;
  product_id: number;
  product_name: string;
  size_volume: string;
  sku: string;
  quantity: number;
  unit_price: number;
  total_amount: number;
  status: string;
}

interface DeliveryOutletRow {
  dispatch_id: number;
  dispatch_code: string;
  delivery_date: string;
  delivery_team_id: number;
  team_name: string;
  vehicle_registration_no: string;
  driver_name: string;
  sales_officer_id: number | null;
  outlet_id: number | null;
  outlet_name: string;
  sub_route: string;
  product_id: number;
  product_name: string;
  size_volume: string;
  sku: string;
  delivered_cases: number;
  unit_price: number;
  stop_status: string;
}

const formatMoney = (val: number | string | undefined | null): string => {
  const num = Number(val ?? 0);
  return isNaN(num) ? '0.00' : num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const SupplierRequisitionHistory: React.FC<SupplierRequisitionHistoryProps> = () => {
  const { token, user } = useAuth();
  const [soPurchases, setSoPurchases] = useState<SoPurchaseRow[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryOutletRow[]>([]);
  const [salesOfficers, setSalesOfficers] = useState<Array<{ id: number; name: string; officer_code: string }>>([]);
  const [deliveryTeams, setDeliveryTeams] = useState<Array<{ id: number; team_name: string; vehicle_registration_no: string }>>([]);
  const [products, setProducts] = useState<Array<{ product_id: number; name: string; size_volume: string; sku: string }>>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedSoId, setSelectedSoId] = useState<string>('ALL');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('ALL');
  const [selectedProductId, setSelectedProductId] = useState<string>('ALL');
  const [selectedSize, setSelectedSize] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Calendar popover
  const [openCalendar, setOpenCalendar] = useState<'start' | 'end' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  const fetchAllOrderHistory = async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const uid = user?.user_id || 4;
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

      const [reqRes, dispRes, soRes, teamRes, prodRes] = await Promise.all([
        fetch(`http://localhost:8080/api/inventory/supplier/outlet-requisitions?userId=${uid}`, { headers }),
        fetch(`http://localhost:8080/api/v1/delivery/dispatches?userId=${uid}`, { headers }),
        fetch(`http://localhost:8080/api/v1/supplier/sales-officers?userId=${uid}`, { headers }),
        fetch(`http://localhost:8080/api/v1/delivery/teams?userId=${uid}`, { headers }),
        fetch(`http://localhost:8080/api/products?userId=${uid}`),
      ]);

      const prodData = prodRes.ok ? await prodRes.json() : [];
      const prodMap = new Map<number, { name: string; size_volume: string; sku: string }>();
      const prodList: Array<{ product_id: number; name: string; size_volume: string; sku: string }> = [];
      if (Array.isArray(prodData)) {
        prodData.forEach((p: any) => {
          const pid = Number(p.product_id);
          const name = `${p.brand || ''} ${p.flavor_variant || ''}`.trim() || `Product #${pid}`;
          const size_volume = String(p.size_volume || 'Standard');
          const sku = String(p.sku || `SKU-${pid}`);
          if (pid) {
            prodMap.set(pid, { name, size_volume, sku });
            prodList.push({ product_id: pid, name, size_volume, sku });
          }
        });
      }
      setProducts(prodList);

      const soData = soRes.ok ? await soRes.json() : [];
      const soMap = new Map<number, { name: string; officer_code: string }>();
      const soList: Array<{ id: number; name: string; officer_code: string }> = [];
      if (Array.isArray(soData)) {
        soData.forEach((s: any) => {
          const id = Number(s.id ?? s.ID);
          const name = String(s.name ?? s.NAME ?? `SO #${id}`);
          const officer_code = String(s.officer_code ?? s.OFFICER_CODE ?? `SO-${id}`);
          if (id) {
            soMap.set(id, { name, officer_code });
            soList.push({ id, name, officer_code });
          }
        });
      }
      setSalesOfficers(soList);

      const teamData = teamRes.ok ? await teamRes.json() : [];
      const teamList: Array<{ id: number; team_name: string; vehicle_registration_no: string }> = [];
      if (Array.isArray(teamData)) {
        teamData.forEach((t: any) => {
          const id = Number(t.id ?? t.ID);
          if (id) {
            teamList.push({
              id,
              team_name: String(t.team_name ?? t.TEAM_NAME ?? `Team #${id}`),
              vehicle_registration_no: String(t.vehicle_registration_no ?? t.VEHICLE_REGISTRATION_NO ?? ''),
            });
          }
        });
      }
      setDeliveryTeams(teamList);

      // 1. Parse SO Purchases
      const reqData = reqRes.ok ? await reqRes.json() : [];
      const parsedSoRows: SoPurchaseRow[] = [];
      if (Array.isArray(reqData)) {
        reqData.forEach((r: any) => {
          const reqCode = String(r.requisition_code ?? r.REQUISITION_CODE ?? '');
          const isSo = (Boolean(r.is_so_purchase ?? r.IS_SO_PURCHASE) || reqCode.startsWith('SO-REQ-')) && !reqCode.startsWith('OUT-');
          const soId = Number(r.sales_officer_id ?? r.SALES_OFFICER_ID ?? 0);
          if (!isSo) return;

          const pid = Number(r.product_id ?? r.PRODUCT_ID ?? 0);
          const pMeta = prodMap.get(pid);
          const soMeta = soMap.get(soId);
          const qty = Number(r.quantity ?? r.QUANTITY ?? 0);
          const unitPrice = Number(r.unit_price ?? r.UNIT_PRICE ?? 0);
          const totalAmount = Number(r.total_amount ?? r.TOTAL_AMOUNT ?? qty * unitPrice);

          parsedSoRows.push({
            id: Number(r.id ?? r.ID ?? 0),
            requisition_code: reqCode || `SO-REQ-${r.id}`,
            purchase_date: String(r.created_date ?? r.CREATED_DATE ?? r.created_at ?? ''),
            sales_officer_id: soId,
            sales_officer_name: String(r.sales_officer_name ?? r.SALES_OFFICER_NAME ?? soMeta?.name ?? `SO #${soId}`),
            sales_officer_code: String(r.sales_officer_code ?? r.SALES_OFFICER_CODE ?? soMeta?.officer_code ?? `SO-${soId}`),
            product_id: pid,
            product_name: String(r.product_name ?? r.PRODUCT_NAME ?? pMeta?.name ?? `Product #${pid}`),
            size_volume: String(r.size_volume ?? pMeta?.size_volume ?? 'Standard'),
            sku: String(r.sku ?? pMeta?.sku ?? `SKU-${pid}`),
            quantity: qty,
            unit_price: unitPrice,
            total_amount: totalAmount,
            status: String(r.status ?? r.STATUS ?? 'PENDING').toUpperCase(),
          });
        });
      }
      parsedSoRows.sort((a, b) => (b.purchase_date || '').localeCompare(a.purchase_date || ''));
      setSoPurchases(parsedSoRows);

      // 2. Parse Delivery Dispatches -> Outlet Deliveries
      const dispData = dispRes.ok ? await dispRes.json() : [];
      const parsedDeliveries: DeliveryOutletRow[] = [];
      if (Array.isArray(dispData)) {
        dispData.forEach((d: any) => {
          const dispatchId = Number(d.id ?? d.ID ?? 0);
          const dispatchCode = String(d.dispatch_code ?? d.DISPATCH_CODE ?? `DSP-${dispatchId}`);
          const teamId = Number(d.delivery_team_id ?? d.DELIVERY_TEAM_ID ?? 0);
          const teamName = String(d.team_name ?? d.TEAM_NAME ?? `Team #${teamId}`);
          const vehicleNo = String(d.vehicle_registration_no ?? d.VEHICLE_REGISTRATION_NO ?? '');
          const driverName = String(d.driver_name ?? d.DRIVER_NAME ?? '');
          const tripStatus = String(d.status ?? d.STATUS ?? 'DISPATCHED').toUpperCase();
          const tripDate = String(d.delivered_at ?? d.DELIVERED_AT ?? d.dispatched_at ?? d.DISPATCHED_AT ?? d.created_at ?? '');

          let items: any[] = [];
          if (Array.isArray(d.items)) {
            items = d.items;
          } else if (typeof (d.items_json ?? d.ITEMS_JSON) === 'string') {
            try {
              items = JSON.parse(d.items_json ?? d.ITEMS_JSON);
            } catch {
              items = [];
            }
          }

          items.forEach((it: any) => {
            if (it.is_cancelled || String(it.stop_status || '').toUpperCase() === 'REALLOCATED') {
              return;
            }
            const pid = Number(it.product_id ?? 0);
            const pMeta = prodMap.get(pid);
            const stopStatus = String(
              it.outlet_confirmation_status || it.stop_status || tripStatus
            ).toUpperCase();
            const casesDelivered = Number(
              it.driver_delivered_cases ?? it.assigned_cases ?? it.demanded_cases ?? 0
            );
            const itemDate = String(
              it.outlet_confirmed_at ?? it.driver_delivered_at ?? tripDate
            );

            parsedDeliveries.push({
              dispatch_id: dispatchId,
              dispatch_code: dispatchCode,
              delivery_date: itemDate,
              delivery_team_id: teamId,
              team_name: teamName,
              vehicle_registration_no: vehicleNo,
              driver_name: driverName,
              sales_officer_id: it.sales_officer_id ? Number(it.sales_officer_id) : null,
              outlet_id: it.outlet_id ? Number(it.outlet_id) : null,
              outlet_name: String(it.outlet_name || `Outlet #${it.outlet_id ?? ''}`),
              sub_route: String(it.sub_route || d.sub_route || d.SUB_ROUTE || '—'),
              product_id: pid,
              product_name: String(it.product_name || pMeta?.name || `Product #${pid}`),
              size_volume: String(it.size_volume || pMeta?.size_volume || 'Standard'),
              sku: String(it.sku || pMeta?.sku || `SKU-${pid}`),
              delivered_cases: casesDelivered,
              unit_price: Number(it.unit_price ?? 0),
              stop_status: stopStatus,
            });
          });
        });
      }
      parsedDeliveries.sort((a, b) => (b.delivery_date || '').localeCompare(a.delivery_date || ''));
      setDeliveries(parsedDeliveries);
    } catch (err: any) {
      console.error('Error fetching supplier order history:', err);
      if (!silent) setError(err.message || 'Unable to load supplier order & delivery history.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllOrderHistory();

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('fizzdrop_realtime_events');
      bc.onmessage = (event) => {
        const t = event.data?.type;
        if (
          t === 'FLEET_DELIVERY_DISPATCHED' ||
          t === 'FLEET_STOP_DELIVERED' ||
          t === 'OUTLET_DELIVERY_CONFIRMED' ||
          t === 'FLEET_TRIP_COMPLETED' ||
          t === 'DELIVERY_STATUS_UPDATED' ||
          t === 'DELIVERY_ORDER_CANCELLED' ||
          t === 'SO_STOCK_PURCHASED' ||
          t === 'SO_STOCK_REQUEST_FOR_OUTLET'
        ) {
          fetchAllOrderHistory(true);
        }
      };
    } catch {}

    const pollInterval = setInterval(() => {
      fetchAllOrderHistory(true);
    }, 4000);

    return () => {
      clearInterval(pollInterval);
      if (bc) bc.close();
    };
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
    const set = new Set<string>();
    products.forEach((p) => p.size_volume && set.add(p.size_volume));
    soPurchases.forEach((r) => r.size_volume && set.add(r.size_volume));
    deliveries.forEach((d) => d.size_volume && set.add(d.size_volume));
    return Array.from(set).sort();
  }, [products, soPurchases, deliveries]);

  const soOptions = useMemo(() => {
    const map = new Map<number, { id: number; name: string; officer_code: string }>();
    salesOfficers.forEach((s) => map.set(s.id, s));
    soPurchases.forEach((r) => {
      if (r.sales_officer_id && !map.has(r.sales_officer_id)) {
        map.set(r.sales_officer_id, {
          id: r.sales_officer_id,
          name: r.sales_officer_name,
          officer_code: r.sales_officer_code,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.id - b.id);
  }, [salesOfficers, soPurchases]);

  const teamOptions = useMemo(() => {
    const map = new Map<number, { id: number; team_name: string; vehicle_registration_no: string }>();
    deliveryTeams.forEach((t) => map.set(t.id, t));
    deliveries.forEach((d) => {
      if (d.delivery_team_id && !map.has(d.delivery_team_id)) {
        map.set(d.delivery_team_id, {
          id: d.delivery_team_id,
          team_name: d.team_name,
          vehicle_registration_no: d.vehicle_registration_no,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.id - b.id);
  }, [deliveryTeams, deliveries]);

  const filteredSoPurchases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return soPurchases.filter((r) => {
      if (selectedSoId !== 'ALL' && String(r.sales_officer_id) !== selectedSoId) return false;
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
          String(r.sales_officer_id),
          r.sales_officer_name,
          r.sales_officer_code,
          String(r.product_id),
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
  }, [soPurchases, selectedSoId, selectedProductId, selectedSize, startDate, endDate, searchQuery]);

  const filteredDeliveries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deliveries.filter((d) => {
      if (selectedSoId !== 'ALL' && String(d.sales_officer_id ?? '') !== selectedSoId) return false;
      if (selectedTeamId !== 'ALL' && String(d.delivery_team_id) !== selectedTeamId) return false;
      if (selectedProductId !== 'ALL' && String(d.product_id) !== selectedProductId) return false;
      if (selectedSize !== 'ALL' && d.size_volume !== selectedSize) return false;
      if (startDate || endDate) {
        const dStr = d.delivery_date ? d.delivery_date.slice(0, 10) : '';
        if (!dStr) return false;
        if (startDate && dStr < startDate) return false;
        if (endDate && dStr > endDate) return false;
      }
      if (q) {
        const hay = [
          d.dispatch_code,
          String(d.delivery_team_id),
          d.team_name,
          d.vehicle_registration_no,
          d.driver_name,
          String(d.sales_officer_id ?? ''),
          d.outlet_name,
          String(d.product_id),
          d.product_name,
          d.sku,
          d.size_volume,
          d.stop_status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deliveries, selectedSoId, selectedTeamId, selectedProductId, selectedSize, startDate, endDate, searchQuery]);

  const soTotals = useMemo(() => {
    return filteredSoPurchases.reduce(
      (acc, r) => {
        acc.cases += Number(r.quantity || 0);
        acc.oz += calculateTotalOunces(r.quantity, r.size_volume);
        acc.worth += Number(r.total_amount || 0);
        return acc;
      },
      { cases: 0, oz: 0, worth: 0 }
    );
  }, [filteredSoPurchases]);

  const deliveryTotals = useMemo(() => {
    return filteredDeliveries.reduce(
      (acc, d) => {
        acc.cases += Number(d.delivered_cases || 0);
        acc.oz += calculateTotalOunces(d.delivered_cases, d.size_volume);
        acc.worth += Number(d.delivered_cases || 0) * Number(d.unit_price || 0);
        return acc;
      },
      { cases: 0, oz: 0, worth: 0 }
    );
  }, [filteredDeliveries]);

  const hasActiveFilters =
    selectedSoId !== 'ALL' ||
    selectedTeamId !== 'ALL' ||
    selectedProductId !== 'ALL' ||
    selectedSize !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedSoId('ALL');
    setSelectedTeamId('ALL');
    setSelectedProductId('ALL');
    setSelectedSize('ALL');
    setStartDate('');
    setEndDate('');
    setDatePreset('ALL');
    setSearchQuery('');
    setOpenCalendar(null);
  };

  const handleExportCSV = () => {
    let csv = 'data:text/csv;charset=utf-8,';
    csv += '"--- SO STOCK PURCHASES ---"\n';
    csv += '"Purchase Date","Order Code","SO ID","SO Name","Product ID","Product Name","Size","Quantity (Cases)","Rate (BDT)","Total Worth (BDT)","Status"\n';
    filteredSoPurchases.forEach((r) => {
      csv += [
        r.purchase_date ? new Date(r.purchase_date).toLocaleDateString('en-GB') : '',
        r.requisition_code,
        r.sales_officer_id,
        r.sales_officer_name,
        r.product_id,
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

    csv += '\n"--- DELIVERED TO OUTLETS VIA DELIVERY TEAMS ---"\n';
    csv += '"Delivery Date","Dispatch Code","Delivery Team ID","Delivery Team","Vehicle","SO ID","Outlet","Product ID","Product Name","Size","Cases Delivered","Status"\n';
    filteredDeliveries.forEach((d) => {
      csv += [
        d.delivery_date ? new Date(d.delivery_date).toLocaleDateString('en-GB') : '',
        d.dispatch_code,
        d.delivery_team_id,
        d.team_name,
        d.vehicle_registration_no,
        d.sales_officer_id ?? '',
        d.outlet_name,
        d.product_id,
        d.product_name,
        `${formatOunces(d.size_volume)} (${d.size_volume})`,
        d.delivered_cases,
        d.stop_status,
      ]
        .map((c) => `"${c}"`)
        .join(',') + '\n';
    });

    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute('download', `supplier-order-delivery-history-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* Segmented Date Buttons + Filter Controls (SO ID, Delivery Team ID, Product ID, Size, Calendar) */}
      <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-xs p-4 space-y-3.5">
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
            <button
              type="button"
              onClick={() => fetchAllOrderHistory(false)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-zinc-800 font-semibold text-xs border border-slate-200 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* 4 Dropdown Filters: SO ID, Delivery Team ID, Product ID, Product Size */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Sales Officer (SO ID)
            </label>
            <select
              value={selectedSoId}
              onChange={(e) => setSelectedSoId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All SOs ({soOptions.length})</option>
              {soOptions.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  SO #{s.id} — {s.name} ({s.officer_code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Delivery Team (Team ID)
            </label>
            <select
              value={selectedTeamId}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All Delivery Teams ({teamOptions.length})</option>
              {teamOptions.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  Team #{t.id} — {t.team_name} {t.vehicle_registration_no ? `(${t.vehicle_registration_no})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Product (Product ID)
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All Products ({products.length})</option>
              {products.map((p) => (
                <option key={p.product_id} value={String(p.product_id)}>
                  #{p.product_id} — {p.name} ({p.sku})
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
        </div>

        {/* Search by ID / Name + Visual Calendar Picker */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 pt-1">
          <div className="relative flex-1 md:max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search SO ID, Delivery Team ID, Product ID, outlet, or size..."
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

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-bold text-rose-600 hover:underline cursor-pointer ml-1"
              >
                Reset
              </button>
            )}

            {openCalendar && (
              <div className="absolute right-0 top-full mt-2 z-50 w-72 rounded-2xl bg-white border border-slate-200 shadow-xl p-3.5">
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
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-emerald-200/80 py-14 text-center text-xs text-slate-500">
          Loading SO purchases and outlet delivery records...
        </div>
      ) : error ? (
        <div className="bg-white rounded-2xl border border-rose-200 py-10 text-center text-xs text-rose-600">
          {error}
        </div>
      ) : (
        <>
          {/* Plain Bordered Table 1: Stock Purchased by SO at What Rate */}
          <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-xs p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black text-zinc-900">
                  Stock Purchased by Sales Officers (SO)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Amount of each product purchased by Sales Officers at their wholesale rate.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                {filteredSoPurchases.length} orders • {soTotals.cases.toLocaleString()} cases • ৳{formatMoney(soTotals.worth)}
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-300">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#1B4332] text-white">
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Purchase Date</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Order Code</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">SO (ID &amp; Name)</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Product (ID, Name &amp; Size)</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Quantity</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Quantity Oz</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Rate (Unit)</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Total Worth</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSoPurchases.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-300">
                        No SO purchase records match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredSoPurchases.map((r) => (
                      <tr key={r.id} className="hover:bg-emerald-50/40 transition-colors">
                        <td className="py-2 px-3 font-mono text-zinc-900 border border-slate-300 whitespace-nowrap">
                          {r.purchase_date ? new Date(r.purchase_date).toLocaleDateString('en-GB') : '—'}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                          {r.requisition_code}
                        </td>
                        <td className="py-2 px-3 border border-slate-300">
                          <div className="font-semibold text-zinc-900">
                            SO #{r.sales_officer_id} — {r.sales_officer_name}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">{r.sales_officer_code}</div>
                        </td>
                        <td className="py-2 px-3 border border-slate-300">
                          <div className="font-semibold text-zinc-900">
                            #{r.product_id} — {r.product_name}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {formatOunces(r.size_volume)} ({r.size_volume}) • {r.sku}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-zinc-900 border border-slate-300 whitespace-nowrap">
                          {r.quantity.toLocaleString()} cases
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                          {formatTotalOunces(r.quantity, r.size_volume)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 border border-slate-300 whitespace-nowrap">
                          ৳{formatMoney(r.unit_price)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                          ৳{formatMoney(r.total_amount)}
                        </td>
                        <td className="py-2 px-3 text-center border border-slate-300 whitespace-nowrap">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200">
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {filteredSoPurchases.length > 0 && (
                  <tfoot>
                    <tr className="bg-emerald-50 font-mono text-xs font-black text-zinc-900">
                      <td colSpan={4} className="py-2 px-3 border border-slate-300 uppercase text-[10px]">
                        Total ({filteredSoPurchases.length} SO orders)
                      </td>
                      <td className="py-2 px-3 text-right border border-slate-300 whitespace-nowrap">
                        {soTotals.cases.toLocaleString()} cases
                      </td>
                      <td className="py-2 px-3 text-right border border-slate-300 whitespace-nowrap text-[#1B4332]">
                        {soTotals.oz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                      </td>
                      <td className="py-2 px-3 border border-slate-300" />
                      <td className="py-2 px-3 text-right border border-slate-300 whitespace-nowrap">
                        ৳{formatMoney(soTotals.worth)}
                      </td>
                      <td className="py-2 px-3 border border-slate-300" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Plain Bordered Table 2: Stock Delivered to Outlets via Delivery Teams */}
          <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-xs p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black text-zinc-900">
                  Stock Delivered to Outlets via Delivery Teams
                </h2>
                <p className="text-[11px] text-slate-500">
                  Tracks how much stock was delivered to each outlet, through which delivery team, and on what day.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                {filteredDeliveries.length} drops • {deliveryTotals.cases.toLocaleString()} cases delivered
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-300">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#1B4332] text-white">
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Delivery Day</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Dispatch Code</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Delivery Team (ID &amp; Name)</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">SO ID</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Outlet Delivered To</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sub-Route</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Product (ID, Name &amp; Size)</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Delivered</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Quantity Oz</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDeliveries.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-300">
                        No outlet delivery records match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredDeliveries.map((d, idx) => (
                      <tr key={`${d.dispatch_id}-${d.outlet_id}-${d.product_id}-${idx}`} className="hover:bg-emerald-50/40 transition-colors">
                        <td className="py-2 px-3 font-mono text-zinc-900 border border-slate-300 whitespace-nowrap">
                          {d.delivery_date ? new Date(d.delivery_date).toLocaleDateString('en-GB') : '—'}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                          {d.dispatch_code}
                        </td>
                        <td className="py-2 px-3 border border-slate-300">
                          <div className="font-semibold text-zinc-900">
                            Team #{d.delivery_team_id} — {d.team_name}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {[d.vehicle_registration_no, d.driver_name].filter(Boolean).join(' • ') || '—'}
                          </div>
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold text-slate-700 border border-slate-300 whitespace-nowrap">
                          {d.sales_officer_id ? `SO #${d.sales_officer_id}` : '—'}
                        </td>
                        <td className="py-2 px-3 font-semibold text-zinc-900 border border-slate-300">
                          {d.outlet_name}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-[#1B4332] border border-slate-300 whitespace-nowrap">
                          {d.sub_route}
                        </td>
                        <td className="py-2 px-3 border border-slate-300">
                          <div className="font-semibold text-zinc-900">
                            #{d.product_id} — {d.product_name}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {formatOunces(d.size_volume)} ({d.size_volume}) • {d.sku}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-zinc-900 border border-slate-300 whitespace-nowrap">
                          {d.delivered_cases.toLocaleString()} cases
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                          {formatTotalOunces(d.delivered_cases, d.size_volume)}
                        </td>
                        <td className="py-2 px-3 text-center border border-slate-300 whitespace-nowrap">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200">
                            {d.stop_status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {filteredDeliveries.length > 0 && (
                  <tfoot>
                    <tr className="bg-emerald-50 font-mono text-xs font-black text-zinc-900">
                      <td colSpan={7} className="py-2 px-3 border border-slate-300 uppercase text-[10px]">
                        Total ({filteredDeliveries.length} outlet deliveries)
                      </td>
                      <td className="py-2 px-3 text-right border border-slate-300 whitespace-nowrap">
                        {deliveryTotals.cases.toLocaleString()} cases
                      </td>
                      <td className="py-2 px-3 text-right border border-slate-300 whitespace-nowrap text-[#1B4332]">
                        {deliveryTotals.oz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                      </td>
                      <td className="py-2 px-3 border border-slate-300" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default SupplierRequisitionHistory;
