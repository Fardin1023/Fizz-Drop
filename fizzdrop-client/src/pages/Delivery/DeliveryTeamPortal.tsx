import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import React, { useState, useEffect, useRef } from 'react';
import {
  Truck,
  Users,
  Route,
  CheckCircle2,
  Clock,
  Phone,
  MapPin,
  RefreshCw,
  Boxes,
  Store,
  ArrowLeft,
  Navigation,
  PackageCheck,
  Check,
  AlertTriangle,
  XCircle,
  Zap,
  Send,
  X,
  Square,
  History,
  Calendar,
  ChevronDown,
  ChevronUp,
  CheckCheck,
  PhoneCall,
  Gift,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import type { VehicleDispatch, DeliveryTeam } from '../Admin/SupplierDeliveryManagement';
import { useNotifications } from '../../hooks/useNotifications';
import { NotificationPopup } from '../../components/Notifications/NotificationPopup';
import { cleanOutletDisplayName } from '../../utils/franchiseUtils';
import { formatTotalOunces } from '../../utils/formatOunces';
import { useAuth } from '../../context/AuthContext';
import AdminLogin from '../Admin/AdminLogin';
import { DeliverySidebarNav, type DeliverySection } from './DeliverySidebarNav';

export const DeliveryTeamPortal: React.FC = () => {
  const { isAuthenticated, isDelivery, isSupplier, isSuperadmin, isLoading, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRegNo = searchParams.get('regNo') || '';

  const [regNo, setRegNo] = useState<string>(initialRegNo);
  const [freeClaimsByOrderCode, setFreeClaimsByOrderCode] = useState<Record<string, any>>({});
  const currentRegNoRef = useRef<string>(initialRegNo);

  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [team, setTeam] = useState<DeliveryTeam | null>(null);
  const [allTeams, setAllTeams] = useState<any[]>([]);
  const [trips, setTrips] = useState<VehicleDispatch[]>([]);
  const [activeTrip, setActiveTrip] = useState<VehicleDispatch | null>(null);
  const [isAllInOne, setIsAllInOne] = useState<boolean>(true);
  const [activeSection, setActiveSection] = useState<DeliverySection>('dashboard');
  const [mobileTab, setMobileTab] = useState<'manifest' | 'history' | 'crew' | 'support'>('manifest');
  const [isSupportModalOpen, setIsSupportModalOpen] = useState<boolean>(false);
  const crewSectionRef = useRef<HTMLDivElement | null>(null);
  const manifestSectionRef = useRef<HTMLDivElement | null>(null);
  const historySectionRef = useRef<HTMLDivElement | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Helper to initialize delivered quantities for all outlets across trips
  const initQuantitiesForTrips = (tripsList: VehicleDispatch[]) => {
    const initQty: Record<number, number> = {};
    tripsList.forEach((tr) => {
      if (Array.isArray(tr.items)) {
        tr.items.forEach((it: any) => {
          const st = String(it.stop_status || '');
          const ost = String(it.offer_status || '');
          if (it.outlet_id && !st.toUpperCase().includes('CANCEL') && !st.toUpperCase().includes('DENIED') && !ost.toUpperCase().includes('DENIED')) {
            const assigned = it.assigned_cases || it.demanded_cases || 0;
            initQty[it.outlet_id] = (initQty[it.outlet_id] || 0) + assigned;
          }
        });
      }
    });
    setDeliveredQuantities((prev) => ({ ...prev, ...initQty }));
  };

  // Reallocate / Offer Onboarded Stock state
  const [availableOutlets, setAvailableOutlets] = useState<any[]>([]);
  const [isOfferModalOpen, setIsOfferModalOpen] = useState<boolean>(false);
  const [offerSourceStop, setOfferSourceStop] = useState<any | null>(null);
  const [selectedRecipientOutletId, setSelectedRecipientOutletId] = useState<number | ''>('');
  const [offerCases, setOfferCases] = useState<number>(10);
  const [offerNotes, setOfferNotes] = useState<string>('');
  const [offeringLoading, setOfferingLoading] = useState<boolean>(false);

  // Real-time Delivery Team Notifications (for stop cancellations and alerts)
  const {
    notifications,
    unreadCount,
    popupNotification,
    dismissPopup,
  } = useNotifications('DELIVERY_TEAM', team?.id);

  // Boarding verification confirmation state
  const [isBoardingVerified, setIsBoardingVerified] = useState<boolean>(false);

  // Delivery quantity input per outlet (single-product) and per-product (multi-product verification)
  const [deliveredQuantities, setDeliveredQuantities] = useState<Record<number, number>>({});
  const [productDeliveredQuantities, setProductDeliveredQuantities] = useState<Record<string, number>>({});
  const [deliveryNotes, setDeliveryNotes] = useState<Record<number, string>>({});
  const [cancelModalOutlet, setCancelModalOutlet] = useState<any | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Expanded completed trips in the history section
  const [expandedCompletedTripIds, setExpandedCompletedTripIds] = useState<number[]>([]);

  const toggleCompletedTrip = (tripId: number) => {
    setExpandedCompletedTripIds((prev) =>
      prev.includes(tripId) ? prev.filter((id) => id !== tripId) : [...prev, tripId]
    );
  };

  const fetchPortalData = async (targetRegNo?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const q = targetRegNo !== undefined ? targetRegNo : currentRegNoRef.current;
      const url = q
        ? `http://localhost:8080/api/v1/delivery/team-portal?regNo=${encodeURIComponent(q)}`
        : 'http://localhost:8080/api/v1/delivery/team-portal';

      const [res, claimsRes] = await Promise.all([
        fetch(url),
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
      if (res.ok) {
        const data = await res.json();
        setTeam(data.team || null);
        setAllTeams(Array.isArray(data.all_teams) ? data.all_teams : []);
        const trs = Array.isArray(data.trips) ? data.trips : [];
        setTrips(trs);

        // Find active in-progress trips (keep trips with un-reallocated cancelled/denied onboarded stock visible)
        const activeRuns = trs.filter((t: any) => {
          const isRunStatus =
            t.status === 'DISPATCHED' ||
            t.status === 'BOARDED' ||
            t.status === 'IN_TRANSIT' ||
            t.status === 'DELIVERING';
          if (isRunStatus) return true;
          const hasUnreallocatedStock =
            Array.isArray(t.items) &&
            t.items.some(
              (it: any) =>
                (it.stop_status === 'CANCELLED' || it.stop_status === 'OFFER_DENIED') &&
                !it.reallocated_to_outlet_id
            );
          return hasUnreallocatedStock;
        });
        initQuantitiesForTrips(activeRuns);

        // If multiple active runs, keep combined all-in-one mode
        if (activeRuns.length > 1) {
          setIsAllInOne((prev) => (prev !== false ? true : false));
        }

        const current = activeRuns[0] || null;
        setActiveTrip((prev) => {
          if (!prev) return current;
          return activeRuns.find((t: any) => t.id === prev.id) || current;
        });

        if (data.team?.vehicle_registration_no) {
          const loadedReg = data.team.vehicle_registration_no;
          setRegNo(loadedReg);
          currentRegNoRef.current = loadedReg;
        }
      } else {
        setErrorMsg('Delivery team or vehicle registration not found.');
      }
    } catch {
      setErrorMsg('Failed to connect to delivery dispatch server.');
    } finally {
      setLoading(false);
    }
  };

  // Sync state if URL search param changes
  useEffect(() => {
    const urlReg = searchParams.get('regNo') || '';
    if (urlReg && urlReg !== currentRegNoRef.current) {
      setRegNo(urlReg);
      currentRegNoRef.current = urlReg;
      fetchPortalData(urlReg);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchPortalData(currentRegNoRef.current);
    // Auto-poll trip status updates every 6 seconds using active ref
    const interval = setInterval(() => {
      fetchPortalData(currentRegNoRef.current);
    }, 6000);

    // Real-time broadcast channel for instant cancellation alerts
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('fizzdrop_realtime_events');
      channel.onmessage = (event) => {
        if (event.data?.type === 'DELIVERY_ORDER_CANCELLED' || event.data?.type === 'DELIVERY_STOCK_OFFERED' || event.data?.type === 'STOCK_OFFER_RESPONDED') {
          fetchPortalData(currentRegNoRef.current);
        }
      };
    } catch {}

    return () => {
      clearInterval(interval);
      if (channel) channel.close();
    };
  }, []);

  // Fetch available outlets for stock re-offering
  useEffect(() => {
    fetch('http://localhost:8080/api/outlets')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setAvailableOutlets(data);
      })
      .catch(() => {});
  }, []);

  const getNearbyCandidateOutlets = (stop: any) => {
    if (!stop) return [];
    const sourceOutlet = availableOutlets.find((o) => o.outlet_id === stop?.outlet_id);
    const sourceDistrict = (sourceOutlet?.district_name || sourceOutlet?.city || '').trim().toLowerCase();
    const sourceArea = (sourceOutlet?.area || '').trim().toLowerCase();
    const sourceSubRoute = (stop?.sub_route || sourceOutlet?.sub_route || '').trim().toLowerCase();

    const districtMatches = availableOutlets.filter((o) => {
      if (o.outlet_id === stop?.outlet_id) return false;
      const oDistrict = (o.district_name || o.city || '').trim().toLowerCase();
      if (sourceDistrict && oDistrict && oDistrict !== sourceDistrict) return false;
      return true;
    });

    const areaMatches = districtMatches.filter((o) => {
      const oArea = (o.area || '').trim().toLowerCase();
      const oSubRoute = (o.sub_route || '').trim().toLowerCase();
      const oAddress = (o.location_address || '').trim().toLowerCase();

      if (sourceArea) {
        if (oArea && (oArea === sourceArea || oArea.includes(sourceArea) || sourceArea.includes(oArea))) return true;
        if (oSubRoute && (oSubRoute.includes(sourceArea) || sourceArea.includes(oSubRoute))) return true;
        if (oAddress && oAddress.includes(sourceArea)) return true;
        return false;
      }

      if (sourceSubRoute) {
        if (oSubRoute && (oSubRoute === sourceSubRoute || oSubRoute.includes(sourceSubRoute) || sourceSubRoute.includes(oSubRoute))) return true;
        if (oAddress && oAddress.includes(sourceSubRoute)) return true;
        return false;
      }

      return true;
    });

    // Prefer same-area stores; fall back to same-district stores if none match strictly by area name
    return areaMatches.length > 0 ? areaMatches : districtMatches;
  };

  const handleOpenOfferModal = (stop: any) => {
    setOfferSourceStop(stop);
    const defaultQty = stop?.total_assigned_cases || stop?.items?.[0]?.assigned_cases || 10;
    setOfferCases(defaultQty);

    const candidates = getNearbyCandidateOutlets(stop);
    if (candidates.length > 0) {
      setSelectedRecipientOutletId(candidates[0].outlet_id);
    } else {
      setSelectedRecipientOutletId('');
    }
    setOfferNotes(`⚡ Driver ${team?.driver_name || ''} offering onboarded stock directly to your store`);
    setIsOfferModalOpen(true);
  };

  const handleSubmitOfferStock = async () => {
    let targetTripId = offerSourceStop?.dispatch_id;
    if (!targetTripId || targetTripId <= 0) {
      const matchTrip = availableTrips.find((t: any) =>
        Array.isArray(t.items) && t.items.some((it: any) => it.outlet_id === offerSourceStop?.outlet_id)
      );
      targetTripId = matchTrip ? matchTrip.id : (activeTrip?.id || availableTrips[0]?.id);
    }

    if (!targetTripId || targetTripId <= 0 || !selectedRecipientOutletId) {
      alert('Please select a recipient outlet.');
      return;
    }
    if (offerCases <= 0) {
      alert('Please specify a positive quantity of cases to offer.');
      return;
    }

    setOfferingLoading(true);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/delivery/dispatches/${targetTripId}/offer-stock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source_outlet_id: offerSourceStop?.outlet_id,
          target_outlet_id: Number(selectedRecipientOutletId),
          cases: offerCases,
          driver_notes: offerNotes,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMsg(data.message || `Successfully offered ${offerCases} cases to outlet! Route updated.`);
        setIsOfferModalOpen(false);
        try {
          const channel = new BroadcastChannel('fizzdrop_realtime_events');
          channel.postMessage({
            type: 'DELIVERY_STOCK_OFFERED',
            dispatchId: targetTripId,
            targetOutletId: selectedRecipientOutletId,
          });
          channel.close();
        } catch {}
        fetchPortalData();
      } else {
        alert(data.message || 'Failed to offer stock.');
      }
    } catch {
      alert('Network error offering stock to outlet.');
    } finally {
      setOfferingLoading(false);
    }
  };

  const handleSelectTeam = (newRegNo: string) => {
    setRegNo(newRegNo);
    currentRegNoRef.current = newRegNo;
    setSearchParams({ regNo: newRegNo });
    setIsBoardingVerified(false);
    fetchPortalData(newRegNo);
  };

  // Step 1: Confirm Stocks Boarded on Truck (supports single trip or combined all-in-one run)
  const handleConfirmStocksBoarded = async (tripId: number) => {
    if (!isBoardingVerified) {
      alert('Please check the verification box confirming stocks have been physically loaded onto the truck.');
      return;
    }
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const tripsToBoard = effectiveTrip?.is_combined
        ? effectiveTrip.source_trips.filter((t: any) => t.status === 'DISPATCHED')
        : [{ id: tripId }];

      const promises = tripsToBoard.map((t: any) =>
        fetch(`http://localhost:8080/api/v1/delivery/dispatches/${t.id}/board`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
        })
      );
      const responses = await Promise.all(promises);
      if (responses.every((r) => r.ok)) {
        setSuccessMsg(
          effectiveTrip?.is_combined
            ? 'Stocks boarded on truck verified for all assigned outlets! Ready to start ride.'
            : 'Stocks boarded on truck verified! Ready to start ride.'
        );
        fetchPortalData();
      } else {
        setErrorMsg('Some dispatches failed to verify stocks boarding.');
      }
    } catch {
      setErrorMsg('Network error confirming stocks boarding.');
    } finally {
      setActionLoading(false);
    }
  };

  // Step 2: Rider Starts the Ride (supports all dispatches in combined run)
  const handleStartRide = async (tripId: number) => {
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const tripsToStart = effectiveTrip?.is_combined
        ? effectiveTrip.source_trips.filter((t: any) => t.status === 'BOARDED')
        : [{ id: tripId }];

      await Promise.all(
        tripsToStart.map((t: any) =>
          fetch(`http://localhost:8080/api/v1/delivery/dispatches/${t.id}/start-ride`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
          })
        )
      );
      setSuccessMsg('Ride started! Vehicle is now in transit to all assigned outlets.');
      try {
        const ch = new BroadcastChannel('fizzdrop_realtime_events');
        ch.postMessage({ type: 'FLEET_RIDE_STARTED', tripId });
        ch.close();
      } catch {}
      fetchPortalData();
    } catch {
      setErrorMsg('Network error starting ride.');
    } finally {
      setActionLoading(false);
    }
  };

  // Step 2B: Rider Stops the Ride when Reaching Destination Outlet
  const handleStopRide = async (tripId: number) => {
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const tripsToStop = effectiveTrip?.is_combined
        ? effectiveTrip.source_trips.filter((t: any) => t.status === 'IN_TRANSIT')
        : [{ id: tripId }];

      await Promise.all(
        tripsToStop.map((t: any) =>
          fetch(`http://localhost:8080/api/v1/delivery/dispatches/${t.id}/stop-ride`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
          })
        )
      );
      setSuccessMsg('Ride stopped! Reached outlet destination. Confirm delivery below.');
      try {
        const ch = new BroadcastChannel('fizzdrop_realtime_events');
        ch.postMessage({ type: 'FLEET_STOP_DELIVERED', tripId });
        ch.close();
      } catch {}
      fetchPortalData();
    } catch {
      setErrorMsg('Network error stopping delivery ride.');
    } finally {
      setActionLoading(false);
    }
  };

  // Resume ride if moving to next outlet stop on route
  const handleResumeRide = async (tripId: number) => {
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const tripsToResume = effectiveTrip?.is_combined
        ? effectiveTrip.source_trips.filter((t: any) => t.status === 'DELIVERING')
        : [{ id: tripId }];

      await Promise.all(
        tripsToResume.map((t: any) =>
          fetch(`http://localhost:8080/api/v1/delivery/dispatches/${t.id}/resume-ride`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
          })
        )
      );
      setSuccessMsg('Ride resumed! En route to next outlet stops.');
      fetchPortalData();
    } catch {
      setErrorMsg('Network error resuming delivery ride.');
    } finally {
      setActionLoading(false);
    }
  };

  // Step 3a: Driver Confirms Individual Product Stock One by One (for multi-product outlet deliveries)
  const handleConfirmProductDelivery = async (
    tripId: number,
    outletId: number,
    item: any,
    itemKey: string,
    specificDispatchId?: number
  ) => {
    const targetDispatchId = specificDispatchId || tripId;
    const defaultQty = item.assigned_cases || item.demanded_cases || 0;
    const qty = productDeliveredQuantities[itemKey] ?? defaultQty;
    if (qty === undefined || qty <= 0) {
      alert('Please specify the quantity of cases supplied for this product.');
      return;
    }
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/delivery/dispatches/${targetDispatchId}/confirm-outlet-delivery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outlet_id: outletId,
          product_id: item.product_id,
          requisition_id: item.requisition_id,
          quantity_delivered: qty,
          notes: deliveryNotes[outletId] || '',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMsg(data.message || `Confirmed ${qty} cases of ${item.product_name}!`);
        try {
          const ch = new BroadcastChannel('fizzdrop_realtime_events');
          ch.postMessage({ type: 'FLEET_STOP_DELIVERED', tripId: targetDispatchId, outlet_id: outletId });
          ch.postMessage({ type: 'SUPPLIER_WALLET_UPDATED' });
          ch.close();
        } catch {}
        fetchPortalData();
      } else {
        setErrorMsg(data.message || 'Failed to confirm product delivery.');
      }
    } catch {
      setErrorMsg('Network error confirming product delivery.');
    } finally {
      setActionLoading(false);
    }
  };

  // Step 3: Driver Confirms Delivery & Ticks Outlet
  const handleConfirmOutletDelivery = async (tripId: number, outletId: number, specificDispatchId?: number) => {
    const targetDispatchId = specificDispatchId || tripId;
    const qty = deliveredQuantities[outletId];
    if (qty === undefined || qty <= 0) {
      alert('Please specify the quantity of cases supplied to this outlet.');
      return;
    }
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/delivery/dispatches/${targetDispatchId}/confirm-outlet-delivery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outlet_id: outletId,
          quantity_delivered: qty,
          notes: deliveryNotes[outletId] || '',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMsg(data.message || 'Outlet delivery confirmed! Supplier has been notified in real time.');
        try {
          const ch = new BroadcastChannel('fizzdrop_realtime_events');
          ch.postMessage({ type: 'FLEET_STOP_DELIVERED', tripId: targetDispatchId, outlet_id: outletId });
          ch.postMessage({ type: 'SUPPLIER_WALLET_UPDATED' });
          ch.close();
        } catch {}
        fetchPortalData();
      } else {
        setErrorMsg(data.message || 'Failed to confirm outlet delivery.');
      }
    } catch {
      setErrorMsg('Network error confirming outlet delivery.');
    } finally {
      setActionLoading(false);
    }
  };

  // Step 3b: Delivery Team Cancels a Particular Outlet Order (Auto-refunds to Supplier Stock & Budget)
  const handleCancelOutletOrder = async () => {
    if (!cancelModalOutlet || !effectiveTrip) return;
    const targetDispatchId = cancelModalOutlet.dispatch_id || effectiveTrip.id;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('http://localhost:8080/api/v1/delivery/cancel-outlet-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outlet_id: cancelModalOutlet.outlet_id,
          dispatch_id: targetDispatchId,
          reason: cancelReason.trim() || 'Cancelled by Delivery Team',
          cancelled_by: 'DELIVERY_TEAM',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMsg(
          data.message ||
            `Order for ${cleanOutletDisplayName(cancelModalOutlet)} cancelled and refunded to supplier stock!`
        );
        setCancelModalOutlet(null);
        setCancelReason('');
        try {
          const ch = new BroadcastChannel('fizzdrop_realtime_events');
          ch.postMessage({
            type: 'DELIVERY_ORDER_CANCELLED',
            tripId: targetDispatchId,
            outlet_id: cancelModalOutlet.outlet_id,
          });
          ch.postMessage({ type: 'SUPPLIER_WALLET_UPDATED' });
          ch.close();
        } catch {}
        fetchPortalData();
      } else {
        setErrorMsg(data.message || 'Failed to cancel outlet order.');
      }
    } catch {
      setErrorMsg('Network error cancelling outlet order.');
    } finally {
      setActionLoading(false);
    }
  };

  // Step 4: Complete Entire Trip
  const handleCompleteTrip = async (tripId: number) => {
    setActionLoading(true);
    try {
      const tripsToComplete = effectiveTrip?.is_combined
        ? effectiveTrip.source_trips.filter((t: any) => t.status !== 'COMPLETED')
        : [{ id: tripId }];

      await Promise.all(
        tripsToComplete.map((t: any) =>
          fetch(`http://localhost:8080/api/v1/delivery/dispatches/${t.id}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'DELIVERED' }),
          })
        )
      );
      setSuccessMsg('All deliveries completed! Vehicle freed back to available.');
      fetchPortalData();
    } catch {
      setErrorMsg('Network error completing trip.');
    } finally {
      setActionLoading(false);
    }
  };

  // Active/non-completed trips that have orders to be delivered
  const activeTrips = trips.filter((t) =>
    t.status === 'DISPATCHED' || t.status === 'BOARDED' || t.status === 'IN_TRANSIT' || t.status === 'DELIVERING'
  );
  // Completed trips archive
  const completedTrips = trips.filter((t) =>
    t.status === 'DELIVERED' || t.status === 'COMPLETED'
  );
  const availableTrips = activeTrips;

  // Effective trip: either combined across all active dispatches into one list/section, or single selected dispatch
  const effectiveTrip: any = (isAllInOne && availableTrips.length > 1)
    ? {
        id: -999,
        dispatch_code: `ALL COMBINED (${availableTrips.length} OUTLETS / RUNS)`,
        status: (() => {
          if (availableTrips.some((t) => t.status === 'DELIVERING')) return 'DELIVERING';
          if (availableTrips.some((t) => t.status === 'IN_TRANSIT')) return 'IN_TRANSIT';
          if (availableTrips.some((t) => t.status === 'BOARDED')) return 'BOARDED';
          return 'DISPATCHED';
        })(),
        sub_route: Array.from(new Set(availableTrips.map((t) => t.sub_route).filter(Boolean))).join(', ') || 'Combined Sub-Routes',
        total_cases: availableTrips.reduce((acc, t) => acc + (t.total_cases || 0), 0),
        items: availableTrips.flatMap((tr) =>
          Array.isArray(tr.items)
            ? tr.items.map((it: any) => ({
                ...it,
                dispatch_id: tr.id,
                dispatch_code: tr.dispatch_code,
                dispatch_status: tr.status,
              }))
            : []
        ),
        is_combined: true,
        source_trips: availableTrips,
      }
    : (activeTrips.find((t) => activeTrip && t.id === activeTrip.id) || (activeTrips.length > 0 ? activeTrips[0] : null));

  // Calculate cargo breakdown on truck across effective run
  const cargoBreakdown: Record<string, { brand: string; cases: number }> = {};
  const freeCargoBreakdown: Record<string, { brand: string; cases: number }> = {};
  let totalFreeCases = 0;
  if (effectiveTrip && Array.isArray(effectiveTrip.items)) {
    effectiveTrip.items.forEach((it: any) => {
      const name = it.product_name || 'Beverage Product';
      const cases = it.assigned_cases || it.demanded_cases || 0;
      if (!cargoBreakdown[name]) {
        cargoBreakdown[name] = { brand: name, cases: 0 };
      }
      cargoBreakdown[name].cases += cases;

      const reqCode = String(it.requisition_code || '').trim();
      const claim = reqCode ? freeClaimsByOrderCode[reqCode] : null;
      const freeQty = Number(it.free_quantity || claim?.free_quantity || 0);
      const freeName = it.free_product_name || claim?.free_product_name || '';
      if (freeQty > 0 && freeName) {
        if (!freeCargoBreakdown[freeName]) {
          freeCargoBreakdown[freeName] = { brand: freeName, cases: 0 };
        }
        freeCargoBreakdown[freeName].cases += freeQty;
        totalFreeCases += freeQty;
      }
    });
  }

  // Group items by outlet into a single unified list
  const outletGroups: Record<number, {
    outlet_id: number;
    dispatch_id: number;
    dispatch_code?: string;
    outlet_name: string;
    branch_name?: string;
    location_address?: string;
    contact_phone?: string;
    total_assigned_cases: number;
    stop_status: string;
    driver_delivered_at?: string;
    driver_delivered_cases?: number;
    items: any[];
  }> = {};

  if (effectiveTrip && Array.isArray(effectiveTrip.items)) {
    effectiveTrip.items.forEach((it: any) => {
      const oid = it.outlet_id;
      if (!outletGroups[oid]) {
        outletGroups[oid] = {
          outlet_id: oid,
          dispatch_id: it.dispatch_id || effectiveTrip.id,
          dispatch_code: it.dispatch_code || effectiveTrip.dispatch_code,
          outlet_name: it.outlet_name,
          branch_name: it.branch_name,
          location_address: it.location_address,
          contact_phone: it.contact_phone,
          total_assigned_cases: 0,
          stop_status: it.stop_status || 'PENDING',
          driver_delivered_at: it.driver_delivered_at,
          driver_delivered_cases: it.driver_delivered_cases,
          items: [],
        };
      }
      outletGroups[oid].total_assigned_cases += (it.assigned_cases || it.demanded_cases || 0);
      outletGroups[oid].items.push(it);
      if (it.stop_status) {
        outletGroups[oid].stop_status = it.stop_status;
      }
      if (it.driver_delivered_at) {
        outletGroups[oid].driver_delivered_at = it.driver_delivered_at;
      }
      if (it.driver_delivered_cases) {
        outletGroups[oid].driver_delivered_cases = it.driver_delivered_cases;
      }
    });
  }

  const outletsList = Object.values(outletGroups);
  const allOutletsDelivered = outletsList.length > 0 && outletsList.every(
    (o) =>
      o.stop_status === 'DELIVERED_BY_DRIVER' ||
      o.stop_status === 'CONFIRMED_BY_OUTLET' ||
      o.stop_status === 'CANCELLED' ||
      o.stop_status === 'REALLOCATED'
  );

  // Scoped candidate outlets within the same area & district (with district fallback) for stock re-offering
  const sourceOutletForOffer = availableOutlets.find((o) => o.outlet_id === offerSourceStop?.outlet_id);
  const nearbyCandidateOutlets = getNearbyCandidateOutlets(offerSourceStop);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#d8edf1] flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-teal-600/30 border-t-teal-700 rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated || (!isDelivery && !isSupplier && !isSuperadmin)) {
    return <AdminLogin requiredRole="delivery" />;
  }

  return (
    <div className="min-h-screen bg-[#d8edf1] text-[#0F172A] font-sans flex flex-col delivery-theme">
      {/* Top Mobile-Friendly Navigation */}
      <header className="sticky top-0 z-40 bg-[#8DBCC7] border-b border-[#73a7b3] px-4 py-3 shadow-xs">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#0F172A] flex items-center justify-center shadow-xs text-[#EBFFD8]">
              <Truck className="w-5 h-5" />
            </div>

            <div>
              <h1 className="font-oswald text-base font-bold uppercase tracking-wider text-[#0F172A]">
                Delivery Team Fleet Portal
              </h1>
              <p className="text-[10px] text-[#164E63] font-mono font-bold">
                Vehicle Cargo Manifest & Stop Deliveries
              </p>
            </div>
          </div>

          {/* Quick Team / Vehicle Registration Selector */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            <div className="relative flex items-center flex-1 sm:flex-none w-full sm:w-auto">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 absolute left-3 pointer-events-none" />
              <select
                value={regNo || team?.vehicle_registration_no || ''}
                onChange={(e) => handleSelectTeam(e.target.value)}
                className="w-full sm:w-auto sm:max-w-xs pl-7 pr-8 py-2 sm:py-1.5 rounded-xl bg-white border border-[#73a7b3] text-xs text-[#0F172A] font-mono font-bold focus:ring-2 focus:ring-[#0F172A] cursor-pointer truncate"
              >
                {allTeams.map((t) => (
                  <option key={t.id} value={t.vehicle_registration_no}>
                    {t.vehicle_registration_no} ({t.team_name}){t.supplier_name ? ` • ${t.supplier_name}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <LoadingIndicator loading={Boolean(loading)} iconClassName="w-4 h-4 shrink-0" />
          </div>
        </div>
      </header>

      {/* Main Layout with Responsive Sidenavbar + Content */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 md:pb-8 w-full flex-1 flex flex-col md:flex-row gap-4 sm:gap-6">
        <DeliverySidebarNav
          activeSection={activeSection}
          onSectionChange={(sec) => {
            setActiveSection(sec);
            setMobileTab(sec === 'dashboard' ? 'manifest' : sec === 'previous-orders' ? 'history' : 'crew');
          }}
          teamName={team?.team_name}
          driverName={team?.driver_name}
          vehicleRegNo={team?.vehicle_registration_no || regNo}
          counts={{
            currentOrders: activeTrips.length,
            previousOrders: completedTrips.length,
          }}
          onLogout={logout}
        />

      <main className="flex-1 min-w-0 w-full space-y-4 sm:space-y-5">
        {/* Alerts */}
        {successMsg && (
          <div className="p-3.5 rounded-2xl bg-[#EBFFD8] border border-[#8DBCC7] text-[#14532D] text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg(null)} className="text-[#14532D] hover:text-[#0F172A] font-bold cursor-pointer">×</button>
          </div>
        )}
        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg(null)} className="text-rose-800 hover:text-rose-950 font-bold cursor-pointer">×</button>
          </div>
        )}

        {/* Vehicle & Team Profile Card (Section 3: Vehicle & Crew) */}
        {activeSection === 'crew' && team && (
          <div
            ref={crewSectionRef}
            className="p-4 sm:p-5 rounded-3xl bg-white border border-[#A4CCD9] shadow-xs space-y-3 relative overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="hidden sm:block text-[10px] font-mono font-bold uppercase tracking-wider text-[#164E63] mb-0.5">
                  ASSIGNED VEHICLE & LOGISTICS CREW
                </span>
                <h2 className="font-oswald text-lg sm:text-xl font-black text-[#0F172A] tracking-wide flex items-center gap-2 flex-wrap">
                  <span>{team.team_name}</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase font-mono ${
                    team.status === 'AVAILABLE'
                      ? 'bg-[#EBFFD8] text-[#14532D] border border-[#8DBCC7]'
                      : 'bg-[#C4E1E6] text-[#0F172A] border border-[#8DBCC7] animate-pulse'
                  }`}>
                    {team.status}
                  </span>
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-xs sm:text-sm font-black px-2.5 sm:px-3 py-1 rounded-xl bg-[#EBFFD8] text-[#0F172A] border border-[#8DBCC7]">
                  {team.vehicle_registration_no}
                </span>
              </div>
            </div>

            {/* Mobile Crew & Call Driver Layout */}
            <div className="sm:hidden pt-2.5 border-t border-[#C4E1E6] flex items-start justify-between gap-3 text-xs">
              <div className="space-y-1 min-w-0">
                <p className="text-[#334155]">
                  Lead Driver: <strong className="text-[#0F172A]">{team.driver_name}</strong>{' '}
                  <span className="font-semibold text-[#0F172A]">({team.driver_phone})</span>
                </p>
                <p className="text-[#334155] truncate">
                  Helper: <strong className="text-[#0F172A]">{team.team_members || 'Driver & Loader crew'}</strong>
                </p>
                <p className="text-[#334155]">
                  Vehicle: <strong className="text-[#0F172A]">{team.vehicle_type} • {team.max_capacity_cases} Cases Capacity</strong>
                </p>
              </div>
              {team.driver_phone && (
                <a
                  href={`tel:${team.driver_phone}`}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs shrink-0 active:scale-95 transition-all"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call Driver</span>
                </a>
              )}
            </div>

            {/* Desktop 3-Column Crew Grid */}
            <div className="hidden sm:grid sm:grid-cols-3 gap-2.5 pt-2 border-t border-[#C4E1E6] text-xs">
              <div className="p-2.5 rounded-2xl bg-[#d8edf1]/50 border border-[#A4CCD9]">
                <span className="text-[10px] uppercase font-bold text-[#164E63] block">Lead Driver</span>
                <span className="font-bold text-[#0F172A] flex items-center gap-1.5 mt-0.5">
                  <Phone className="w-3.5 h-3.5 text-[#164E63]" />
                  {team.driver_name} ({team.driver_phone})
                </span>
              </div>

              <div className="p-2.5 rounded-2xl bg-[#d8edf1]/50 border border-[#A4CCD9]">
                <span className="text-[10px] uppercase font-bold text-[#164E63] block">Vehicle Specification</span>
                <span className="font-bold text-[#0F172A] mt-0.5 block">
                  {team.vehicle_type} (Capacity: {team.max_capacity_cases} Cases)
                </span>
              </div>

              <div className="p-2.5 rounded-2xl bg-[#d8edf1]/50 border border-[#A4CCD9]">
                <span className="text-[10px] uppercase font-bold text-[#164E63] block">Crew Members</span>
                <span className="text-[#334155] font-semibold text-[11px] mt-0.5 block truncate" title={team.team_members}>
                  {team.team_members || 'Driver & Loader crew'}
                </span>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'dashboard' && (
        <div ref={manifestSectionRef} className="space-y-4">

        {/* Multi-Trip / Manifest Selector when team has multiple active runs */}
        {activeTrips.length > 1 && (
          <div className="p-3.5 rounded-2xl bg-white border border-[#A4CCD9] shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <Route className="w-4 h-4 text-[#164E63]" />
                <span>Active Delivery Manifests ({activeTrips.length} Active Trips):</span>
              </span>
              <span className="text-[11px] text-[#334155]">Select all in one section or view individual trip:</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* ALL IN ONE SECTION SELECTOR BUTTON */}
              <button
                type="button"
                onClick={() => {
                  setIsAllInOne(true);
                  initQuantitiesForTrips(availableTrips);
                }}
                className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold transition-all cursor-pointer border flex items-center gap-1.5 ${
                  isAllInOne
                    ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-xs'
                    : 'bg-[#EBFFD8] text-[#14532D] hover:bg-[#C4E1E6] border-[#8DBCC7]'
                }`}
              >
                <span>📦</span>
                <span>All Outlets in One Section ({availableTrips.length} Active Runs)</span>
              </button>

              {activeTrips.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    setIsAllInOne(false);
                    setActiveTrip(tr);
                    if (Array.isArray(tr.items)) {
                      const initQty: Record<number, number> = {};
                      tr.items.forEach((it: any) => {
                        if (it.outlet_id) {
                          const assigned = it.assigned_cases || it.demanded_cases || 0;
                          initQty[it.outlet_id] = (initQty[it.outlet_id] || 0) + assigned;
                        }
                      });
                      setDeliveredQuantities((prev) => ({ ...initQty, ...prev }));
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition-all cursor-pointer border ${
                    !isAllInOne && activeTrip?.id === tr.id
                      ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-xs'
                      : 'bg-[#EBFFD8] text-[#14532D] hover:bg-[#C4E1E6] border-[#8DBCC7]'
                  }`}
                >
                  {tr.dispatch_code} [{tr.status}]
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Current Active Trip Card (Single Trip or Combined All-In-One Manifest) */}
        {effectiveTrip ? (
          <div className="p-5 rounded-3xl bg-white border border-[#A4CCD9] shadow-xs space-y-5 text-[#0F172A]">
            {/* Header: Code, Route, Status */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#C4E1E6]">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#C4E1E6] text-[#0F172A] border border-[#8DBCC7] uppercase tracking-wider">
                    {effectiveTrip.is_combined ? 'ALL-IN-ONE DELIVERY RUN' : 'CURRENT DELIVERY RUN'}
                  </span>
                  <span className="font-mono text-xs text-[#164E63] font-bold">
                    {effectiveTrip.is_combined
                      ? `${availableTrips.length} Active Runs Combined`
                      : effectiveTrip.dispatch_code}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase font-mono ${
                    effectiveTrip.status === 'BOARDED'
                      ? 'bg-[#A4CCD9] text-[#0F172A] border border-[#8DBCC7]'
                      : effectiveTrip.status === 'IN_TRANSIT'
                      ? 'bg-[#C4E1E6] text-[#0F172A] border border-[#8DBCC7]'
                      : effectiveTrip.status === 'DELIVERING'
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : effectiveTrip.status === 'DELIVERED' || effectiveTrip.status === 'COMPLETED'
                      ? 'bg-[#EBFFD8] text-[#14532D] border border-[#8DBCC7]'
                      : 'bg-[#C4E1E6] text-[#0F172A] border border-[#8DBCC7]'
                  }`}>
                    {effectiveTrip.status}
                  </span>
                </div>
                <h3 className="font-oswald text-xl font-bold text-[#0F172A] mt-1 flex items-center gap-2">
                  <Route className="w-5 h-5 text-[#164E63]" />
                  <span>Sub-Route: {effectiveTrip.sub_route}</span>
                </h3>
                <p className="text-xs text-[#334155] mt-0.5 font-medium">
                  Total Payload: <strong className="text-[#0F172A] font-mono">{effectiveTrip.total_cases} Cases</strong> allocated to <strong className="text-[#0F172A]">{outletsList.length} Outlets</strong>
                </p>
              </div>

              {/* Complete Trip Action Button */}
              {allOutletsDelivered && effectiveTrip.status !== 'COMPLETED' && (
                <button
                  onClick={() => handleCompleteTrip(effectiveTrip.id)}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-2xl bg-[#EBFFD8] hover:bg-[#dbf8be] text-[#0F172A] border border-[#8DBCC7] font-bold text-xs transition-all cursor-pointer shadow-xs flex items-center gap-2"
                >
                  <PackageCheck className="w-4 h-4 text-[#164E63]" />
                  <span>Finish Route & Return Vehicle</span>
                </button>
              )}
            </div>

            {/* ======================================================== */}
            {/* CARGO MANIFEST: STOCKS BOARDED ON TRUCK                  */}
            {/* ======================================================== */}
            <div className="p-4 rounded-2xl bg-[#d8edf1]/40 border border-[#A4CCD9] space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-oswald text-xs font-bold uppercase tracking-wider text-[#0F172A] flex items-center gap-1.5">
                  <Boxes className="w-4 h-4 text-[#164E63]" />
                  <span>Stocks Loaded / Assigned on Truck</span>
                </span>
                <span className="text-xs font-mono font-bold text-[#164E63] bg-[#EBFFD8] px-2.5 py-1 rounded-lg border border-[#8DBCC7]">
                  {effectiveTrip.total_cases} Total Cases{totalFreeCases > 0 ? ` (+${totalFreeCases} Free Bottles)` : ''}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.values(cargoBreakdown).map((cargo, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-white border border-[#A4CCD9] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A] truncate pr-2">{cargo.brand}</span>
                    <span className="font-mono text-xs font-black px-2 py-0.5 rounded-md bg-[#C4E1E6] text-[#0F172A] border border-[#8DBCC7] shrink-0">
                      {cargo.cases} cases
                    </span>
                  </div>
                ))}
                {Object.values(freeCargoBreakdown).map((freeCargo, idx) => (
                  <div key={`free-${idx}`} className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-950 truncate pr-2 flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span className="truncate">{freeCargo.brand}</span>
                    </span>
                    <span className="font-mono text-xs font-black px-2 py-0.5 rounded-md bg-amber-200 text-amber-950 border border-amber-400 shrink-0">
                      +{freeCargo.cases} FREE BTL
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* ======================================================== */}
            {/* STEP 1: DRIVER CONFIRMS STOCKS BOARDED ON TRUCK         */}
            {/* ======================================================== */}
            {effectiveTrip.status === 'DISPATCHED' && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#C4E1E6] via-[#d8edf1] to-[#EBFFD8] border-2 border-[#8DBCC7] space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#0F172A] text-[#EBFFD8] flex items-center justify-center font-bold text-xs">
                    1
                  </div>
                  <div>
                    <h4 className="font-oswald text-sm font-bold text-[#0F172A] uppercase tracking-wider">
                      Step 1: Confirm Order & Verify Stocks Boarded
                    </h4>
                    <p className="text-[11px] text-[#334155] font-medium">
                      Verify physical inventory loaded onto vehicle {team?.vehicle_registration_no} matches the cargo manifest for destination outlets.
                    </p>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-[#A4CCD9] text-xs text-[#0F172A] font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isBoardingVerified}
                    onChange={(e) => setIsBoardingVerified(e.target.checked)}
                    className="w-4 h-4 rounded text-[#164E63] focus:ring-[#8DBCC7] bg-white border-[#8DBCC7] cursor-pointer"
                  />
                  <span>
                    I confirm this delivery order and that all <strong className="text-[#0F172A] font-bold">{effectiveTrip.total_cases} beverage cases{totalFreeCases > 0 ? ` + ${totalFreeCases} free bottles` : ''}</strong> have been inspected and boarded on vehicle.
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => handleConfirmStocksBoarded(effectiveTrip.id)}
                  disabled={actionLoading || !isBoardingVerified}
                  className={`w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                    isBoardingVerified
                      ? 'bg-[#0F172A] hover:bg-[#164E63] text-white cursor-pointer shadow-xs border border-[#8DBCC7]'
                      : 'bg-[#C4E1E6] text-[#64748B] cursor-not-allowed border border-[#A4CCD9]'
                  }`}
                >
                  <PackageCheck className="w-4 h-4" />
                  <span>Confirm Order & Stocks Boarded on Vehicle</span>
                </button>
              </div>
            )}

            {/* ======================================================== */}
            {/* STEP 2: RIDER STARTS THE DELIVERY RIDE                   */}
            {/* ======================================================== */}
            {effectiveTrip.status === 'BOARDED' && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#C4E1E6] via-[#d8edf1] to-[#EBFFD8] border-2 border-[#8DBCC7] space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#0F172A] text-[#EBFFD8] flex items-center justify-center font-bold text-xs">
                    2
                  </div>
                  <div>
                    <h4 className="font-oswald text-sm font-bold text-[#0F172A] uppercase tracking-wider">
                      Step 2: Go for Delivery (Start Ride)
                    </h4>
                    <p className="text-[11px] text-[#334155] font-medium">
                      Order confirmed and stocks boarded! Click below to begin delivery to assigned outlets. Real-time GPS and status tracking active.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleStartRide(effectiveTrip.id)}
                  disabled={actionLoading}
                  className="w-full py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#164E63] text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs border border-[#8DBCC7]"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Go for Delivery / Start Ride 🚚</span>
                </button>
              </div>
            )}

            {/* Step 2 in progress: En route -> Stop Ride button */}
            {effectiveTrip.status === 'IN_TRANSIT' && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100/70 border-2 border-amber-300 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-amber-600 text-white flex items-center justify-center font-bold text-xs">
                      2
                    </div>
                    <div>
                      <h4 className="font-oswald text-sm font-bold text-amber-950 uppercase tracking-wider flex items-center gap-2">
                        <span>Step 2: Ride in Progress (Vehicle En Route)</span>
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping inline-block" />
                      </h4>
                      <p className="text-[11px] text-amber-800 font-medium">
                        Vehicle is en route to assigned destination. When you arrive at the outlet, press <strong>Stop Ride</strong> below to enable delivery confirmation.
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleStopRide(effectiveTrip.id)}
                  disabled={actionLoading}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 hover:from-rose-700 hover:to-red-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md shadow-rose-600/20 active:scale-95 border border-rose-300"
                >
                  <Square className="w-4 h-4 fill-white" />
                  <span>Stop Ride (Reached Destination) 🛑</span>
                </button>
              </div>
            )}

            {/* Step 2 reached: Ride stopped at outlet */}
            {effectiveTrip.status === 'DELIVERING' && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-[#EBFFD8] border-2 border-emerald-300 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-bold text-xs">
                      ✓
                    </div>
                    <div>
                      <h4 className="font-oswald text-sm font-bold text-emerald-950 uppercase tracking-wider">
                        Ride Stopped — Arrived at Outlet Destination
                      </h4>
                      <p className="text-[11px] text-emerald-800 font-medium">
                        Vehicle has reached destination. Confirm delivered cases with the store counter below.
                      </p>
                    </div>
                  </div>
                  {outletsList.some((o) => o.stop_status !== 'DELIVERED_BY_DRIVER' && o.stop_status !== 'CONFIRMED_BY_OUTLET') && (
                    <button
                      type="button"
                      onClick={() => handleResumeRide(effectiveTrip.id)}
                      disabled={actionLoading}
                      className="px-3.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-[#164E63] text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer border border-[#8DBCC7] shrink-0 active:scale-95"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Resume Ride 🚚</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* STEP 3: OUTLET STOPS & QUANTITY CONFIRMATION CHECKLIST  */}
            {/* ======================================================== */}
            {effectiveTrip.status !== 'DISPATCHED' && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h4 className="font-oswald text-sm font-bold uppercase tracking-wider text-[#0F172A] flex items-center gap-2">
                  <Store className="w-4 h-4 text-[#164E63]" />
                  <span>Outlets to Restock ({outletsList.length} Stores on Route)</span>
                </h4>
                <span className="text-xs text-[#164E63] font-mono font-bold bg-[#EBFFD8] px-2.5 py-1 rounded-lg border border-[#8DBCC7]">
                  {outletsList.filter((o) => o.stop_status === 'DELIVERED_BY_DRIVER' || o.stop_status === 'CONFIRMED_BY_OUTLET').length} / {outletsList.length} Completed
                </span>
              </div>

              {outletsList.length === 0 ? (
                <p className="text-xs text-[#475569]">No stores assigned on this trip manifest.</p>
              ) : (
                <div className="space-y-3">
                  {outletsList.some((o) => o.stop_status === 'CANCELLED') && (
                    <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-pulse">
                      <div className="flex items-center gap-3">
                        <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                        <div className="text-xs">
                          <span className="font-bold text-rose-950 uppercase tracking-wider block">🚨 Alert: Order Cancelled — Onboarded Stock Available</span>
                          <span className="text-rose-800 font-medium">A store on this manifest cancelled their order. You have onboarded stock on your truck that can be reallocated to nearby stores!</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenOfferModal(outletsList.find((o) => o.stop_status === 'CANCELLED') || outletsList[0])}
                        className="px-4 py-2 rounded-xl bg-[#EBFFD8] hover:bg-[#dbf8be] text-[#0F172A] font-black text-xs border border-[#8DBCC7] shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 shrink-0"
                      >
                        <Zap className="w-4 h-4 fill-[#0F172A] text-[#0F172A]" />
                        <span>Offer Stock to Nearby Outlets ⚡</span>
                      </button>
                    </div>
                  )}

                  {outletsList.some((o) => o.items.some((it: any) => it.offer_status === 'ACCEPTED') && o.stop_status !== 'DELIVERED_BY_DRIVER' && o.stop_status !== 'CONFIRMED_BY_OUTLET') && (
                    <div className="p-4 rounded-2xl bg-[#EBFFD8] border-2 border-[#8DBCC7] text-[#14532D] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#8DBCC7] text-[#0F172A] flex items-center justify-center font-black shrink-0">
                          <Navigation className="w-5 h-5 animate-pulse text-[#0F172A]" />
                        </div>
                        <div className="text-xs">
                          <span className="font-bold text-[#14532D] uppercase tracking-wider block">
                            ⚡ Stock Offer Accepted — Head to Destination
                          </span>
                          <span className="font-medium text-[#164E63]">
                            {cleanOutletDisplayName(outletsList.find((o) => o.items.some((it: any) => it.offer_status === 'ACCEPTED')))} accepted your stock offer! Go directly to this store to deliver the cargo.
                          </span>
                        </div>
                      </div>
                      <span className="px-3 py-1.5 rounded-xl bg-white text-[#14532D] border border-[#8DBCC7] text-xs font-mono font-bold shrink-0 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                        <span>En Route to Store</span>
                      </span>
                    </div>
                  )}

                  {outletsList.map((outlet, idx) => {
                    const isReallocated =
                      outlet.stop_status === 'REALLOCATED' ||
                      (Array.isArray(outlet.items) &&
                        outlet.items.length > 0 &&
                        outlet.items.every((it: any) => Boolean(it.reallocated_to_outlet_id) || it.stop_status === 'REALLOCATED'));
                    const isCancelled = outlet.stop_status === 'CANCELLED' || isReallocated;
                    const isOfferDenied = outlet.stop_status === 'OFFER_DENIED' || outlet.items.some((it: any) => it.offer_status === 'DENIED');
                    const isOfferPending = outlet.stop_status === 'OFFER_PENDING' || outlet.items.some((it: any) => it.offer_status === 'PENDING');
                    const isOfferAccepted = outlet.items.some((it: any) => it.offer_status === 'ACCEPTED');
                    const isDeliveredByDriver = outlet.stop_status === 'DELIVERED_BY_DRIVER';
                    const isConfirmedByOutlet = outlet.stop_status === 'CONFIRMED_BY_OUTLET';
                    const isDone = isDeliveredByDriver || isConfirmedByOutlet || isCancelled || isOfferDenied;
                    const isOfferedStock = outlet.items.some((it: any) => it.is_offered_stock || it.offered_from_vehicle || it.urgency === 'DIRECT_SUPPLY');

                    return (
                      <div
                        key={outlet.outlet_id}
                        className={`p-4 rounded-2xl border transition-all space-y-3 ${
                          isCancelled
                            ? 'bg-rose-50/70 border-rose-300'
                            : isOfferDenied
                            ? 'bg-rose-50/70 border-rose-300'
                            : isConfirmedByOutlet
                            ? 'bg-[#EBFFD8]/60 border-[#8DBCC7]'
                            : isDeliveredByDriver
                            ? 'bg-[#C4E1E6]/50 border-[#8DBCC7]'
                            : isOfferPending
                            ? 'bg-amber-50/70 border-amber-300 shadow-xs'
                            : isOfferedStock
                            ? 'bg-[#C4E1E6]/40 border-[#8DBCC7] shadow-xs'
                            : 'bg-white border-[#A4CCD9] hover:border-[#8DBCC7]'
                        }`}
                      >
                        {/* Stop Header */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`w-6 h-6 rounded-lg flex items-center justify-center font-mono text-xs font-bold ${
                                isCancelled || isOfferDenied
                                  ? 'bg-rose-500 text-white'
                                  : isDone
                                  ? 'bg-[#EBFFD8] text-[#14532D] border border-[#8DBCC7]'
                                  : 'bg-[#C4E1E6] text-[#0F172A] border border-[#8DBCC7]'
                              }`}>
                                {isCancelled || isOfferDenied ? '✕' : isDone ? '✓' : idx + 1}
                              </span>
                              <h5 className="font-bold text-sm text-[#0F172A] flex items-center gap-2 flex-wrap">
                                <span>{cleanOutletDisplayName(outlet)}</span>
                                {effectiveTrip.is_combined && outlet.dispatch_code && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#C4E1E6]/70 text-[#0F172A] border border-[#8DBCC7]">
                                    {outlet.dispatch_code}
                                  </span>
                                )}
                              </h5>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-mono ${
                                isCancelled
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : isOfferDenied
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : isOfferPending
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300 animate-pulse'
                                  : isOfferAccepted
                                  ? 'bg-[#EBFFD8] text-[#14532D] border border-[#8DBCC7]'
                                  : isConfirmedByOutlet
                                  ? 'bg-[#EBFFD8] text-[#14532D] border border-[#8DBCC7]'
                                  : isDeliveredByDriver
                                  ? 'bg-[#C4E1E6] text-[#0F172A] border border-[#8DBCC7]'
                                  : 'bg-white text-[#334155] border border-[#A4CCD9]'
                              }`}>
                                {isCancelled
                                  ? '⛔ Order Cancelled & Refunded'
                                  : isOfferDenied
                                  ? '⛔ Offer Denied by Outlet'
                                  : isOfferPending
                                  ? '⏳ Offer Sent (Awaiting Outlet)'
                                  : isOfferAccepted
                                  ? '✓ Offer Accepted by Outlet'
                                  : isConfirmedByOutlet
                                  ? 'Outlet Confirmed & Accepted'
                                  : isDeliveredByDriver
                                  ? 'Delivered by Driver (Pending Outlet)'
                                  : effectiveTrip.status === 'DELIVERING'
                                  ? '📍 Arrived / Ready to Deliver'
                                  : effectiveTrip.status === 'IN_TRANSIT'
                                  ? '🚚 En Route / On the Way'
                                  : '⏳ Awaiting Ride Start'}
                              </span>

                              {isOfferedStock && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase font-mono bg-[#A4CCD9] text-[#0F172A] border border-[#8DBCC7] flex items-center gap-1">
                                  <Zap className="w-3 h-3 fill-[#0F172A]" />
                                  <span>In-Transit Direct Offer</span>
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-3 text-xs text-[#334155] flex-wrap pl-8 font-medium">
                              {outlet.location_address && (
                                <span className="flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5 text-[#164E63]" />
                                  {outlet.location_address}
                                </span>
                              )}
                              {outlet.contact_phone && (
                                <a
                                  href={`tel:${outlet.contact_phone}`}
                                  className="flex items-center gap-1 text-[#164E63] font-bold hover:underline"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  {outlet.contact_phone}
                                </a>
                              )}
                            </div>
                          </div>

                          <div className="text-right sm:self-center pl-8 sm:pl-0">
                            <span className="text-[10px] uppercase font-bold text-[#164E63] block">Assigned Delivery</span>
                            <span className={`font-mono text-sm font-black ${isCancelled ? 'text-rose-600 line-through' : 'text-[#0F172A]'}`}>
                              {outlet.total_assigned_cases} Cases
                              {(() => {
                                const freeSum = outlet.items.reduce((s: number, it: any) => {
                                  const reqCode = String(it.requisition_code || '').trim();
                                  const claim = reqCode ? freeClaimsByOrderCode[reqCode] : null;
                                  return s + Number(it.free_quantity || claim?.free_quantity || 0);
                                }, 0);
                                return freeSum > 0 ? <span className="ml-1 text-xs text-amber-800">(+{freeSum} Free)</span> : null;
                              })()}
                            </span>
                            {effectiveTrip.status === 'DELIVERING' && !isCancelled && !isConfirmedByOutlet && !isOfferDenied && (
                              <div className="mt-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCancelModalOutlet(outlet);
                                    setCancelReason('Outlet is Closed');
                                  }}
                                  disabled={actionLoading}
                                  className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                                  title="Cancel this outlet's order and refund to supplier stock"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Cancel Order</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Product Items Breakdown */}
                        <div className="pl-8 pt-2 border-t border-[#C4E1E6] space-y-1.5">
                          <span className="text-[10px] font-bold uppercase text-[#164E63] block">Demanded Products:</span>
                          <div className="flex flex-wrap gap-2">
                            {outlet.items.map((it: any, itemIdx: number) => {
                              const isAcceptedOffer = it.offer_status === 'ACCEPTED' || (it.is_offered_stock && it.stop_status === 'ASSIGNED');
                              const isPendingOffer = it.offer_status === 'PENDING';
                              return (
                                <span
                                  key={itemIdx}
                                  className={`text-xs px-2.5 py-1 rounded-lg border flex items-center gap-1.5 flex-wrap ${
                                    isCancelled ? 'bg-rose-100/50 border-rose-300 text-rose-800' : 'bg-white border-[#A4CCD9] text-[#334155]'
                                  }`}
                                >
                                  <span className="text-[#0F172A] font-medium">{it.product_name}</span>
                                  <strong className={`font-mono ${isCancelled ? 'text-rose-600 line-through' : 'text-[#164E63] font-bold'}`}>
                                    {it.assigned_cases || it.demanded_cases || 0} cases
                                  </strong>
                                  {isAcceptedOffer && (
                                    <span className="text-[10px] font-bold font-mono text-[#14532D] bg-[#EBFFD8] px-1.5 py-0.5 rounded border border-[#8DBCC7]">
                                      +{it.offered_cases || it.assigned_cases} Reallocated Stock Accepted
                                    </span>
                                  )}
                                  {isPendingOffer && (
                                    <span className="text-[10px] font-bold font-mono text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 animate-pulse">
                                      +{it.offered_cases || it.assigned_cases} Offer Pending Acceptance
                                    </span>
                                  )}
                                </span>
                              );
                            })}
                            {outlet.items.map((it: any, itemIdx: number) => {
                              const reqCode = String(it.requisition_code || '').trim();
                              const claim = reqCode ? freeClaimsByOrderCode[reqCode] : null;
                              const freeQty = Number(it.free_quantity || claim?.free_quantity || 0);
                              const freeName = it.free_product_name || claim?.free_product_name || '';
                              if (freeQty <= 0 || !freeName) return null;
                              return (
                                <span
                                  key={`free-stop-${itemIdx}`}
                                  className="text-xs px-2.5 py-1 rounded-lg border bg-amber-50 border-amber-300 text-amber-950 flex items-center gap-1.5"
                                >
                                  <Gift className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                  <span className="font-bold">{freeName}</span>
                                  <strong className="font-mono text-amber-900">+{freeQty} FREE</strong>
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        {/* Driver Delivery Action / Confirmation Area */}
                        <div className="pl-8 pt-2">
                          {isCancelled || isOfferDenied ? (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                                <div>
                                  <p className="font-bold text-rose-950">
                                    {isOfferDenied
                                      ? 'Stock Offer Declined by Outlet'
                                      : outlet.items?.[0]?.cancelled_by === 'DELIVERY_TEAM' || outlet.items?.[0]?.returned_to_supplier
                                      ? 'Order Cancelled by Delivery Team — Returned to Supplier'
                                      : 'Stop Cancelled & Refunded by Store'}
                                  </p>
                                  <p className="text-[11px] text-rose-800 font-medium">
                                    {isOfferDenied
                                      ? 'Outlet declined this stock offer. The cargo remains onboard your vehicle and can be reallocated to another store!'
                                      : outlet.items?.[0]?.cancelled_by === 'DELIVERY_TEAM' || outlet.items?.[0]?.returned_to_supplier
                                      ? `Reason: ${outlet.items?.[0]?.cancellation_reason || 'Outlet is Closed'}. Cancelled products are automatically returned to the supplier's stock.`
                                      : 'Order was cancelled and refunded while in transit. Do NOT unload cargo here. Reallocate this stock to nearby stores below.'}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {outlet.items?.[0]?.cancelled_by === 'DELIVERY_TEAM' || outlet.items?.[0]?.returned_to_supplier ? (
                                  <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 font-bold text-[11px] border border-emerald-300">
                                    ✓ Returned to Supplier Stock
                                  </span>
                                ) : isReallocated ? (
                                  <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 font-bold text-[11px] border border-emerald-300">
                                    ✓ Offered to {outlet.items?.[0]?.reallocated_to_outlet_name || 'Nearby Outlet'}
                                  </span>
                                ) : (
                                  <>
                                    <span className="px-2.5 py-1.5 rounded-xl bg-rose-100 text-rose-800 font-bold text-[10px] uppercase border border-rose-300">
                                      {isOfferDenied ? 'Offer Declined' : 'Skip Stop'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenOfferModal(outlet)}
                                      className="px-3.5 py-1.5 rounded-xl bg-[#EBFFD8] hover:bg-[#dbf8be] text-[#0F172A] font-black text-xs border border-[#8DBCC7] shadow-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                                    >
                                      <Zap className="w-3.5 h-3.5 fill-[#0F172A]" />
                                      <span>Offer Stock to Other Outlet ⚡</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          ) : isOfferPending ? (
                            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-amber-600 shrink-0 animate-pulse" />
                                <div>
                                  <p className="font-bold text-amber-950">In-Transit Offer Sent — Awaiting Store Decision</p>
                                  <p className="text-[11px] text-amber-800">A notification has been delivered to {cleanOutletDisplayName(outlet)}. They have the option to accept or deny this stock offer.</p>
                                </div>
                              </div>
                              <span className="px-2.5 py-1 rounded-lg bg-white text-amber-900 font-mono text-[11px] font-bold border border-amber-300 shrink-0">
                                Pending Acceptance
                              </span>
                            </div>
                          ) : isConfirmedByOutlet ? (
                            <div className="p-2.5 rounded-xl bg-[#EBFFD8] border border-[#8DBCC7] text-[#14532D] text-xs flex items-center gap-2 font-bold">
                              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                              <span>Outlet has confirmed receipt of stock! Profit updated on supplier portal.</span>
                            </div>
                          ) : isDeliveredByDriver ? (
                            <div className="p-2.5 rounded-xl bg-[#C4E1E6]/60 border border-[#8DBCC7] text-[#0F172A] text-xs flex items-center justify-between">
                              <div className="flex items-center gap-2 font-medium">
                                <Check className="w-4 h-4 text-[#164E63]" />
                                <span>
                                  Delivered {outlet.driver_delivered_cases || outlet.total_assigned_cases} cases. Awaiting outlet confirmation in their portal.
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleConfirmOutletDelivery(outlet.dispatch_id || effectiveTrip.id, outlet.outlet_id, outlet.dispatch_id)}
                                disabled={actionLoading}
                                className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EBFFD8] text-[#0F172A] border border-[#8DBCC7] text-[11px] font-bold transition-all cursor-pointer"
                              >
                                Re-verify Quantity
                              </button>
                            </div>
                          ) : effectiveTrip.status === 'DELIVERING' ? (
                            outlet.items && outlet.items.length > 1 ? (
                              <div className="bg-[#d8edf1]/50 p-3.5 rounded-xl border border-[#A4CCD9] space-y-2.5 animate-in fade-in duration-150">
                                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#164E63]">
                                  <span>Verify & Confirm Products One by One ({outlet.items.length} Products)</span>
                                  <span className="font-mono text-[#0F172A]">
                                    {outlet.items.filter((it: any) => it.stop_status === 'DELIVERED_BY_DRIVER' || it.stop_status === 'CONFIRMED_BY_OUTLET').length}/{outlet.items.length} Verified
                                  </span>
                                </div>
                                <div className="space-y-2">
                                  {outlet.items.map((it: any, idx: number) => {
                                    const itemKey = `${outlet.outlet_id}_${it.requisition_id || it.product_id || idx}`;
                                    const isItemConfirmed =
                                      it.stop_status === 'DELIVERED_BY_DRIVER' || it.stop_status === 'CONFIRMED_BY_OUTLET';
                                    const assignedCases = it.assigned_cases || it.demanded_cases || 0;
                                    return (
                                      <div
                                        key={itemKey}
                                        className={`p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                          isItemConfirmed
                                            ? 'bg-[#EBFFD8]/70 border-[#8DBCC7]'
                                            : 'bg-white border-[#A4CCD9]'
                                        }`}
                                      >
                                        <div className="min-w-0">
                                          <div className="text-xs font-bold text-[#0F172A] truncate">{it.product_name}</div>
                                          <div className="text-[10px] font-mono text-[#475569]">
                                            Assigned: <strong>{assignedCases} cases</strong>
                                            {it.requisition_code ? ` • ${it.requisition_code}` : ''}
                                          </div>
                                        </div>

                                        {isItemConfirmed ? (
                                          <span className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-[11px] inline-flex items-center gap-1 shrink-0">
                                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                            <span>Verified ({it.driver_delivered_cases ?? assignedCases} cs)</span>
                                          </span>
                                        ) : (
                                          <div className="flex items-center gap-2 shrink-0">
                                            <input
                                              type="number"
                                              min={1}
                                              value={productDeliveredQuantities[itemKey] ?? assignedCases}
                                              onChange={(e) =>
                                                setProductDeliveredQuantities((prev) => ({
                                                  ...prev,
                                                  [itemKey]: Math.max(1, parseInt(e.target.value, 10) || 0),
                                                }))
                                              }
                                              className="w-20 px-2 py-1 rounded-lg bg-slate-50 border border-[#A4CCD9] text-[#0F172A] font-mono font-bold text-xs focus:ring-1 focus:ring-[#8DBCC7]"
                                            />
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleConfirmProductDelivery(
                                                  outlet.dispatch_id || effectiveTrip.id,
                                                  outlet.outlet_id,
                                                  it,
                                                  itemKey,
                                                  outlet.dispatch_id
                                                )
                                              }
                                              disabled={actionLoading}
                                              className="px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-[#164E63] text-white font-bold text-[11px] inline-flex items-center gap-1 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                                            >
                                              <Check className="w-3.5 h-3.5" />
                                              <span>Confirm Stock</span>
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-[#d8edf1]/50 p-3 rounded-xl border border-[#A4CCD9] animate-in fade-in duration-150">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-[#0F172A] font-bold shrink-0">Cases Supplied:</span>
                                  <input
                                    type="number"
                                    min={1}
                                    value={deliveredQuantities[outlet.outlet_id] ?? outlet.total_assigned_cases}
                                    onChange={(e) =>
                                      setDeliveredQuantities({
                                        ...deliveredQuantities,
                                        [outlet.outlet_id]: Math.max(1, parseInt(e.target.value) || 0),
                                      })
                                    }
                                    className="w-20 px-2 py-1 rounded-lg bg-white border border-[#A4CCD9] text-[#0F172A] font-mono font-bold text-xs focus:ring-1 focus:ring-[#8DBCC7]"
                                  />
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleConfirmOutletDelivery(outlet.dispatch_id || effectiveTrip.id, outlet.outlet_id, outlet.dispatch_id)}
                                  disabled={actionLoading}
                                  className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#164E63] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs border border-[#8DBCC7] sm:ml-auto active:scale-95"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Confirm Delivery to this Outlet</span>
                                </button>
                              </div>
                            )
                          ) : effectiveTrip.status === 'IN_TRANSIT' ? (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50/70 p-3 rounded-xl border border-amber-200">
                              <div className="flex items-center gap-2">
                                <Navigation className="w-4 h-4 text-amber-600 shrink-0 animate-pulse" />
                                <div className="text-xs">
                                  <span className="font-bold text-amber-950 block">Rider is en route to this outlet</span>
                                  <span className="text-amber-800 text-[11px]">When you arrive at this destination, press <strong>Stop Ride</strong> to confirm delivery.</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleStopRide(outlet.dispatch_id || effectiveTrip.id)}
                                disabled={actionLoading}
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm border border-rose-300 shrink-0 active:scale-95"
                              >
                                <Square className="w-3.5 h-3.5 fill-white" />
                                <span>Stop Ride 🛑</span>
                              </button>
                            </div>
                          ) : (
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                                <span>Delivery locked — Please start the delivery ride (Step 2 above) before delivering to outlets.</span>
                              </div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-200/70 px-2 py-0.5 rounded">
                                Awaiting Ride Start
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            )}
          </div>
        ) : (
          /* Front Page Cleared: Compact Ready for New Deliveries */
          <div className="space-y-2.5">
            <div className="p-4 sm:px-5 sm:py-4 bg-white rounded-2xl border border-[#8DBCC7] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[#EBFFD8] border border-emerald-600 flex items-center justify-center shrink-0 text-[#14532D]">
                  <Check className="w-5 h-5 text-emerald-700 stroke-[2.5]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-oswald text-base font-bold text-[#0F172A]">
                      All Route Deliveries Completed!
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[#EBFFD8] text-[#14532D] border border-[#8DBCC7]">
                      Ready
                    </span>
                  </div>
                  <p className="text-[11px] text-[#334155] truncate">
                    Vehicle <strong className="text-[#0F172A] font-mono">{team?.vehicle_registration_no}</strong> finished its assigned runs. Awaiting new dispatches.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 text-[11px]">
                <span className="px-2.5 py-1 rounded-xl bg-[#EBFFD8]/60 border border-[#8DBCC7] text-[#14532D] font-bold inline-flex items-center gap-1">
                  <Truck className="w-3 h-3 shrink-0" />
                  <span>Available</span>
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-[#EBFFD8] border border-[#8DBCC7] text-[#14532D] font-bold inline-flex items-center gap-1">
                  <Check className="w-3 h-3 shrink-0" />
                  <span>{completedTrips.length} Completed</span>
                </span>
              </div>
            </div>

            {loading && (
              <div className="w-full py-2 px-4 rounded-xl bg-white text-[#0F172A] border border-[#8DBCC7] font-bold text-xs flex items-center justify-center gap-2 shadow-2xs">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Refreshing Orders...</span>
              </div>
            )}
          </div>
        )}
        </div>
        )}

        {/* ======================================================== */}
        {/* COMPLETED DELIVERIES & TRIP HISTORY ARCHIVE SECTION      */}
        {/* ======================================================== */}
        {activeSection === 'previous-orders' && (
        <div
          ref={historySectionRef}
          className="p-4 sm:p-5 rounded-3xl bg-white border border-[#A4CCD9] shadow-xs space-y-4"
        >
          <div className="flex items-start sm:items-center justify-between gap-2 pb-3 border-b border-[#C4E1E6]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="hidden sm:flex w-9 h-9 rounded-2xl bg-[#EBFFD8] border border-[#8DBCC7] text-[#14532D] items-center justify-center shadow-2xs shrink-0">
                <History className="w-5 h-5 text-[#14532D]" />
              </div>
              <div className="min-w-0">
                <h3 className="font-oswald text-sm sm:text-base font-bold uppercase tracking-wider text-[#0F172A] flex items-center gap-1.5 flex-wrap">
                  <span>Completed Deliveries &amp; Trip History</span>
                  <span className="sm:hidden text-xs font-mono font-bold text-[#164E63]">
                    ({completedTrips.length})
                  </span>
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#EBFFD8] text-[#14532D] border border-[#8DBCC7]">
                    {completedTrips.length} Completed
                  </span>
                </h3>
                <p className="hidden sm:block text-[11px] text-[#334155]">
                  Historical archive of all completed delivery runs and successfully supplied outlet stops.
                </p>
              </div>
            </div>

            {completedTrips.length > 0 && (
              <span className="text-[11px] sm:text-xs font-mono font-bold text-[#14532D] bg-[#EBFFD8] px-2.5 sm:px-3 py-1 rounded-full sm:rounded-xl border border-[#8DBCC7] shrink-0">
                Total Delivered:{' '}
                {completedTrips.reduce((acc, t) => {
                  const arr = Array.isArray(t.items) ? t.items : [];
                  if (arr.length === 0) return acc + Number(t.total_cases || 0);
                  return (
                    acc +
                    arr.reduce((sum: number, it: any) => {
                      const st = String(it.stop_status || '').toUpperCase();
                      if (st === 'CANCELLED' || st === 'OFFER_DENIED') return sum;
                      return sum + Number(it.driver_delivered_cases ?? it.assigned_cases ?? it.demanded_cases ?? 0);
                    }, 0)
                  );
                }, 0)}{' '}
                Cases
              </span>
            )}
          </div>

          {completedTrips.length === 0 ? (
            <div className="p-8 text-center bg-[#d8edf1]/30 rounded-2xl border border-dashed border-[#A4CCD9]">
              <Clock className="w-8 h-8 mx-auto text-[#164E63]/60 mb-2" />
              <p className="text-xs font-bold text-[#0F172A]">No Completed Deliveries Yet</p>
              <p className="text-[11px] text-[#334155] mt-0.5">
                Completed delivery runs and verified drop-offs will automatically be stored and displayed here once you complete a route.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {completedTrips.map((trip) => {
                const isExpanded = expandedCompletedTripIds.includes(trip.id);
                const itemsList = Array.isArray(trip.items) ? trip.items : [];
                const distinctOutlets = Array.from(new Set(itemsList.map((it: any) => it.outlet_id))).length;
                const deliveredOutlets = Array.from(new Set(itemsList.filter((it: any) => it.delivery_status === 'DELIVERED').map((it: any) => it.outlet_id))).length;
                const deliveredDate = trip.delivered_at || trip.updated_at || trip.dispatched_at;
                const actualSuppliedCases =
                  itemsList.length === 0
                    ? Number(trip.total_cases || 0)
                    : itemsList.reduce((sum: number, it: any) => {
                        const st = String(it.stop_status || '').toUpperCase();
                        if (st === 'CANCELLED' || st === 'OFFER_DENIED') return sum;
                        return sum + Number(it.driver_delivered_cases ?? it.assigned_cases ?? it.demanded_cases ?? 0);
                      }, 0);

                return (
                  <div
                    key={trip.id}
                    className="p-4 rounded-2xl border border-[#8DBCC7] bg-gradient-to-r from-[#f0f9fa] via-white to-[#f4fbf5] space-y-3 shadow-2xs transition-all"
                  >
                    {/* Summary row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-[#0F172A] text-white">
                            {trip.dispatch_code}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase font-mono bg-[#EBFFD8] text-[#14532D] border border-[#8DBCC7] flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                            <span>DELIVERY COMPLETED</span>
                          </span>
                          {trip.supplier_name && (
                            <span className="text-[11px] font-medium text-[#164E63]">
                              Depot: <strong>{trip.supplier_name}</strong>
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-x-3 sm:gap-x-4 gap-y-1.5 sm:flex-wrap text-[11px] sm:text-xs text-[#334155] font-medium">
                          <span className="flex items-center gap-1 text-[#0F172A] font-bold truncate">
                            <Route className="w-3.5 h-3.5 text-[#164E63] shrink-0" />
                            <span className="truncate">{trip.sub_route || 'Territory Route'}</span>
                          </span>
                          <span className="flex items-center gap-1 truncate">
                            <Boxes className="w-3.5 h-3.5 text-[#164E63] shrink-0" />
                            <span className="truncate">{actualSuppliedCases} Cases Supplied</span>
                          </span>
                          <span className="flex items-center gap-1 truncate">
                            <Store className="w-3.5 h-3.5 text-[#164E63] shrink-0" />
                            <span className="truncate">{deliveredOutlets || distinctOutlets || trip.total_outlets || 1} Outlets Restocked</span>
                          </span>
                          {deliveredDate && (
                            <span className="flex items-center gap-1 text-slate-500 font-mono text-[10px] sm:text-[11px] truncate">
                              <Calendar className="w-3 h-3 shrink-0" />
                              <span className="truncate">{new Date(deliveredDate).toLocaleString()}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Expand / Collapse toggle */}
                      <button
                        type="button"
                        onClick={() => toggleCompletedTrip(trip.id)}
                        className="w-full sm:w-auto px-3 py-2 sm:py-1.5 rounded-xl bg-white hover:bg-[#C4E1E6] text-[#0F172A] border border-[#8DBCC7] font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer sm:self-center shadow-2xs"
                      >
                        <span>{isExpanded ? 'Hide Details' : `View Outlet Receipts (${itemsList.length})`}</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {/* Expanded Outlet Receipt Details */}
                    {isExpanded && (
                      <div className="pt-3 border-t border-[#C4E1E6] space-y-2.5 animate-in fade-in duration-200">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#164E63] block">
                          Outlets Restocked in this Manifest:
                        </span>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {itemsList.map((item: any, idx: number) => {
                            const isCancelled = String(item.stop_status).toUpperCase().includes('CANCEL');
                            return (
                              <div
                                key={idx}
                                className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                                  isCancelled
                                    ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                                    : 'bg-white border-[#A4CCD9] text-[#0F172A]'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-bold text-xs truncate">
                                      {item.outlet_name || (item.franchise_name ? `${item.franchise_name} - ${item.branch_name}` : `Store #${item.outlet_id}`)}
                                    </p>
                                    {item.location_address && (
                                      <p className="text-[10px] text-slate-500 truncate flex items-center gap-1 mt-0.5">
                                        <MapPin className="w-3 h-3 text-[#164E63] shrink-0" />
                                        <span>{item.location_address}</span>
                                      </p>
                                    )}
                                  </div>
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                                    isCancelled
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-[#EBFFD8] text-[#14532D] border border-[#8DBCC7]'
                                  }`}>
                                    {isCancelled ? 'CANCELLED' : '✓ DELIVERED'}
                                  </span>
                                </div>

                                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100 font-mono">
                                  <span className="text-slate-600 truncate">{item.product_name || 'Beverage Product'}</span>
                                  <strong className="text-[#164E63] shrink-0">
                                    {item.driver_delivered_cases || item.assigned_cases || item.demanded_cases || 0} cases •{' '}
                                    {formatTotalOunces(
                                      item.driver_delivered_cases || item.assigned_cases || item.demanded_cases || 0,
                                      item.size_volume
                                    )}
                                  </strong>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}
      </main>
      </div>

      {/* MODAL: Offer Onboarded Stock to Nearby Outlets */}
      {isOfferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="w-full max-w-lg bg-white rounded-3xl border border-[#8DBCC7] p-5 sm:p-6 shadow-2xl space-y-4 text-left text-[#0F172A] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#C4E1E6]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EBFFD8] border border-[#8DBCC7] text-[#0F172A] flex items-center justify-center font-bold">
                  <Zap className="w-5 h-5 fill-[#0F172A]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">Offer Onboarded Stock to Outlets</h3>
                  <p className="text-xs text-[#334155]">Reassign loaded vehicle cargo to nearby stores</p>
                </div>
              </div>
              <button
                onClick={() => setIsOfferModalOpen(false)}
                className="text-[#334155] hover:text-[#0F172A] p-1 rounded-lg text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#EBFFD8] border border-[#8DBCC7] text-[#14532D] text-xs space-y-1">
              <p className="font-bold text-[#0F172A] flex items-center gap-1.5 flex-wrap">
                <span>📦 Physical Cargo on Vehicle:</span>
                <span className="font-mono text-[#0F172A] bg-white px-2 py-0.5 rounded border border-[#8DBCC7] font-bold">{team?.vehicle_registration_no}</span>
                <span className="text-[#14532D] font-bold">({offerCases} Cases Available)</span>
              </p>
              <p className="text-[#334155] font-medium">
                This stock was already inspected and boarded on your delivery vehicle. Instead of dead freight returning to depot, offer it directly to other stores nearby or along your route.
              </p>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="block text-[#0F172A] font-bold">
                    Select Recipient Outlet (Nearby / Area Stores):
                  </label>
                  {(sourceOutletForOffer?.area || sourceOutletForOffer?.city) && (
                    <span className="text-[10px] font-mono font-bold text-[#164E63] bg-[#EBFFD8] px-2 py-0.5 rounded border border-[#8DBCC7]">
                      Area: {sourceOutletForOffer?.area || 'Local'} ({sourceOutletForOffer?.city || sourceOutletForOffer?.district_name})
                    </span>
                  )}
                </div>
                <select
                  value={selectedRecipientOutletId}
                  onChange={(e) => setSelectedRecipientOutletId(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#A4CCD9] text-[#0F172A] font-medium focus:ring-2 focus:ring-[#8DBCC7] cursor-pointer"
                >
                  <option value="">-- Choose Recipient Store in {sourceOutletForOffer?.area || 'this Area'} --</option>
                  {nearbyCandidateOutlets.map((o) => (
                    <option key={o.outlet_id} value={o.outlet_id}>
                      {cleanOutletDisplayName(o)} • {o.area || o.sub_route || o.location_address} ({o.city || o.district_name})
                    </option>
                  ))}
                </select>
                {nearbyCandidateOutlets.length === 0 && (
                  <p className="text-[11px] text-amber-800 mt-1 font-medium">
                    No other stores found strictly in this immediate area.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#0F172A] font-bold mb-1">Cases to Offer:</label>
                  <input
                    type="number"
                    min={1}
                    value={offerCases}
                    onChange={(e) => setOfferCases(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#A4CCD9] text-[#0F172A] font-mono font-bold focus:ring-2 focus:ring-[#8DBCC7]"
                  />
                </div>
                <div>
                  <label className="block text-[#0F172A] font-bold mb-1">Assigned Vehicle:</label>
                  <input
                    type="text"
                    disabled
                    value={`${team?.vehicle_registration_no || 'FLEET'} (${team?.driver_name || 'Driver'})`}
                    className="w-full px-3 py-2 rounded-xl bg-[#d8edf1]/40 border border-[#A4CCD9] text-[#334155] font-mono text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#0F172A] font-bold mb-1">Delivery Notes / Offer Memo:</label>
                <input
                  type="text"
                  value={offerNotes}
                  onChange={(e) => setOfferNotes(e.target.value)}
                  placeholder="e.g. In-transit direct stock offer from Driver"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#A4CCD9] text-[#0F172A] focus:ring-2 focus:ring-[#8DBCC7]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#C4E1E6]">
              <button
                type="button"
                onClick={() => setIsOfferModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#d8edf1] hover:bg-[#C4E1E6] text-[#0F172A] border border-[#A4CCD9] font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitOfferStock}
                disabled={offeringLoading || !selectedRecipientOutletId}
                className="px-5 py-2 rounded-xl bg-[#0F172A] hover:bg-[#164E63] text-white font-black text-xs border border-[#8DBCC7] shadow-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Zap className="w-4 h-4 fill-white" />
                <span>{offeringLoading ? 'Dispatching Offer...' : '🚀 Confirm & Dispatch Stock Offer'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#A4CCD9] shadow-[0_-4px_16px_rgba(15,23,42,0.08)]">
        <div className="grid grid-cols-4 h-16">
          <button
            type="button"
            onClick={() => {
              setActiveSection('dashboard');
              setMobileTab('manifest');
              manifestSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
              activeSection === 'dashboard' ? 'text-[#0F172A]' : 'text-[#475569]'
            }`}
          >
            {activeSection === 'dashboard' && (
              <span className="absolute top-0 inset-x-4 h-0.5 bg-[#0F172A] rounded-b-full" />
            )}
            <Truck className="w-5 h-5" />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSection('previous-orders');
              setMobileTab('history');
              historySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
              activeSection === 'previous-orders' ? 'text-[#0F172A]' : 'text-[#475569]'
            }`}
          >
            {activeSection === 'previous-orders' && (
              <span className="absolute top-0 inset-x-4 h-0.5 bg-[#0F172A] rounded-b-full" />
            )}
            <History className="w-5 h-5" />
            <span>Previous Orders</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSection('crew');
              setMobileTab('crew');
              crewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
              activeSection === 'crew' ? 'text-[#0F172A]' : 'text-[#475569]'
            }`}
          >
            {activeSection === 'crew' && (
              <span className="absolute top-0 inset-x-4 h-0.5 bg-[#0F172A] rounded-b-full" />
            )}
            <Users className="w-5 h-5" />
            <span>Crew &amp; Vehicle</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileTab('support');
              setIsSupportModalOpen(true);
            }}
            className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
              mobileTab === 'support' ? 'text-[#0F172A]' : 'text-[#475569]'
            }`}
          >
            {mobileTab === 'support' && (
              <span className="absolute top-0 inset-x-4 h-0.5 bg-[#0F172A] rounded-b-full" />
            )}
            <PhoneCall className="w-5 h-5" />
            <span>Support</span>
          </button>
        </div>
      </nav>

      {/* Mobile Support & Crew Contact Sheet */}
      {isSupportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-3xl border border-[#8DBCC7] p-5 shadow-2xl space-y-4 text-[#0F172A]">
            <div className="flex items-center justify-between border-b border-[#C4E1E6] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#EBFFD8] border border-[#8DBCC7] flex items-center justify-center text-[#14532D]">
                  <PhoneCall className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-oswald text-base font-bold uppercase tracking-wide">
                    Fleet Support &amp; Crew
                  </h3>
                  <p className="text-[11px] text-[#334155]">Quick dispatch &amp; driver contact</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSupportModalOpen(false)}
                className="p-1.5 rounded-xl bg-[#d8edf1] text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-[#f0f9fa] border border-[#A4CCD9] flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#164E63] block">Lead Driver</span>
                  <strong className="text-[#0F172A]">{team?.driver_name || 'Assigned Driver'}</strong>
                  <p className="text-[11px] font-mono text-[#334155]">{team?.driver_phone || 'N/A'}</p>
                </div>
                {team?.driver_phone && (
                  <a
                    href={`tel:${team.driver_phone}`}
                    className="px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Call</span>
                  </a>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  fetchPortalData(currentRegNoRef.current);
                  setIsSupportModalOpen(false);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F172A] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync &amp; Refresh Manifest</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Outlet Order Confirmation Modal */}
      {cancelModalOutlet && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !actionLoading && setCancelModalOutlet(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full border border-rose-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-rose-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <XCircle className="w-4 h-4" />
                <h3 className="text-sm font-bold">Cancel Outlet Order</h3>
              </div>
              <button
                type="button"
                onClick={() => !actionLoading && setCancelModalOutlet(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-slate-700">
                Cancel delivery order for{' '}
                <strong className="text-slate-900">{cleanOutletDisplayName(cancelModalOutlet)}</strong> (
                <span className="font-mono font-bold text-rose-700">
                  {cancelModalOutlet.total_assigned_cases} cases
                </span>
                )?
              </p>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                The cancelled outlet order will be automatically refunded back to the supplier&apos;s stock and budget.
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  Cancellation Reason
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {['Outlet is Closed', 'Outlet Refused Delivery', 'Shop Unavailable'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCancelReason(preset)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        cancelReason === preset
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Outlet is Closed"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setCancelModalOutlet(null)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleCancelOutletOrder}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {actionLoading ? 'Cancelling...' : 'Confirm Cancel & Refund'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Real-time Order Cancellation & Route Alerts Pop-up */}
      <NotificationPopup notification={popupNotification} onClose={dismissPopup} />
    </div>
  );
};

export default DeliveryTeamPortal;
