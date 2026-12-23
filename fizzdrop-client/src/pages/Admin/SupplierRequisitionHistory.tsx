import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Package,
  Truck,
  Users,
  Search,
  X,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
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
  const [selectedOutlet, setSelectedOutlet] = useState<string>('ALL');
  const [selectedSubRoute, setSelectedSubRoute] = useState<string>('ALL');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('ALL');
  const [selectedProductId, setSelectedProductId] = useState<string>('ALL');
  const [selectedSize, setSelectedSize] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Calendar popover
  const [openCalendar, setOpenCalendar] = useState<'start' | 'end' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());
  const [expandedDeliveryKeys, setExpandedDeliveryKeys] = useState<Record<string, boolean>>({});
  const [psrByOrderCode, setPsrByOrderCode] = useState<Record<string, string>>({});
  const [psrByOutletId, setPsrByOutletId] = useState<Record<number, string>>({});
  const [freeClaimsByOrderCode, setFreeClaimsByOrderCode] = useState<Record<string, any>>({});
  const [productSizeById, setProductSizeById] = useState<Record<number, string>>({});
  const [deliveryReturns, setDeliveryReturns] = useState<any[]>([]);

  const fetchAllOrderHistory = async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const uid = user?.user_id || 4;
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

      const [reqRes, dispRes, soRes, teamRes, prodRes, retRes, logsRes, claimsRes] = await Promise.all([
        fetch(`http://localhost:8080/api/inventory/supplier/outlet-requisitions?userId=${uid}`, { headers }),
        fetch(`http://localhost:8080/api/v1/delivery/dispatches?userId=${uid}`, { headers }),
        fetch(`http://localhost:8080/api/v1/supplier/sales-officers?userId=${uid}`, { headers }),
        fetch(`http://localhost:8080/api/v1/delivery/teams?userId=${uid}`, { headers }),
        fetch(`http://localhost:8080/api/products?userId=${uid}`),
        fetch(`http://localhost:8080/api/v1/delivery/returns?userId=${uid}`, { headers }),
        fetch('http://localhost:8080/api/admin/commercial-logs').catch(() => null),
        fetch('http://localhost:8080/api/v1/psr/free-stock-claims').catch(() => null),
      ]);
      if (claimsRes && claimsRes.ok) {
        const claimsData = await claimsRes.json();
        const claimMap: Record<string, any> = {};
        if (Array.isArray(claimsData)) {
          claimsData.forEach((c: any) => {
            if (c?.order_code && Number(c?.free_quantity || 0) > 0) {
              claimMap[String(c.order_code).trim()] = c;
            }
          });
        }
        setFreeClaimsByOrderCode(claimMap);
      }
      if (logsRes && logsRes.ok) {
        const logsData = await logsRes.json();
        const psrCodeById: Record<number, string> = {};
        const psrByRoute: Record<string, string> = {};
        const formatPsrNum = (code?: string, id?: any) => {
          const raw = code ? String(code).trim() : id != null ? String(id) : '';
          return raw.replace(/^PSR-/i, '');
        };
        if (Array.isArray(logsData?.psrs)) {
          logsData.psrs.forEach((p: any) => {
            const num = formatPsrNum(p.psr_code, p.id);
            if (p.id && num) psrCodeById[Number(p.id)] = num;
            if (p.sub_route && num) {
              String(p.sub_route)
                .split(',')
                .forEach((sr) => {
                  const clean = sr.trim().toLowerCase();
                  if (clean) psrByRoute[clean] = num;
                });
            }
          });
        }
        const outletMap: Record<number, string> = {};
        if (Array.isArray(logsData?.outlets)) {
          logsData.outlets.forEach((o: any) => {
            const oid = Number(o.outlet_id ?? o.id ?? 0);
            if (!oid) return;
            const num =
              formatPsrNum(o.psr_code, o.psr_id) ||
              (o.psr_id ? psrCodeById[Number(o.psr_id)] : '') ||
              (o.sub_route ? psrByRoute[String(o.sub_route).trim().toLowerCase()] : '');
            if (num) outletMap[oid] = num;
          });
        }
        const orderMap: Record<string, string> = {};
        if (Array.isArray(logsData?.psr_orders)) {
          logsData.psr_orders.forEach((ord: any) => {
            const code = ord.order_code ? String(ord.order_code).trim() : '';
            const num =
              (ord.psr_id ? psrCodeById[Number(ord.psr_id)] : '') ||
              (ord.outlet_id ? outletMap[Number(ord.outlet_id)] : '') ||
              (ord.psr_id ? String(ord.psr_id) : '');
            if (code && num) orderMap[code] = num;
          });
        }
        setPsrByOutletId(outletMap);
        setPsrByOrderCode(orderMap);
      }
      if (retRes.ok) {
        const retRows = await retRes.json();
        setDeliveryReturns(Array.isArray(retRows) ? retRows : []);
      }

      const prodData = prodRes.ok ? await prodRes.json() : [];
      const prodMap = new Map<number, { name: string; size_volume: string; sku: string }>();
      const prodSizeObj: Record<number, string> = {};
      const prodList: Array<{ product_id: number; name: string; size_volume: string; sku: string }> = [];
      if (Array.isArray(prodData)) {
        prodData.forEach((p: any) => {
          const pid = Number(p.product_id);
          const name = `${p.brand || ''} ${p.flavor_variant || ''}`.trim() || `Product #${pid}`;
          const size_volume = String(p.size_volume || 'Standard');
          const sku = String(p.sku || `SKU-${pid}`);
          if (pid) {
            prodMap.set(pid, { name, size_volume, sku });
            prodSizeObj[pid] = size_volume;
            prodList.push({ product_id: pid, name, size_volume, sku });
          }
        });
      }
      setProductSizeById(prodSizeObj);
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
              unit_price: Number(
                it.unit_price ||
                  (it.total_amount && casesDelivered > 0 ? Number(it.total_amount) / casesDelivered : 0) ||
                  0
              ),
              stop_status: stopStatus,
              requisition_code: String(it.requisition_code || ''),
            } as any);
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

  const outletOptions = useMemo(() => {
    const set = new Set<string>();
    deliveries.forEach((d) => {
      if (d.outlet_name && d.outlet_name.trim()) set.add(d.outlet_name.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [deliveries]);

  const subRouteOptions = useMemo(() => {
    const set = new Set<string>();
    deliveries.forEach((d) => {
      if (d.sub_route && d.sub_route.trim() && d.sub_route !== '—') set.add(d.sub_route.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [deliveries]);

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

  const filteredDeliveries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deliveries.filter((d) => {
      if (selectedOutlet !== 'ALL' && (d.outlet_name || '').trim() !== selectedOutlet) return false;
      if (selectedSubRoute !== 'ALL' && (d.sub_route || '').trim() !== selectedSubRoute) return false;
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
          d.outlet_name,
          d.sub_route,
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
  }, [deliveries, selectedOutlet, selectedSubRoute, selectedTeamId, selectedProductId, selectedSize, startDate, endDate, searchQuery]);

  const groupedDeliveries = useMemo(() => {
    const map = new Map<
      string,
      {
        group_key: string;
        dispatch_id: number;
        dispatch_code: string;
        delivery_date: string;
        delivery_team_id: number;
        team_name: string;
        sales_officer_id: number | null;
        outlet_id: number | null;
        outlet_name: string;
        sub_route: string;
        stop_status: string;
        total_cases: number;
        free_cases: number;
        total_oz: number;
        total_worth: number;
        items: DeliveryOutletRow[];
        free_items: Array<{ product_id: number; product_name: string; size_volume: string; cases: number }>;
      }
    >();
    const seenClaimsByGroup = new Map<string, Set<string>>();
    filteredDeliveries.forEach((d) => {
      const gKey = `${d.dispatch_code || d.dispatch_id}__${d.outlet_id ?? d.outlet_name}`;
      let grp = map.get(gKey);
      if (!grp) {
        grp = {
          group_key: gKey,
          dispatch_id: d.dispatch_id,
          dispatch_code: d.dispatch_code,
          delivery_date: d.delivery_date,
          delivery_team_id: d.delivery_team_id,
          team_name: d.team_name,
          sales_officer_id: d.sales_officer_id,
          outlet_id: d.outlet_id,
          outlet_name: d.outlet_name,
          sub_route: d.sub_route,
          stop_status: d.stop_status,
          total_cases: 0,
          free_cases: 0,
          total_oz: 0,
          total_worth: 0,
          items: [],
          free_items: [],
        };
        map.set(gKey, grp);
        seenClaimsByGroup.set(gKey, new Set<string>());
      }
      grp.items.push(d);
      grp.total_cases += Number(d.delivered_cases || 0);
      grp.total_oz += calculateTotalOunces(d.delivered_cases, d.size_volume);
      grp.total_worth += Number(d.delivered_cases || 0) * Number(d.unit_price || 0);

      const reqCode = String((d as any).requisition_code || '').trim();
      const claim = reqCode ? freeClaimsByOrderCode[reqCode] : null;
      const freeQty = Number((d as any).free_quantity || claim?.free_quantity || 0);
      const freeProdId = Number((d as any).free_product_id || claim?.free_product_id || 0);
      const freeProdName = String((d as any).free_product_name || claim?.free_product_name || '');
      if (freeQty > 0 && freeProdName) {
        const claimKey = String(claim?.id ?? claim?.order_code ?? `${reqCode}_${freeProdId}_${d.product_id}`);
        const seenClaims = seenClaimsByGroup.get(gKey)!;
        if (!seenClaims.has(claimKey)) {
          seenClaims.add(claimKey);
          const freeSize = String((d as any).free_size_volume || claim?.free_size_volume || (freeProdId ? productSizeById[freeProdId] : '') || 'Standard');
          const existingFree = grp.free_items.find(
            (fi) => fi.product_id === freeProdId && fi.product_name === freeProdName
          );
          if (existingFree) {
            existingFree.cases += freeQty;
          } else {
            grp.free_items.push({
              product_id: freeProdId,
              product_name: freeProdName,
              size_volume: freeSize,
              cases: freeQty,
            });
          }
          grp.free_cases += freeQty;
          grp.total_oz += calculateTotalOunces(freeQty, freeSize);
        }
      }
    });
    return Array.from(map.values());
  }, [filteredDeliveries, freeClaimsByOrderCode, productSizeById]);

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
    selectedOutlet !== 'ALL' ||
    selectedSubRoute !== 'ALL' ||
    selectedTeamId !== 'ALL' ||
    selectedProductId !== 'ALL' ||
    selectedSize !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedOutlet('ALL');
    setSelectedSubRoute('ALL');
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
    const headers = [
      'Delivery Day',
      'Dispatch Code',
      'Delivery Team',
      'PSR ID',
      'Outlet Delivered To',
      'Sub-Route',
      'Product ID',
      'Product Name',
      'Size',
      'Cases Delivered',
      'Quantity Oz',
      'Rate / Case (BDT)',
      'Amount (BDT)',
      'Status',
    ];
    const escapeCell = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const lines: string[] = [headers.map(escapeCell).join(',')];

    groupedDeliveries.forEach((grp) => {
      const dateStr = grp.delivery_date ? new Date(grp.delivery_date).toLocaleDateString('en-GB') : '';
      const teamLabel = `Team #${grp.delivery_team_id} — ${grp.team_name}`;
      const soLabel = ((grp.items[0] as any)?.requisition_code && psrByOrderCode[String((grp.items[0] as any).requisition_code).trim()]) || psrByOutletId[Number(grp.outlet_id)] || '—';
      grp.items.forEach((it) => {
        const cases = Number(it.delivered_cases || 0);
        const oz = calculateTotalOunces(cases, it.size_volume);
        const rate = Number(it.unit_price || 0);
        const amt = cases * rate;
        lines.push(
          [
            dateStr,
            grp.dispatch_code,
            teamLabel,
            soLabel,
            grp.outlet_name,
            grp.sub_route || '',
            it.product_id,
            it.product_name,
            `${formatOunces(it.size_volume)} (${it.size_volume || ''})`,
            cases,
            `${oz.toFixed(1)} oz`,
            rate.toFixed(2),
            amt.toFixed(2),
            grp.stop_status,
          ]
            .map(escapeCell)
            .join(',')
        );
      });
    });

    lines.push(
      [
        `TOTAL (${groupedDeliveries.length} drops)`,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        deliveryTotals.cases,
        `${deliveryTotals.oz.toFixed(1)} oz`,
        '',
        deliveryTotals.worth.toFixed(2),
        '',
      ]
        .map(escapeCell)
        .join(',')
    );

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `supplier-outlet-history-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    const escapeHtml = (val: any) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowsHtml = groupedDeliveries
      .map((grp) => {
        const dateStr = grp.delivery_date ? new Date(grp.delivery_date).toLocaleDateString('en-GB') : '—';
        const soLabel = ((grp.items[0] as any)?.requisition_code && psrByOrderCode[String((grp.items[0] as any).requisition_code).trim()]) || psrByOutletId[Number(grp.outlet_id)] || '—';
        const productsSummary = grp.items
          .map((it) => {
            const sub = Number(it.delivered_cases || 0) * Number(it.unit_price || 0);
            return `${escapeHtml(it.product_name)} (${escapeHtml(it.size_volume || '—')}): ${Number(it.delivered_cases || 0)} cs @ ৳${Number(it.unit_price || 0).toFixed(2)} = ৳${sub.toFixed(2)}`;
          })
          .join('<br/>');
        return `
          <tr>
            <td>${escapeHtml(dateStr)}</td>
            <td>Team #${escapeHtml(grp.delivery_team_id)} — ${escapeHtml(grp.team_name)}</td>
            <td>${escapeHtml(soLabel)}</td>
            <td>${escapeHtml(grp.outlet_name)}</td>
            <td><strong>${grp.total_cases.toLocaleString()} cases</strong><div style="font-size:10px;color:#475569;margin-top:2px;">${productsSummary}</div></td>
            <td>${escapeHtml(grp.sub_route)}</td>
            <td style="text-align:right">${grp.total_oz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz</td>
            <td style="text-align:right"><strong>৳${grp.total_worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
            <td style="text-align:center">${escapeHtml(grp.stop_status)}</td>
          </tr>`;
      })
      .join('');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Supplier Outlet History Report</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; color: #0f172a; }
    h1 { font-size: 16px; margin: 0 0 4px; color: #1b4332; }
    p { font-size: 11px; color: #475569; margin: 0 0 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #1b4332; color: #fff; padding: 7px 6px; border: 1px solid #2d5a45; text-align: left; }
    td { padding: 6px; border: 1px solid #cbd5e1; vertical-align: top; }
    tfoot td { background: #ecfdf5; font-weight: bold; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <h1>Stock Delivered to Outlets via Delivery Teams</h1>
  <p>Generated on ${new Date().toLocaleString()} • ${groupedDeliveries.length} drops • ${deliveryTotals.cases.toLocaleString()} cases • ৳${deliveryTotals.worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
  <table>
    <thead>
      <tr>
        <th>Delivery Day</th>
        <th>Delivery Team</th>
        <th>PSR ID</th>
        <th>Outlet Delivered To</th>
        <th>Order Quantity &amp; Breakdown</th>
        <th>Sub-Route</th>
        <th style="text-align:right">Quantity Oz</th>
        <th style="text-align:right">Amount (৳)</th>
        <th style="text-align:center">Status</th>
      </tr>
    </thead>
    <tbody>${rowsHtml || '<tr><td colspan="9" style="text-align:center">No records found</td></tr>'}</tbody>
    <tfoot>
      <tr>
        <td colspan="4">TOTAL (${groupedDeliveries.length} outlet deliveries)</td>
        <td>${deliveryTotals.cases.toLocaleString()} cases</td>
        <td></td>
        <td style="text-align:right">${deliveryTotals.oz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz</td>
        <td style="text-align:right">৳${deliveryTotals.worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
        <td></td>
      </tr>
    </tfoot>
  </table>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=1100,height=750');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    }
  };

  return (
    <div className="space-y-5">
      {/* Segmented Date Buttons + Filter Controls (SO ID, Delivery Team ID, Product ID, Size, Calendar) */}
      <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-xs p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white overflow-hidden self-start">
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
                style={{
                  backgroundColor: datePreset === item.key ? '#1B4332' : '#FFFFFF',
                  color: datePreset === item.key ? '#FFFFFF' : '#1E293B',
                }}
                className={`px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  idx > 0 ? 'border-l border-slate-200' : ''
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
              onClick={handleExportPDF}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-zinc-800 font-semibold text-xs border border-slate-200 transition-all cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-rose-700" />
              <span>Export PDF</span>
            </button>
            {loading && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-zinc-800 font-semibold text-xs border border-slate-200">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Refreshing...</span>
              </span>
            )}
          </div>
        </div>

        {/* 5 Dropdown Filters: Outlet, Sub-Route, Delivery Team ID, Product ID, Product Size */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Outlet
            </label>
            <select
              value={selectedOutlet}
              onChange={(e) => setSelectedOutlet(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All Outlets ({outletOptions.length})</option>
              {outletOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Sub-Route
            </label>
            <select
              value={selectedSubRoute}
              onChange={(e) => setSelectedSubRoute(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            >
              <option value="ALL">All Sub-Routes ({subRouteOptions.length})</option>
              {subRouteOptions.map((sr) => (
                <option key={sr} value={sr}>
                  {sr}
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
              placeholder="Search Outlet, Sub-Route, Delivery Team ID, Product ID, or size..."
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
          {/* Plain Bordered Table: Stock Delivered to Outlets via Delivery Teams */}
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
                {groupedDeliveries.length} drops • {deliveryTotals.cases.toLocaleString()} cases delivered • ৳{deliveryTotals.worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            {/* Mobile Card Layout (No Horizontal Scrollbar) */}
            <div className="md:hidden space-y-3">
              {groupedDeliveries.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-200 rounded-xl bg-slate-50/50">
                  No outlet delivery records match the selected filters.
                </div>
              ) : (
                <>
                  {groupedDeliveries.map((grp) => {
                    const isBulk = grp.items.length > 1;
                    const isExpanded = !!expandedDeliveryKeys[grp.group_key];
                    return (
                      <div
                        key={`mob-${grp.group_key}`}
                        className="rounded-xl border border-emerald-200 bg-emerald-50/20 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-mono text-slate-500">
                              {grp.delivery_date ? new Date(grp.delivery_date).toLocaleDateString('en-GB') : '—'} •{' '}
                              PSR {((grp.items[0] as any)?.requisition_code && psrByOrderCode[String((grp.items[0] as any).requisition_code).trim()]) || psrByOutletId[Number(grp.outlet_id)] || '—'}
                            </div>
                            <div className="text-sm font-bold text-zinc-900 leading-snug mt-0.5">
                              {grp.outlet_name}
                            </div>
                          </div>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200 shrink-0">
                            {grp.stop_status}
                          </span>
                        </div>

                        <div className="text-xs text-slate-700 space-y-0.5">
                          <div>
                            <span className="font-semibold text-zinc-900">
                              Team #{grp.delivery_team_id} — {grp.team_name}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-[#1B4332]">{grp.sub_route}</div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 bg-white rounded-xl p-2.5 border border-emerald-200/80 text-xs">
                          <div>
                            <div className="text-[10px] text-slate-500 font-semibold">Cases</div>
                            <div className="font-mono font-bold text-zinc-900">
                              {grp.total_cases.toLocaleString()} cs
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-500 font-semibold">Quantity Oz</div>
                            <div className="font-mono font-bold text-[#1B4332]">
                              {grp.total_oz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[10px] text-slate-500 font-semibold">Amount</div>
                            <div className="font-mono font-black text-zinc-900">
                              ৳{grp.total_worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDeliveryKeys((prev) => ({
                              ...prev,
                              [grp.group_key]: !prev[grp.group_key],
                            }))
                          }
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-emerald-200 text-xs font-mono font-bold text-[#1B4332] cursor-pointer transition"
                        >
                          <span>
                            {isExpanded ? 'Hide' : 'View'} Product Breakdown
                            {isBulk ? ` (${grp.items.length} products)` : ''}
                          </span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>

                        {isExpanded && (
                          <div className="rounded-lg bg-white border border-emerald-200 divide-y divide-slate-100">
                            {grp.items.map((it, i) => {
                              const sub = Number(it.delivered_cases || 0) * Number(it.unit_price || 0);
                              return (
                                <div key={`mob-it-${grp.group_key}-${it.product_id}-${i}`} className="p-2.5 text-xs space-y-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <span className="font-semibold text-zinc-900">
                                      #{it.product_id} — {it.product_name}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-500 shrink-0">
                                      {it.size_volume || '—'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-600">
                                    <span>
                                      {it.delivered_cases.toLocaleString()} cs • {formatTotalOunces(it.delivered_cases, it.size_volume)}
                                    </span>
                                    <span className="font-bold text-[#1B4332]">
                                      ৳{sub.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between text-xs font-mono font-black text-zinc-900">
                    <span>TOTAL ({groupedDeliveries.length} drops)</span>
                    <span>
                      {deliveryTotals.cases.toLocaleString()} cs • ৳{deliveryTotals.worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Desktop Table Layout */}
            <div className="hidden md:block overflow-x-auto border border-slate-300">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#1B4332] text-white">
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Delivery Day</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Delivery Team (ID &amp; Name)</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">PSR ID</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Outlet Delivered To</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Order Quantity</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sub-Route</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Quantity Oz</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Amount (৳)</th>
                    <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedDeliveries.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-300">
                        No outlet delivery records match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    groupedDeliveries.map((grp) => {
                      const isBulk = grp.items.length > 1;
                      const isExpanded = !!expandedDeliveryKeys[grp.group_key];
                      return (
                        <React.Fragment key={grp.group_key}>
                          <tr className="hover:bg-emerald-50/40 transition-colors">
                            <td className="py-2 px-3 font-mono text-zinc-900 border border-slate-300 whitespace-nowrap">
                              {grp.delivery_date ? new Date(grp.delivery_date).toLocaleDateString('en-GB') : '—'}
                            </td>
                            <td className="py-2 px-3 border border-slate-300">
                              <div className="font-semibold text-zinc-900">
                                Team #{grp.delivery_team_id} — {grp.team_name}
                              </div>
                            </td>
                            <td className="py-2 px-3 font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                              {((grp.items[0] as any)?.requisition_code && psrByOrderCode[String((grp.items[0] as any).requisition_code).trim()]) || psrByOutletId[Number(grp.outlet_id)] || '—'}
                            </td>
                            <td className="py-2 px-3 font-semibold text-zinc-900 border border-slate-300">
                              {grp.outlet_name}
                            </td>
                            <td className="py-2 px-3 border border-slate-300 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedDeliveryKeys((prev) => ({
                                    ...prev,
                                    [grp.group_key]: !prev[grp.group_key],
                                  }))
                                }
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-mono font-bold text-[#1B4332] cursor-pointer transition"
                                title="Click to view product name, size & price breakdown"
                              >
                                <span>
                                  {grp.total_cases.toLocaleString()} cases
                                  {isBulk ? ` (${grp.items.length} products)` : ''}
                                  {grp.free_cases > 0 ? ` (+${grp.free_cases} FREE BTL)` : ''}
                                </span>
                                {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              </button>
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-[#1B4332] border border-slate-300 whitespace-nowrap">
                              {grp.sub_route}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                              {grp.total_oz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-black text-zinc-900 border border-slate-300 whitespace-nowrap">
                              ৳{grp.total_worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="py-2 px-3 text-center border border-slate-300 whitespace-nowrap">
                              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200">
                                {grp.stop_status}
                              </span>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-emerald-50/30">
                              <td colSpan={9} className="p-3 border border-slate-300">
                                <div className="rounded-xl bg-white border border-emerald-200 overflow-hidden">
                                  <div className="px-3 py-2 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between text-[11px] font-bold text-[#1B4332]">
                                    <span>Delivery Breakdown — {grp.dispatch_code} ({grp.outlet_name})</span>
                                    <span className="font-mono">
                                      {grp.total_cases.toLocaleString()} cases • Total: ৳{grp.total_worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                  </div>
                                  <table className="w-full text-left text-[11px] border-collapse">
                                    <thead className="bg-slate-50 text-[10px] uppercase text-slate-600 border-b border-slate-200">
                                      <tr>
                                        <th className="py-1.5 px-3">Product</th>
                                        <th className="py-1.5 px-3">Size</th>
                                        <th className="py-1.5 px-3 text-right">Cases</th>
                                        <th className="py-1.5 px-3 text-right">Quantity Oz</th>
                                        <th className="py-1.5 px-3 text-right">Rate / Case</th>
                                        <th className="py-1.5 px-3 text-right">Subtotal</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {grp.items.map((it, i) => {
                                        const sub = Number(it.delivered_cases || 0) * Number(it.unit_price || 0);
                                        return (
                                          <tr key={`${grp.group_key}-it-${it.product_id}-${i}`} className="hover:bg-slate-50">
                                            <td className="py-1.5 px-3 font-semibold text-zinc-900">
                                              #{it.product_id} — {it.product_name}
                                            </td>
                                            <td className="py-1.5 px-3 font-mono text-slate-500">{it.size_volume || '—'}</td>
                                            <td className="py-1.5 px-3 text-right font-mono font-bold text-zinc-900">
                                              {it.delivered_cases.toLocaleString()} cs
                                            </td>
                                            <td className="py-1.5 px-3 text-right font-mono text-[#1B4332]">
                                              {formatTotalOunces(it.delivered_cases, it.size_volume)}
                                            </td>
                                            <td className="py-1.5 px-3 text-right font-mono text-slate-700">
                                              ৳{Number(it.unit_price || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                            <td className="py-1.5 px-3 text-right font-mono font-bold text-[#1B4332]">
                                              ৳{sub.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                      {grp.free_items.map((fit, fi) => (
                                        <tr key={`${grp.group_key}-free-${fit.product_id}-${fi}`} className="bg-amber-50/70">
                                          <td className="py-1.5 px-3 font-semibold text-amber-950">
                                            #{fit.product_id} — {fit.product_name}{' '}
                                            <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[9px] font-mono font-black uppercase">
                                              FREE OFFER
                                            </span>
                                          </td>
                                          <td className="py-1.5 px-3 font-mono text-amber-900">{fit.size_volume || '—'}</td>
                                          <td className="py-1.5 px-3 text-right font-mono font-bold text-amber-900">
                                            +{fit.cases.toLocaleString()} bottles FREE
                                          </td>
                                          <td className="py-1.5 px-3 text-right font-mono text-amber-900">
                                            {formatTotalOunces(fit.cases, fit.size_volume)}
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
                {groupedDeliveries.length > 0 && (
                  <tfoot>
                    <tr className="bg-emerald-50 font-mono text-xs font-black text-zinc-900">
                      <td colSpan={4} className="py-2 px-3 border border-slate-300 uppercase text-[10px]">
                        Total ({groupedDeliveries.length} outlet deliveries)
                      </td>
                      <td className="py-2 px-3 border border-slate-300 whitespace-nowrap">
                        {deliveryTotals.cases.toLocaleString()} cases
                      </td>
                      <td className="py-2 px-3 border border-slate-300" />
                      <td className="py-2 px-3 text-right border border-slate-300 whitespace-nowrap text-[#1B4332]">
                        {deliveryTotals.oz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                      </td>
                      <td className="py-2 px-3 text-right border border-slate-300 whitespace-nowrap text-zinc-900">
                        ৳{deliveryTotals.worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-2 px-3 border border-slate-300" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Returned Cases to Depot (Partial Outlet Deliveries) */}
          {deliveryReturns.length > 0 && (
            <div className="bg-white rounded-2xl border border-amber-200 shadow-xs p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-zinc-900">
                    Returned Cases to Supplier Depot (Partial Deliveries)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Cases not accepted by outlets at delivery and automatically returned to your depot stock &amp; wallet.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-amber-900 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                  {deliveryReturns.length} returns • {deliveryReturns.reduce((s, r) => s + Number(r.returned_cases || 0), 0)} cases returned
                </span>
              </div>
              <div className="overflow-x-auto border border-slate-300">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-amber-900 text-white">
                      <th className="py-2.5 px-3 font-bold border border-amber-800 whitespace-nowrap">Return Date</th>
                      <th className="py-2.5 px-3 font-bold border border-amber-800 whitespace-nowrap">Dispatch</th>
                      <th className="py-2.5 px-3 font-bold border border-amber-800">Driver &amp; Vehicle</th>
                      <th className="py-2.5 px-3 font-bold border border-amber-800">Outlet</th>
                      <th className="py-2.5 px-3 font-bold border border-amber-800">Product</th>
                      <th className="py-2.5 px-3 font-bold border border-amber-800 text-right">Ordered</th>
                      <th className="py-2.5 px-3 font-bold border border-amber-800 text-right">Delivered</th>
                      <th className="py-2.5 px-3 font-bold border border-amber-800 text-right">Returned</th>
                      <th className="py-2.5 px-3 font-bold border border-amber-800 text-right">Returned Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveryReturns.map((r: any) => (
                      <tr key={r.id} className="hover:bg-amber-50/40">
                        <td className="py-2 px-3 font-mono border border-slate-300 whitespace-nowrap">
                          {r.returned_at ? new Date(r.returned_at).toLocaleDateString('en-GB') : '—'}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-amber-900 border border-slate-300 whitespace-nowrap">
                          {r.dispatch_code || '—'}
                        </td>
                        <td className="py-2 px-3 border border-slate-300">
                          <div className="font-semibold text-zinc-900">{r.driver_name || 'Driver'}</div>
                          <div className="text-[10px] font-mono text-slate-500">{r.vehicle_reg_no || ''}</div>
                        </td>
                        <td className="py-2 px-3 font-semibold text-zinc-900 border border-slate-300">{r.outlet_name}</td>
                        <td className="py-2 px-3 border border-slate-300">
                          <div className="font-semibold text-zinc-900">{r.product_name}</div>
                          <div className="text-[10px] font-mono text-slate-500">{r.size_volume || ''}</div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono border border-slate-300">{Number(r.ordered_cases || 0)} cs</td>
                        <td className="py-2 px-3 text-right font-mono text-emerald-700 font-bold border border-slate-300">{Number(r.delivered_cases || 0)} cs</td>
                        <td className="py-2 px-3 text-right font-mono text-rose-700 font-black border border-slate-300">+{Number(r.returned_cases || 0)} cs</td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-amber-900 border border-slate-300 whitespace-nowrap">
                          ৳{Number(r.returned_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default SupplierRequisitionHistory;
