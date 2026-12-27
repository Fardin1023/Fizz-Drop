import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AdminLogin from '../Admin/AdminLogin';
import { getNotificationDestination } from '../../utils/notificationRouter';
import { groupBulkOrders } from '../../utils/groupBulkOrders';
import { useNotifications } from '../../hooks/useNotifications';
import { NotificationDropdown } from '../../components/Notifications/NotificationDropdown';
import { NotificationPopup } from '../../components/Notifications/NotificationPopup';
import psrLogo from '../../assets/img/psr-logo.jpg';
import { PsrSidebarNav } from './PsrSidebarNav';
import { PsrOrderHistoryLedger } from './PsrOrderHistoryLedger';
import {
  Store,
  ShoppingCart,
  RotateCcw,
  MapPin,
  User,
  Phone,
  Clock,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  Send,
  Building2,
  Package,
  Layers,
  Search,
  RefreshCw,
  LogOut,
  Calendar,
  Sparkles,
  ChevronRight,
  ChevronDown,
  ClipboardList,
  Truck,
  Target,
  Boxes,
  ClipboardCheck,
  Eye,
  Gift,
  X,
} from 'lucide-react';

import { formatOunces, calculateTotalOunces } from '../../utils/formatOunces';
export { formatOunces };

interface PsrData {
  psr: any;
  sales_officer: any;
  sub_route: string;
  assigned_area: string;
  outlets: any[];
  products: any[];
  orders: any[];
  refunds: any[];
  visits: any[];
  stats: {
    total_outlets: number;
    total_orders: number;
    active_orders_count: number;
    today_orders_value: number;
    pending_refunds_count: number;
    settled_refunds_count: number;
  };
}

