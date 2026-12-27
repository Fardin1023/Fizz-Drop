import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Store,
  Package,
  Truck,
  CheckCircle,
  AlertCircle,
  Clock,
  Flame,
  Search,
  Filter,
  RefreshCw,
  ArrowRight,
  ShieldAlert,
  Sparkles,
  MapPin,
  Calendar,
  Layers,
  Boxes,
  Send,
  UserCheck,
  Phone,
  X,
  Route,
  Users,
  Check,
  ExternalLink,
  Plus,
  Gift,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SupplyStockModal, type ProductOption, type OutletOption } from './SupplyStockModal';
import { ZeroStockAlertModal, type ZeroStockAlertData } from '../../components/Alerts/ZeroStockAlertModal';
import { formatOunces, formatTotalOunces } from '../../utils/formatOunces';

export interface DeliveryTeam {
  id: number;
  team_name: string;
  vehicle_registration_no: string;
  vehicle_type: string;
  driver_name: string;
  driver_phone?: string;
  team_members?: string;
  max_capacity_cases: number;
  status: string;
}

export interface OutletRequisitionItem {
  id: number;
  requisition_code: string;
  outlet_id: number;
  outlet_name: string;
  franchise_name?: string;
  branch_name?: string;
  city?: string;
  area?: string;
  sub_route?: string;
  location_address?: string;
  contact_phone?: string;
  product_id: number;
  product_name: string;
  category?: string;
  quantity: number;
  urgency: string; // 'NORMAL' | 'HIGH' | 'CRITICAL'
  status: string; // 'PENDING' | 'DISPATCHED' | 'COMPLETED' | 'REJECTED'
  outlet_remarks?: string;
  unit_price?: number;
  total_amount?: number;
  supplier_buy_rate?: number;
  outlet_sell_rate?: number;
  created_date: string;
  updated_date?: string;
  supplier_available_stock: number;
  can_dispatch: boolean;
  is_so_purchase?: boolean;
  so_purchased_stock?: number;
  so_has_purchased?: boolean;
  sales_officer_id?: number;
  sales_officer_name?: string;
  sales_officer_code?: string;
  sales_officer_area?: string;
  batch_items?: OutletRequisitionItem[];
  sales_officer_phone?: string;
}

interface SupplierOutletRequisitionsProps {
  userId?: number;
  onRequestRestockFromSuperadmin?: (productId?: number) => void;
  onNavigateToTracking?: () => void;
}

