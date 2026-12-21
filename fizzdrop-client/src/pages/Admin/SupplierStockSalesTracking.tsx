import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { useAuth } from '../../context/AuthContext';
import React, { useState, useEffect, useMemo } from 'react';
import { formatTotalOunces } from '../../utils/formatOunces';
import {
  PackageCheck,
  Truck,
  TrendingUp,
  Clock,
  Search,
  Filter,
  RefreshCw,
  Store,
  Users,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  Layers,
  Calendar,
  Building,
  Sparkles,
  BarChart3,
  BadgeDollarSign,
  Warehouse,
  PackagePlus,
  Tag,
  CheckCircle,
  ArrowRight,
  RotateCcw,
  X
} from 'lucide-react';

export interface SoldVsDispatchedSummary {
  total_sold_units: number;
  total_sold_value: number;
  total_dispatched_units: number;
  total_dispatched_value: number;
  pending_outlet_dispatch_units: number;
  fulfillment_rate_pct: number;
  total_purchased_from_superadmin_cases?: number;
  total_purchased_from_superadmin_value?: number;
  current_total_depot_stock?: number;
  categories_count?: number;
}

export interface SuperadminPurchasedItem {
  product_id: number;
  brand: string;
  flavor_variant: string;
  product_name: string;
  category: string;
  sku: string;
  packaging?: string;
  size_volume?: string;
  image_url?: string;
  unit_price: number;
  purchased_stock: number;
  current_depot_stock: number;
  total_purchase_value: number;
}

export interface CategoryBreakdownItem {
  category: string;
  total_purchased_cases: number;
  current_depot_stock: number;
}

export interface ProductBreakdownItem {
  product_id: number;
  brand: string;
  flavor_variant: string;
  category?: string;
  product_name: string;
  sku: string;
  image_url?: string;
  sold_quantity: number;
  sold_value: number;
  dispatched_quantity: number;
  dispatched_value: number;
  remaining_quantity: number;
  fulfillment_pct: number;
  depot_stock: number;
  superadmin_purchased_stock?: number;
}

export interface OfficerBreakdownItem {
  sales_officer_id: number;
  name: string;
  code: string;
  assigned_area: string;
  phone: string;
  sold_quantity: number;
  sold_value: number;
  dispatched_quantity: number;
  dispatched_value: number;
  remaining_quantity: number;
  fulfillment_pct: number;
}

export interface DispatchLedgerItem {
  id: number;
  sales_officer_id: number;
  outlet_id: number;
  product_id: number;
  quantity: number;
  cost_price?: number;
  sale_price?: number;
  total_revenue?: number;
  profit_earned?: number;
  notes?: string;
  distribution_date: string;
  outlet_name?: string;
  branch_name?: string;
  area?: string;
  sub_route?: string;
  brand?: string;
  flavor_variant?: string;
  sku?: string;
}

interface SupplierStockSalesTrackingProps {
  userId?: number;
  onNavigateToRequisitions?: () => void;
  onRequestStock?: (productId?: number) => void;
}