export default function PsrDashboard() {
  const { user, isAuthenticated, isPsr, isSuperadmin, isLoading, loginAsPsr, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const validTabs = ['outlets', 'orders', 'order-history', 'subroute-history', 'refunds', 'visits', 'offers'];
  const initialTab = (searchParams.get('tab') as any) || 'outlets';
  const [activeTab, setActiveTab] = useState<'outlets' | 'orders' | 'order-history' | 'subroute-history' | 'refunds' | 'visits' | 'offers'>(
    validTabs.includes(initialTab) ? initialTab : 'outlets'
  );
  const [isPsrDetailsOpen, setIsPsrDetailsOpen] = useState<boolean>(false);

  useEffect(() => {
    const t = searchParams.get('tab') as any;
    if (t && validTabs.includes(t) && t !== activeTab) {
      setActiveTab(t);
    }
  }, [searchParams]);

  const handleTabChange = (newTab: any) => {
    setActiveTab(newTab);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('tab', newTab);
      return p;
    }, { replace: true });
  };

  const handleNotificationClick = (n: any) => {
    if (!n) return;
    if (n.id) markAsRead(n.id);
    const dest = getNotificationDestination(n, 'PSR');
    if (dest.path === '/psr' && validTabs.includes(dest.tab)) {
      handleTabChange(dest.tab);
    } else {
      navigate(dest.fullUrl);
    }
  };
  const [data, setData] = useState<PsrData | null>(null);
  const [outletRefundRequests, setOutletRefundRequests] = useState<any[]>([]);
  const [forwardingRefundId, setForwardingRefundId] = useState<number | null>(null);
  const [psrRefundRemarks, setPsrRefundRemarks] = useState<Record<number, string>>({});

  const fetchOutletRefundRequests = useCallback(async (psrIdVal?: number) => {
    const pid = psrIdVal || data?.psr?.id;
    if (!pid) return;
    try {
      const res = await fetch(`http://localhost:8080/api/v1/psr/outlet-product-refunds?psrId=${pid}`);
      if (res.ok) {
        const list = await res.json();
        setOutletRefundRequests(Array.isArray(list) ? list : []);
      }
    } catch {}
  }, [data?.psr?.id]);

  useEffect(() => {
    if (data?.psr?.id) {
      fetchOutletRefundRequests(data.psr.id);
    }
  }, [data?.psr?.id, fetchOutletRefundRequests]);

  const handlePsrOutletRefundAction = async (refundId: number, decision: 'FORWARD' | 'REJECT') => {
    setForwardingRefundId(refundId);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/psr/outlet-product-refunds/${refundId}/forward`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          remarks: (psrRefundRemarks[refundId] || '').trim(),
        }),
      });
      const resp = await res.json();
      if (!res.ok || !resp.success) {
        alert(resp.message || 'Failed to process refund request.');
        return;
      }
      try {
        const ch = new BroadcastChannel('fizzdrop_realtime_events');
        ch.postMessage({ type: 'OUTLET_PRODUCT_REFUND_DECIDED' });
        ch.postMessage({ type: 'SUPPLIER_WALLET_UPDATED' });
        ch.close();
      } catch {}
      fetchOutletRefundRequests();
    } catch {
      alert('Network error processing refund request.');
    } finally {
      setForwardingRefundId(null);
    }
  };
  const assignedSubRoutesCount = useMemo(() => {
    const routes = new Set<string>();
    (data?.outlets || []).forEach((o: any) => {
      const sr = String(o?.sub_route || '').trim();
      if (sr) routes.add(sr.toLowerCase());
    });
    if (routes.size === 0 && data?.sub_route && data.sub_route !== 'General Sub-Route') {
      routes.add(data.sub_route.trim().toLowerCase());
    }
    return routes.size;
  }, [data?.outlets, data?.sub_route]);
  const groupedOrders = useMemo(() => groupBulkOrders(data?.orders || []), [data?.orders]);
  const incomingFieldOrders = useMemo(
    () =>
      groupedOrders.filter(
        (ord: any) =>
          !ord.status ||
          ord.status === 'SUBMITTED_TO_PSR' ||
          ord.status === 'PENDING' ||
          ord.status === 'NEW'
      ),
    [groupedOrders]
  );
  const [loading, setLoading] = useState<boolean>(true);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubRoute, setSelectedSubRoute] = useState<string>('ALL');
  const [subrouteHistorySearch, setSubrouteHistorySearch] = useState('');
  const [expandedHistorySubRoutes, setExpandedHistorySubRoutes] = useState<Record<string, boolean>>({});
  const [allPsrs, setAllPsrs] = useState<any[]>([]);

  // Modal states
  const [orderModalOutlet, setOrderModalOutlet] = useState<any | null>(null);
  const [refundModalOutlet, setRefundModalOutlet] = useState<any | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [customPrice, setCustomPrice] = useState<string>('');
  const [urgency, setUrgency] = useState<string>('NORMAL');
  const [remarks, setRemarks] = useState<string>('');
  const [refundReason, setRefundReason] = useState<string>('DAMAGED_LEAKAGE');
  const [orderLines, setOrderLines] = useState<Array<{
    key: string;
    productId: string;
    quantity: number;
    customPrice: string;
    includeFreeOffer: boolean;
    freeProductId: string;
    freeQuantity: number;
  }>>([]);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Small animated alert state for Request to SO action
  const [requestAlert, setRequestAlert] = useState<{
    type: 'success' | 'error';
    title: string;
    message: string;
    orderCode?: string;
  } | null>(null);

  useEffect(() => {
    if (requestAlert) {
      const timer = setTimeout(() => {
        setRequestAlert(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [requestAlert]);

  // Shop Visit & Inventory Audit Modal State
  const [visitModalOutlet, setVisitModalOutlet] = useState<any | null>(null);
  const [visitType, setVisitType] = useState<string>('STOCK_AUDIT');
  const [visitNotes, setVisitNotes] = useState<string>('');
  const [visitSubmitting, setVisitSubmitting] = useState<boolean>(false);

  // Free Stock Offers State (PSR -> Outlet free cases from Supplier stash)
  const [tradeOffers, setTradeOffers] = useState<any[]>([]);
  const [loadingOffers, setLoadingOffers] = useState<boolean>(false);
  const [includeFreeOffer, setIncludeFreeOffer] = useState<boolean>(false);
  const [freeProductId, setFreeProductId] = useState<string>('');
  const [freeQuantity, setFreeQuantity] = useState<number>(1);

  const paramPsrId = searchParams.get('psrId') ? Number(searchParams.get('psrId')) : null;
  const authPsrId = user?.pre_sales_officer?.id;
  const activePsrId = paramPsrId || authPsrId || data?.psr?.id || (allPsrs.length > 0 ? allPsrs[0].id : 1);
  const activePsrIdRef = useRef<number>(activePsrId);
  useEffect(() => {
    activePsrIdRef.current = activePsrId;
  }, [activePsrId]);
  const activeUserId = data?.psr?.user_id || ((user as any)?.role === 'PSR' ? (user as any)?.user_id : undefined) || (activePsrId ? 200 + activePsrId : 201);

  // Notifications
  const {
    notifications,
    unreadCount,
    popupNotification,
    dismissPopup,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearOldNotifications,
  } = useNotifications('PSR', activeUserId);

  const fetchPsrOffers = useCallback(async (psrId: number) => {
    setLoadingOffers(true);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/psr/free-stock-claims?psrId=${psrId}`);
      if (res.ok) {
        const json = await res.json();
        setTradeOffers(Array.isArray(json) ? json : []);
      }
    } catch (err) {
      console.error('Error fetching PSR free stock offers:', err);
    } finally {
      setLoadingOffers(false);
    }
  }, []);

  const loadDashboard = useCallback(async (overrideId?: number, silent = false) => {
    const idToFetch = overrideId || activePsrIdRef.current;
    if (!idToFetch) return;
    if (!silent) setLoading(true);
    try {
      const url = `http://localhost:8080/api/v1/psr/dashboard?psrId=${idToFetch}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
      if (!silent) {
        fetchPsrOffers(idToFetch);
      }
    } catch (e) {
      console.error('Error fetching PSR dashboard:', e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [fetchPsrOffers]);

  // Reset free offer inputs when modal closes
  useEffect(() => {
    if (!orderModalOutlet) {
      setIncludeFreeOffer(false);
      setFreeProductId('');
      setFreeQuantity(1);
    }
  }, [orderModalOutlet]);

  // Fetch all PSRs and load active dashboard
  useEffect(() => {
    let isCancelled = false;

    const init = async () => {
      try {
        const res = await fetch('http://localhost:8080/api/v1/psr/all');
        const resData = await res.json();
        const psrList = Array.isArray(resData) ? resData : [];
        if (!isCancelled) setAllPsrs(psrList);

        const targetId = paramPsrId || authPsrId || (psrList.length > 0 ? psrList[0].id : 1);
        if (!isCancelled) {
          loadDashboard(targetId);
        }
      } catch (err) {
        console.error('Error loading PSR data:', err);
        if (!isCancelled) {
          loadDashboard(paramPsrId || authPsrId || 1);
        }
      }
    };

    init();

    return () => {
      isCancelled = true;
    };
  }, [paramPsrId, authPsrId, loadDashboard]);

  const handleSwitchPsr = async (selectedId: number) => {
    const selected = allPsrs.find((p) => p.id === selectedId);
    if (!selected) return;

    setOrderModalOutlet(null);
    setRefundModalOutlet(null);
    setVisitModalOutlet(null);
    setSelectedProductId('');
    setQuantity(1);
    setCustomPrice('');
    setRemarks('');
    setActionSuccess(null);
    setActionError(null);
    setSearchQuery('');

    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('psrId', String(selectedId));
      return p;
    }, { replace: true });

    await loginAsPsr(selectedId, selected.email);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const [submittingToSoId, setSubmittingToSoId] = useState<number | null>(null);

  // Real-time listener & background polling for incoming Outlet Orders & Sales Officer Responses
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('fizzdrop_realtime_events');
      channel.onmessage = (event) => {
        if (
          event.data?.type === 'OUTLET_ORDER_TO_PSR' ||
          event.data?.type === 'NEW_REQUISITION' ||
          event.data?.type === 'SO_ORDER_APPROVED' ||
          event.data?.type === 'SO_STOCK_REQUEST_FOR_OUTLET' ||
          event.data?.type === 'SUPPLIER_DISPATCHED_TO_OUTLET' ||
          event.data?.type === 'SO_ORDER_DISPATCHED' ||
          event.data?.type === 'SO_REFUND_APPROVED' ||
          event.data?.type === 'OUTLET_PRODUCT_REFUND_CREATED'
        ) {
          loadDashboard(undefined, true);
          fetchOutletRefundRequests();
        }
      };
    } catch (ignored) {}

    // Periodic background sync so cross-browser / cross-device outlet requests appear automatically
    const pollInterval = setInterval(() => {
      loadDashboard(undefined, true);
      fetchOutletRefundRequests();
    }, 4000);

    return () => {
      clearInterval(pollInterval);
      if (channel) channel.close();
    };
  }, [loadDashboard, fetchOutletRefundRequests]);

  // Auto-refresh when popup notification arrives for this PSR
  useEffect(() => {
    if (popupNotification && popupNotification.recipient_role === 'PSR') {
      loadDashboard(undefined, true);
    }
  }, [popupNotification, loadDashboard]);

  // PSR submits / requests an order (single or bulk batch) to the Sales Officer
  const handleSubmitOrderToSo = async (order: any) => {
    if (!order || !order.id) return;
    setSubmittingToSoId(order.id);
    try {
      const itemsToSubmit =
        Array.isArray(order.batch_items) && order.batch_items.length > 0
          ? order.batch_items
          : [order];

      let lastData: any = null;
      for (let i = 0; i < itemsToSubmit.length; i++) {
        const item = itemsToSubmit[i];
        const res = await fetch(`http://localhost:8080/api/v1/psr/orders/${item.id}/submit-to-so`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            suppress_notification: i > 0,
            batch_order_code: order.order_code,
            batch_total_quantity: order.quantity,
            batch_product_summary: order.product_name,
            batch_total_amount: order.total_amount,
          }),
        });
        const resData = await res.json();
        if (!res.ok) throw new Error(resData.error || resData.message || 'Failed to submit order to Sales Officer');
        lastData = resData;
      }

      // Realtime broadcast to Sales Officer portal (single event for the whole request)
      try {
        const bc = new BroadcastChannel('fizzdrop_realtime_events');
        bc.postMessage({
          type: 'NEW_PSR_ORDER',
          recipientRole: 'SALES_OFFICER',
          recipientUserId: lastData?.sales_officer?.user_id || (lastData?.sales_officer?.id ? 100 + lastData.sales_officer.id : undefined),
          referenceId: lastData?.sales_officer?.id || order.sales_officer_id,
          title: `Stock Permission Requested by PSR ${lastData?.psr?.name || 'Field Agent'}`,
          message: `PSR ${lastData?.psr?.name || 'Field Agent'} requested SO permission & stock approval for ${order.quantity} cases of ${order.product_name} for ${order.outlet_name}.`,
          referenceCode: order.order_code,
          order_code: order.order_code,
          psr_id: order.psr_id,
          outlet_name: order.outlet_name,
          quantity: order.quantity,
          product_name: order.product_name,
        });
        bc.close();
      } catch (ignored) {}

      setRequestAlert({
        type: 'success',
        title: 'Request Sent to Supplier',
        message: `Order ${order.order_code} (${order.product_name || 'Stock'} · ${order.quantity} cs) requested to Supplier!`,
        orderCode: order.order_code,
      });
      loadDashboard(activePsrId);
    } catch (err: any) {
      setRequestAlert({
        type: 'error',
        title: 'Request to Supplier Failed',
        message: err.message || 'Failed to submit order to Supplier',
      });
    } finally {
      setSubmittingToSoId(null);
    }
  };

  // Handle Log Shop Visit & Inventory Audit
  const handleLogVisit = async (proceedToOrder: boolean = false) => {
    if (!visitModalOutlet || !data?.psr?.id) return;
    setVisitSubmitting(true);
    setActionError(null);
    try {
      const res = await fetch('http://localhost:8080/api/v1/psr/visit-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          psr_id: data.psr.id,
          outlet_id: visitModalOutlet.outlet_id,
          visit_type: visitType,
          notes: visitNotes || `Physical store visit & shelf inventory audit conducted at ${visitModalOutlet.outlet_name || visitModalOutlet.branch_name}.`,
        }),
      });
      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.message || 'Failed to log visit');

      setActionSuccess(`Shop visit recorded for ${visitModalOutlet.franchise_name || ''} ${visitModalOutlet.branch_name || visitModalOutlet.outlet_name}`);
      const targetOutlet = visitModalOutlet;
      setVisitModalOutlet(null);
      loadDashboard();

      if (proceedToOrder) {
        setOrderModalOutlet(targetOutlet);
        if (data.psr?.target_product_id) {
          setSelectedProductId(String(data.psr.target_product_id));
        } else if (data.products && data.products.length > 0) {
          setSelectedProductId(String(data.products[0].product_id));
        }
      }
    } catch (err: any) {
      setActionError(err.message || 'Error recording shop visit');
    } finally {
      setVisitSubmitting(false);
    }
  };

  // Handle Create Order (supports multi-product orders with per-product free stock offer)
  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderModalOutlet) return;
    const validLines = orderLines.filter((l) => l.productId && l.quantity > 0);
    if (validLines.length === 0) {
      setActionError('Please select at least one product and quantity.');
      return;
    }

    setActionLoading(true);
    setActionError(null);
    try {
      const itemsPayload = validLines.map((l) => {
        const item: any = {
          product_id: Number(l.productId),
          quantity: Number(l.quantity),
        };
        if (l.customPrice && !isNaN(Number(l.customPrice))) {
          item.unit_price = Number(l.customPrice);
        }
        if (l.includeFreeOffer && l.freeProductId && l.freeQuantity > 0) {
          item.free_product_id = Number(l.freeProductId);
          item.free_quantity = Number(l.freeQuantity);
        }
        return item;
      });

      const payload: any = {
        psr_id: data?.psr?.id || activePsrId,
        outlet_id: orderModalOutlet.outlet_id,
        urgency: urgency,
        outlet_remarks: remarks,
        psr_notes: `Order taken by ${data?.psr?.name} on sub-route ${data?.sub_route}`,
        status: 'SUBMITTED_TO_SO',
        items: itemsPayload,
      };

      const res = await fetch('http://localhost:8080/api/v1/psr/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || resJson.message || 'Failed to place order');

      const totalFreeCases = validLines.reduce(
        (s, l) => s + (l.includeFreeOffer && l.freeProductId ? Number(l.freeQuantity || 0) : 0),
        0
      );
      const totalOrderCases = validLines.reduce((s, l) => s + Number(l.quantity || 0), 0);

      setActionSuccess(
        totalFreeCases > 0
          ? `Order ${resJson.order_code} (${validLines.length} product(s)) recorded with +${totalFreeCases} free bottle(s) deducted from supplier stash!`
          : `Order ${resJson.order_code} (${validLines.length} product(s)) recorded and sent to Supplier!`
      );
      try {
        const channel = new BroadcastChannel('fizzdrop_realtime_events');
        channel.postMessage({
          type: 'NEW_PSR_ORDER',
          recipientRole: 'SUPPLIER',
          title: `New Outlet Order by PSR ${data?.psr?.name || 'Field Agent'}`,
          message: `PSR ${data?.psr?.name || 'Field Agent'} booked ${totalOrderCases} cases for ${orderModalOutlet.franchise_name || orderModalOutlet.outlet_name || 'Outlet'}.`,
          referenceCode: resJson.order_code,
          order_code: resJson.order_code,
          outlet_name: orderModalOutlet.franchise_name || orderModalOutlet.outlet_name || 'Outlet',
          quantity: totalOrderCases,
        });
        channel.close();
      } catch (err) {}

      setTimeout(() => {
        setOrderModalOutlet(null);
        setOrderLines([]);
        setSelectedProductId('');
        setQuantity(1);
        setCustomPrice('');
        setRemarks('');
        setActionSuccess(null);
        loadDashboard();
      }, 1500);
    } catch (err: any) {
      setActionError(err.message || 'Error creating order');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Create Refund Request
  const handleCreateRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundModalOutlet || !selectedProductId || quantity <= 0) return;

    setActionLoading(true);
    setActionError(null);
    try {
      const payload: any = {
        psr_id: data?.psr?.id || activePsrId,
        outlet_id: refundModalOutlet.outlet_id,
        product_id: Number(selectedProductId),
        quantity: quantity,
        reason: refundReason,
        outlet_remarks: remarks,
        psr_notes: `Inspected in-store by ${data?.psr?.name}. Verified stock condition.`,
      };
      if (customPrice && !isNaN(Number(customPrice))) {
        payload.unit_price = Number(customPrice);
      }

      const res = await fetch('http://localhost:8080/api/v1/psr/refunds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || resJson.message || 'Failed to submit refund');

      setActionSuccess(`Refund request ${resJson.refund_code} submitted to Sales Officer!`);
      // Broadcast event
      try {
        const channel = new BroadcastChannel('fizzdrop_realtime_events');
        channel.postMessage({
          type: 'NEW_PSR_REFUND',
          recipientRole: 'SALES_OFFICER',
          recipientUserId: data?.sales_officer?.user_id || (data?.sales_officer?.id ? 100 + data.sales_officer.id : undefined),
          referenceId: data?.sales_officer?.id,
          title: `Return Permission Requested by PSR ${data?.psr?.name || 'Field Agent'}`,
          message: `Return claim from ${refundModalOutlet.franchise_name || refundModalOutlet.outlet_name || 'Outlet'} for ${quantity} units logged by PSR ${data?.psr?.name || ''}.`,
          referenceCode: resJson.refund_code,
        });
        channel.close();
      } catch (err) {}

      setTimeout(() => {
        setRefundModalOutlet(null);
        setSelectedProductId('');
        setQuantity(1);
        setCustomPrice('');
        setRemarks('');
        setActionSuccess(null);
        loadDashboard();
      }, 1500);
    } catch (err: any) {
      setActionError(err.message || 'Error submitting refund request');
    } finally {
      setActionLoading(false);
    }
  };

  const selectedProduct = data?.products?.find((p) => String(p.product_id) === String(selectedProductId));
  const effectiveUnitPrice = customPrice ? Number(customPrice) : (selectedProduct?.outlet_price || selectedProduct?.base_price || 0);
  const calculatedTotal = effectiveUnitPrice * quantity;

  // Group outlets by assigned sub-routes for switcher buttons
  const subRouteOutletGroups = useMemo(() => {
    const counts = new Map<string, number>();
    const rawAssigned = data?.psr?.assigned_sub_routes;
    if (Array.isArray(rawAssigned)) {
      rawAssigned.forEach((sr: string) => {
        const clean = String(sr || '').trim();
        if (clean) counts.set(clean, 0);
      });
    } else if (typeof data?.psr?.sub_route === 'string' && data.psr.sub_route.trim()) {
      data.psr.sub_route.split(',').forEach((sr: string) => {
        const clean = sr.trim();
        if (clean) counts.set(clean, 0);
      });
    }
    (data?.outlets || []).forEach((o: any) => {
      const route = (o.sub_route || 'Unassigned').trim();
      counts.set(route, (counts.get(route) || 0) + 1);
    });
    return Array.from(counts.entries()).map(([route, count]) => ({ route, count }));
  }, [data?.psr?.assigned_sub_routes, data?.psr?.sub_route, data?.outlets]);

  // Aggregate sales by sub-route and by outlet within each sub-route for Subroute History
  const subRouteHistoryRows = useMemo(() => {
    const outlets = data?.outlets || [];
    const orders = data?.orders || [];
    const outletById = new Map<string, any>();
    outlets.forEach((o: any) => {
      outletById.set(String(o.outlet_id), o);
    });

    type OutletAgg = {
      outletId: string;
      outletName: string;
      ordersCount: number;
      totalCases: number;
      totalOz: number;
      totalAmount: number;
    };
    type SubRouteAgg = {
      subRoute: string;
      outletsMap: Map<string, OutletAgg>;
      ordersCount: number;
      totalCases: number;
      totalOz: number;
      totalAmount: number;
    };

    const routeMap = new Map<string, SubRouteAgg>();
    const ensureRoute = (routeName: string): SubRouteAgg => {
      const key = routeName || 'Unassigned';
      let entry = routeMap.get(key);
      if (!entry) {
        entry = {
          subRoute: key,
          outletsMap: new Map<string, OutletAgg>(),
          ordersCount: 0,
          totalCases: 0,
          totalOz: 0,
          totalAmount: 0,
        };
        routeMap.set(key, entry);
      }
      return entry;
    };

    // Seed with all assigned sub-routes & outlets so even 0-order sub-routes/outlets appear
    subRouteOutletGroups.forEach((g) => ensureRoute(g.route));
    outlets.forEach((o: any) => {
      const routeName = (o.sub_route || 'Unassigned').trim();
      const routeEntry = ensureRoute(routeName);
      const oid = String(o.outlet_id);
      if (!routeEntry.outletsMap.has(oid)) {
        const displayName = [o.franchise_name, o.branch_name].filter(Boolean).join(' — ') || o.outlet_name || `Outlet #${oid}`;
        routeEntry.outletsMap.set(oid, {
          outletId: oid,
          outletName: displayName,
          ordersCount: 0,
          totalCases: 0,
          totalOz: 0,
          totalAmount: 0,
        });
      }
    });

    orders.forEach((ord: any) => {
      const status = String(ord.status || '').toUpperCase();
      if (status === 'CANCELLED' || status === 'REJECTED') return;
      const oid = String(ord.outlet_id ?? ord.outlet_name ?? 'unknown');
      const matchedOutlet = outletById.get(oid);
      const routeName = String(ord.sub_route || matchedOutlet?.sub_route || 'Unassigned').trim();
      const routeEntry = ensureRoute(routeName);
      const outletName =
        ord.outlet_name ||
        (matchedOutlet ? [matchedOutlet.franchise_name, matchedOutlet.branch_name].filter(Boolean).join(' — ') : `Outlet #${oid}`);

      let outletEntry = routeEntry.outletsMap.get(oid);
      if (!outletEntry) {
        outletEntry = {
          outletId: oid,
          outletName,
          ordersCount: 0,
          totalCases: 0,
          totalOz: 0,
          totalAmount: 0,
        };
        routeEntry.outletsMap.set(oid, outletEntry);
      }

      const qty = Number(ord.quantity || 0);
      const oz = calculateTotalOunces(qty, ord.size_volume);
      const amt = Number(ord.total_amount || 0);

      outletEntry.ordersCount += 1;
      outletEntry.totalCases += qty;
      outletEntry.totalOz += oz;
      outletEntry.totalAmount += amt;

      routeEntry.ordersCount += 1;
      routeEntry.totalCases += qty;
      routeEntry.totalOz += oz;
      routeEntry.totalAmount += amt;
    });

    const term = subrouteHistorySearch.trim().toLowerCase();
    return Array.from(routeMap.values())
      .map((r) => ({
        ...r,
        outlets: Array.from(r.outletsMap.values()).sort((a, b) => b.totalCases - a.totalCases || a.outletName.localeCompare(b.outletName)),
      }))
      .filter((r) => {
        if (!term) return true;
        if (r.subRoute.toLowerCase().includes(term)) return true;
        return r.outlets.some((o) => o.outletName.toLowerCase().includes(term));
      });
  }, [data?.outlets, data?.orders, subRouteOutletGroups, subrouteHistorySearch]);

  // Filter outlets by selected sub-route and search
  const filteredOutlets = (data?.outlets || []).filter((o) => {
    const route = (o.sub_route || 'Unassigned').trim();
    if (selectedSubRoute !== 'ALL' && route !== selectedSubRoute) {
      return false;
    }
    const term = searchQuery.toLowerCase();
    return (
      (o.franchise_name || '').toLowerCase().includes(term) ||
      (o.branch_name || '').toLowerCase().includes(term) ||
      (o.address || '').toLowerCase().includes(term) ||
      (o.sub_route || '').toLowerCase().includes(term)
    );
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f7fbff] flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-sky-500/30 border-t-sky-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated || (!isPsr && !isSuperadmin)) {
    return <AdminLogin requiredRole="psr" />;
  }

  return (
    <div className="psr-theme psr-portal-page min-h-screen bg-[#e8f4ff] text-[#0F172A] flex flex-col font-sans transition-colors">
      <NotificationPopup notification={popupNotification} onDismiss={dismissPopup} onAction={handleNotificationClick} />

      {/* Small Animated Pop-up Alert for Request to SO */}
      {requestAlert && (
        <div className="fixed top-20 left-4 right-4 sm:left-auto sm:right-8 z-[200] sm:max-w-md sm:w-full animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-auto">
          <div
            className={`p-4 rounded-2xl border-2 shadow-2xl backdrop-blur-xl flex items-start gap-3.5 transition-all ${
              requestAlert.type === 'success'
                ? 'bg-[#DEFDEF] border-[#15221C] text-[#15221C]'
                : 'bg-[#FADECF] border-[#7D2828] text-[#7D2828]'
            }`}
          >
            <div
              className={`p-2 rounded-xl shrink-0 ${
                requestAlert.type === 'success' ? 'bg-[#C8F1E8] text-[#15221C]' : 'bg-[#F8C8B8] text-[#7D2828]'
              }`}
            >
              {requestAlert.type === 'success' ? (
                <div className="relative flex items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <Send className="w-5 h-5 text-[#15221C] relative z-10" />
                </div>
              ) : (
                <AlertCircle className="w-5 h-5 text-red-700" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="font-oswald uppercase font-black text-sm tracking-wide text-[#15221C]">
                  {requestAlert.title}
                </p>
                <button
                  type="button"
                  onClick={() => setRequestAlert(null)}
                  className="text-[#4A5852] hover:text-[#15221C] p-0.5 rounded cursor-pointer transition-colors"
                  title="Dismiss alert"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs font-medium text-[#1E2E27] mt-1 leading-relaxed">
                {requestAlert.message}
              </p>
              {requestAlert.orderCode && (
                <div className="mt-2 flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#FFE8BD] text-[#15221C] border border-[#15221C] text-[10px] font-mono font-bold">
                    Ref: {requestAlert.orderCode}
                  </span>
                  <span className="text-[10px] text-emerald-800 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Notification delivered to SO
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#f7fbff]/95 backdrop-blur-md border-b border-[#c4dde9] px-4 sm:px-6 py-3 shadow-xs">
        {/* Mobile Header (< md): PSR Profile Box (with Details Dropdown) on Left + Notification Icon on Top Right */}
        <div className="md:hidden space-y-2">
          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setIsPsrDetailsOpen((prev) => !prev)}
              aria-expanded={isPsrDetailsOpen}
              className="flex-1 min-w-0 rounded-2xl bg-white hover:bg-[#e8f4ff] border border-[#c4dde9] px-3 py-2 shadow-2xs flex items-center justify-between gap-2 transition cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={psrLogo}
                  alt="PSR Representative"
                  className="h-8 w-8 rounded-xl object-cover border border-[#c4dde9] shrink-0 bg-white"
                />
                <span className="text-sm font-black tracking-tight text-[#0F172A] truncate">
                  {data?.psr?.name || 'Pre-Sales Officer'}
                </span>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-[#0284c7] shrink-0 transition-transform duration-200 ${
                  isPsrDetailsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className="shrink-0">
              <NotificationDropdown
                notifications={notifications}
                unreadCount={unreadCount}
                onMarkAsRead={markAsRead}
                onMarkAllAsRead={markAllAsRead}
                onDeleteNotification={deleteNotification}
                onClearOldNotifications={clearOldNotifications}
                onSelectNotification={handleNotificationClick}
                isScrolled={true}
              />
            </div>
          </div>

          {isPsrDetailsOpen && (
            <div className="w-full rounded-2xl bg-white border border-[#c4dde9] shadow-lg p-3.5 space-y-2.5 text-xs text-[#0F172A]">
              <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[#c4dde9]/70">
                <span className="text-[10px] uppercase tracking-wider font-bold bg-[#f7fbff] text-[#0F172A] border border-[#c4dde9] px-2.5 py-0.5 rounded-full">
                  Pre-Sales Field Representative
                </span>
                <span className="text-[10px] bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0284c7] animate-pulse" /> Live Field Duty
                </span>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-2 text-[#334155]">
                  <Phone className="h-3.5 w-3.5 text-[#0284c7] shrink-0" />
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {data?.psr?.phone || '+8801819001101'}
                  </span>
                </div>
                <div className="flex items-start gap-2 text-[#334155]">
                  <Building2 className="h-3.5 w-3.5 text-[#0284c7] shrink-0 mt-0.5" />
                  <span>
                    Reporting to Sales Officer:{' '}
                    <strong className="text-[#0F172A]">
                      {data?.sales_officer?.name || data?.psr?.sales_officer_name || 'Assigned Officer'}
                    </strong>
                  </span>
                </div>
                <div className="flex items-start gap-2 text-[#334155]">
                  <Truck className="h-3.5 w-3.5 text-[#0284c7] shrink-0 mt-0.5" />
                  <span>
                    Supplier:{' '}
                    <strong className="text-[#0F172A]">
                      {data?.psr?.supplier_name || 'Dhaka Metropolitan & Central Beverage Logistics Hub'}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#c4dde9]/70 bg-[#f7fbff] rounded-xl p-2.5 border border-[#c4dde9]">
                <div>
                  <p className="text-[#64748B] uppercase font-semibold text-[10px]">Territory Area</p>
                  <p className="font-bold text-xs text-[#0F172A] mt-0.5">{data?.assigned_area || 'Dhaka Region'}</p>
                </div>
                <div>
                  <p className="text-[#64748B] uppercase font-semibold text-[10px]">Designated Sub-Route</p>
                  <p className="font-bold text-xs text-[#0F172A] mt-0.5 break-words">{data?.sub_route || 'Daily Outlets Route'}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Desktop Header (md+): Unchanged */}
        <div className="hidden md:flex max-w-7xl mx-auto flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={psrLogo}
              alt="PSR Portal Logo"
              className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl object-cover shadow-2xs border border-[#c4dde9] shrink-0 transform hover:scale-105 transition-transform bg-white"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-bold text-base sm:text-lg text-[#0F172A] tracking-tight">
                  Pre-Sales Representative (PSR) Portal
                </h1>
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9]">
                  {data?.psr?.psr_code || 'PSR'}
                </span>
              </div>
              <p className="text-xs text-[#475569] flex items-center gap-1.5 mt-0.5">
                <MapPin className="h-3 w-3 text-[#0284c7]" />
                <span>{data?.sub_route || 'Assigned Sub-Route'}</span>
                <span className="text-[#c4dde9]">•</span>
                <span>Area: <strong className="text-[#0F172A]">{data?.assigned_area || 'Zone'}</strong></span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 justify-end">
            {/* Clickable PSR Profile Box with Details Dropdown */}
            {(data?.psr || user?.pre_sales_officer) && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsPsrDetailsOpen((prev) => !prev)}
                  aria-expanded={isPsrDetailsOpen}
                  className="rounded-xl bg-gradient-to-r from-[#e8f4ff] to-[#f7fbff] hover:from-[#d6ecff] hover:to-[#e8f4ff] border border-[#c4dde9] px-3 py-1.5 shadow-2xs flex items-center gap-2.5 transition cursor-pointer text-left"
                >
                  <img
                    src={psrLogo}
                    alt="PSR Representative"
                    className="h-7 w-7 rounded-lg object-cover border border-[#c4dde9] shrink-0 bg-white"
                  />
                  <span className="text-xs font-bold tracking-tight text-[#0F172A] truncate max-w-[160px] lg:max-w-[220px]">
                    {data?.psr?.name || user?.pre_sales_officer?.name || 'Pre-Sales Officer'}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#0284c7] shrink-0 transition-transform duration-200 ${
                      isPsrDetailsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isPsrDetailsOpen && (
                  <div className="absolute right-0 top-full mt-2 z-50 w-80 sm:w-96 rounded-2xl bg-white border border-[#c4dde9] shadow-xl p-4 space-y-3 text-xs text-[#0F172A]">
                    <div className="flex flex-wrap items-center gap-2 pb-2.5 border-b border-[#c4dde9]/70">
                      <span className="text-[10px] uppercase tracking-wider font-bold bg-[#f7fbff] text-[#0F172A] border border-[#c4dde9] px-2.5 py-0.5 rounded-full">
                        Pre-Sales Field Representative
                      </span>
                      <span className="text-[10px] bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#0284c7] animate-pulse" /> Live Field Duty
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex items-center gap-2 text-[#334155]">
                        <Phone className="h-3.5 w-3.5 text-[#0284c7] shrink-0" />
                        <span className="font-mono font-semibold text-[#0F172A]">
                          {data?.psr?.phone || '+8801819001101'}
                        </span>
                      </div>

                      <div className="flex items-start gap-2 text-[#334155]">
                        <Building2 className="h-3.5 w-3.5 text-[#0284c7] shrink-0 mt-0.5" />
                        <span>
                          Reporting to Sales Officer:{' '}
                          <strong className="text-[#0F172A]">
                            {data?.sales_officer?.name || data?.psr?.sales_officer_name || 'Assigned Officer'}
                          </strong>
                        </span>
                      </div>

                      <div className="flex items-start gap-2 text-[#334155]">
                        <Truck className="h-3.5 w-3.5 text-[#0284c7] shrink-0 mt-0.5" />
                        <span>
                          Supplier:{' '}
                          <strong className="text-[#0F172A]">
                            {data?.psr?.supplier_name || 'Dhaka Metropolitan & Central Beverage Logistics Hub'}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#c4dde9]/70 bg-[#f7fbff] rounded-xl p-3 border border-[#c4dde9]">
                      <div>
                        <p className="text-[#64748B] uppercase font-semibold text-[10px]">Territory Area</p>
                        <p className="font-bold text-xs text-[#0F172A] mt-0.5">
                          {data?.assigned_area || 'Dhaka Region'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#64748B] uppercase font-semibold text-[10px]">Designated Sub-Route</p>
                        <p className="font-bold text-xs text-[#0F172A] mt-0.5 break-words">
                          {data?.sub_route || 'Daily Outlets Route'}
                        </p>
                      </div>
                      <div className="sm:col-span-2 pt-1.5 border-t border-[#c4dde9]/60">
                        <p className="text-[#64748B] uppercase font-semibold text-[10px] flex items-center gap-1">
                          <Truck className="h-3 w-3 text-[#475569]" /> Dedicated Supplier Hub
                        </p>
                        <p className="font-bold text-xs text-[#0F172A] mt-0.5 break-words">
                          {data?.psr?.supplier_name || 'Dhaka Metropolitan & Central Beverage Logistics Hub'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <LoadingIndicator loading={Boolean(loading)} iconClassName="h-4 w-4" />

            <NotificationDropdown
              notifications={notifications}
              unreadCount={unreadCount}
              onMarkAsRead={markAsRead}
              onMarkAllAsRead={markAllAsRead}
              onDeleteNotification={deleteNotification}
              onClearOldNotifications={clearOldNotifications}
              onSelectNotification={handleNotificationClick}
              isScrolled={true}
            />

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace with Left Side Navbar */}
      <div className="max-w-[1440px] mx-auto w-full flex-1 flex flex-col md:flex-row">
        <PsrSidebarNav
          activeTab={activeTab}
          onTabChange={(t) => handleTabChange(t)}
          psrName={data?.psr?.name || user?.pre_sales_officer?.name || 'Pre-Sales Officer'}
          psrCode={data?.psr?.psr_code || user?.pre_sales_officer?.psr_code || 'PSR'}
          subRoute={data?.sub_route || 'Assigned Sub-Route'}
          outletsCount={data?.outlets?.length || 0}
          ordersCount={incomingFieldOrders.length}
          orderHistoryCount={data?.orders?.length || 0}
          subroutesCount={assignedSubRoutesCount}
          refundsCount={data?.refunds?.length || 0}
          visitsCount={data?.visits?.length || 0}
          offersCount={tradeOffers.length}
          onLogout={handleLogout}
        />

      <main className="flex-1 min-w-0 p-3 sm:p-4 flex flex-col gap-3">
        {loading && !data ? (
          <div className="py-32 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-9 w-9 text-[#0284c7] animate-spin" />
            <h3 className="font-bold text-base text-[#0F172A]">Loading PSR Field Route & Outlets...</h3>
            <p className="text-xs text-[#64748B]">Connecting to Pre-Sales logistics network</p>
          </div>
        ) : (
          <>
        {/* Stats Cards (Desktop Only; Sub-Route Outlets Tab Only) */}
        {activeTab === 'outlets' && (
        <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-[#f7fbff] border border-[#c4dde9] hover:border-[#b7c4cd] rounded-xl p-4 shadow-2xs hover:shadow-sm transition flex items-center justify-between">
            <div>
              <p className="text-xs text-[#475569] font-medium">Assigned Sub-Routes</p>
              <h3 className="text-2xl font-bold text-[#0F172A] mt-1">
                {assignedSubRoutesCount}
              </h3>
              <p className="text-[11px] text-[#334155] mt-1 font-medium flex items-center gap-1 truncate max-w-[160px]" title={data?.sub_route || 'Assigned sub-route'}>
                <MapPin className="h-3 w-3 text-[#0284c7] shrink-0" />
                <span className="truncate">{data?.sub_route || 'Active sub-route'}</span>
              </p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-[#d6ecff] border border-[#c4dde9] text-[#0F172A] flex items-center justify-center shadow-2xs">
              <MapPin className="h-5 w-5" />
            </div>
          </div>

          <div className="bg-[#f7fbff] border border-[#c4dde9] hover:border-[#b7c4cd] rounded-xl p-4 shadow-2xs hover:shadow-sm transition flex items-center justify-between">
            <div>
              <p className="text-xs text-[#475569] font-medium">Field Orders Booked</p>
              <h3 className="text-2xl font-bold text-[#0F172A] mt-1">
                {groupedOrders.length}
              </h3>
              <p className="text-[11px] text-[#334155] mt-1 font-medium flex items-center gap-1">
                <ShoppingCart className="h-3 w-3 text-[#0284c7]" /> {data?.stats?.active_orders_count || 0} submitted to SO
              </p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-[#d6ecff] border border-[#c4dde9] text-[#0F172A] flex items-center justify-center shadow-2xs">
              <ShoppingCart className="h-5 w-5" />
            </div>
          </div>

          <div className="bg-[#f7fbff] border border-[#c4dde9] hover:border-[#b7c4cd] rounded-xl p-4 shadow-2xs hover:shadow-sm transition flex items-center justify-between">
            <div>
              <p className="text-xs text-[#475569] font-medium">Total Orders Value</p>
              <h3 className="text-2xl font-bold text-[#0F172A] mt-1">
                ৳{Number(data?.stats?.today_orders_value || 0).toLocaleString()}
              </h3>
              <p className="text-[11px] text-[#64748B] mt-1">
                From route demand
              </p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-[#d6ecff] border border-[#c4dde9] text-[#0F172A] flex items-center justify-center shadow-2xs">
              <Sparkles className="h-5 w-5" />
            </div>
          </div>

          <div className="bg-[#f7fbff] border border-[#c4dde9] hover:border-[#b7c4cd] rounded-xl p-4 shadow-2xs hover:shadow-sm transition flex items-center justify-between">
            <div>
              <p className="text-xs text-[#475569] font-medium">Refunds & Claims</p>
              <h3 className="text-2xl font-bold text-[#0F172A] mt-1">
                {data?.refunds?.length || 0}
              </h3>
              <p className="text-[11px] text-[#334155] mt-1 font-medium flex items-center gap-1">
                <RotateCcw className="h-3 w-3 text-[#0284c7]" /> {data?.stats?.pending_refunds_count || 0} pending review
              </p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-[#d6ecff] border border-[#c4dde9] text-[#0F172A] flex items-center justify-center shadow-2xs">
              <RotateCcw className="h-5 w-5" />
            </div>
          </div>
        </div>
        )}

        {/* Contextual Search & Batch Action Bar */}
        {(activeTab === 'outlets' || activeTab === 'orders') && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#c4dde9] pb-3">
            <span className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
              {activeTab === 'outlets'
                ? `Sub-Route Outlets (${data?.outlets?.length || 0})`
                : `Field Orders (${incomingFieldOrders.length})`}
            </span>

            {activeTab === 'outlets' && (
              <div className="relative w-full sm:w-64">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#475569]" />
                <input
                  type="text"
                  placeholder="Search shops & outlets..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#c4dde9] bg-[#f7fbff] text-xs sm:text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#b7c4cd]"
                />
              </div>
            )}
          </div>
        )}

        {/* Tab 1: Sub-Route Outlets */}
        {activeTab === 'outlets' && (
          <div className="space-y-4">
            {/* Sales Officer Allotted Target Card */}
            {Boolean(data && data.psr && (data.psr.target_cases || 0) > 0) && data && (
              <>
                {/* Mobile Compact View: Target, Completed & Remaining only */}
                <div className="sm:hidden bg-gradient-to-r from-[#d6ecff] via-[#e8f4ff] to-[#f7fbff] text-[#0F172A] border border-[#c4dde9] rounded-xl p-3 shadow-2xs space-y-2">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-[#f7fbff] border border-[#c4dde9] rounded-lg py-1.5 px-2">
                      <span className="text-[9px] uppercase font-bold text-[#475569] block">Target</span>
                      <span className="font-mono font-black text-xs text-[#0F172A]">{data.psr.target_cases} cs</span>
                    </div>
                    <div className="bg-[#f7fbff] border border-[#c4dde9] rounded-lg py-1.5 px-2">
                      <span className="text-[9px] uppercase font-bold text-[#475569] block">Completed</span>
                      <span className="font-mono font-black text-xs text-emerald-700">{data.psr.achieved_cases || 0} cs</span>
                    </div>
                    <div className="bg-[#f7fbff] border border-[#c4dde9] rounded-lg py-1.5 px-2">
                      <span className="text-[9px] uppercase font-bold text-[#475569] block">Remaining</span>
                      <span className="font-mono font-black text-xs text-[#0284c7]">
                        {Math.max(0, data.psr.target_cases - (data.psr.achieved_cases || 0))} cs
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#c4dde9] overflow-hidden">
                    <div
                      className="h-full bg-[#0F172A] rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.round(((data.psr.achieved_cases || 0) / data.psr.target_cases) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Desktop Full Target Card */}
                <div className="hidden sm:block bg-gradient-to-r from-[#d6ecff] via-[#e8f4ff] to-[#f7fbff] text-[#0F172A] border border-[#c4dde9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#f7fbff] border border-[#c4dde9] flex items-center justify-center shrink-0 shadow-2xs">
                      <Target className="w-5 h-5 text-[#0F172A]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-bold tracking-wider bg-[#f7fbff] text-[#0F172A] border border-[#c4dde9] px-2.5 py-0.5 rounded-full">
                          Sales Officer Assigned Target
                        </span>
                        <span className="text-xs bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] px-2 py-0.5 rounded-full font-mono font-bold">
                          {data?.sub_route || 'Allotted Sub-Route'}
                        </span>
                      </div>
                      <h4 className="font-black text-base sm:text-lg tracking-tight mt-0.5 text-[#0F172A]">
                        Target: {data.psr.target_cases} Cases Allotted
                      </h4>
                    </div>
                  </div>

                  <div className="bg-[#f7fbff] border border-[#c4dde9] px-3.5 py-1.5 rounded-xl self-start sm:self-auto text-right shadow-2xs">
                    <span className="text-[10px] uppercase block font-semibold text-[#475569]">Progress</span>
                    <span className="font-mono font-black text-sm sm:text-base text-[#0F172A]">
                      {data.psr.achieved_cases || 0} / {data.psr.target_cases} Cases
                    </span>
                  </div>
                </div>

                {data.psr.target_sku_ounces && (
                  <p className="text-xs text-[#334155] flex flex-wrap items-center gap-1.5">
                    <span>Target Beverage SKU:</span>
                    <strong className="text-[#0F172A] font-mono bg-[#f7fbff] border border-[#c4dde9] px-2 py-0.5 rounded">
                      {data.psr.target_sku_ounces}
                    </strong>
                  </p>
                )}

                {/* Progress bar */}
                <div className="space-y-1">
                  <div className="w-full h-2.5 rounded-full bg-[#c4dde9] overflow-hidden">
                    <div
                      className="h-full bg-[#0F172A] rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.round(((data.psr.achieved_cases || 0) / data.psr.target_cases) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#475569] font-medium">
                    <span className="font-bold text-[#0F172A]">{Math.min(100, Math.round(((data.psr.achieved_cases || 0) / data.psr.target_cases) * 100))}% Achieved</span>
                    <span>
                      {Math.max(0, data.psr.target_cases - (data.psr.achieved_cases || 0))} Cases Remaining to Target
                    </span>
                  </div>
                </div>

                {/* Category & Brand Targets Breakdown */}
                {Boolean(data?.psr?.targets && Array.isArray(data.psr.targets) && data.psr.targets.length > 0) && (
                  <div className="pt-3 border-t border-[#c4dde9] space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#475569] flex items-center justify-between">
                      <span>Category & Brand Targets Breakdown</span>
                      <span className="font-mono text-[#0F172A]">{data.psr.targets.length} Target Lines</span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {data.psr.targets.map((tgt: any, idx: number) => {
                        const tCases = Number(tgt.target_cases) || 0;
                        const aCases = Number(tgt.achieved_cases) || 0;
                        const pct = tgt.achievement_percentage !== undefined ? tgt.achievement_percentage : (tCases > 0 ? Math.min(100, Math.round((aCases * 100) / tCases)) : 0);
                        return (
                          <div
                            key={idx}
                            className="bg-[#f7fbff] rounded-xl p-2.5 space-y-1.5 border border-[#c4dde9] shadow-2xs"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-[#0F172A] truncate max-w-[140px]" title={tgt.brand || tgt.category}>
                                {tgt.brand ? `${tgt.brand}` : tgt.category}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] font-mono font-bold">
                                {aCases}/{tCases} cs
                              </span>
                            </div>
                            <div className="text-[10px] text-[#475569] truncate" title={tgt.category}>
                              {tgt.category} {tgt.target_sku_ounces ? `• ${tgt.target_sku_ounces}` : ''}
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[#c4dde9] overflow-hidden">
                              <div
                                className="h-full bg-[#0F172A] rounded-full transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[9px] text-[#475569]">
                              <span className="font-bold text-[#0F172A]">{pct}% Achieved</span>
                              <span>{Math.max(0, tCases - aCases)} cs left</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
              </>
            )}

            {/* Sub-Route Dropdown Selector */}
            {subRouteOutletGroups.length > 0 && (
              <div className="flex items-center justify-between gap-2.5 bg-[#f7fbff] border border-[#c4dde9] rounded-xl p-2.5 shadow-2xs">
                <label
                  htmlFor="psr-subroute-select"
                  className="text-[11px] font-bold uppercase tracking-wider text-[#475569] px-1 flex items-center gap-1.5 shrink-0"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#0284c7]" />
                  <span>Sub-Route:</span>
                </label>
                <select
                  id="psr-subroute-select"
                  value={selectedSubRoute}
                  onChange={(e) => setSelectedSubRoute(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg text-xs font-bold bg-white text-[#0F172A] border border-[#c4dde9] focus:outline-none focus:ring-2 focus:ring-[#0284c7] cursor-pointer"
                >
                  <option value="ALL">
                    All Sub-Routes ({data?.outlets?.length || 0} Outlets)
                  </option>
                  {subRouteOutletGroups.map((group) => (
                    <option key={group.route} value={group.route}>
                      {group.route} ({group.count} {group.count === 1 ? 'Outlet' : 'Outlets'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {filteredOutlets.length === 0 ? (
              <div className="p-12 text-center bg-[#f7fbff] rounded-2xl border border-dashed border-[#c4dde9]">
                <Store className="h-10 w-10 text-[#64748B] mx-auto mb-2" />
                <h4 className="font-semibold text-[#0F172A]">No outlets found</h4>
                <p className="text-xs text-[#64748B] mt-1">Try another search keyword</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredOutlets.map((outlet, idx) => {
                  const outletId = outlet.outlet_id ?? outlet.OUTLET_ID;
                  const franchiseName = outlet.franchise_name ?? outlet.FRANCHISE_NAME;
                  const branchName = outlet.branch_name ?? outlet.BRANCH_NAME;
                  const outletName = outlet.outlet_name ?? outlet.OUTLET_NAME;
                  const address = outlet.address ?? outlet.ADDRESS ?? outlet.location_address ?? outlet.LOCATION_ADDRESS;
                  const phoneNumber = outlet.phone_number ?? outlet.PHONE_NUMBER ?? outlet.contact_phone ?? outlet.CONTACT_PHONE;
                  const subRoute = outlet.sub_route ?? outlet.SUB_ROUTE;
                  const shelfStock = outlet.total_shelf_stock ?? outlet.TOTAL_SHELF_STOCK;

                  const outletTitle = franchiseName && branchName
                    ? `${franchiseName} – ${branchName}`
                    : (outletName || franchiseName || branchName || `Outlet #${outletId}`);

                  const normalizedOutlet = {
                    ...outlet,
                    outlet_id: outletId,
                    franchise_name: franchiseName,
                    branch_name: branchName,
                    outlet_name: outletTitle,
                    address,
                    phone_number: phoneNumber,
                    sub_route: subRoute,
                    total_shelf_stock: shelfStock,
                  };
                  return (
                    <div
                      key={outletId || idx}
                      className="bg-[#f7fbff] border border-[#c4dde9] hover:border-[#b7c4cd] rounded-xl p-4 shadow-2xs hover:shadow-xs transition flex flex-col justify-between gap-3 group"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-bold text-[#0284c7] uppercase tracking-wider">
                              Outlet #{outletId}
                            </span>
                            <h3 className="font-bold text-[#0F172A] text-base group-hover:text-[#0284c7] transition">
                              {outletTitle}
                            </h3>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9]">
                            Active
                          </span>
                        </div>

                        <p className="text-xs text-[#475569] flex items-start gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#64748B] shrink-0 mt-0.5" />
                          <span>{address || 'Address on sub-route'}</span>
                        </p>

                        {phoneNumber && (
                          <p className="text-xs text-[#475569] flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-[#64748B]" />
                            <span>{phoneNumber}</span>
                          </p>
                        )}

                        <div className="pt-1 flex items-center justify-between">
                          <span className="inline-block px-2 py-0.5 rounded text-[11px] bg-[#e8f4ff] border border-[#c4dde9] text-[#0F172A] font-medium">
                            Route: {subRoute || data?.sub_route || 'Standard sub-route'}
                          </span>
                          {shelfStock !== undefined && (
                            <span className="text-[11px] font-mono font-bold text-[#475569]">
                              Shelf Stock: <strong className="text-[#0F172A]">{shelfStock}</strong>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="pt-3 border-t border-[#c4dde9] flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setVisitModalOutlet(normalizedOutlet);
                            setVisitType('STOCK_AUDIT');
                            setVisitNotes(`Physical cooler & shelf stock audit at ${outletTitle}`);
                          }}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#e8f4ff] hover:bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] hover:border-[#b7c4cd] transition cursor-pointer"
                          title="Visit store and inspect shelf stock"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5 text-[#0284c7]" />
                          <span>Visit & Check Inventory</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setRefundModalOutlet(normalizedOutlet);
                            setSelectedProductId(data?.products?.[0]?.product_id ? String(data.products[0].product_id) : '');
                          }}
                          className="flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-[#f7fbff] hover:bg-rose-50 text-rose-700 border border-[#c4dde9] hover:border-rose-300 transition cursor-pointer"
                          title="Log defective / expired return"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Refund</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Field Orders */}
        {activeTab === 'orders' && (
          <div className="bg-[#f7fbff] border border-[#c4dde9] rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-[#c4dde9] bg-[#d6ecff]/30 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-[#0F172A]">Incoming Field Order Requests</h3>
                <p className="text-xs text-[#475569]">
                  New incoming outlet requests awaiting submission to Sales Officer. Processed records are in Order History.
                </p>
              </div>
              <span className="text-xs font-bold bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] px-3 py-1 rounded-full">
                {incomingFieldOrders.length} Incoming Requests
              </span>
            </div>

            {incomingFieldOrders.length === 0 ? (
              <div className="p-12 text-center text-[#475569]">
                <ShoppingCart className="h-10 w-10 mx-auto mb-2 text-[#b7c4cd]" />
                <p className="font-medium text-[#0F172A]">No incoming field order requests</p>
                <p className="text-xs mt-1 text-[#475569]">
                  New outlet requests will appear here. All processed orders are available in Order History.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card Layout (No Horizontal Scroll) */}
                <div className="md:hidden divide-y divide-[#c4dde9]/70">
                  {incomingFieldOrders.map((ord: any, idx: number) => {
                    const ordId = ord.id ?? ord.ID ?? ord.order_code ?? ord.ORDER_CODE ?? idx;
                    const isDispatched = ord.status === 'DISPATCHED' || ord.status === 'DELIVERED';
                    return (
                      <div key={`mob-${ordId}`} className="p-3.5 space-y-3 bg-white/80">
                        {/* Header: Order Code + Urgency & Status */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-mono font-bold text-xs text-[#0F172A] break-all">
                              {ord.order_code}
                            </div>
                            {ord.batch_items && ord.batch_items.length > 1 && (
                              <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                                Bulk ({ord.batch_items.length} items)
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                ord.urgency === 'HIGH' || ord.urgency === 'URGENT'
                                  ? 'bg-[#d6ecff] text-[#0F172A] border border-[#b7c4cd]'
                                  : 'bg-[#e8f4ff] text-[#334155] border border-[#c4dde9]'
                              }`}
                            >
                              {ord.urgency || 'NORMAL'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 border ${
                                isDispatched
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : ord.status === 'REQUESTED_FROM_SUPPLIER' || ord.status === 'APPROVED_BY_SO'
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : ord.status === 'SUBMITTED_TO_SO'
                                  ? 'bg-[#d6ecff] text-[#0F172A] border-[#b7c4cd]'
                                  : ord.status === 'SUBMITTED_TO_PSR'
                                  ? 'bg-[#e8f4ff] text-[#0F172A] border-[#c4dde9]'
                                  : 'bg-[#f7fbff] text-[#334155] border-[#c4dde9]'
                              }`}
                            >
                              {isDispatched
                                ? 'Dispatched'
                                : ord.status === 'REQUESTED_FROM_SUPPLIER' || ord.status === 'APPROVED_BY_SO'
                                ? 'Awaiting Dispatch'
                                : ord.status === 'SUBMITTED_TO_SO'
                                ? 'Requested to SO'
                                : ord.status === 'SUBMITTED_TO_PSR'
                                ? 'Outlet Request'
                                : ord.status}
                            </span>
                          </div>
                        </div>

                        {/* Outlet & Supplier */}
                        <div className="space-y-0.5">
                          <div className="text-sm font-bold text-[#0F172A]">{ord.outlet_name}</div>
                          <div className="text-[11px] text-[#475569] font-mono flex items-center gap-1">
                            <Truck className="w-3 h-3 text-[#334155] shrink-0" />
                            <span className="truncate">{ord.supplier_name || data?.psr?.supplier_name || 'Regional Logistics Hub'}</span>
                          </div>
                        </div>

                        {/* Product(s) */}
                        {ord.batch_items && ord.batch_items.length > 1 ? (
                          <div className="space-y-1">
                            {ord.batch_items.map((it: any) => (
                              <div key={it.id} className="flex items-center justify-between gap-2 text-xs bg-[#f7fbff] px-2.5 py-1.5 rounded-lg border border-[#c4dde9]/70">
                                <span className="font-semibold text-[#0F172A]">{it.product_name}</span>
                                <span className="font-mono font-bold text-[#0284c7] shrink-0">
                                  {it.quantity} cs · ৳{Number(it.total_amount ?? Number(it.unit_price || 0) * Number(it.quantity || 0)).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-xs font-semibold text-[#0F172A] bg-[#f7fbff] px-2.5 py-1.5 rounded-lg border border-[#c4dde9]/70">
                            {ord.product_name}
                          </div>
                        )}

                        {/* Quantity / Unit Price / Total */}
                        <div className="grid grid-cols-3 gap-2 bg-[#f7fbff] rounded-xl p-2.5 border border-[#c4dde9]/70 text-xs">
                          <div>
                            <div className="text-[10px] text-[#64748B] font-semibold">Quantity</div>
                            <div className="font-mono font-bold text-[#0F172A]">{ord.quantity} cs</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#64748B] font-semibold">Unit Price</div>
                            <div className="font-mono font-semibold text-[#475569]">
                              {ord.unit_price != null ? `৳${Number(ord.unit_price).toFixed(2)}` : '—'}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[10px] text-[#64748B] font-semibold">Total</div>
                            <div className="font-mono font-black text-[#0284c7]">
                              ৳{Number(ord.total_amount).toLocaleString()}
                            </div>
                          </div>
                        </div>

                        {/* Time & Action */}
                        <div className="flex flex-col gap-2 pt-0.5">
                          <div className="text-[11px] text-[#64748B] flex items-center gap-1">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{ord.created_at ? new Date(ord.created_at).toLocaleString() : 'Just now'}</span>
                          </div>
                          {isDispatched ? (
                            <span className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200 w-full">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              Stock Delivered
                            </span>
                          ) : ord.status === 'REQUESTED_FROM_SUPPLIER' || ord.status === 'APPROVED_BY_SO' ? (
                            <span className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-amber-50 text-amber-900 text-xs font-bold border border-amber-200 w-full">
                              <Clock className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
                              Awaiting Supplier Dispatch
                            </span>
                          ) : ord.status === 'SUBMITTED_TO_SO' ? (
                            <span className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#d6ecff] text-[#0F172A] text-xs font-bold border border-[#b7c4cd] w-full">
                              <Clock className="w-3.5 h-3.5 text-[#0F172A]" />
                              Pending SO Approval
                            </span>
                          ) : (
                            <button
                              onClick={() => handleSubmitOrderToSo(ord)}
                              disabled={submittingToSoId === ord.id}
                              className="w-full px-3 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs border border-[#b7c4cd] transition cursor-pointer disabled:opacity-50 active:scale-95"
                              title="Request stock approval from Supplier"
                            >
                              {submittingToSoId === ord.id ? (
                                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              ) : (
                                <>
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Request to Supplier</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table Layout */}
                <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#e8f4ff] text-[#0F172A] font-bold border-b border-[#c4dde9]">
                    <tr>
                      <th className="p-3">Order Code</th>
                      <th className="p-3">Outlet Store</th>
                      <th className="p-3">Product Item</th>
                      <th className="p-3 text-right">Quantity</th>
                      <th className="p-3 text-right">Unit Price</th>
                      <th className="p-3 text-right">Total (৳)</th>
                      <th className="p-3 text-center">Urgency</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3">Time</th>
                      <th className="p-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#c4dde9]/60">
                    {incomingFieldOrders.map((ord: any, idx: number) => {
                      const ordId = ord.id ?? ord.ID ?? ord.order_code ?? ord.ORDER_CODE ?? idx;
                      const isSubmitted = ord.status === 'SUBMITTED_TO_SO' || ord.status === 'SUBMITTED_TO_PSR';
                      const isApproved = ord.status === 'APPROVED_BY_SO' || ord.status === 'REQUISITIONED_FROM_SUPPLIER';
                      const isDispatched = ord.status === 'DISPATCHED' || ord.status === 'DELIVERED';
                      return (
                        <tr key={ordId} className="hover:bg-[#d6ecff]/30 transition">
                          <td className="p-3 font-mono font-bold text-[#0F172A]">
                            <div>{ord.order_code}</div>
                            {ord.batch_items && ord.batch_items.length > 1 && (
                              <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-sans font-bold">
                                Bulk ({ord.batch_items.length} items)
                              </span>
                            )}
                          </td>
                          <td className="p-3 font-semibold text-[#0F172A]">
                            {ord.outlet_name}
                          </td>
                          <td className="p-3">
                            {ord.batch_items && ord.batch_items.length > 1 ? (
                              <div className="space-y-1">
                                {ord.batch_items.map((it: any) => (
                                  <div key={it.id} className="flex items-center justify-between gap-2 text-xs bg-white/80 px-2 py-1 rounded border border-[#c4dde9]/70">
                                    <span className="font-semibold text-[#0F172A]">{it.product_name}</span>
                                    <span className="font-mono font-bold text-[#0284c7] shrink-0">
                                      {it.quantity} cs · ৳{Number(it.total_amount ?? Number(it.unit_price || 0) * Number(it.quantity || 0)).toLocaleString()}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-[#0F172A]">{ord.product_name}</span>
                                {Boolean(ord.is_trade_package || (ord.product_name && ord.product_name.includes('Package'))) && (
                                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-black bg-gradient-to-r from-amber-100 to-amber-200 text-amber-900 border border-amber-300 shadow-2xs">
                                    🎁 Unified Scheme Package
                                  </span>
                                )}
                              </div>
                            )}
                            <div className="text-[10px] text-[#475569] font-mono flex items-center gap-1 mt-0.5" title={`Fulfillment Supplier: ${ord.supplier_name || data?.psr?.supplier_name || 'Regional Logistics Hub'}`}>
                              <Truck className="w-2.5 h-2.5 text-[#334155]" />
                              <span className="truncate max-w-[150px]">{ord.supplier_name || data?.psr?.supplier_name || 'Regional Logistics Hub'}</span>
                            </div>
                          </td>
                          <td className="p-3 text-right font-bold text-[#0F172A]">{ord.quantity}</td>
                          <td className="p-3 text-right text-[#475569] font-medium">
                            {ord.unit_price != null ? `৳${Number(ord.unit_price).toFixed(2)}` : '—'}
                          </td>
                          <td className="p-3 text-right font-bold text-[#0F172A]">
                            ৳{Number(ord.total_amount).toLocaleString()}
                          </td>
                          <td className="p-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                ord.urgency === 'HIGH' || ord.urgency === 'URGENT'
                                  ? 'bg-[#d6ecff] text-[#0F172A] border border-[#b7c4cd]'
                                  : 'bg-[#e8f4ff] text-[#334155] border border-[#c4dde9]'
                              }`}
                            >
                              {ord.urgency || 'NORMAL'}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 border ${
                                isDispatched
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : ord.status === 'REQUESTED_FROM_SUPPLIER' || ord.status === 'APPROVED_BY_SO'
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : ord.status === 'SUBMITTED_TO_SO'
                                  ? 'bg-[#d6ecff] text-[#0F172A] border-[#b7c4cd]'
                                  : ord.status === 'SUBMITTED_TO_PSR'
                                  ? 'bg-[#e8f4ff] text-[#0F172A] border-[#c4dde9]'
                                  : 'bg-[#f7fbff] text-[#334155] border-[#c4dde9]'
                              }`}
                            >
                              {isDispatched && <CheckCircle2 className="h-3 w-3" />}
                              {(ord.status === 'REQUESTED_FROM_SUPPLIER' || ord.status === 'APPROVED_BY_SO') && <Clock className="h-3 w-3 text-amber-700 animate-pulse" />}
                              {ord.status === 'SUBMITTED_TO_SO' && <Clock className="h-3 w-3" />}
                              {ord.status === 'SUBMITTED_TO_PSR' && <Store className="h-3 w-3" />}
                              {isDispatched
                                ? 'Dispatched by Supplier'
                                : ord.status === 'REQUESTED_FROM_SUPPLIER' || ord.status === 'APPROVED_BY_SO'
                                ? 'Awaiting Supplier Dispatch'
                                : ord.status === 'SUBMITTED_TO_SO'
                                ? 'Requested to SO'
                                : ord.status === 'SUBMITTED_TO_PSR'
                                ? 'Outlet Request'
                                : ord.status}
                            </span>
                          </td>
                          <td className="p-3 text-xs text-[#475569]">
                            {ord.created_at ? new Date(ord.created_at).toLocaleString() : 'Just now'}
                          </td>
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {isDispatched ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  Stock Delivered
                                </span>
                              ) : ord.status === 'REQUESTED_FROM_SUPPLIER' || ord.status === 'APPROVED_BY_SO' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 text-amber-900 text-xs font-bold border border-amber-200">
                                  <Clock className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
                                  Awaiting Supplier Dispatch
                                </span>
                              ) : ord.status === 'SUBMITTED_TO_SO' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#d6ecff] text-[#0F172A] text-xs font-bold border border-[#b7c4cd]">
                                  <Clock className="w-3.5 h-3.5 text-[#0F172A]" />
                                  Pending SO Approval
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleSubmitOrderToSo(ord)}
                                  disabled={submittingToSoId === ord.id}
                                  className="px-2.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-xs flex items-center justify-center gap-1 shadow-2xs border border-[#b7c4cd] transition cursor-pointer disabled:opacity-50 whitespace-nowrap active:scale-95"
                                  title="Request stock approval from Supplier"
                                >
                                  {submittingToSoId === ord.id ? (
                                    <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                  ) : (
                                    <>
                                      <Send className="w-3 h-3" />
                                      <span>Request to Supplier</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* Tab 3: Refund Requests */}
        {activeTab === 'refunds' && (
          <div className="space-y-4">
            {/* Outlet Product Refund Requests -> Forward to Supplier */}
            <div className="bg-[#f7fbff] border border-[#c4dde9] rounded-2xl overflow-hidden shadow-xs">
              <div className="p-4 border-b border-[#c4dde9] bg-[#d6ecff]/40 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-[#0F172A]">Outlet Product Refund Requests (Forward to Supplier)</h3>
                  <p className="text-xs text-[#475569]">
                    Outlets submit product return/refund requests here. Review their reason and forward to the Supplier for approval &amp; wallet refund.
                  </p>
                </div>
                <span className="text-xs font-bold bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] px-3 py-1 rounded-full">
                  {outletRefundRequests.filter((r) => String(r.status || '').toUpperCase() === 'PENDING_PSR').length} Pending PSR
                </span>
              </div>

              {outletRefundRequests.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#475569]">
                  No outlet product refund requests assigned to your route yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#e8f4ff] text-[#0F172A] font-bold border-b border-[#c4dde9]">
                      <tr>
                        <th className="p-3">Code &amp; Date</th>
                        <th className="p-3">Outlet</th>
                        <th className="p-3">Product</th>
                        <th className="p-3 text-center">Qty</th>
                        <th className="p-3 text-right">Amount</th>
                        <th className="p-3">Outlet Reason</th>
                        <th className="p-3 text-center">Status</th>
                        <th className="p-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#c4dde9]/60">
                      {outletRefundRequests.map((req: any) => {
                        const st = String(req.status || '').toUpperCase();
                        const isPendingPsr = st === 'PENDING_PSR' || st === 'PENDING';
                        return (
                          <tr key={`opr-${req.id}`} className="hover:bg-[#d6ecff]/25">
                            <td className="p-3 font-mono font-bold text-[#0F172A] whitespace-nowrap">
                              <div>{req.refund_code}</div>
                              <div className="text-[10px] font-normal text-[#475569]">
                                {req.created_at ? new Date(req.created_at).toLocaleDateString() : '—'}
                              </div>
                            </td>
                            <td className="p-3 font-semibold text-[#0F172A]">{req.outlet_name}</td>
                            <td className="p-3">
                              <div className="font-bold text-[#0F172A]">{req.product_name}</div>
                              <div className="text-[10px] text-[#475569]">{req.size_volume || 'Standard'}</div>
                            </td>
                            <td className="p-3 text-center font-mono font-bold text-[#0F172A]">{req.refund_quantity} bottles</td>
                            <td className="p-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                              ৳{Number(req.refund_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="p-3 max-w-[220px]">
                              <div className="text-xs text-[#0F172A] break-words">{req.reason}</div>
                              {isPendingPsr && (
                                <input
                                  type="text"
                                  value={psrRefundRemarks[req.id] || ''}
                                  onChange={(e) => setPsrRefundRemarks((prev) => ({ ...prev, [req.id]: e.target.value }))}
                                  placeholder="Optional PSR note..."
                                  className="mt-1 w-full px-2 py-1 rounded border border-[#c4dde9] bg-white text-[11px]"
                                />
                              )}
                            </td>
                            <td className="p-3 text-center whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  st === 'APPROVED'
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                    : st === 'REJECTED'
                                    ? 'bg-rose-100 text-rose-800 border-rose-300'
                                    : st === 'PENDING_SUPPLIER'
                                    ? 'bg-blue-100 text-blue-800 border-blue-300'
                                    : 'bg-amber-100 text-amber-800 border-amber-300'
                                }`}
                              >
                                {st === 'PENDING_PSR' ? 'Pending PSR' : st === 'PENDING_SUPPLIER' ? 'Forwarded to Supplier' : st}
                              </span>
                            </td>
                            <td className="p-3 text-right whitespace-nowrap">
                              {isPendingPsr ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={forwardingRefundId === req.id}
                                    onClick={() => handlePsrOutletRefundAction(req.id, 'FORWARD')}
                                    className="px-2.5 py-1 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-[11px] cursor-pointer disabled:opacity-50"
                                  >
                                    {forwardingRefundId === req.id ? 'Sending...' : 'Forward to Supplier'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={forwardingRefundId === req.id}
                                    onClick={() => handlePsrOutletRefundAction(req.id, 'REJECT')}
                                    className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] cursor-pointer disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-[#475569] font-mono">
                                  {st === 'PENDING_SUPPLIER' ? 'At Supplier' : 'Closed'}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 4: Route Visit History */}
        {activeTab === 'visits' && (
          <div className="bg-[#f7fbff] border border-[#c4dde9] rounded-2xl p-5 shadow-xs space-y-4">
            <div>
              <h3 className="font-bold text-[#0F172A]">Sub-Route Daily Field Check-in History</h3>
              <p className="text-xs text-[#475569]">
                Audit log of field visits conducted along {data?.sub_route}.
              </p>
            </div>

            {(!data?.visits || data.visits.length === 0) ? (
              <p className="text-xs text-[#475569] italic py-6 text-center">No field visits logged today yet.</p>
            ) : (
              <div className="max-h-[460px] overflow-y-auto overflow-x-auto bg-white border border-[#c4dde9] rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#0F172A] text-white">
                    <tr>
                      <th className="py-2.5 px-3 font-bold whitespace-nowrap">Time</th>
                      <th className="py-2.5 px-3 font-bold">Outlet</th>
                      <th className="py-2.5 px-3 font-bold whitespace-nowrap">Visit Type</th>
                      <th className="py-2.5 px-3 font-bold">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.visits.map((v: any, idx: number) => (
                      <tr key={v.id ?? v.ID ?? idx} className="hover:bg-[#e8f4ff]/50 transition-colors">
                        <td className="py-2 px-3 font-mono text-[11px] text-[#475569] whitespace-nowrap">
                          {v.created_at ? new Date(v.created_at).toLocaleTimeString() : '—'}
                        </td>
                        <td className="py-2 px-3 font-bold text-[#0F172A]">{v.outlet_name}</td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#d6ecff] text-[#0F172A] border border-[#b7c4cd]">
                            {v.visit_type}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-[#334155]">{v.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 5: PSR Free Stock Offers Log */}
        {activeTab === 'offers' && (
          <div className="bg-[#f7fbff] border border-[#c4dde9] rounded-2xl p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#c4dde9] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-[#0F172A]">Free Stock Offers Given to Outlets</h3>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#0F172A] text-white">
                    Supplier Stash Offers
                  </span>
                </div>
                <p className="text-xs text-[#475569] mt-1">
                  Free bottles of any product you granted to outlets along {data?.sub_route}. Deducted from the assigned supplier&apos;s main stash and compensated by Superadmin on the supplier&apos;s next order.
                </p>
              </div>
              <LoadingIndicator loading={loadingOffers} iconClassName="w-3.5 h-3.5" />
            </div>

            {loadingOffers ? (
              <div className="text-center py-12">
                <RefreshCw className="w-8 h-8 text-[#0F172A] animate-spin mx-auto mb-2" />
                <p className="text-xs text-[#475569]">Loading free stock offers...</p>
              </div>
            ) : tradeOffers.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-[#c4dde9] rounded-2xl bg-white/50">
                <Gift className="w-10 h-10 text-[#64748B] mx-auto mb-2" />
                <h4 className="text-sm font-bold text-[#0F172A]">No Free Stock Offers Given Yet</h4>
                <p className="text-xs text-[#475569] mt-1 max-w-sm mx-auto">
                  When taking an order from any outlet, enable &quot;Give Free Bottle Offer&quot; to grant free bottles of any product.
                </p>
              </div>
            ) : (
              <div className="max-h-[460px] overflow-y-auto overflow-x-auto bg-white border border-[#c4dde9] rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#0F172A] text-white">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">Date</th>
                      <th className="py-2.5 px-3 font-bold">Order Code</th>
                      <th className="py-2.5 px-3 font-bold">Outlet</th>
                      <th className="py-2.5 px-3 font-bold">Purchased</th>
                      <th className="py-2.5 px-3 font-bold">Free Product</th>
                      <th className="py-2.5 px-3 font-bold text-right">Free Qty</th>
                      <th className="py-2.5 px-3 font-bold text-center">Supplier Compensation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tradeOffers.map((c: any) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono whitespace-nowrap">
                          {c.created_at ? new Date(c.created_at).toLocaleDateString('en-GB') : '—'}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-[#0F172A] whitespace-nowrap">{c.order_code}</td>
                        <td className="py-2 px-3 font-semibold text-[#0F172A]">{c.outlet_name}</td>
                        <td className="py-2 px-3 text-slate-700">{c.purchased_product_name} ({c.purchased_quantity} cs)</td>
                        <td className="py-2 px-3 font-bold text-emerald-700">{c.free_product_name}</td>
                        <td className="py-2 px-3 text-right font-mono font-black text-emerald-700 whitespace-nowrap">+{c.free_quantity} btl</td>
                        <td className="py-2 px-3 text-center whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                            c.status === 'COMPENSATED'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}>
                            {c.status === 'COMPENSATED' ? `Compensated (${c.compensated_requisition_code || ''})` : 'Pending Next Order'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 6: Order History Ledger */}
        {activeTab === 'order-history' && (
          <PsrOrderHistoryLedger
            orders={data?.orders || []}
            outlets={data?.outlets || []}
            products={data?.products || []}
          />
        )}

        {/* Tab 7: Subroute History */}
        {activeTab === 'subroute-history' && (
          <div className="space-y-4">
            <div className="bg-[#f7fbff] border border-[#c4dde9] rounded-xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-[#0F172A] flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#0284c7]" />
                  Subroute History
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Total products sold per assigned sub-route with outlet-by-outlet breakdown.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={subrouteHistorySearch}
                    onChange={(e) => setSubrouteHistorySearch(e.target.value)}
                    placeholder="Filter sub-route or outlet..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-white border border-[#c4dde9] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/30 w-56"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const allExpanded =
                      subRouteHistoryRows.length > 0 &&
                      subRouteHistoryRows.every((r) => expandedHistorySubRoutes[r.subRoute]);
                    const next: Record<string, boolean> = {};
                    subRouteHistoryRows.forEach((r) => {
                      next[r.subRoute] = !allExpanded;
                    });
                    setExpandedHistorySubRoutes(next);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-[#c4dde9] text-[#0F172A] hover:bg-[#e8f4ff] transition cursor-pointer"
                >
                  {subRouteHistoryRows.length > 0 &&
                  subRouteHistoryRows.every((r) => expandedHistorySubRoutes[r.subRoute])
                    ? 'Collapse All'
                    : 'Expand All'}
                </button>
              </div>
            </div>

            {subRouteHistoryRows.length === 0 ? (
              <div className="bg-[#f7fbff] border border-[#c4dde9] rounded-xl p-10 text-center text-xs text-[#64748B]">
                No sub-route sales records match your filter.
              </div>
            ) : (
              <div className="bg-white border border-[#c4dde9] rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#e8f4ff] border-b border-[#c4dde9] text-[11px] font-black uppercase tracking-wider text-[#0F172A]">
                        <th className="py-3 px-4">Sub-Route</th>
                        <th className="py-3 px-4 text-center">Outlets</th>
                        <th className="py-3 px-4 text-center">Orders</th>
                        <th className="py-3 px-4 text-right">Cases Sold</th>
                        <th className="py-3 px-4 text-right">Quantity Oz</th>
                        <th className="py-3 px-4 text-right">Total Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e2eff8] text-xs">
                      {subRouteHistoryRows.map((row) => {
                        const isExpanded = !!expandedHistorySubRoutes[row.subRoute];
                        return (
                          <React.Fragment key={row.subRoute}>
                            <tr
                              onClick={() =>
                                setExpandedHistorySubRoutes((prev) => ({
                                  ...prev,
                                  [row.subRoute]: !prev[row.subRoute],
                                }))
                              }
                              className="hover:bg-[#f7fbff] transition cursor-pointer"
                            >
                              <td className="py-3 px-4 font-bold text-[#0F172A]">
                                <div className="flex items-center gap-2">
                                  {isExpanded ? (
                                    <ChevronDown className="h-4 w-4 text-[#0284c7] shrink-0" />
                                  ) : (
                                    <ChevronRight className="h-4 w-4 text-[#64748B] shrink-0" />
                                  )}
                                  <span>{row.subRoute}</span>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-center">
                                <span className="px-2 py-0.5 rounded-full bg-[#e8f4ff] text-[#0284c7] font-mono font-bold text-[11px]">
                                  {row.outlets.length}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-center font-mono font-bold text-[#334155]">
                                {row.ordersCount}
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-black text-[#0F172A]">
                                {row.totalCases.toLocaleString()} cases
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-semibold text-[#475569]">
                                {row.totalOz.toLocaleString('en-US', {
                                  minimumFractionDigits: 1,
                                  maximumFractionDigits: 1,
                                })}{' '}
                                oz
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-black text-[#0284c7]">
                                ৳{row.totalAmount.toLocaleString('en-US', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="bg-[#f8fbff]">
                                <td colSpan={6} className="px-4 py-3 border-t border-[#e2eff8]">
                                  <div className="rounded-lg border border-[#c4dde9] bg-white overflow-hidden">
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead>
                                        <tr className="bg-[#f1f8fe] border-b border-[#c4dde9] text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                                          <th className="py-2 px-3">Outlet Name</th>
                                          <th className="py-2 px-3 text-center">Orders</th>
                                          <th className="py-2 px-3 text-right">Cases Sold</th>
                                          <th className="py-2 px-3 text-right">Quantity Oz</th>
                                          <th className="py-2 px-3 text-right">Total Amount</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#eef5fb]">
                                        {row.outlets.length === 0 ? (
                                          <tr>
                                            <td colSpan={5} className="py-3 px-3 text-center text-[#64748B]">
                                              No outlets assigned to this sub-route.
                                            </td>
                                          </tr>
                                        ) : (
                                          row.outlets.map((outlet) => (
                                            <tr key={outlet.outletId} className="hover:bg-[#f7fbff]">
                                              <td className="py-2 px-3 font-semibold text-[#0F172A]">
                                                {outlet.outletName}
                                              </td>
                                              <td className="py-2 px-3 text-center font-mono text-[#475569]">
                                                {outlet.ordersCount}
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono font-bold text-[#0F172A]">
                                                {outlet.totalCases.toLocaleString()} cases
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono text-[#475569]">
                                                {outlet.totalOz.toLocaleString('en-US', {
                                                  minimumFractionDigits: 1,
                                                  maximumFractionDigits: 1,
                                                })}{' '}
                                                oz
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono font-bold text-[#0284c7]">
                                                ৳{outlet.totalAmount.toLocaleString('en-US', {
                                                  minimumFractionDigits: 2,
                                                  maximumFractionDigits: 2,
                                                })}
                                              </td>
                                            </tr>
                                          ))
                                        )}
                                      </tbody>
                                      <tfoot>
                                        <tr className="bg-[#e8f4ff]/70 border-t border-[#c4dde9] font-black text-[#0F172A]">
                                          <td className="py-2 px-3 text-[11px] uppercase tracking-wider">
                                            Sub-Route Total ({row.subRoute})
                                          </td>
                                          <td className="py-2 px-3 text-center font-mono">
                                            {row.ordersCount}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono">
                                            {row.totalCases.toLocaleString()} cases
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono">
                                            {row.totalOz.toLocaleString('en-US', {
                                              minimumFractionDigits: 1,
                                              maximumFractionDigits: 1,
                                            })}{' '}
                                            oz
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono text-[#0284c7]">
                                            ৳{row.totalAmount.toLocaleString('en-US', {
                                              minimumFractionDigits: 2,
                                              maximumFractionDigits: 2,
                                            })}
                                          </td>
                                        </tr>
                                      </tfoot>
                                    </table>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#e8f4ff] border-t-2 border-[#c4dde9] text-xs font-black text-[#0F172A]">
                        <td className="py-3 px-4 uppercase tracking-wider">
                          SUM TOTAL ({subRouteHistoryRows.length} Sub-Routes)
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          {subRouteHistoryRows.reduce((s, r) => s + r.outlets.length, 0)}
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          {subRouteHistoryRows.reduce((s, r) => s + r.ordersCount, 0)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {subRouteHistoryRows.reduce((s, r) => s + r.totalCases, 0).toLocaleString()} cases
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {subRouteHistoryRows
                            .reduce((s, r) => s + r.totalOz, 0)
                            .toLocaleString('en-US', {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 1,
                            })}{' '}
                          oz
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-[#0284c7]">
                          ৳{subRouteHistoryRows
                            .reduce((s, r) => s + r.totalAmount, 0)
                            .toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
          </>
        )}
      </main>
      </div>

      {/* MODAL: TAKE OUTLET ORDER */}
      {orderModalOutlet && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#f7fbff] border border-[#c4dde9] rounded-2xl w-full max-w-lg shadow-2xl p-5 sm:p-6 space-y-5 text-[#0F172A] max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs uppercase font-bold text-[#0F172A] tracking-wider px-2 py-0.5 rounded bg-[#d6ecff] border border-[#b7c4cd] inline-block mb-1">
                  Field Order Form
                </span>
                <h3 className="text-xl font-bold text-[#0F172A] mt-0.5">
                  {orderModalOutlet.franchise_name} - {orderModalOutlet.branch_name}
                </h3>
                <p className="text-xs text-[#475569] flex items-center gap-1 mt-1 font-medium">
                  <MapPin className="h-3 w-3 text-[#334155]" /> {orderModalOutlet.address}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#e8f4ff] text-[#0F172A] border border-[#c4dde9]">
                    <Truck className="h-3.5 w-3.5 text-[#334155]" />
                    Fulfillment Supplier: {data?.psr?.supplier_name || 'Regional Logistics Hub'}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setOrderModalOutlet(null)}
                className="text-[#475569] hover:text-[#0F172A] text-lg font-bold p-1 rounded-lg hover:bg-[#d6ecff]/50 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {actionSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl text-xs flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{actionSuccess}</span>
              </div>
            )}

            {actionError && (
              <div className="p-3 bg-red-50 border border-red-300 text-red-800 rounded-xl text-xs flex items-center gap-2 font-medium">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleCreateOrder} className="space-y-4">
              {(() => {
                const activeLines =
                  orderLines.length > 0
                    ? orderLines
                    : [
                        {
                          key: 'line-0',
                          productId: selectedProductId || String(data?.products?.[0]?.product_id || ''),
                          quantity: quantity || 1,
                          customPrice: customPrice,
                          includeFreeOffer: includeFreeOffer,
                          freeProductId: freeProductId,
                          freeQuantity: freeQuantity || 1,
                        },
                      ];
                const grandTotal = activeLines.reduce((sum, l) => {
                  const pr = data?.products?.find((p) => String(p.product_id) === String(l.productId));
                  const rate = l.customPrice ? Number(l.customPrice) : Number(pr?.outlet_price || pr?.base_price || 0);
                  return sum + rate * Number(l.quantity || 0);
                }, 0);
                const grandCases = activeLines.reduce((s, l) => s + Number(l.quantity || 0), 0);
                const grandFreeCases = activeLines.reduce(
                  (s, l) => s + (l.includeFreeOffer && l.freeProductId ? Number(l.freeQuantity || 0) : 0),
                  0
                );

                return (
                  <>
                    <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
                      {activeLines.map((line, idx) => {
                        const lineProd = data?.products?.find((p) => String(p.product_id) === String(line.productId));
                        return (
                          <div key={line.key} className="p-3.5 rounded-2xl bg-white border border-[#c4dde9] space-y-3 shadow-2xs">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-black uppercase tracking-wider text-[#0284c7]">
                                Product Item #{idx + 1}
                              </span>
                              {activeLines.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => setOrderLines((prev) => prev.filter((x) => x.key !== line.key))}
                                  className="text-[11px] font-bold text-rose-600 hover:text-rose-800 cursor-pointer"
                                >
                                  Remove
                                </button>
                              )}
                            </div>

                            <div>
                              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                                Select Product Item *
                              </label>
                              <select
                                required
                                value={line.productId}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const pr = data?.products?.find((p) => String(p.product_id) === val);
                                  setOrderLines((prev) => {
                                    const base = prev.length > 0 ? prev : activeLines;
                                    return base.map((item) =>
                                      item.key === line.key
                                        ? {
                                            ...item,
                                            productId: val,
                                            customPrice: pr ? String(pr.outlet_price || pr.base_price || '') : item.customPrice,
                                          }
                                        : item
                                    );
                                  });
                                }}
                                className="w-full p-2.5 rounded-xl border border-[#c4dde9] bg-white text-sm text-[#0F172A] font-medium focus:ring-2 focus:ring-[#b7c4cd] focus:outline-none"
                              >
                                <option value="">-- Choose beverage product --</option>
                                {(data?.products || []).map((p) => (
                                  <option key={p.product_id} value={p.product_id}>
                                    {p.brand} {p.flavor_variant} ({p.size_volume || p.packaging}) - Outlet Price: ৳{p.outlet_price || p.base_price}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                                  Order Quantity (Cases) *
                                </label>
                                <input
                                  type="number"
                                  min="1"
                                  required
                                  value={line.quantity}
                                  onChange={(e) => {
                                    const q = Math.max(1, parseInt(e.target.value) || 1);
                                    setOrderLines((prev) => {
                                      const base = prev.length > 0 ? prev : activeLines;
                                      return base.map((item) => (item.key === line.key ? { ...item, quantity: q } : item));
                                    });
                                  }}
                                  className="w-full p-2.5 rounded-xl border border-[#c4dde9] bg-white text-sm text-[#0F172A] font-bold focus:ring-2 focus:ring-[#b7c4cd] focus:outline-none"
                                />
                              </div>

                              <div>
                                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                                  Unit Price (৳)
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={line.customPrice}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setOrderLines((prev) => {
                                      const base = prev.length > 0 ? prev : activeLines;
                                      return base.map((item) => (item.key === line.key ? { ...item, customPrice: val } : item));
                                    });
                                  }}
                                  placeholder={String(lineProd?.outlet_price || lineProd?.base_price || 0)}
                                  className="w-full p-2.5 rounded-xl border border-[#c4dde9] bg-white text-sm text-[#0F172A] font-bold focus:ring-2 focus:ring-[#b7c4cd] focus:outline-none"
                                />
                              </div>
                            </div>

                            {/* Optional Per-Product Free Case Offer */}
                            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                              <label className="flex items-center justify-between gap-2 cursor-pointer">
                                <div className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={line.includeFreeOffer}
                                    onChange={(e) => {
                                      const checked = e.target.checked;
                                      setOrderLines((prev) => {
                                        const base = prev.length > 0 ? prev : activeLines;
                                        return base.map((item) =>
                                          item.key === line.key
                                            ? {
                                                ...item,
                                                includeFreeOffer: checked,
                                                freeProductId:
                                                  checked && !item.freeProductId
                                                    ? String(item.productId || data?.products?.[0]?.product_id || '')
                                                    : item.freeProductId,
                                              }
                                            : item
                                        );
                                      });
                                    }}
                                    className="w-4 h-4 text-emerald-700 rounded border-gray-300 cursor-pointer"
                                  />
                                  <span className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                                    <Gift className="w-4 h-4 text-emerald-600" />
                                    Give Free Bottle Offer (Optional)
                                  </span>
                                </div>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                                  Deducted from Supplier Stash
                                </span>
                              </label>

                              {line.includeFreeOffer && (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-emerald-200/80">
                                  <div className="sm:col-span-2">
                                    <label className="block text-[11px] font-bold text-emerald-950 mb-1">
                                      Free Product (Any Product)
                                    </label>
                                    <select
                                      value={line.freeProductId}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setOrderLines((prev) => {
                                          const base = prev.length > 0 ? prev : activeLines;
                                          return base.map((item) =>
                                            item.key === line.key ? { ...item, freeProductId: val } : item
                                          );
                                        });
                                      }}
                                      className="w-full p-2 rounded-xl border border-emerald-300 bg-white text-xs text-[#0F172A] font-medium"
                                    >
                                      <option value="">-- Choose free product --</option>
                                      {(data?.products || []).map((p) => (
                                        <option key={p.product_id} value={p.product_id}>
                                          {p.brand} {p.flavor_variant} ({p.size_volume || p.packaging})
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-emerald-950 mb-1">
                                      Free Bottles
                                    </label>
                                    <input
                                      type="number"
                                      min="1"
                                      max="50"
                                      value={line.freeQuantity}
                                      onChange={(e) => {
                                        const fq = Math.max(1, parseInt(e.target.value) || 1);
                                        setOrderLines((prev) => {
                                          const base = prev.length > 0 ? prev : activeLines;
                                          return base.map((item) =>
                                            item.key === line.key ? { ...item, freeQuantity: fq } : item
                                          );
                                        });
                                      }}
                                      className="w-full p-2 rounded-xl border border-emerald-300 bg-white text-xs font-mono font-bold text-[#0F172A]"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setOrderLines((prev) => {
                          const base = prev.length > 0 ? prev : activeLines;
                          return [
                            ...base,
                            {
                              key: `line-${Date.now()}-${base.length}`,
                              productId: String(data?.products?.[0]?.product_id || ''),
                              quantity: 1,
                              customPrice: '',
                              includeFreeOffer: false,
                              freeProductId: '',
                              freeQuantity: 1,
                            },
                          ];
                        })
                      }
                      className="w-full py-2 rounded-xl border-2 border-dashed border-[#0284c7]/40 hover:border-[#0284c7] bg-[#e8f4ff]/50 hover:bg-[#e8f4ff] text-[#0284c7] font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Add Another Product to Order</span>
                    </button>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#0F172A] mb-1">
                          Dispatch Priority
                        </label>
                        <select
                          value={urgency}
                          onChange={(e) => setUrgency(e.target.value)}
                          className="w-full p-2.5 rounded-xl border border-[#c4dde9] bg-white text-sm text-[#0F172A] font-medium focus:ring-2 focus:ring-[#b7c4cd] focus:outline-none"
                        >
                          <option value="NORMAL">Normal Delivery</option>
                          <option value="HIGH">High Priority</option>
                          <option value="URGENT">Urgent (Stock Out Risk)</option>
                        </select>
                      </div>

                      <div className="bg-[#e8f4ff] p-2.5 rounded-xl border border-[#c4dde9] flex flex-col justify-center">
                        <span className="text-[10px] text-[#475569] uppercase font-bold">
                          Estimated Total ({grandCases} cs{grandFreeCases > 0 ? ` + ${grandFreeCases} free` : ''})
                        </span>
                        <span className="text-lg font-black text-[#0F172A]">
                          ৳{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  </>
                );
              })()}

              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Outlet Remarks / Special Delivery Instructions
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Needs delivery by Thursday morning before rush hour"
                  className="w-full p-2.5 rounded-xl border border-[#c4dde9] bg-white text-xs sm:text-sm text-[#0F172A] focus:ring-2 focus:ring-[#b7c4cd] focus:outline-none placeholder:text-[#475569]/60"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOrderModalOutlet(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#334155] hover:bg-[#e8f4ff] border border-[#c4dde9] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#0F172A] hover:bg-[#1E293B] text-white shadow-2xs border border-[#b7c4cd] transition disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  <span>{actionLoading ? 'Booking Order...' : 'Submit to Supplier'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: LOG REFUND / RETURN */}
      {refundModalOutlet && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#f7fbff] border border-[#c4dde9] rounded-2xl w-full max-w-lg shadow-2xl p-5 sm:p-6 space-y-5 text-[#0F172A] max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs uppercase font-bold text-[#0F172A] tracking-wider px-2 py-0.5 rounded bg-[#d6ecff] border border-[#b7c4cd] inline-block mb-1">
                  Field Refund & Return Inspection
                </span>
                <h3 className="text-xl font-bold text-[#0F172A] mt-0.5">
                  {refundModalOutlet.franchise_name} - {refundModalOutlet.branch_name}
                </h3>
                <p className="text-xs text-[#475569] flex items-center gap-1 mt-1 font-medium">
                  <MapPin className="h-3 w-3 text-[#334155]" /> {refundModalOutlet.address}
                </p>
              </div>
              <button
                onClick={() => setRefundModalOutlet(null)}
                className="text-[#475569] hover:text-[#0F172A] text-lg font-bold p-1 rounded-lg hover:bg-[#d6ecff]/50 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {actionSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl text-xs flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{actionSuccess}</span>
              </div>
            )}

            {actionError && (
              <div className="p-3 bg-red-50 border border-red-300 text-red-800 rounded-xl text-xs flex items-center gap-2 font-medium">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleCreateRefund} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Product Item to Return *
                </label>
                <select
                  required
                  value={selectedProductId}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    const pr = data?.products?.find((p) => String(p.product_id) === e.target.value);
                    if (pr) setCustomPrice(String(pr.outlet_price || pr.base_price || ''));
                  }}
                  className="w-full p-2.5 rounded-xl border border-[#c4dde9] bg-white text-sm text-[#0F172A] font-medium focus:ring-2 focus:ring-[#b7c4cd] focus:outline-none"
                >
                  <option value="">-- Choose beverage product --</option>
                  {(data?.products || []).map((p) => (
                    <option key={p.product_id} value={p.product_id}>
                      {p.brand} {p.flavor_variant} ({p.size_volume ? formatOunces(p.size_volume) : p.packaging})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1">
                    Defective Units *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full p-2.5 rounded-xl border border-[#c4dde9] bg-white text-sm text-[#0F172A] font-bold focus:ring-2 focus:ring-[#b7c4cd] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1">
                    Refund Reason *
                  </label>
                  <select
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-[#c4dde9] bg-white text-sm text-[#0F172A] font-medium focus:ring-2 focus:ring-[#b7c4cd] focus:outline-none"
                  >
                    <option value="DAMAGED_LEAKAGE">Damaged / Seal Leakage</option>
                    <option value="EXPIRED_BATCH">Expired Stock</option>
                    <option value="WRONG_DISPATCH">Wrong Flavor / SKU</option>
                    <option value="CUSTOMER_RETURN">Customer Defect Return</option>
                    <option value="SLOW_ROTATION">Overstocked / Route Recall</option>
                  </select>
                </div>
              </div>

              <div className="bg-[#e8f4ff] p-3 rounded-xl border border-[#c4dde9] flex items-center justify-between">
                <span className="text-xs text-[#0F172A] font-bold">Total Credit Refund:</span>
                <span className="text-base font-black text-rose-700">
                  ৳{calculatedTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  PSR Inspection Remarks
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Inspected 4 bottles with cracked caps upon outlet unboxing"
                  className="w-full p-2.5 rounded-xl border border-[#c4dde9] bg-white text-xs sm:text-sm text-[#0F172A] focus:ring-2 focus:ring-[#b7c4cd] focus:outline-none placeholder:text-[#475569]/60"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRefundModalOutlet(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#334155] hover:bg-[#e8f4ff] border border-[#c4dde9] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#0F172A] hover:bg-[#1E293B] text-white shadow-2xs border border-[#b7c4cd] transition disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{actionLoading ? 'Logging Claim...' : 'Submit Claim to SO'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SHOP VISIT & INVENTORY AUDIT MODAL */}
      {visitModalOutlet && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#f7fbff] rounded-3xl max-w-xl w-full border border-[#c4dde9] shadow-2xl overflow-hidden animate-scale-up my-8 max-h-[90vh] flex flex-col text-[#0F172A]">
            {/* Header */}
            <div className="px-6 py-5 bg-gradient-to-r from-[#d6ecff] via-[#e8f4ff] to-[#f7fbff] border-b border-[#c4dde9] text-[#0F172A] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white border border-[#c4dde9] flex items-center justify-center shrink-0 text-[#0F172A] shadow-2xs">
                  <ClipboardCheck className="w-5 h-5 text-[#0F172A]" />
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-[#0F172A]">
                    Shop Visit & Shelf Stock Audit
                  </h3>
                  <p className="text-xs text-[#475569] font-medium">
                    {visitModalOutlet.franchise_name || ''} {visitModalOutlet.branch_name || visitModalOutlet.outlet_name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVisitModalOutlet(null)}
                className="p-1.5 rounded-xl text-[#475569] hover:text-[#0F172A] hover:bg-white/80 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Outlet details bar */}
              <div className="p-3 rounded-2xl bg-[#e8f4ff] border border-[#c4dde9] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[#334155] font-medium">
                  <MapPin className="w-3.5 h-3.5 text-[#0F172A] shrink-0" />
                  <span className="truncate max-w-xs">{visitModalOutlet.address || 'Sub-route Location'}</span>
                </div>
                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#d6ecff] text-[#0F172A] border border-[#b7c4cd]">
                  Route: {visitModalOutlet.sub_route || data?.sub_route}
                </span>
              </div>

              {/* Shelf Inventory Table */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <h4 className="font-bold text-[#0F172A] flex items-center gap-1.5">
                    <Boxes className="w-4 h-4 text-[#0F172A]" />
                    <span>Current Store Shelf Inventory</span>
                  </h4>
                  <span className="text-[11px] text-[#475569] font-medium">
                    Audit before taking replenishment order
                  </span>
                </div>

                <div className="rounded-xl border border-[#c4dde9] overflow-x-auto bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#e8f4ff] text-[10px] uppercase font-bold text-[#0F172A] border-b border-[#c4dde9]">
                      <tr>
                        <th className="p-2.5">Beverage Product</th>
                        <th className="p-2.5">SKU / Size</th>
                        <th className="p-2.5 text-center">Shelf Stock</th>
                        <th className="p-2.5 text-right">Stock Health</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#c4dde9]/60">
                      {(visitModalOutlet.inventory || data?.products || []).map((prod: any) => {
                        const stock = prod.stock_quantity ?? prod.branch_stock ?? 0;
                        const isTargetSku =
                          (data?.psr?.target_sku_ounces && prod.sku && data.psr.target_sku_ounces.includes(prod.sku)) ||
                          (data?.psr?.targets &&
                            Array.isArray(data.psr.targets) &&
                            data.psr.targets.some(
                              (t: any) =>
                                (t.product_id && String(t.product_id) === String(prod.product_id)) ||
                                (t.brand && prod.brand && t.brand.toLowerCase() === prod.brand.toLowerCase()) ||
                                (t.category && prod.category && t.category.toLowerCase() === prod.category.toLowerCase())
                            ));
                        return (
                          <tr key={prod.product_id} className={`hover:bg-[#d6ecff]/30 transition ${isTargetSku ? 'bg-[#d6ecff]/20' : ''}`}>
                            <td className="p-2.5">
                              <span className="font-bold text-[#0F172A] block">
                                {prod.brand} {prod.flavor_variant}
                              </span>
                              {isTargetSku && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#d6ecff] text-[#0F172A] border border-[#b7c4cd]">
                                  ★ Target Product
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 font-mono text-[11px] text-[#475569] font-medium">
                              {prod.sku} • {prod.size_volume || 'Standard'}
                            </td>
                            <td className="p-2.5 text-center font-mono font-bold text-sm">
                              <span className={stock === 0 ? 'text-rose-600' : stock < 10 ? 'text-amber-700' : 'text-emerald-700'}>
                                {stock}
                              </span>
                            </td>
                            <td className="p-2.5 text-right">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  stock === 0
                                    ? 'bg-rose-100 text-rose-800 border-rose-300'
                                    : stock < 10
                                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                                    : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                }`}
                              >
                                {stock === 0 ? 'Out of Stock' : stock < 10 ? 'Low Stock' : 'In Stock'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Log Visit Form */}
              <div className="space-y-3 pt-3 border-t border-[#c4dde9]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0F172A] mb-1">
                      Visit Nature
                    </label>
                    <select
                      value={visitType}
                      onChange={(e) => setVisitType(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#c4dde9] bg-white text-[#0F172A] font-bold focus:ring-2 focus:ring-[#b7c4cd] focus:outline-none"
                    >
                      <option value="STOCK_AUDIT">Physical Stock Audit</option>
                      <option value="ROUTINE_CHECK">Routine Store Visit</option>
                      <option value="RESTOCK_RECOMMENDATION">Restock Order Consultation</option>
                      <option value="COOLER_MAINTENANCE">Beverage Display / Cooler Check</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0F172A] mb-1">
                      Visit Observation Notes
                    </label>
                    <input
                      type="text"
                      value={visitNotes}
                      onChange={(e) => setVisitNotes(e.target.value)}
                      placeholder="e.g. Shelves running low on 330ml cans, recommended 20 cases"
                      className="w-full px-3 py-2 rounded-xl border border-[#c4dde9] bg-white text-[#0F172A] font-medium focus:ring-2 focus:ring-[#b7c4cd] focus:outline-none placeholder:text-[#475569]/60"
                    />
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-[#c4dde9] flex flex-col sm:flex-row items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleLogVisit(false)}
                  disabled={visitSubmitting}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl border border-[#c4dde9] bg-white text-[#0F172A] font-bold hover:bg-[#e8f4ff] transition cursor-pointer"
                >
                  {visitSubmitting ? 'Recording...' : 'Record Visit Log Only'}
                </button>

                <div className="w-full sm:w-auto flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setVisitModalOutlet(null)}
                    className="px-4 py-2 rounded-xl bg-[#e8f4ff] hover:bg-[#d6ecff] text-[#334155] border border-[#c4dde9] font-bold transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    onClick={() => handleLogVisit(true)}
                    disabled={visitSubmitting}
                    className="flex-1 sm:flex-initial px-5 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold shadow-2xs border border-[#b7c4cd] flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Proceed to Take Order</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