export const SupplierOutletRequisitions: React.FC<SupplierOutletRequisitionsProps> = ({
  userId = 4,
  onRequestRestockFromSuperadmin,
  onNavigateToTracking,
}) => {
  const [requisitions, setRequisitions] = useState<OutletRequisitionItem[]>([]);
  const [freeClaimsByOrderCode, setFreeClaimsByOrderCode] = useState<Record<string, any>>({});
  const [freeClaimsByBaseCode, setFreeClaimsByBaseCode] = useState<Record<string, any[]>>({});
  const [productSizeById, setProductSizeById] = useState<Record<number, string>>({});
  const [psrByOrderCode, setPsrByOrderCode] = useState<Record<string, string>>({});
  const [psrByOutletId, setPsrByOutletId] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PENDING' | 'DISPATCHED'>('ALL');
  const [filterUrgency, setFilterUrgency] = useState<string>('ALL');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterSource, setFilterSource] = useState<'ALL' | 'SO_BUFFER' | 'OUTLET_DEMAND'>('ALL');
  const [filterSoId, setFilterSoId] = useState<string>('ALL');
  const [filterOutlet, setFilterOutlet] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedReqKeys, setExpandedReqKeys] = useState<Record<string, boolean>>({});

  // Dispatch Action Modal State
  const [selectedReqForSupply, setSelectedReqForSupply] = useState<OutletRequisitionItem | null>(null);
  const [isSupplyModalOpen, setIsSupplyModalOpen] = useState<boolean>(false);
  const [dispatchingId, setDispatchingId] = useState<number | null>(null);
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);
  const [actionErrorMsg, setActionErrorMsg] = useState<string | null>(null);

  // Animated Zero Stock Alert Modal State
  const [zeroStockAlertData, setZeroStockAlertData] = useState<ZeroStockAlertData | null>(null);
  const [isZeroStockAlertOpen, setIsZeroStockAlertOpen] = useState<boolean>(false);
  const [fulfillModalReq, setFulfillModalReq] = useState<OutletRequisitionItem | null>(null);
  const [fulfillQty, setFulfillQty] = useState<number>(0);
  const [fulfillPrice, setFulfillPrice] = useState<number>(0);
  const [fulfillNotes, setFulfillNotes] = useState<string>('');
  const [fulfillSubmitting, setFulfillSubmitting] = useState<boolean>(false);

  // Delivery Teams for Outlet Dispatch Form
  const [deliveryTeams, setDeliveryTeams] = useState<DeliveryTeam[]>([]);
  const [selectedDeliveryTeamId, setSelectedDeliveryTeamId] = useState<number | ''>('');
  const [dispatchSubRoute, setDispatchSubRoute] = useState<string>('');
  const [lastAssignedVehicleReg, setLastAssignedVehicleReg] = useState<string | null>(null);

  // Quick inline team creation if supplier doesn't have a delivery team yet
  const [showInlineNewTeam, setShowInlineNewTeam] = useState<boolean>(false);
  const [inlineTeamForm, setInlineTeamForm] = useState({
    team_name: 'Dhaka Central Express Fleet',
    vehicle_registration_no: 'DHA-METRO-4892',
    vehicle_type: 'Covered Van',
    driver_name: 'Karim Ullah',
    driver_phone: '01711-234567',
    team_members: 'Karim Ullah (Lead Driver), Rafiq (Loader)',
    max_capacity_cases: 250,
  });
  const [inlineTeamCreating, setInlineTeamCreating] = useState<boolean>(false);

  // Fetch delivery teams
  const fetchDeliveryTeams = async () => {
    try {
      const res = await fetch(`http://localhost:8080/api/v1/delivery/teams?userId=${userId}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setDeliveryTeams(data);
          if (data.length > 0) {
            setSelectedDeliveryTeamId((prev) => {
              if (prev && data.some((t: any) => t.id === prev)) return prev;
              const avail = data.find((t: any) => t.status === 'AVAILABLE') || data[0];
              return avail ? avail.id : '';
            });
          }
        }
      }
    } catch (err) {}
  };

  const handleCreateInlineTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setInlineTeamCreating(true);
    setActionErrorMsg(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/delivery/teams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          ...inlineTeamForm,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        await fetchDeliveryTeams();
        if (data.id) setSelectedDeliveryTeamId(data.id);
        setShowInlineNewTeam(false);
      } else {
        setActionErrorMsg(data.message || 'Failed to create delivery team');
      }
    } catch (e) {
      setActionErrorMsg('Network error while creating delivery team');
    } finally {
      setInlineTeamCreating(false);
    }
  };

  // Fetch incoming requisitions
  const fetchRequisitions = async () => {
    setLoading(true);
    try {
      const [res, claimsRes, prodRes, logsRes] = await Promise.all([
        fetch(`http://localhost:8080/api/inventory/supplier/outlet-requisitions?userId=${userId}`),
        fetch('http://localhost:8080/api/v1/psr/free-stock-claims').catch(() => null),
        fetch(`http://localhost:8080/api/products?userId=${userId}`).catch(() => null),
        fetch('http://localhost:8080/api/admin/commercial-logs').catch(() => null),
      ]);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setRequisitions(data);
      }
      if (claimsRes && claimsRes.ok) {
        const claimsData = await claimsRes.json();
        const claimMap: Record<string, any> = {};
        const baseMap: Record<string, any[]> = {};
        if (Array.isArray(claimsData)) {
          claimsData.forEach((c: any) => {
            if (c?.order_code && Number(c?.free_quantity || 0) > 0) {
              const code = String(c.order_code).trim();
              claimMap[code] = c;
              const baseMatch = code.match(/^(OUT-REQ-[^-]+|PSR-ORD-[^-]+)-\d+$/i);
              const baseKey = baseMatch ? baseMatch[1] : code;
              if (!baseMap[baseKey]) baseMap[baseKey] = [];
              baseMap[baseKey].push(c);
            }
          });
        }
        setFreeClaimsByOrderCode(claimMap);
        setFreeClaimsByBaseCode(baseMap);
      }
      if (prodRes && prodRes.ok) {
        const prodList = await prodRes.json();
        const sizeMap: Record<number, string> = {};
        if (Array.isArray(prodList)) {
          prodList.forEach((p: any) => {
            if (p?.product_id && p?.size_volume) {
              sizeMap[Number(p.product_id)] = String(p.size_volume);
            }
          });
        }
        setProductSizeById(sizeMap);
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
    } catch (err) {
      // non-blocking
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequisitions();
    fetchDeliveryTeams();

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('fizzdrop_realtime_events');
      channel.onmessage = (event) => {
        const payload = event.data;
        if (
          payload?.type === 'SO_STOCK_REQUEST_FOR_OUTLET' ||
          payload?.type === 'SO_ORDER_APPROVED' ||
          payload?.type === 'NEW_PSR_ORDER' ||
          payload?.type === 'REQUISITION_ACTION' ||
          payload?.type === 'FLEET_DELIVERY_DISPATCHED' ||
          payload?.type === 'FLEET_STOCKS_BOARDED' ||
          payload?.type === 'FLEET_RIDE_STARTED' ||
          payload?.type === 'FLEET_STOP_DELIVERED'
        ) {
          fetchRequisitions();
          fetchDeliveryTeams();
        }
      };
    } catch (e) {}

    return () => {
      if (channel) channel.close();
    };
  }, [userId]);

  const openFulfillModal = (req: OutletRequisitionItem) => {
    const batchItems = req.batch_items && req.batch_items.length > 0 ? req.batch_items : [req];
    // If it's an SO purchase demand and depot is completely empty for any item, trigger ZeroStockAlertModal
    if (req.is_so_purchase) {
      const zeroItem = batchItems.find((it) => it.supplier_available_stock <= 0);
      if (zeroItem) {
        setZeroStockAlertData({
          productName: zeroItem.product_name,
          productId: zeroItem.product_id,
          outletName: zeroItem.outlet_name,
        });
        setIsZeroStockAlertOpen(true);
        return;
      }
    }
    setFulfillModalReq(req);
    setShowInlineNewTeam(false);
    // For outlet requisitions, quantity is strictly locked to requested quantity (not more or less)
    if (!req.is_so_purchase) {
      setFulfillQty(req.quantity);
      const initialRoute = req.sub_route || (req.branch_name ? `${req.branch_name} Sub-Route` : `${req.area || 'Territory'} Sub-Route`);
      setDispatchSubRoute(initialRoute);
      fetchDeliveryTeams();
      setFulfillNotes(`Dispatched ${req.quantity} cases of ${req.product_name} to ${req.outlet_name} via delivery team`);
    } else {
      setFulfillQty(Math.max(1, Math.min(req.quantity, req.supplier_available_stock > 0 ? req.supplier_available_stock : req.quantity)));
      setFulfillNotes(`Wholesale stock delivery to Sales Officer ${req.sales_officer_name || ''} buffer`);
    }
    setFulfillPrice(Number(req.unit_price || 35));
  };

  const handleFulfillSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fulfillModalReq) return;

    // Strict quantity enforcement: Outlet orders must dispatch exact requested quantity
    const effectiveDispatchQty = fulfillModalReq.is_so_purchase ? fulfillQty : fulfillModalReq.quantity;

    const soBatchItems =
      fulfillModalReq.is_so_purchase && fulfillModalReq.batch_items && fulfillModalReq.batch_items.length > 1
        ? fulfillModalReq.batch_items
        : null;

    if (fulfillModalReq.is_so_purchase) {
      if (soBatchItems) {
        for (const it of soBatchItems) {
          if (it.supplier_available_stock <= 0) {
            setActionErrorMsg(`Cannot dispatch: Depot stock for ${it.product_name} is 0 cases. Please request stock from Superadmin first.`);
            return;
          }
          if (it.quantity > it.supplier_available_stock) {
            setActionErrorMsg(`Cannot dispatch ${it.product_name}: Depot holds ${it.supplier_available_stock} cases, but SO requested ${it.quantity} cases.`);
            return;
          }
        }
      } else {
        if (fulfillModalReq.supplier_available_stock <= 0) {
          setActionErrorMsg("Cannot dispatch: Depot stock is 0 cases. Please request stock from Superadmin first.");
          return;
        }
        if (effectiveDispatchQty > fulfillModalReq.supplier_available_stock) {
          setActionErrorMsg(`Cannot dispatch beyond stock limit: You hold ${fulfillModalReq.supplier_available_stock} cases in depot, but requested to supply ${effectiveDispatchQty} cases.`);
          return;
        }
      }
    } else {
      // Outlet requisition: Dispatched via Delivery Team (supports single or multi-product bulk outlet request as ONE dispatch)
      const outletBatchItems =
        fulfillModalReq.batch_items && fulfillModalReq.batch_items.length > 0
          ? fulfillModalReq.batch_items
          : [fulfillModalReq];

      for (const it of outletBatchItems) {
        const itemHasEnoughStock = (it.supplier_available_stock >= it.quantity) || ((it.so_purchased_stock ?? 0) >= it.quantity);
        if (!itemHasEnoughStock) {
          setActionErrorMsg(`Cannot dispatch ${it.product_name}: Insufficient stock. Depot available: ${it.supplier_available_stock} cases, SO buffer: ${it.so_purchased_stock ?? 0} cases, but outlet requested ${it.quantity} cases.`);
          return;
        }
      }
      if (!selectedDeliveryTeamId) {
        setActionErrorMsg("Please select an assigned delivery team / fleet vehicle for this outlet dispatch.");
        return;
      }

      setFulfillSubmitting(true);
      setActionErrorMsg(null);
      setActionSuccessMsg(null);

      try {
        const assignedTeam = deliveryTeams.find((t) => t.id === Number(selectedDeliveryTeamId));
        const subRouteToUse = dispatchSubRoute.trim() || fulfillModalReq.sub_route || fulfillModalReq.area || 'Main Territory Sub-Route';

        const dispatchPayload = {
          user_id: userId,
          delivery_team_id: Number(selectedDeliveryTeamId),
          sub_route: subRouteToUse,
          notes: fulfillNotes || `Dispatched to ${fulfillModalReq.outlet_name} from SO ${fulfillModalReq.sales_officer_name || ''} buffer`,
          items: outletBatchItems.map((it) => ({
            outlet_id: it.outlet_id,
            outlet_name: it.franchise_name ? `${it.franchise_name} — ${it.branch_name || it.outlet_name}` : it.outlet_name,
            branch_name: it.branch_name,
            location_address: it.location_address,
            contact_phone: it.contact_phone,
            product_id: it.product_id,
            product_name: it.product_name,
            category: it.category,
            demanded_cases: it.quantity,
            assigned_cases: it.quantity,
            unit_price: outletBatchItems.length > 1 ? Number(it.unit_price || fulfillPrice) : fulfillPrice,
            requisition_id: it.id,
            requisition_code: it.requisition_code,
            sales_officer_id: it.sales_officer_id,
            stop_status: 'ASSIGNED',
          })),
        };

        const res = await fetch(`http://localhost:8080/api/v1/delivery/dispatches`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dispatchPayload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || data.error || 'Failed to dispatch via delivery fleet');
        }

        const vehicleReg = data.vehicle_registration_no || assignedTeam?.vehicle_registration_no || 'Vehicle';
        setLastAssignedVehicleReg(vehicleReg);

        // Broadcast real-time events to all channels
        try {
          const ch = new BroadcastChannel('fizzdrop_realtime_events');
          ch.postMessage({
            type: 'FLEET_DELIVERY_DISPATCHED',
            dispatch_code: data.dispatch_code,
            vehicle_registration_no: vehicleReg,
            outlet_id: fulfillModalReq.outlet_id,
            outlet_name: fulfillModalReq.outlet_name,
            sub_route: subRouteToUse,
          });
          ch.postMessage({
            type: 'SUPPLIER_DISPATCHED_TO_OUTLET',
            recipientRole: 'SALES_OFFICER',
            recipientUserId: fulfillModalReq.sales_officer_id,
            outlet_name: fulfillModalReq.outlet_name,
            product_name: fulfillModalReq.product_name,
            quantity: fulfillModalReq.quantity,
            title: `Stock Dispatched via Delivery Fleet to ${fulfillModalReq.outlet_name}`,
            message: `Supplier assigned vehicle ${vehicleReg} to deliver ${fulfillModalReq.quantity} cases of ${fulfillModalReq.product_name} to ${fulfillModalReq.outlet_name} on route ${subRouteToUse}.`,
          });
          ch.postMessage({
            type: 'SUPPLIER_WALLET_UPDATED',
            dispatch_code: data.dispatch_code,
          });
          setTimeout(() => ch.close(), 100);
          window.dispatchEvent(new Event('fizzdrop_wallet_updated'));
        } catch (e) {}

        setActionSuccessMsg(
          `Successfully assigned delivery team "${assignedTeam?.team_name || 'Fleet'}" (${vehicleReg}) to deliver ${fulfillModalReq.quantity} cases to ${fulfillModalReq.outlet_name} on sub-route "${subRouteToUse}"! The delivery team can now confirm the order in the Delivery Team Portal.`
        );

        setFulfillModalReq(null);
        fetchRequisitions();
        fetchDeliveryTeams();
      } catch (err: any) {
        setActionErrorMsg(err.message || 'Failed to dispatch via delivery fleet');
      } finally {
        setFulfillSubmitting(false);
      }
      return;
    }

    if (effectiveDispatchQty <= 0) {
      setActionErrorMsg("Dispatch quantity must be at least 1 case.");
      return;
    }

    setFulfillSubmitting(true);
    setActionErrorMsg(null);
    setActionSuccessMsg(null);

    try {
      let data: any = {};
      if (soBatchItems) {
        for (const it of soBatchItems) {
          const itemRes = await fetch(`http://localhost:8080/api/inventory/supplier/outlet-requisitions/${it.id}/dispatch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              quantity: it.quantity,
              unit_price: Number(it.unit_price || 35),
              user_id: userId,
              sales_officer_id: it.sales_officer_id || fulfillModalReq.sales_officer_id,
              notes: fulfillNotes || `Bulk stock delivery to SO ${fulfillModalReq.sales_officer_name || ''} buffer`,
            }),
          });
          const itemData = await itemRes.json();
          if (!itemRes.ok) {
            throw new Error(itemData.error || itemData.message || `Failed to dispatch ${it.product_name}`);
          }
          data = itemData;
        }
      } else {
        const res = await fetch(`http://localhost:8080/api/inventory/supplier/outlet-requisitions/${fulfillModalReq.id}/dispatch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            quantity: effectiveDispatchQty,
            unit_price: fulfillModalReq.is_so_purchase ? Number(fulfillModalReq.unit_price || 35) : fulfillPrice,
            user_id: userId,
            sales_officer_id: fulfillModalReq.sales_officer_id,
            notes: fulfillNotes || `Dispatched to SO ${fulfillModalReq.sales_officer_name || ''} buffer`,
          }),
        });

        data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || data.message || 'Failed to dispatch stock');
        }
      }

      // If price was adjusted for retail outlet orders, broadcast to Superadmin tabs
      if (!fulfillModalReq.is_so_purchase && fulfillPrice > 0 && fulfillPrice !== fulfillModalReq.unit_price) {
        try {
          const channel = new BroadcastChannel('fizzdrop_realtime_events');
          channel.postMessage({
            type: 'PRICE_UPDATED',
            product_id: fulfillModalReq.product_id,
            outlet_price: fulfillPrice,
            product_name: fulfillModalReq.product_name,
          });
          setTimeout(() => channel.close(), 100);
        } catch (e) {}
      }

      // Broadcast stock purchase confirmation and outlet dispatch to Sales Officer tabs
      try {
        const soChannel = new BroadcastChannel('fizzdrop_realtime_events');
        soChannel.postMessage({
          type: 'SUPPLIER_DISPATCHED_TO_OUTLET',
          recipientRole: 'SALES_OFFICER',
          recipientUserId: data.sales_officer_user_id || fulfillModalReq.sales_officer_id,
          sales_officer_id: data.sales_officer_id || fulfillModalReq.sales_officer_id,
          referenceId: data.sales_officer_id || fulfillModalReq.sales_officer_id,
          outlet_name: fulfillModalReq.outlet_name,
          product_name: fulfillModalReq.product_name,
          quantity: fulfillQty,
          title: `Stock Dispatched to ${fulfillModalReq.outlet_name}`,
          message: `Supplier has dispatched ${fulfillQty} cases of ${fulfillModalReq.product_name} to ${fulfillModalReq.outlet_name} from your purchased stock towards your monthly target achievement.`,
        });
        soChannel.postMessage({
          type: 'SALES_OFFICER_PURCHASE_CONFIRMED',
          recipientRole: 'SALES_OFFICER',
          recipientUserId: data.sales_officer_user_id || fulfillModalReq.sales_officer_id,
          referenceId: data.sales_officer_id || fulfillModalReq.sales_officer_id,
          title: 'Stock Purchase Confirmed by Supplier',
          message: `Supplier approved and dispatched ${fulfillQty} units of ${fulfillModalReq.product_name} at ৳${Number(fulfillPrice).toFixed(2)}/case.`,
          final_total_amount: data.final_total_amount || (fulfillQty * fulfillPrice),
        });
        setTimeout(() => soChannel.close(), 100);
      } catch (e) {}

      setActionSuccessMsg(
        soBatchItems
          ? `Successfully dispatched bulk request ${fulfillModalReq.requisition_code} (${soBatchItems.length} products, ${fulfillModalReq.quantity} cases) to Sales Officer ${fulfillModalReq.sales_officer_name || ''}'s buffer stock!`
          : fulfillModalReq.is_so_purchase
          ? `Successfully dispatched ${fulfillQty} cases of ${fulfillModalReq.product_name} to Sales Officer ${fulfillModalReq.sales_officer_name || ''}'s buffer stock!`
          : `Successfully dispatched ${fulfillQty} units of ${fulfillModalReq.product_name} to ${fulfillModalReq.outlet_name} from Sales Officer ${fulfillModalReq.sales_officer_name || ''}'s purchased stock!`
      );
      setFulfillModalReq(null);
      fetchRequisitions();
    } catch (err: any) {
      setActionErrorMsg(err.message || 'Error communicating with server');
    } finally {
      setFulfillSubmitting(false);
    }
  };

  // Direct fast dispatch (Quick Fulfill)
  const handleDirectDispatch = async (req: OutletRequisitionItem) => {
    setActionErrorMsg(null);
    setActionSuccessMsg(null);

    // If supplier has 0 stock in depot for this beverage
    if (req.supplier_available_stock <= 0) {
      setZeroStockAlertData({
        productName: req.product_name,
        productId: req.product_id,
        outletName: req.outlet_name,
      });
      setIsZeroStockAlertOpen(true);
      return;
    }

    const hasEnoughStock =
      req.batch_items && req.batch_items.length > 1
        ? req.can_dispatch
        : (req.supplier_available_stock >= req.quantity) || ((req.so_purchased_stock ?? 0) >= req.quantity);
    if (!req.is_so_purchase && !hasEnoughStock) {
      setActionErrorMsg(`Cannot dispatch: Insufficient stock. Depot holds ${req.supplier_available_stock} cases, Sales Officer holds ${req.so_purchased_stock ?? 0} cases in buffer, but outlet requested ${req.quantity} cases.`);
      return;
    }

    setDispatchingId(req.id);
    try {
      const res = await fetch(`http://localhost:8080/api/inventory/supplier/outlet-requisitions/${req.id}/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quantity: req.quantity,
          user_id: userId,
          sales_officer_id: req.sales_officer_id,
          notes: `Wholesale fulfillment to Sales Officer ${req.sales_officer_name || ''} (${req.sales_officer_code || 'Territory'}) for ${req.outlet_name}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.message || 'Failed to dispatch stock');
      }

      // Broadcast stock purchase confirmation and outlet dispatch to Sales Officer tabs
      try {
        const soChannel = new BroadcastChannel('fizzdrop_realtime_events');
        soChannel.postMessage({
          type: 'SUPPLIER_DISPATCHED_TO_OUTLET',
          recipientRole: 'SALES_OFFICER',
          recipientUserId: data.sales_officer_user_id || req.sales_officer_id,
          sales_officer_id: data.sales_officer_id || req.sales_officer_id,
          referenceId: data.sales_officer_id || req.sales_officer_id,
          outlet_name: req.outlet_name,
          product_name: req.product_name,
          quantity: req.quantity,
          title: `Stock Dispatched to ${req.outlet_name}`,
          message: `Supplier has dispatched ${req.quantity} cases of ${req.product_name} to ${req.outlet_name} from your purchased stock towards your monthly target achievement.`,
        });
        soChannel.postMessage({
          type: 'SALES_OFFICER_PURCHASE_CONFIRMED',
          recipientRole: 'SALES_OFFICER',
          recipientUserId: data.sales_officer_user_id || req.sales_officer_id,
          referenceId: data.sales_officer_id || req.sales_officer_id,
          title: 'Stock Purchase Confirmed by Supplier',
          message: `Supplier approved and dispatched ${req.quantity} units of ${req.product_name}.`,
          final_total_amount: data.final_total_amount,
        });
        setTimeout(() => soChannel.close(), 100);
      } catch (e) {}

      setActionSuccessMsg(
        `Successfully dispatched ${req.quantity} units of ${req.product_name} to ${req.outlet_name} from Sales Officer ${req.sales_officer_name || ''}'s purchased stock!`
      );

      fetchRequisitions();
    } catch (err: any) {
      setActionErrorMsg(err.message || 'Error communicating with server');
    } finally {
      setDispatchingId(null);
    }
  };

  // Unique categories
  const categories = useMemo(() => {
    return ['ALL', ...(Array.from(new Set(requisitions.map((r) => r.category).filter(Boolean))) as string[])];
  }, [requisitions]);

  const soFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    requisitions.forEach((r) => {
      if (r.sales_officer_id) {
        map.set(
          String(r.sales_officer_id),
          `SO #${r.sales_officer_id} — ${r.sales_officer_name || 'Officer'} (${r.sales_officer_code || `SO-${r.sales_officer_id}`})`
        );
      }
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [requisitions]);

  const outletFilterOptions = useMemo(() => {
    const set = new Set<string>();
    requisitions.forEach((r) => {
      if (!r.is_so_purchase && r.outlet_name) set.add(r.outlet_name);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [requisitions]);

  // Filtered List
  const filteredRequisitions = useMemo(() => {
    return requisitions.filter((r) => {
      const matchesStatus =
        filterStatus === 'ALL' ||
        (filterStatus === 'PENDING' && r.status === 'PENDING') ||
        (filterStatus === 'DISPATCHED' && (r.status === 'DISPATCHED' || r.status === 'COMPLETED'));

      const matchesUrgency = filterUrgency === 'ALL' || r.urgency === filterUrgency;

      const matchesCategory =
        filterCategory === 'ALL' ||
        (r.category && r.category.toLowerCase() === filterCategory.toLowerCase());

      const matchesSource =
        filterSource === 'ALL' ||
        (filterSource === 'SO_BUFFER' && r.is_so_purchase) ||
        (filterSource === 'OUTLET_DEMAND' && !r.is_so_purchase);

      const matchesSo =
        filterSoId === 'ALL' || String(r.sales_officer_id ?? '') === filterSoId;

      const matchesOutlet =
        filterOutlet === 'ALL' || (r.outlet_name || '') === filterOutlet;

      const q = searchQuery.toLowerCase();
      const matchesSearch =
        searchQuery === '' ||
        r.requisition_code?.toLowerCase().includes(q) ||
        r.outlet_name?.toLowerCase().includes(q) ||
        r.franchise_name?.toLowerCase().includes(q) ||
        r.branch_name?.toLowerCase().includes(q) ||
        r.product_name?.toLowerCase().includes(q) ||
        r.category?.toLowerCase().includes(q) ||
        r.city?.toLowerCase().includes(q) ||
        r.sales_officer_name?.toLowerCase().includes(q) ||
        r.sales_officer_code?.toLowerCase().includes(q);

      return matchesStatus && matchesUrgency && matchesCategory && matchesSource && matchesSo && matchesOutlet && matchesSearch;
    });
  }, [requisitions, filterStatus, filterUrgency, filterCategory, filterSource, filterSoId, filterOutlet, searchQuery]);

  // Group multi-product SO & Outlet bulk requests (SO-REQ-xxxxxx-*, OUT-REQ-xxxxxx-*) into a single supplier request
  const groupedRequisitions = useMemo(() => {
    const groups = new Map<string, OutletRequisitionItem[]>();
    const order: string[] = [];
    for (const r of filteredRequisitions) {
      let groupKey = `row_${r.id}`;
      if (r.requisition_code) {
        const m = r.requisition_code.match(/^((?:SO-REQ|OUT-REQ|PSR-ORD)-\d+)(?:-\d+)?$/i);
        if (m) {
          groupKey = `${r.is_so_purchase ? 'so' : 'out'}_bulk_${m[1]}_${r.status}`;
        }
      }
      if (!groups.has(groupKey)) {
        groups.set(groupKey, []);
        order.push(groupKey);
      }
      groups.get(groupKey)!.push(r);
    }

    const result = order.map((k) => {
      const items = groups.get(k)!;
      if (items.length === 1) {
        return { ...items[0], batch_items: items };
      }
      const first = items[0];
      const baseCodeMatch = first.requisition_code?.match(/^((?:SO-REQ|OUT-REQ|PSR-ORD)-\d+)(?:-\d+)?$/i);
      const baseCode = baseCodeMatch ? baseCodeMatch[1] : first.requisition_code;
      const totalQty = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
      const totalAmt = items.reduce((s, it) => s + Number(it.total_amount || Number(it.unit_price || 0) * (it.quantity || 0)), 0);
      const minStock = Math.min(...items.map((it) => it.supplier_available_stock ?? 0));
      const minSoBuffer = Math.min(...items.map((it) => it.so_purchased_stock ?? 0));
      return {
        ...first,
        requisition_code: baseCode,
        product_name: items.length > 1
          ? `${items.length} Products (${items.map((it) => `${it.product_name} ×${it.quantity}`).join(', ')})`
          : first.product_name,
        quantity: totalQty,
        total_amount: totalAmt,
        supplier_available_stock: minStock,
        so_purchased_stock: minSoBuffer,
        can_dispatch: first.is_so_purchase
          ? items.every((it) => it.supplier_available_stock >= it.quantity)
          : items.every((it) => it.supplier_available_stock >= it.quantity),
        batch_items: items,
      };
    });

    // Apply FIFO ordering: PENDING requests first (oldest created_date / lowest id first),
    // followed by already-dispatched/completed requests (newest first)
    return result.sort((a, b) => {
      const aPending = a.status === 'PENDING' ? 0 : 1;
      const bPending = b.status === 'PENDING' ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      const aTime = a.created_date ? new Date(a.created_date).getTime() : 0;
      const bTime = b.created_date ? new Date(b.created_date).getTime() : 0;
      if (aPending === 0) {
        if (aTime !== bTime) return aTime - bTime;
        return (a.id || 0) - (b.id || 0);
      }
      if (bTime !== aTime) return bTime - aTime;
      return (b.id || 0) - (a.id || 0);
    });
  }, [filteredRequisitions]);

  const pendingQueuePositions = useMemo(() => {
    const map = new Map<number, number>();
    let pos = 1;
    for (const r of groupedRequisitions) {
      if (r.status === 'PENDING') {
        map.set(r.id, pos++);
      }
    }
    return map;
  }, [groupedRequisitions]);

  // KPIs
  const pendingCount = requisitions.filter((r) => r.status === 'PENDING').length;
  const criticalCount = requisitions.filter((r) => r.status === 'PENDING' && r.urgency === 'CRITICAL').length;
  const soBufferCount = requisitions.filter((r) => r.is_so_purchase).length;
  const outletDemandCount = requisitions.filter((r) => !r.is_so_purchase).length;
  const totalUnitsRequested = requisitions
    .filter((r) => r.status === 'PENDING')
    .reduce((sum, r) => sum + r.quantity, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Toast Alert Banners */}
      {actionSuccessMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm animate-scale-up">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-bold">{actionSuccessMsg}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {lastAssignedVehicleReg && (
              <Link
                to={`/delivery-team?regNo=${encodeURIComponent(lastAssignedVehicleReg)}`}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Open Delivery Team Portal ({lastAssignedVehicleReg})</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            )}
            <button
              onClick={() => {
                setActionSuccessMsg(null);
                setLastAssignedVehicleReg(null);
              }}
              className="text-emerald-700 hover:text-emerald-900 font-bold ml-1 p-1"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {actionErrorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between shadow-sm animate-shake">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-bold">{actionErrorMsg}</span>
          </div>
          <button
            onClick={() => setActionErrorMsg(null)}
            className="text-rose-700 hover:text-rose-900 font-bold ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* Unified Toolbar, Filters & Requisitions List */}
      <div className="rounded-3xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 space-y-3 border-b border-slate-200/80">
        {/* Demand Source Filter Tabs: Clean separation of SO Buffer Purchases vs Outlet Restock Orders */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-2.5">
          <button
            type="button"
            onClick={() => setFilterSource('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filterSource === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Requisitions ({requisitions.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterSource('OUTLET_DEMAND')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filterSource === 'OUTLET_DEMAND'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/60'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Outlet Demands ({outletDemandCount})</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by outlet branch, beverage, code, or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-2xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <div className="flex items-center gap-2">
            {/* Status Filter */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200/60">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'PENDING', label: `Pending (${pendingCount})` },
                { id: 'DISPATCHED', label: 'Dispatched' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setFilterStatus(st.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    filterStatus === st.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Refresh Button */}
            <LoadingIndicator loading={Boolean(loading)} iconClassName="w-4 h-4" />
          </div>
        </div>

        {/* Compact Small Filter Boxes for Each Section */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
          <div className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/80">
            <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
              Sales Officer (SO)
            </label>
            <select
              value={filterSoId}
              onChange={(e) => setFilterSoId(e.target.value)}
              className="w-full text-xs bg-transparent text-slate-900 font-semibold focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Sales Officers ({soFilterOptions.length})</option>
              {soFilterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/80">
            <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
              Outlet
            </label>
            <select
              value={filterOutlet}
              onChange={(e) => setFilterOutlet(e.target.value)}
              className="w-full text-xs bg-transparent text-slate-900 font-semibold focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Outlets ({outletFilterOptions.length})</option>
              {outletFilterOptions.map((outName) => (
                <option key={outName} value={outName}>
                  {outName}
                </option>
              ))}
            </select>
          </div>

          <div className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/80">
            <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
              Urgency
            </label>
            <select
              value={filterUrgency}
              onChange={(e) => setFilterUrgency(e.target.value)}
              className="w-full text-xs bg-transparent text-slate-900 font-semibold focus:outline-none cursor-pointer"
            >
              {['ALL', 'CRITICAL', 'HIGH', 'NORMAL'].map((urg) => (
                <option key={urg} value={urg}>
                  {urg === 'ALL' ? 'All Priorities' : urg}
                </option>
              ))}
            </select>
          </div>

          <div className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/80">
            <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
              Category
            </label>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full text-xs bg-transparent text-slate-900 font-semibold focus:outline-none cursor-pointer"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'ALL' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>
        </div>
        </div>

        {/* Requisitions List */}
        {loading ? (
          <div className="py-20 flex justify-center">
            <div className="w-8 h-8 border-3 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
          </div>
        ) : groupedRequisitions.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Store className="w-12 h-12 mx-auto mb-2 text-slate-300" />
            <p className="font-bold text-slate-600">No outlet requisitions match criteria</p>
            <p className="text-xs text-slate-400 mt-1">
              When franchise stores submit restock orders, they will appear here in real time.
            </p>
          </div>
        ) : (
          <div className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-zinc-900">
                  Outlet &amp; SO Stock Requisitions
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tabular view of incoming SO buffer purchases and outlet demands with depot stock and dispatch controls.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[#1B4332] bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                {groupedRequisitions.length} {groupedRequisitions.length === 1 ? 'request' : 'requests'}
              </span>
            </div>

            <div className="max-h-[480px] overflow-y-auto overflow-x-auto border border-slate-300">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 shadow-2xs">
                <tr className="bg-[#1B4332] text-white">
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Order Code &amp; Date</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">PSR ID</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Outlet / Destination</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Product Quantity</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody>
                {groupedRequisitions.map((req) => {
                  const isPending = req.status === 'PENDING';
                  const fifoPos = isPending ? (pendingQueuePositions.get(req.id) ?? 1) : null;
                  const isFifoNext = fifoPos === 1;
                  const isCritical = req.urgency === 'CRITICAL';
                  const displayDate = req.created_date
                    ? new Date(req.created_date).toLocaleString('en-GB', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—';

                  const reqCode = String(req.requisition_code || '').trim();
                  const matchedClaims: Array<{ freeQty: number; freeProdId: number; freeName: string; freeSize: string }> = [];
                  const baseClaims = freeClaimsByBaseCode[reqCode] || [];
                  if (baseClaims.length > 0) {
                    baseClaims.forEach((cl: any) => {
                      const fq = Number(cl.free_quantity || 0);
                      const fpid = Number(cl.free_product_id || 0);
                      const fn = String(cl.free_product_name || '');
                      const fs = String(cl.free_size_volume || (fpid ? productSizeById[fpid] : '') || '');
                      if (fq > 0) matchedClaims.push({ freeQty: fq, freeProdId: fpid, freeName: fn, freeSize: fs });
                    });
                  } else {
                    const claim = freeClaimsByOrderCode[reqCode];
                    const freeQty = Number((req as any).free_quantity || claim?.free_quantity || 0);
                    const freeProdId = Number((req as any).free_product_id || claim?.free_product_id || 0);
                    const freeName = (req as any).free_product_name || claim?.free_product_name || '';
                    const freeSize = (req as any).free_size_volume || claim?.free_size_volume || (freeProdId ? productSizeById[freeProdId] : '') || '';
                    if (freeQty > 0) matchedClaims.push({ freeQty, freeProdId, freeName, freeSize });
                  }

                  const mergedFreeClaims = Array.from(
                    matchedClaims.reduce((acc, fc) => {
                      const key = `${fc.freeProdId}_${fc.freeName}`;
                      const existing = acc.get(key);
                      if (existing) {
                        existing.freeQty += fc.freeQty;
                      } else {
                        acc.set(key, { ...fc });
                      }
                      return acc;
                    }, new Map<string, { freeQty: number; freeProdId: number; freeName: string; freeSize: string }>()).values()
                  );
                  const totalFreeCases = mergedFreeClaims.reduce((sum, fc) => sum + fc.freeQty, 0);
                  const paidCases = Number(req.quantity || 0);
                  const totalProductCount = paidCases + totalFreeCases;
                  const rowKey = `${req.id}_${reqCode}`;
                  const isExpanded = !!expandedReqKeys[rowKey];
                  const lineItems = req.batch_items && req.batch_items.length > 0 ? req.batch_items : [req];

                  return (
                    <React.Fragment key={req.id}>
                    <tr
                      className={`hover:bg-emerald-50/40 transition-colors ${
                        isCritical && isPending ? 'bg-rose-50/30' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 border border-slate-300 whitespace-nowrap align-top">
                        <div className="font-mono font-bold text-[#1B4332]">{req.requisition_code}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">{displayDate}</div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${
                              req.urgency === 'CRITICAL'
                                ? 'bg-rose-100 text-rose-800'
                                : req.urgency === 'HIGH'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {req.urgency || 'NORMAL'}
                          </span>
                          {req.batch_items && req.batch_items.length > 1 && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-indigo-100 text-indigo-800">
                              Bulk ({req.batch_items.length})
                            </span>
                          )}
                          {isPending && fifoPos !== null && (
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold ${
                                isFifoNext
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {isFifoNext ? 'FIFO NEXT' : `FIFO #${fifoPos}`}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 border border-slate-300 font-mono font-bold text-[#1B4332] whitespace-nowrap align-top">
                        {psrByOrderCode[String(req.requisition_code || '').trim()] ||
                          psrByOutletId[Number(req.outlet_id)] ||
                          '—'}
                      </td>

                      <td className="py-2.5 px-3 border border-slate-300 align-top">
                        {req.is_so_purchase ? (
                          <div>
                            <div className="font-semibold text-blue-900">SO Territory Buffer</div>
                            <div className="text-[10px] text-slate-500">Held at Depot</div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-semibold text-zinc-900">
                              {req.outlet_name || req.branch_name || `Outlet #${req.outlet_id}`}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {[req.city, req.area].filter(Boolean).join(' • ') || '—'}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-3 border border-slate-300 align-top">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedReqKeys((prev) => ({
                              ...prev,
                              [rowKey]: !prev[rowKey],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-mono font-bold text-[#1B4332] cursor-pointer transition-colors"
                          title="Click to view product, quantity & pricing breakdown"
                        >
                          <span>
                            {totalProductCount.toLocaleString()} cases
                            {totalFreeCases > 0 ? ` (incl. ${totalFreeCases} free btl)` : ''}
                          </span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </td>

                      <td className="py-2.5 px-3 text-center border border-slate-300 whitespace-nowrap align-top">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                            req.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : req.status === 'COMPLETED' || req.status === 'DELIVERED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-emerald-50 text-[#1B4332] border border-emerald-200'
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-right border border-slate-300 whitespace-nowrap align-top">
                        {isPending ? (
                          !isFifoNext ? (
                            <button
                              type="button"
                              disabled
                              title={`FIFO Queue: Please dispatch FIFO #1 first (currently #${fifoPos} in queue)`}
                              className="px-2.5 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 bg-slate-100 text-slate-500 border border-slate-200 cursor-not-allowed"
                            >
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              <span>FIFO #{fifoPos}</span>
                            </button>
                          ) : req.is_so_purchase && req.supplier_available_stock <= 0 ? (
                            <button
                              type="button"
                              onClick={() => openFulfillModal(req)}
                              className="px-2.5 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 cursor-pointer"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>0 Stock</span>
                            </button>
                          ) : !req.is_so_purchase && !req.can_dispatch ? (
                            <button
                              type="button"
                              disabled
                              className="px-2.5 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                            >
                              <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                              <span>Insufficient</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openFulfillModal(req)}
                              disabled={dispatchingId === req.id}
                              className="px-3 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1.5 bg-[#1B4332] hover:bg-emerald-900 text-white cursor-pointer transition-colors"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              <span>
                                {req.is_so_purchase ? 'Dispatch to SO' : 'Dispatch'}
                              </span>
                            </button>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[#1B4332] text-[11px] font-bold">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{req.is_so_purchase ? 'Reserved in SO' : 'Dispatched'}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-emerald-50/30">
                        <td colSpan={6} className="p-3 border border-slate-300">
                          <div className="rounded-xl bg-white border border-emerald-200 overflow-hidden">
                            <div className="px-3 py-2 bg-emerald-50/80 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#1B4332]">
                              <span>
                                Product Quantity Breakdown — {req.requisition_code}
                              </span>
                              <span className="font-mono">
                                Ordered: {paidCases} cases{totalFreeCases > 0 ? ` + Free: ${totalFreeCases} bottles` : ''} • ৳
                                {Number(req.total_amount || Number(req.unit_price || 0) * paidCases).toFixed(2)}
                              </span>
                            </div>
                            <table className="w-full text-left text-[11px] border-collapse">
                              <thead className="bg-slate-50 text-[10px] uppercase text-slate-600 border-b border-slate-200">
                                <tr>
                                  <th className="py-1.5 px-3">Product</th>
                                  <th className="py-1.5 px-3">Type</th>
                                  <th className="py-1.5 px-3 text-right">Quantity</th>
                                  <th className="py-1.5 px-3 text-right">Unit Price</th>
                                  <th className="py-1.5 px-3 text-right">Amount</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {lineItems.map((it) => {
                                  const itAmt = Number(it.total_amount || Number(it.unit_price || 0) * (it.quantity || 0));
                                  return (
                                    <tr key={it.id}>
                                      <td className="py-1.5 px-3 font-semibold text-zinc-900">{it.product_name}</td>
                                      <td className="py-1.5 px-3">
                                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                          Ordered
                                        </span>
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono font-bold text-[#1B4332]">
                                        {it.quantity} cs
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono text-slate-600">
                                        ৳{Number(it.unit_price || 0).toFixed(2)}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono font-bold text-zinc-900">
                                        ৳{itAmt.toFixed(2)}
                                      </td>
                                    </tr>
                                  );
                                })}
                                {mergedFreeClaims.map((fc, fIdx) => (
                                  <tr key={`free_${fIdx}`} className="bg-amber-50/50">
                                    <td className="py-1.5 px-3 font-semibold text-amber-950">
                                      <span className="inline-flex items-center gap-1.5">
                                        <Gift className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                        <span>{fc.freeName || 'Free Stock'}</span>
                                        {fc.freeSize ? (
                                          <span className="text-[10px] font-mono text-amber-800">
                                            ({fc.freeSize})
                                          </span>
                                        ) : null}
                                      </span>
                                    </td>
                                    <td className="py-1.5 px-3">
                                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                        Free Offer
                                      </span>
                                    </td>
                                    <td className="py-1.5 px-3 text-right font-mono font-bold text-amber-900">
                                      +{fc.freeQty} bottles
                                    </td>
                                    <td className="py-1.5 px-3 text-right font-mono text-amber-800">৳0.00</td>
                                    <td className="py-1.5 px-3 text-right font-mono font-bold text-amber-900">৳0.00</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            {req.outlet_remarks && (
                              <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 text-[10px] text-slate-600">
                                <span className="font-bold text-slate-700">Remarks:</span> {req.outlet_remarks}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </div>

      {/* Animated Zero Stock Alert Modal */}
      <ZeroStockAlertModal
        isOpen={isZeroStockAlertOpen}
        onClose={() => setIsZeroStockAlertOpen(false)}
        data={zeroStockAlertData}
        onRequestStock={() => {
          setIsZeroStockAlertOpen(false);
          if (onRequestRestockFromSuperadmin) {
            onRequestRestockFromSuperadmin(zeroStockAlertData?.productId);
          }
        }}
      />

      {/* MODAL: Dispatch Modal (Wholesale Buffer Stock vs Assign Delivery Team for Outlets) */}
      {fulfillModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-zinc-800 w-full max-w-xl overflow-hidden flex flex-col max-h-[92vh]">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-gradient-to-r from-slate-900 via-zinc-900 to-slate-900 text-white">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md ${
                  fulfillModalReq.is_so_purchase
                    ? 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/20'
                    : 'bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-600 shadow-emerald-500/20'
                }`}>
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-base tracking-tight text-white flex items-center gap-2">
                    {fulfillModalReq.is_so_purchase
                      ? 'Fulfill SO Buffer Stock Requisition'
                      : 'Assign Delivery Team & Dispatch to Outlet'}
                  </h3>
                  <p className="text-xs text-slate-300 font-mono">
                    Requisition #{fulfillModalReq.requisition_code} • {fulfillModalReq.is_so_purchase ? 'Wholesale Depot Transfer' : 'Fleet Delivery Assignment'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFulfillModalReq(null);
                  setShowInlineNewTeam(false);
                }}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleFulfillSubmit} className="p-6 overflow-y-auto space-y-4 text-slate-800 dark:text-zinc-100">
              
              {/* Product & Destination Overview Card */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: '#0F766E' }}>Beverage Stock</span>
                      {fulfillModalReq.category && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
                          {fulfillModalReq.category}
                        </span>
                      )}
                    </div>
                    <h4 className="font-black text-base" style={{ color: '#0F172A' }}>{fulfillModalReq.product_name}</h4>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase border"
                    style={
                      fulfillModalReq.urgency === 'HIGH' || fulfillModalReq.urgency === 'CRITICAL'
                        ? { backgroundColor: '#FFE4E6', color: '#9F1239', borderColor: '#FECDD3' }
                        : { backgroundColor: '#E2E8F0', color: '#0F172A', borderColor: '#CBD5E1' }
                    }
                  >
                    {fulfillModalReq.urgency || 'NORMAL'} Priority
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/60 text-xs">
                  <div>
                    <span className="text-[10px] font-medium block" style={{ color: '#475569' }}>Sales Officer (Buffer Owner):</span>
                    <strong className="font-bold block truncate" style={{ color: '#0F172A' }}>
                      {fulfillModalReq.sales_officer_name || 'Assigned Sales Officer'}
                    </strong>
                    <span className="text-[10px] font-mono" style={{ color: '#334155' }}>{fulfillModalReq.sales_officer_code || fulfillModalReq.area}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-medium block" style={{ color: '#475569' }}>
                      {fulfillModalReq.is_so_purchase ? 'Destination Buffer:' : 'Destination Outlet:'}
                    </span>
                    <strong className="font-bold block truncate" style={{ color: '#0F172A' }}>
                      {fulfillModalReq.is_so_purchase
                        ? `Sales Officer Buffer Stock (${fulfillModalReq.sales_officer_name})`
                        : (fulfillModalReq.franchise_name ? `${fulfillModalReq.franchise_name} — ${fulfillModalReq.branch_name || fulfillModalReq.outlet_name}` : fulfillModalReq.outlet_name)}
                    </strong>
                    <span className="text-[10px] truncate block" style={{ color: '#334155' }}>
                      {fulfillModalReq.is_so_purchase
                        ? `Held at Depot • Territory: ${fulfillModalReq.sales_officer_area || fulfillModalReq.area}`
                        : (fulfillModalReq.location_address || fulfillModalReq.area)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-xs">
                  <span style={{ color: '#475569' }}>Demanded Volume: <strong className="font-mono" style={{ color: '#0F172A' }}>{fulfillModalReq.quantity} cases</strong></span>
                  <div className="flex items-center gap-3">
                    <span className="font-bold" style={{ color: '#0F766E' }}>
                      Depot Stock: <strong className="font-mono text-sm" style={{ color: '#0F172A' }}>{fulfillModalReq.supplier_available_stock}</strong> cases
                    </span>
                    {false && !fulfillModalReq.is_so_purchase && (() => {
                      const isBulk = Boolean(fulfillModalReq.batch_items && fulfillModalReq.batch_items.length > 1);
                      const soBufDisplay = isBulk
                        ? fulfillModalReq.batch_items!.reduce((s, it) => s + (it.so_purchased_stock ?? 0), 0)
                        : (fulfillModalReq.so_purchased_stock ?? 0);
                      const isReady = isBulk
                        ? fulfillModalReq.can_dispatch
                        : (fulfillModalReq.so_purchased_stock ?? 0) >= fulfillModalReq.quantity;
                      return (
                        <span
                          className="font-bold"
                          style={{ color: isReady ? '#047857' : '#BE123C' }}
                        >
                          SO Buffer: <strong className="font-mono text-sm">{soBufDisplay}</strong> cases
                        </span>
                      );
                    })()}
                  </div>
                </div>

                {/* Warning if insufficient stock in both SO buffer and depot */}
                {!fulfillModalReq.is_so_purchase && !fulfillModalReq.can_dispatch && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Cannot dispatch: Insufficient stock in depot ({fulfillModalReq.supplier_available_stock} cases) and Sales Officer <strong>{fulfillModalReq.sales_officer_name}</strong> buffer ({fulfillModalReq.so_purchased_stock ?? 0} cases) for requested {fulfillModalReq.quantity} cases.</span>
                  </div>
                )}
              </div>

              {/* SPECIFIC FORM FOR OUTLET DEMAND: ASSIGN DELIVERY TEAM, STOCKS & SUB-ROUTE */}
              {!fulfillModalReq.is_so_purchase ? (
                <div className="space-y-4">
                  {/* Outlet Name & Sub-Route Details */}
                  <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-zinc-800/80 border border-emerald-200/80 dark:border-zinc-700 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-400 flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Outlet Destination & Sub-Route</span>
                      </span>
                      <span className="text-[10px] font-bold text-slate-500 font-mono">
                        {fulfillModalReq.city} • {fulfillModalReq.area}
                      </span>
                    </div>

                    <div>
                      <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-zinc-300 block mb-1">
                        Outlet Name
                      </label>
                      <input
                        type="text"
                        disabled
                        value={fulfillModalReq.franchise_name ? `${fulfillModalReq.franchise_name} — ${fulfillModalReq.branch_name || fulfillModalReq.outlet_name}` : fulfillModalReq.outlet_name}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800/90 text-slate-900 dark:text-zinc-100 text-xs font-bold cursor-not-allowed"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-1">
                          <Route className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Outlet Sub-Route *</span>
                        </label>
                        <span className="text-[10px] text-slate-400">Route for navigation & live transit</span>
                      </div>
                      <input
                        type="text"
                        value={dispatchSubRoute}
                        onChange={(e) => setDispatchSubRoute(e.target.value)}
                        placeholder="e.g. Gulshan2-Circle North Route"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white text-xs font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                        required
                      />
                    </div>
                  </div>

                  {/* Stocks to Assign & Deliver */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-blue-600" />
                        <span>Stocks Demanded & Assigned to Vehicle</span>
                      </label>
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/80 px-2.5 py-0.5 rounded-full">
                        Locked to Demand
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800">
                      <div>
                        <strong className="text-sm font-black text-slate-900 dark:text-white block">
                          {fulfillModalReq.product_name}
                        </strong>
                        <span className="text-xs text-slate-500">
                          Wholesale: ৳{Number(fulfillPrice).toFixed(2)}/case • Total: ৳{Number(fulfillModalReq.quantity * fulfillPrice).toFixed(2)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-2xl font-black font-mono text-teal-700 dark:text-teal-400">
                          {fulfillModalReq.quantity}
                        </span>
                        <span className="text-xs font-bold text-slate-500 ml-1">cases</span>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-zinc-400 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      Dispatched strictly from stock purchased by Sales Officer <strong>{fulfillModalReq.sales_officer_name}</strong>.
                    </p>
                    {(() => {
                      const reqCode = String(fulfillModalReq.requisition_code || '').trim();
                      const modalClaims: Array<{ freeQty: number; freeName: string; freeSize: string }> = [];
                      const baseClaims = freeClaimsByBaseCode[reqCode] || [];
                      if (baseClaims.length > 0) {
                        baseClaims.forEach((cl: any) => {
                          const fq = Number(cl.free_quantity || 0);
                          const fpid = Number(cl.free_product_id || 0);
                          const fn = String(cl.free_product_name || '');
                          const fs = String(cl.free_size_volume || (fpid ? productSizeById[fpid] : '') || '');
                          if (fq > 0) modalClaims.push({ freeQty: fq, freeName: fn, freeSize: fs });
                        });
                      } else {
                        const claim = freeClaimsByOrderCode[reqCode];
                        const freeQty = Number((fulfillModalReq as any).free_quantity || claim?.free_quantity || 0);
                        const freeProdId = Number((fulfillModalReq as any).free_product_id || claim?.free_product_id || 0);
                        const freeName = (fulfillModalReq as any).free_product_name || claim?.free_product_name || '';
                        const freeSize = (fulfillModalReq as any).free_size_volume || claim?.free_size_volume || (freeProdId ? productSizeById[freeProdId] : '') || '';
                        if (freeQty > 0) modalClaims.push({ freeQty, freeName, freeSize });
                      }
                      if (modalClaims.length === 0) return null;
                      return (
                        <div className="space-y-1.5 mt-1">
                          {modalClaims.map((mc, mIdx) => (
                            <div key={mIdx} className="flex items-center justify-between p-3 rounded-xl bg-amber-50 border border-amber-300">
                              <div className="flex items-center gap-2 min-w-0">
                                <Gift className="w-4 h-4 text-amber-700 shrink-0" />
                                <div className="min-w-0">
                                  <strong className="text-xs font-black text-amber-950 block truncate">
                                    {mc.freeName || 'Free Promotional Stock'} (PSR Free Offer)
                                  </strong>
                                  <span className="text-[11px] text-amber-800">
                                    ৳0.00 • Free stock from supplier stash{mc.freeSize ? ` • ${formatOunces(mc.freeSize)}/case (${formatTotalOunces(mc.freeQty, mc.freeSize)} total)` : ''}
                                  </span>
                                </div>
                              </div>
                              <div className="text-right shrink-0 ml-2">
                                <span className="text-lg font-black font-mono text-amber-900">
                                  +{mc.freeQty}
                                </span>
                                <span className="text-[11px] font-bold text-amber-800 ml-1">cases FREE</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Assign Delivery Team Selector */}
                  <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-zinc-800/80 border border-blue-200/70 dark:border-zinc-700 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-blue-600" />
                        <span>Assign Delivery Team / Fleet Vehicle *</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowInlineNewTeam((prev) => !prev)}
                        className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{showInlineNewTeam ? 'Select Existing Team' : '+ Add Delivery Team'}</span>
                      </button>
                    </div>

                    {!showInlineNewTeam ? (
                      <>
                        {deliveryTeams.length === 0 ? (
                          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs space-y-2">
                            <p className="font-bold flex items-center gap-1.5">
                              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>No delivery team currently registered.</span>
                            </p>
                            <p className="text-[11px] text-amber-700 dark:text-amber-400">
                              Please register a delivery team below to dispatch this order.
                            </p>
                            <button
                              type="button"
                              onClick={() => setShowInlineNewTeam(true)}
                              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1 transition"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Register Delivery Team Now</span>
                            </button>
                          </div>
                        ) : (
                          <>
                            <select
                              value={selectedDeliveryTeamId}
                              onChange={(e) => setSelectedDeliveryTeamId(e.target.value ? Number(e.target.value) : '')}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white text-xs font-bold focus:ring-2 focus:ring-blue-500 focus:outline-hidden cursor-pointer"
                              required
                            >
                              <option value="">-- Choose Assigned Delivery Team & Vehicle --</option>
                              {deliveryTeams.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.team_name} — {t.vehicle_registration_no} ({t.vehicle_type} • Driver: {t.driver_name} • Cap: {t.max_capacity_cases} cases) [{t.status}]
                                </option>
                              ))}
                            </select>

                            {/* Details of Selected Team */}
                            {selectedDeliveryTeamId && (
                              (() => {
                                const team = deliveryTeams.find((t) => t.id === Number(selectedDeliveryTeamId));
                                if (!team) return null;
                                return (
                                  <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-blue-200/80 dark:border-zinc-800 grid grid-cols-2 gap-2 text-xs">
                                    <div>
                                      <span className="text-[10px] text-slate-400 block uppercase font-bold">Vehicle Reg & Type</span>
                                      <strong className="text-slate-900 dark:text-white font-mono">{team.vehicle_registration_no}</strong>
                                      <span className="text-[10px] text-slate-500 block">{team.vehicle_type} (Cap: {team.max_capacity_cases} cases)</span>
                                    </div>
                                    <div>
                                      <span className="text-[10px] text-slate-400 block uppercase font-bold">Lead Driver & Status</span>
                                      <strong className="text-slate-900 dark:text-white">{team.driver_name}</strong>
                                      <span className="text-[10px] text-slate-500 block">{team.driver_phone || 'No phone'} • <strong className={team.status === 'AVAILABLE' ? 'text-emerald-600' : 'text-blue-600'}>{team.status}</strong></span>
                                    </div>
                                  </div>
                                );
                              })()
                            )}
                          </>
                        )}
                      </>
                    ) : (
                      /* Inline Quick Team Registration Form */
                      <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-blue-200/80 dark:border-zinc-800 space-y-2.5">
                        <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300 block">
                          Register New Delivery Team & Vehicle
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Team Name</label>
                            <input
                              type="text"
                              value={inlineTeamForm.team_name}
                              onChange={(e) => setInlineTeamForm({ ...inlineTeamForm, team_name: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                              required
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Vehicle Reg No</label>
                            <input
                              type="text"
                              value={inlineTeamForm.vehicle_registration_no}
                              onChange={(e) => setInlineTeamForm({ ...inlineTeamForm, vehicle_registration_no: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono"
                              required
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Driver Name</label>
                            <input
                              type="text"
                              value={inlineTeamForm.driver_name}
                              onChange={(e) => setInlineTeamForm({ ...inlineTeamForm, driver_name: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                              required
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Driver Phone</label>
                            <input
                              type="text"
                              value={inlineTeamForm.driver_phone}
                              onChange={(e) => setInlineTeamForm({ ...inlineTeamForm, driver_phone: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setShowInlineNewTeam(false)}
                            className="px-3 py-1 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-400"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleCreateInlineTeam}
                            disabled={inlineTeamCreating}
                            className="px-3 py-1 text-xs rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold transition flex items-center gap-1"
                          >
                            {inlineTeamCreating ? 'Saving...' : 'Save & Select Team'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {fulfillModalReq.batch_items && fulfillModalReq.batch_items.length > 1 && (
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="text-xs font-black uppercase tracking-wider text-slate-700">
                        Combined Bulk Products ({fulfillModalReq.batch_items.length})
                      </div>
                      <div className="divide-y divide-slate-200/80 max-h-36 overflow-y-auto">
                        {fulfillModalReq.batch_items.map((it) => (
                          <div key={it.id} className="py-1.5 flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800">{it.product_name}</span>
                            <span className="font-mono font-bold text-emerald-700">{it.quantity} cases</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Dispatch Notes */}
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-zinc-300 block mb-1">
                      Dispatch Instructions / Delivery Notes
                    </label>
                    <input
                      type="text"
                      value={fulfillNotes}
                      onChange={(e) => setFulfillNotes(e.target.value)}
                      placeholder="e.g. Morning delivery priority, hand over invoice to store manager"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                    />
                  </div>
                </div>
              ) : (
                /* SO BUFFER PURCHASE FORM (Dispatched from Depot to SO Buffer) */
                <div className="space-y-4">
                  {fulfillModalReq.batch_items && fulfillModalReq.batch_items.length > 1 ? (
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="text-xs font-black uppercase tracking-wider text-slate-700">
                        Bulk Products Included ({fulfillModalReq.batch_items.length})
                      </div>
                      <div className="divide-y divide-slate-200/80 max-h-48 overflow-y-auto">
                        {fulfillModalReq.batch_items.map((it) => (
                          <div key={it.id} className="py-2 flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800">{it.product_name}</span>
                            <span className="font-mono font-bold text-blue-700">
                              {it.quantity} cases • ৳{Number(it.total_amount || Number(it.unit_price || 0) * it.quantity).toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                  <>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-zinc-300">
                        Dispatch Quantity (Cases)
                      </label>
                      <span className="text-xs text-slate-400">
                        Depot Max: <strong className="text-teal-600">{fulfillModalReq.supplier_available_stock} cases</strong>
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        max={fulfillModalReq.supplier_available_stock}
                        value={fulfillQty}
                        onChange={(e) => setFulfillQty(Math.max(1, parseInt(e.target.value) || 0))}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white font-bold text-base focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                        required
                      />
                      <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setFulfillQty(Math.min(fulfillModalReq.quantity, fulfillModalReq.supplier_available_stock))}
                          className="px-2 py-1 text-[11px] font-bold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-200 transition cursor-pointer"
                        >
                          Requested ({fulfillModalReq.quantity})
                        </button>
                        <button
                          type="button"
                          onClick={() => setFulfillQty(fulfillModalReq.supplier_available_stock)}
                          className="px-2 py-1 text-[11px] font-bold rounded-lg bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 transition cursor-pointer"
                        >
                          Max Available
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Wholesale Price */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                        <span>Wholesale Unit Price (৳ per Case)</span>
                        {fulfillModalReq.is_so_purchase && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Centrally Assigned
                          </span>
                        )}
                      </label>
                      <span className="text-xs text-slate-400">
                        Original: ৳{Number(fulfillModalReq.unit_price || 35).toFixed(2)}
                      </span>
                    </div>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">৳</span>
                      <input
                        type="number"
                        step="0.50"
                        min="1"
                        value={fulfillPrice}
                        onChange={(e) => !fulfillModalReq.is_so_purchase && setFulfillPrice(parseFloat(e.target.value) || 0)}
                        readOnly={fulfillModalReq.is_so_purchase}
                        disabled={fulfillModalReq.is_so_purchase}
                        className={`w-full pl-8 pr-4 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 font-bold text-base focus:outline-hidden ${
                          fulfillModalReq.is_so_purchase
                            ? 'bg-slate-100 dark:bg-zinc-800/80 text-slate-600 dark:text-zinc-300 cursor-not-allowed select-none'
                            : 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500'
                        }`}
                        required
                      />
                    </div>
                    {fulfillModalReq.is_so_purchase && (
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 flex items-center gap-1 font-medium">
                        <span>🔒 Wholesale rate is centrally assigned by Superadmin for this district and cannot be modified.</span>
                      </p>
                    )}
                  </div>
                  </>
                  )}

                  {/* Notes */}
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-zinc-300 block mb-1.5">
                      Fulfillment Notes / Dispatch Remarks
                    </label>
                    <input
                      type="text"
                      value={fulfillNotes}
                      onChange={(e) => setFulfillNotes(e.target.value)}
                      placeholder="e.g. Batch 402 dispatched to Sales Officer for route distribution"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>

                  {/* Financial Calculation Summary Box */}
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-teal-50 via-emerald-50 to-cyan-50 dark:from-teal-950/40 dark:via-emerald-950/40 dark:to-cyan-950/40 border border-teal-200 dark:border-teal-800/60">
                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-zinc-400 mb-1">
                      <span>Calculation:</span>
                      <span className="font-mono">{fulfillQty} cases × ৳{Number(fulfillPrice).toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-black tracking-wider text-teal-700 dark:text-teal-300 block">
                          Total Wholesale Invoice
                        </span>
                        <span className="text-xs text-slate-500">Credited directly to Supplier Wallet</span>
                      </div>
                      <strong className="text-2xl font-black text-teal-700 dark:text-teal-300">
                        ৳{Number(fulfillQty * fulfillPrice).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setFulfillModalReq(null);
                    setShowInlineNewTeam(false);
                  }}
                  disabled={fulfillSubmitting}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    fulfillSubmitting ||
                    (fulfillModalReq.is_so_purchase && (fulfillQty <= 0 || fulfillQty > fulfillModalReq.supplier_available_stock)) ||
                    (!fulfillModalReq.is_so_purchase && (
                      !fulfillModalReq.can_dispatch ||
                      (!selectedDeliveryTeamId && !showInlineNewTeam)
                    ))
                  }
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-black shadow-lg shadow-teal-600/25 flex items-center gap-2 transition cursor-pointer disabled:opacity-50 active:scale-95"
                >
                  {fulfillSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Dispatching...</span>
                    </>
                  ) : (
                    <>
                      <Truck className="w-4 h-4" />
                      <span>
                        {fulfillModalReq.is_so_purchase
                          ? `Confirm & Dispatch to Sales Officer (${fulfillQty} Cases)`
                          : 'Assign Delivery Team & Dispatch'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