export const SupplierStockSalesTracking: React.FC<SupplierStockSalesTrackingProps> = ({
  userId = 4,
  onNavigateToRequisitions,
  onRequestStock
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [summary, setSummary] = useState<SoldVsDispatchedSummary>({
    total_sold_units: 0,
    total_sold_value: 0,
    total_dispatched_units: 0,
    total_dispatched_value: 0,
    pending_outlet_dispatch_units: 0,
    fulfillment_rate_pct: 0,
    total_purchased_from_superadmin_cases: 0,
    total_purchased_from_superadmin_value: 0,
    current_total_depot_stock: 0,
    categories_count: 0,
  });
  const [superadminPurchased, setSuperadminPurchased] = useState<SuperadminPurchasedItem[]>([]);
  const [categoryBreakdown, setCategoryBreakdown] = useState<CategoryBreakdownItem[]>([]);
  const [products, setProducts] = useState<ProductBreakdownItem[]>([]);
  const [officers, setOfficers] = useState<OfficerBreakdownItem[]>([]);
  const [recentDispatches, setRecentDispatches] = useState<DispatchLedgerItem[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedOfficerFilter, setSelectedOfficerFilter] = useState<string>('ALL');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
  const [viewTab, setViewTab] = useState<'superadmin-purchases' | 'products' | 'officers' | 'ledger'>('superadmin-purchases');

  const { isSuperadmin } = useAuth();
  const [currentSupplier, setCurrentSupplier] = useState<any>(null);
  const [allSuppliers, setAllSuppliers] = useState<any[]>([]);
  const [selectedSupplierId, setSelectedSupplierId] = useState<number | undefined>(undefined);

  // Product Refund Modal State
  const [refundItem, setRefundItem] = useState<SuperadminPurchasedItem | null>(null);
  const [currentCountInput, setCurrentCountInput] = useState<number>(0);
  const [refundQuantityInput, setRefundQuantityInput] = useState<number>(1);
  const [refundReasonInput, setRefundReasonInput] = useState<string>('');
  const [refundSubmitting, setRefundSubmitting] = useState<boolean>(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundSuccess, setRefundSuccess] = useState<string | null>(null);

  const openRefundModal = (item: SuperadminPurchasedItem) => {
    const stock = Number(item.current_depot_stock || 0);
    setRefundItem(item);
    setCurrentCountInput(stock);
    setRefundQuantityInput(stock > 0 ? 1 : 0);
    setRefundReasonInput('');
    setRefundError(null);
  };

  const handleSubmitProductRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundItem) return;
    if (refundQuantityInput <= 0) {
      setRefundError('Please enter at least 1 case to refund.');
      return;
    }
    if (refundQuantityInput > currentCountInput) {
      setRefundError(`Refund quantity cannot exceed current product count (${currentCountInput} cases).`);
      return;
    }
    if (!refundReasonInput.trim()) {
      setRefundError('Please provide proper reasoning for the refund request.');
      return;
    }

    setRefundSubmitting(true);
    setRefundError(null);
    try {
      const uid = userId || 4;
      const rate = Number(refundItem.unit_price ?? (refundItem as any).unit_supplier_price ?? 0);
      const res = await fetch(`http://localhost:8080/api/v1/supplier/product-refunds?userId=${uid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplier_id: currentSupplier?.id || selectedSupplierId,
          product_id: refundItem.product_id,
          product_name: `${refundItem.brand} ${refundItem.flavor_variant}`.trim(),
          product_category: refundItem.brand,
          size_volume: refundItem.size_volume,
          current_stock: currentCountInput,
          refund_quantity: refundQuantityInput,
          unit_rate: rate,
          reason: refundReasonInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to submit refund request.');
      }
      setRefundSuccess(data.message || 'Refund request submitted to Superadmin!');
      setRefundItem(null);
      try {
        const ch = new BroadcastChannel('fizzdrop_realtime_events');
        ch.postMessage({ type: 'SUPPLIER_PRODUCT_REFUND_CREATED' });
        ch.close();
      } catch {}
    } catch (err: any) {
      setRefundError(err.message || 'Network error submitting refund request.');
    } finally {
      setRefundSubmitting(false);
    }
  };

  const fetchData = async (overrideSupId?: number, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const targetSupId = overrideSupId !== undefined ? overrideSupId : selectedSupplierId;
      const url = targetSupId
        ? `http://localhost:8080/api/inventory/supplier/sold-vs-dispatched?userId=${userId}&supplierId=${targetSupId}`
        : `http://localhost:8080/api/inventory/supplier/sold-vs-dispatched?userId=${userId}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.summary) setSummary(data.summary);
        if (data.supplier_info) setCurrentSupplier(data.supplier_info);
        if (Array.isArray(data.all_suppliers)) setAllSuppliers(data.all_suppliers);
        if (Array.isArray(data.superadmin_purchased_inventory)) setSuperadminPurchased(data.superadmin_purchased_inventory);
        if (Array.isArray(data.category_breakdown)) setCategoryBreakdown(data.category_breakdown);
        if (Array.isArray(data.product_breakdown)) setProducts(data.product_breakdown);
        if (Array.isArray(data.officer_breakdown)) setOfficers(data.officer_breakdown);
        if (Array.isArray(data.recent_dispatches)) setRecentDispatches(data.recent_dispatches);
      }
    } catch (e) {
      if (!silent) console.error('Failed to fetch sold vs dispatched statistics:', e);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [userId]);

  // Real-time background polling & focus refresh for supplier stock counts
  useEffect(() => {
    const refreshSilently = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchData(undefined, true);
    };
    const interval = setInterval(refreshSilently, 4000);
    const onFocus = () => fetchData(undefined, true);
    const onVisibility = () => {
      if (!document.hidden) fetchData(undefined, true);
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [userId, selectedSupplierId]);

  // Real-time synchronization via BroadcastChannel
  useEffect(() => {
    try {
      const channel = new BroadcastChannel('fizzdrop_realtime_events');
      const handleMessage = (evt: MessageEvent) => {
        const data = evt.data;
        if (
          data &&
          (data.type === 'STOCK_DISPATCHED' ||
            data.type === 'SO_ORDER_DISPATCHED' ||
            data.type === 'FLEET_STOP_DELIVERED' ||
            data.type === 'OUTLET_DELIVERY_CONFIRMED' ||
            data.type === 'DELIVERY_RETURN_TO_DEPOT' ||
            data.type === 'OUTLET_ORDER_CANCELLED' ||
            data.type === 'SUPPLIER_WALLET_UPDATED' ||
            data.type === 'PRICE_UPDATED' ||
            data.recipientRole === 'SUPPLIER')
        ) {
          fetchData(undefined, true);
        }
      };
      channel.addEventListener('message', handleMessage);
      return () => {
        channel.removeEventListener('message', handleMessage);
        channel.close();
      };
    } catch (e) {}
  }, [userId]);

  // Filtered Products
  // Filtered Superadmin Purchased Stock
  const filteredSuperadminPurchased = useMemo(() => {
    return superadminPurchased.filter((p) => {
      const matchSearch =
        p.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchCategory =
        selectedCategoryFilter === 'ALL' ||
        (p.category && p.category.toLowerCase() === selectedCategoryFilter.toLowerCase());
      return matchSearch && matchCategory;
    });
  }, [superadminPurchased, searchTerm, selectedCategoryFilter]);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        p.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchSearch;
    });
  }, [products, searchTerm]);

  // Filtered Ledger
  const filteredLedger = useMemo(() => {
    return recentDispatches.filter((d) => {
      const matchSearch =
        (d.outlet_name && d.outlet_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (d.brand && d.brand.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (d.area && d.area.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (d.sub_route && d.sub_route.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchOfficer =
        selectedOfficerFilter === 'ALL' ||
        String(d.sales_officer_id) === selectedOfficerFilter;
      return matchSearch && matchOfficer;
    });
  }, [recentDispatches, searchTerm, selectedOfficerFilter]);

  return (
    <div className="space-y-3 animate-fadeIn pb-8">
      {/* Header Banner - Ultra-Compact Single Row */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 py-2 px-3 sm:px-4 text-white shadow-xs border border-white/10">
        <div className="absolute top-0 right-0 -mt-6 -mr-6 w-36 h-36 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            <h1 className="text-sm sm:text-base font-black font-oswald tracking-tight uppercase">
              Superadmin Stock Tracking
            </h1>
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 backdrop-blur-md text-blue-100 text-[10px] font-semibold border border-white/20 whitespace-nowrap">
              <Boxes className="w-2.5 h-2.5 text-blue-300" />
              <span>Purchases Ledger</span>
            </div>
            {currentSupplier?.business_name && (
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 backdrop-blur-md text-emerald-100 text-[10px] font-bold border border-emerald-400/30 truncate max-w-[180px]" title={currentSupplier.business_name}>
                <Warehouse className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
                <span className="truncate">Depot: {currentSupplier.business_name}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {isSuperadmin && allSuppliers && allSuppliers.length > 1 && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/20 hover:bg-white/25 border border-white/25 text-[11px] font-bold transition-all">
                <Warehouse className="w-3 h-3 text-blue-200" />
                <select
                  value={selectedSupplierId || (currentSupplier?.id ?? '')}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSelectedSupplierId(val);
                    fetchData(val);
                  }}
                  className="bg-transparent text-white font-bold text-[11px] outline-none cursor-pointer pr-1 [&>option]:text-gray-900 max-w-[130px] truncate"
                  title="Switch Supplier Hub / Depot"
                >
                  {allSuppliers.map((sup: any) => (
                    <option key={sup.id} value={sup.id}>
                      {sup.business_name || `Supplier #${sup.id}`}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <LoadingIndicator loading={Boolean(loading)} iconClassName="w-3 h-3" />
            {onNavigateToRequisitions && (
              <button
                onClick={onNavigateToRequisitions}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white text-[11px] font-bold transition-all shadow-2xs cursor-pointer whitespace-nowrap"
              >
                <Store className="w-3 h-3" />
                <span>Area Demands</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Primary KPI Metrics Grid (3 Key Operational Indicators) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        {/* Card 0: Stock Purchased from Superadmin */}
        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-indigo-200/90 shadow-xs relative overflow-hidden group hover:shadow-sm transition-shadow bg-gradient-to-br from-white to-indigo-50/40">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-indigo-900">
              From Superadmin
            </span>
            <div className="w-7 h-7 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center">
              <Warehouse className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1.5">
            <div className="flex flex-wrap items-baseline gap-2">
              <div className="font-oswald text-xl sm:text-2xl font-black text-indigo-950 tracking-tight">
                {(summary.current_total_depot_stock || 0).toLocaleString()} <span className="text-[10px] font-sans text-indigo-600 font-bold uppercase">Cases in Depot</span>
              </div>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800">
                Purchased: {(summary.total_purchased_from_superadmin_cases || 0).toLocaleString()}
              </span>
            </div>
            <div className="text-xs font-semibold text-indigo-700 mt-0.5 flex items-center gap-1 font-mono">
              <BadgeDollarSign className="w-3.5 h-3.5 text-indigo-600" />
              <span>৳{Number(summary.total_purchased_from_superadmin_value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <p className="text-[10px] text-indigo-800/80 mt-1 font-medium truncate">
              {summary.categories_count || categoryBreakdown.length} Categories • {(summary.current_total_depot_stock || 0).toLocaleString()} updated stock
            </p>
          </div>
        </div>

        {/* Card 2: Dispatched to Outlets */}
        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-emerald-200/90 shadow-xs relative overflow-hidden group hover:shadow-sm transition-shadow bg-gradient-to-br from-white to-emerald-50/30">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              Dispatched Outlets
            </span>
            <div className="w-7 h-7 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
              <Truck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1.5">
            <div className="font-oswald text-xl sm:text-2xl font-black text-emerald-900 tracking-tight">
              {summary.total_dispatched_units.toLocaleString()} <span className="text-[10px] font-sans text-emerald-600 font-bold uppercase">Cases</span>
            </div>
            <div className="text-xs font-semibold text-emerald-700 mt-0.5 flex items-center gap-1 font-mono">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>৳{Number(summary.total_dispatched_value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <p className="text-[10px] text-emerald-700/80 mt-1 truncate">
              Replenished on retail shelves
            </p>
          </div>
        </div>

        {/* Card 3: Pending / In Custody Buffer */}
        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-amber-200/90 shadow-xs relative overflow-hidden group hover:shadow-sm transition-shadow bg-gradient-to-br from-white to-amber-50/30">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-800">
              Pending Dispatch
            </span>
            <div className="w-7 h-7 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1.5">
            <div className="font-oswald text-xl sm:text-2xl font-black text-amber-900 tracking-tight">
              {summary.pending_outlet_dispatch_units.toLocaleString()} <span className="text-[10px] font-sans text-amber-600 font-bold uppercase">Cases</span>
            </div>
            <div className="text-xs font-semibold text-amber-700 mt-0.5 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>In territory buffer</span>
            </div>
            <p className="text-[10px] text-amber-700/80 mt-1 truncate">
              Awaiting outlet delivery
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs & Filtering Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-2.5 sm:p-3 flex flex-col md:flex-row items-center justify-between gap-2.5">
        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-xl w-full md:w-auto overflow-x-auto">
          <button
            onClick={() => setViewTab('superadmin-purchases')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              viewTab === 'superadmin-purchases'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Warehouse className="w-3.5 h-3.5 text-indigo-600" />
            <span>Superadmin Purchased Stock ({superadminPurchased.length})</span>
          </button>
        </div>

        {/* Search & Filter */}
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search product, category, outlet..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-slate-50/50"
            />
          </div>
        </div>
      </div>

      {/* VIEW TAB 0: Superadmin Purchased Stock & Categories */}
      {viewTab === 'superadmin-purchases' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="px-3.5 py-2.5 sm:px-4 sm:py-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Warehouse className="w-4 h-4 text-indigo-600" />
                <h2 className="text-sm sm:text-base font-bold text-slate-900 font-oswald tracking-tight uppercase">
                  Superadmin Stock Purchases & Category Inventory
                </h2>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Overview of beverage stock amounts and categories purchased from Superadmin central warehouse into your regional depot.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onRequestStock && (
                <button
                  onClick={() => onRequestStock()}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>Request More Stock</span>
                </button>
              )}
              <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-lg">
                {filteredSuperadminPurchased.length} SKUs Listed
              </span>
            </div>
          </div>

          {/* Category Filter Chips Bar */}
          {categoryBreakdown.length > 0 && (
            <div className="px-3.5 py-2 bg-slate-50/70 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1">
                <Tag className="w-2.5 h-2.5 text-slate-400" /> Category:
              </span>
              <button
                onClick={() => setSelectedCategoryFilter('ALL')}
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  selectedCategoryFilter === 'ALL'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                All Categories ({superadminPurchased.length})
              </button>
              {categoryBreakdown.map((cb) => (
                <button
                  key={cb.category}
                  onClick={() => setSelectedCategoryFilter(cb.category)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    selectedCategoryFilter.toLowerCase() === cb.category.toLowerCase()
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>{cb.category}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    selectedCategoryFilter.toLowerCase() === cb.category.toLowerCase()
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    {cb.total_purchased_cases} cs
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Mobile Superadmin Purchases Card List (< md) */}
          <div className="md:hidden p-3 space-y-3 bg-slate-50/50">
            {filteredSuperadminPurchased.length === 0 ? (
              <div className="py-10 text-center text-slate-400">
                <Warehouse className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="font-semibold text-xs text-slate-600">No products purchased from Superadmin found.</p>
              </div>
            ) : (
              filteredSuperadminPurchased.map((p) => {
                const hasDepotStock = p.current_depot_stock > 0;
                const isLowStock = p.current_depot_stock > 0 && p.current_depot_stock <= 15;
                return (
                  <div
                    key={p.product_id}
                    className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-2xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden p-1">
                          {p.image_url ? (
                            <img src={p.image_url} alt={p.brand} className="w-full h-full object-contain" />
                          ) : (
                            <Boxes className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 leading-tight truncate">
                            {p.brand} {p.flavor_variant}
                          </div>
                          <div className="text-xs font-medium text-slate-600 mt-0.5 truncate">
                            {p.size_volume || 'Standard'}
                            {p.packaging ? ` • ${p.packaging}` : ''}
                          </div>
                          <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E3EDE5] text-[#101B14] border border-[#B8CBBE]">
                            <Tag className="w-2.5 h-2.5" /> {p.category || p.brand}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                          !hasDepotStock
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : isLowStock
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {!hasDepotStock ? 'Out of Stock' : isLowStock ? 'Low Stock' : 'In Stock'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-2 border-t border-slate-100 text-xs">
                      <div>
                        <span className="text-slate-500">Purchased: </span>
                        <strong className="font-mono text-slate-900">{Number(p.total_cases_purchased || 0).toLocaleString()} cases</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Depot: </span>
                        <strong className="font-mono text-slate-900">{Number(p.current_depot_stock || 0).toLocaleString()} cases</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Rate: </span>
                        <strong className="font-mono text-slate-900">৳{Number(p.unit_supplier_price || 0).toFixed(2)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Value: </span>
                        <strong className="font-mono text-slate-900">৳{Number(p.total_purchase_spent || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openRefundModal(p)}
                      disabled={Number(p.current_depot_stock || 0) <= 0}
                      className="w-full py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Refund</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Superadmin Purchases Table (Desktop md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="py-3 px-4">Product Details</th>
                  <th className="py-3 px-3">Product Category</th>
                  <th className="py-3 px-3 text-center">Purchased from Superadmin</th>
                  <th className="py-3 px-3 text-right">Quantity Oz</th>
                  <th className="py-3 px-3 text-center">Current Depot Stock</th>
                  <th className="py-3 px-3 text-right">Wholesale Rate</th>
                  <th className="py-3 px-3 text-right">Purchase Value</th>
                  <th className="py-3 px-3 text-center">Inventory Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSuperadminPurchased.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      <Warehouse className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="font-semibold text-slate-600">No products purchased from Superadmin found.</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Submit a stock requisition to Superadmin to stock your regional depot.</p>
                    </td>
                  </tr>
                ) : (
                  filteredSuperadminPurchased.map((p) => {
                    const hasDepotStock = p.current_depot_stock > 0;
                    const isLowStock = p.current_depot_stock > 0 && p.current_depot_stock <= 15;

                    return (
                      <tr key={p.product_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                              {p.image_url ? (
                                <img src={p.image_url} alt={p.brand} className="w-full h-full object-contain" />
                              ) : (
                                <Boxes className="w-4 h-4 text-slate-400" />
                              )}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 leading-tight">
                                {p.brand} <span className="font-medium text-slate-600">{p.flavor_variant}</span>
                              </div>
                              <div className="text-xs font-medium text-slate-600 mt-0.5">
                                {p.size_volume || 'Standard'}
                                {p.packaging ? ` • ${p.packaging}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            <Tag className="w-3 h-3 text-indigo-500" />
                            <span>{p.category || 'Beverages'}</span>
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-center">
                          <div className="inline-flex flex-col items-center">
                            <span className="font-oswald text-sm font-black text-indigo-950 bg-indigo-50/70 border border-indigo-200 px-2.5 py-0.5 rounded-lg">
                              {p.purchased_stock} cases
                            </span>
                            <span className="text-[9px] font-mono text-emerald-600 font-semibold mt-0.5">
                              ✓ Fulfilled by Superadmin
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono font-bold text-[#1B4332] whitespace-nowrap">
                          {formatTotalOunces(p.current_depot_stock, p.size_volume)}
                        </td>

                        <td className="py-3.5 px-3 text-center">
                          <div className="inline-flex flex-col items-center">
                            <span className={`font-oswald text-sm font-black px-2.5 py-0.5 rounded-lg border ${
                              p.current_depot_stock === 0
                                ? 'text-rose-700 bg-rose-50 border-rose-200'
                                : isLowStock
                                ? 'text-amber-700 bg-amber-50 border-amber-200'
                                : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                            }`}>
                              {p.current_depot_stock} cases
                            </span>
                            <span className="text-[9px] text-slate-400 mt-0.5">
                              In Regional Depot
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono font-semibold text-slate-700">
                          ৳{Number(p.unit_price || 0).toFixed(2)}
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono font-black text-indigo-900">
                          ৳{Number(p.total_purchase_value || (Number(p.unit_price || 0) * p.purchased_stock)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>

                        <td className="py-3.5 px-3 text-center">
                          {p.current_depot_stock === 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              Out of Stock
                            </span>
                          ) : isLowStock ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              Low Stock ({p.current_depot_stock})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              In Stock
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openRefundModal(p)}
                            disabled={Number(p.current_depot_stock || 0) <= 0}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs inline-flex items-center gap-1 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title="Request a refund for this product from Superadmin"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Refund</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {refundSuccess && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{refundSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setRefundSuccess(null)}
            className="text-emerald-700 font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Small Animated Product Refund Request Modal */}
      {refundItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !refundSubmitting && setRefundItem(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-rose-400" />
                <div>
                  <h3 className="text-sm font-bold">Request Product Refund</h3>
                  <div className="text-[11px] text-slate-300">
                    {refundItem.brand} {refundItem.flavor_variant} ({refundItem.size_volume})
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !refundSubmitting && setRefundItem(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitProductRefund} className="p-5 space-y-3.5 text-xs">
              {refundError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                  {refundError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Current Product Count (Cases)
                  </label>
                  <input
                    type="number"
                    readOnly
                    value={currentCountInput}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 font-mono font-bold text-slate-700 cursor-not-allowed focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Cases to Refund *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, currentCountInput)}
                    value={refundQuantityInput}
                    onChange={(e) => setRefundQuantityInput(Math.max(1, parseInt(e.target.value, 10) || 0))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-bold text-rose-700 focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase text-emerald-700">Rate per Case</div>
                  <div className="font-mono font-bold text-slate-900">
                    ৳{Number(refundItem.unit_price ?? (refundItem as any).unit_supplier_price ?? 0).toFixed(2)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase text-emerald-700">Estimated Refund Amount</div>
                  <div className="font-mono font-black text-base text-emerald-800">
                    ৳{(
                      (Number(refundQuantityInput) || 0) *
                      Number(refundItem.unit_price ?? (refundItem as any).unit_supplier_price ?? 0)
                    ).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Proper Reasoning *
                </label>
                <textarea
                  rows={3}
                  required
                  value={refundReasonInput}
                  onChange={(e) => setRefundReasonInput(e.target.value)}
                  placeholder="Explain why these cases are being refunded (e.g., damaged packaging, near expiry, excess depot stock)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={refundSubmitting}
                  onClick={() => setRefundItem(null)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={refundSubmitting}
                  className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {refundSubmitting ? 'Submitting...' : 'Submit Refund Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SupplierStockSalesTracking;
