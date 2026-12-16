import React, { useState, useEffect, useMemo } from 'react';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { formatTotalOunces, calculateTotalOunces } from '../../utils/formatOunces';
import {
  TrendingUp,
  Filter,
  Calendar,
  Building2,
  Users,
  Package,
  Search,
  Download,
  RefreshCw,
  DollarSign,
  Boxes,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Layers,
  Receipt,
  Truck,
  AlertTriangle,
  SlidersHorizontal,
  Info,
  X,
  FileSpreadsheet,
  Store,
  Wallet,
  CreditCard,
  ShieldCheck,
  TrendingDown,
  UserCheck,
  Briefcase,
  MapPin,
  Compass,
  Crosshair,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Hash,
  ArrowRight,
} from 'lucide-react';

interface SupplierPurchaseLedgerRow {
  requisition_id: number;
  requisition_code: string;
  supplier_id: number;
  supplier_code?: string;
  supplier_name: string;
  district_name?: string;
  product_id: number;
  product_name: string;
  sku: string;
  brand: string;
  category?: string;
  packaging?: string;
  size_volume?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  status: string;
  purchase_date: string;
}

interface CommercialSummary {
  total_retail_revenue: number;
  total_outlet_gross_profit: number;
  total_wholesale_revenue: number;
  total_supplier_gross_profit: number;
  total_shelf_stock_units: number;
  total_central_depot_stock: number;
  total_supplier_depot_stock: number;
  total_units_sold: number;
  active_suppliers_count: number;
  active_outlets_count: number;
  total_psr_cases_sold?: number;
  total_psr_revenue?: number;
  total_sales_officers_count?: number;
  total_psrs_count?: number;
  total_psr_orders_count?: number;
}

interface OutletProductLedgerRow {
  outlet_id: number;
  outlet_name: string;
  city: string;
  location_address: string;
  supplier_id: number;
  supplier_name: string;
  product_id: number;
  brand: string;
  flavor_variant: string;
  sku: string;
  packaging: string;
  size_volume: string;
  category: string;
  image_url: string;
  supplier_buy_rate: number;
  outlet_wholesale_rate: number;
  retail_customer_mrp: number;
  supplier_unit_profit: number;
  outlet_unit_margin: number;
  outlet_margin_percent: number;
  current_shelf_stock: number;
  stock_status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  units_sold: number;
  revenue_generated: number;
  outlet_profit_earned: number;
}

interface SupplierTxnRow {
  transaction_id?: number;
  id?: number;
  supplier_id?: number;
  supplier_name?: string;
  outlet_id?: number;
  outlet_name?: string;
  transaction_type?: string;
  type?: string;
  reference_code?: string;
  amount?: number;
  quantity?: number;
  unit_price?: number;
  profit_amount?: number;
  supplier_profit_earned?: number;
  balance_after?: number;
  transaction_date?: string;
  created_at?: string;
  description?: string;
}

interface OutletSalesReceiptRow {
  sale_id?: number;
  id?: number;
  order_code?: string;
  sale_code?: string;
  outlet_id?: number;
  outlet_name?: string;
  product_id?: number;
  product_name?: string;
  brand?: string;
  flavor_variant?: string;
  customer_note?: string;
  customer_notes?: string;
  quantity?: number;
  unit_price?: number;
  total_amount?: number;
  estimated_outlet_profit?: number;
  outlet_margin_earned?: number;
  sale_date?: string;
  payment_method?: string;
}

interface RequisitionRow {
  requisition_id?: number;
  id?: number;
  requisition_code?: string;
  outlet_id?: number;
  outlet_name?: string;
  supplier_id?: number;
  supplier_name?: string;
  product_id?: number;
  product_name?: string;
  brand?: string;
  flavor_variant?: string;
  requested_quantity?: number;
  quantity?: number;
  urgency?: string;
  remarks?: string;
  outlet_remarks?: string;
  status?: string;
  created_at?: string;
  created_date?: string;
  dispatched_at?: string;
}

interface OutletItemUnderSupplier {
  outlet_id: number;
  outlet_name: string;
  city: string;
  location_address?: string;
  supplier_id?: number;
  supplier_name?: string;
  sub_route?: string;
  assigned_psr_id?: number;
}

interface PsrProductSale {
  product_id: number;
  product_name: string;
  total_cases_sold: number;
  total_amount: number;
  orders_count: number;
}

interface PsrSummary {
  id: number;
  psr_code: string;
  name: string;
  phone: string;
  email: string;
  sales_officer_id: number;
  sales_officer_name?: string;
  sales_officer_code?: string;
  supplier_id?: number;
  supplier_name?: string;
  sub_route: string;
  assigned_area: string;
  status: string;
  target_cases: number;
  target_sku_ounces?: string;
  target_product_id?: number;
  target_notes?: string;
  assigned_outlets_count: number;
  assigned_outlets?: Array<{
    outlet_id: number;
    outlet_name: string;
    branch_name: string;
    franchise_name: string;
    city: string;
    sub_route: string;
  }>;
  total_cases_sold: number;
  total_revenue: number;
  total_orders_count: number;
  achieved_cases: number;
  target_progress_pct: number;
  product_sales: PsrProductSale[];
}

interface SalesOfficerSummary {
  id: number;
  officer_code: string;
  name: string;
  phone: string;
  email: string;
  supplier_id: number;
  supplier_name?: string;
  district_id?: number;
  city: string;
  assigned_area: string;
  status: string;
  monthly_target: number;
  psr_count: number;
  psrs?: PsrSummary[];
  outlets_count?: number;
  total_cases_sold: number;
  total_revenue: number;
  total_orders_count: number;
}

interface PsrOrderRow {
  id: number;
  order_code: string;
  psr_id: number;
  psr_name: string;
  sales_officer_id: number;
  sales_officer_name?: string;
  sales_officer_code?: string;
  supplier_id?: number;
  supplier_name?: string;
  outlet_id: number;
  outlet_name: string;
  sub_route: string;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_amount: number;
  urgency: string;
  status: string;
  outlet_remarks?: string;
  psr_notes?: string;
  created_at: string;
  updated_at?: string;
}

interface SupplierOption {
  supplier_id: number;
  supplier_name?: string;
  business_name?: string;
  division_name?: string;
  phone_number?: string;
  wallet_balance?: number;
  depot_address?: string;
  trade_license_number?: string;
  bank_name?: string;
  bank_account_number?: string;
  bank_account_name?: string;
  mobile_banking_number?: string;
  outlet_count?: number;
  outlets_count?: number;
  outlets?: OutletItemUnderSupplier[];
  sales_officers_count?: number;
  sales_officers?: SalesOfficerSummary[];
  psrs_count?: number;
  psrs?: PsrSummary[];
  total_psr_cases_sold?: number;
  total_psr_revenue?: number;
  financial_pnl?: {
    procurement_spent: number;
    wholesale_revenue: number;
    wholesale_cogs: number;
    wholesale_gross_profit: number;
    profit_margin_pct: number;
    depot_inventory_value: number;
    depot_inventory_units: number;
    net_cash_flow: number;
  };
  procurement_spent?: number;
  wholesale_revenue?: number;
  wholesale_cogs?: number;
  wholesale_gross_profit?: number;
  profit_margin_pct?: number;
  depot_inventory_value?: number;
  depot_inventory_units?: number;
  net_cash_flow?: number;
  total_available_stock?: number;
  available_stocks?: SupplierStockItem[];
}

interface SupplierStockItem {
  supplier_id?: number;
  supplier_name?: string;
  product_id: number;
  brand: string;
  flavor_variant?: string;
  size_volume?: string;
  packaging?: string;
  sku?: string;
  current_stock: number;
  reserved_stock?: number;
  unit_price: number;
  total_value: number;
}

interface SupplierPurchasedProduct {
  supplier_id: number;
  product_id: number;
  product_name: string;
  sku: string;
  brand: string;
  flavor_variant?: string;
  size_volume?: string;
  packaging?: string;
  unit_supplier_price: number;
  retail_price: number;
  total_cases_purchased: number;
  total_purchase_spent: number;
  orders_count: number;
  last_purchase_date: string;
  current_depot_stock: number;
}

interface OutletOption {
  outlet_id: number;
  outlet_name: string;
  city: string;
  branch_name?: string;
  location_address?: string;
  supplier_id?: number;
  supplier_name?: string;
  sub_route?: string;
  assigned_psr_id?: number;
}

interface ProductOption {
  product_id: number;
  brand: string;
  flavor_variant: string;
  sku: string;
  retail_price: number;
  outlet_price: number;
  supplier_price: number;
}

// Robust currency and number formatting helper that never throws on undefined/null
export const formatMoney = (val: any): string => {
  if (val === null || val === undefined) return '0.00';
  const num = typeof val === 'number' ? val : parseFloat(String(val));
  return isNaN(num) ? '0.00' : num.toFixed(2);
};

export const SuperadminCommercialLogs: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Raw API Response Data
  const [summary, setSummary] = useState<CommercialSummary | null>(null);
  const [ledger, setLedger] = useState<OutletProductLedgerRow[]>([]);
  const [salesLogs, setSalesLogs] = useState<OutletSalesReceiptRow[]>([]);
  const [supplierTxns, setSupplierTxns] = useState<SupplierTxnRow[]>([]);
  const [requisitions, setRequisitions] = useState<RequisitionRow[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [salesOfficers, setSalesOfficers] = useState<SalesOfficerSummary[]>([]);
  const [psrs, setPsrs] = useState<PsrSummary[]>([]);
  const [psrOrders, setPsrOrders] = useState<PsrOrderRow[]>([]);
  const [outlets, setOutlets] = useState<OutletOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [supplierPurchasedProducts, setSupplierPurchasedProducts] = useState<SupplierPurchasedProduct[]>([]);
  const [supplierPurchaseLedger, setSupplierPurchaseLedger] = useState<SupplierPurchaseLedgerRow[]>([]);
  const [allSupplierInventory, setAllSupplierInventory] = useState<SupplierStockItem[]>([]);

  // Navigation Sub-tab
  const [activeSubTab, setActiveSubTab] = useState<
    'purchase_ledger' | 'master_hierarchy' | 'psr_orders' | 'matrix' | 'supplier_stocks' | 'supplier_txns' | 'outlet_sales' | 'requisitions'
  >('purchase_ledger');
  const [expandedPurchaseReqKeys, setExpandedPurchaseReqKeys] = useState<Record<string, boolean>>({});

  // Multi-Tier Filter States
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('ALL');
  const [selectedSalesOfficerId, setSelectedSalesOfficerId] = useState<string>('ALL');
  const [selectedPsrId, setSelectedPsrId] = useState<string>('ALL');
  const [selectedOutletId, setSelectedOutletId] = useState<string>('ALL');
  const [selectedProductId, setSelectedProductId] = useState<string>('ALL');
  const [selectedEntityType, setSelectedEntityType] = useState<
    'ALL' | 'SUPPLIER' | 'SALES_OFFICER' | 'PSR' | 'OUTLET' | 'PRODUCT'
  >('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [openCalendar, setOpenCalendar] = useState<'start' | 'end' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  // Selected row for audit details modal
  const [inspectedItem, setInspectedItem] = useState<{ type: string; data: any } | null>(null);

  // Helpers to get supplier name and outlet count
  const getSupplierDisplayName = (s: SupplierOption | undefined | null): string => {
    if (!s) return 'All Regional Suppliers';
    const name = (s.supplier_name && s.supplier_name.trim()) || (s.business_name && s.business_name.trim());
    if (name) return name;
    if (s.supplier_id) return `Supplier Hub #${s.supplier_id}`;
    return 'Regional Supplier Hub';
  };

  const getSupplierOutletCount = (s: SupplierOption | undefined | null): number => {
    if (!s) return 0;
    if (Array.isArray(s.outlets)) return s.outlets.length;
    if (s.outlets_count !== undefined && s.outlets_count !== null) return Number(s.outlets_count);
    if (s.outlet_count !== undefined && s.outlet_count !== null) return Number(s.outlet_count);
    return 0;
  };

  const getSupplierStockCount = (s: SupplierOption | undefined | null): number => {
    if (!s) return 0;
    if (s.total_available_stock !== undefined && s.total_available_stock !== null) return Number(s.total_available_stock);
    if (s.depot_inventory_units !== undefined && s.depot_inventory_units !== null) return Number(s.depot_inventory_units);
    if (Array.isArray(s.available_stocks)) {
      return s.available_stocks.reduce((sum, item) => sum + Number(item.current_stock || 0), 0);
    }
    return 0;
  };

  // Fetch Commercial Logs Telemetry from Backend API (loads full dataset once on mount)
  const fetchCommercialLogs = async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetch(`http://localhost:8080/api/admin/commercial-logs`);
      if (!res.ok) {
        throw new Error(`Failed to load commercial logs: HTTP ${res.status}`);
      }

      const data = await res.json();
      setSummary(data.summary || null);
      setLedger(data.outlet_product_ledger || []);
      setSalesLogs(data.outlet_sales_logs || []);
      setSupplierTxns(data.supplier_transactions || []);
      setRequisitions(data.outlet_requisitions || []);
      setSuppliers(data.suppliers || []);
      setSalesOfficers(data.sales_officers || []);
      setPsrs(data.psrs || []);
      setPsrOrders(data.psr_orders || []);
      setOutlets(data.outlets || []);
      setProducts(data.products || []);
      setSupplierPurchasedProducts(data.supplier_purchased_products || []);
      setSupplierPurchaseLedger(data.supplier_purchase_ledger || []);
      setAllSupplierInventory(data.all_supplier_inventory || []);
    } catch (err: any) {
      console.error('Error loading commercial logs:', err);
      setError(err.message || 'Unable to fetch commercial telemetry logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommercialLogs();
  }, []);

  // Handle Date Preset Changes
  const handleDatePreset = (preset: 'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH') => {
    setDatePreset(preset);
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

  // Reset all filters to default
  const handleResetFilters = () => {
    setSelectedSupplierId('ALL');
    setSelectedSalesOfficerId('ALL');
    setSelectedPsrId('ALL');
    setSelectedOutletId('ALL');
    setSelectedProductId('ALL');
    setSelectedEntityType('ALL');
    setStartDate('');
    setEndDate('');
    setDatePreset('ALL');
    setSearchQuery('');
  };

  // Currently active selected objects
  const activeSupplier = useMemo(() => {
    if (selectedSupplierId === 'ALL') return null;
    return suppliers.find((s) => String(s.supplier_id) === String(selectedSupplierId)) || null;
  }, [suppliers, selectedSupplierId]);

  const activeSalesOfficer = useMemo(() => {
    if (selectedSalesOfficerId === 'ALL') return null;
    return salesOfficers.find((so) => String(so.id) === String(selectedSalesOfficerId)) || null;
  }, [salesOfficers, selectedSalesOfficerId]);

  const activePsr = useMemo(() => {
    if (selectedPsrId === 'ALL') return null;
    return psrs.find((p) => String(p.id) === String(selectedPsrId)) || null;
  }, [psrs, selectedPsrId]);

  const activeOutlet = useMemo(() => {
    if (selectedOutletId === 'ALL') return null;
    return outlets.find((o) => String(o.outlet_id) === String(selectedOutletId)) || null;
  }, [outlets, selectedOutletId]);

  // Hierarchical cascading for Sales Officers
  const availableSalesOfficers = useMemo(() => {
    if (selectedSupplierId === 'ALL') return salesOfficers;
    return salesOfficers.filter((so) => String(so.supplier_id) === String(selectedSupplierId));
  }, [salesOfficers, selectedSupplierId]);

  // Hierarchical cascading for PSRs
  const availablePsrs = useMemo(() => {
    if (selectedSalesOfficerId !== 'ALL') {
      return psrs.filter((p) => String(p.sales_officer_id) === String(selectedSalesOfficerId));
    }
    if (selectedSupplierId !== 'ALL') {
      return psrs.filter((p) => String(p.supplier_id) === String(selectedSupplierId));
    }
    return psrs;
  }, [psrs, selectedSalesOfficerId, selectedSupplierId]);

  // Hierarchical cascading for Outlets
  const availableOutlets = useMemo(() => {
    if (selectedPsrId !== 'ALL') {
      const targetPsr = psrs.find((p) => String(p.id) === String(selectedPsrId));
      if (targetPsr?.assigned_outlets && targetPsr.assigned_outlets.length > 0) {
        const assignedIds = new Set(targetPsr.assigned_outlets.map((o) => o.outlet_id));
        return outlets.filter((o) => assignedIds.has(o.outlet_id));
      }
      return outlets.filter((o) => String(o.assigned_psr_id) === String(selectedPsrId));
    }
    if (selectedSalesOfficerId !== 'ALL') {
      const soPsrIds = new Set(
        psrs.filter((p) => String(p.sales_officer_id) === String(selectedSalesOfficerId)).map((p) => p.id)
      );
      const so = salesOfficers.find((s) => String(s.id) === String(selectedSalesOfficerId));
      return outlets.filter(
        (o) =>
          (o.assigned_psr_id && soPsrIds.has(o.assigned_psr_id)) ||
          (so?.assigned_area && (o as any).area && (o as any).area.toLowerCase() === so.assigned_area.toLowerCase())
      );
    }
    if (selectedSupplierId !== 'ALL') {
      const supIdNum = Number(selectedSupplierId);
      if (activeSupplier?.outlets && activeSupplier.outlets.length > 0) {
        return activeSupplier.outlets;
      }
      return outlets.filter((o) => Number(o.supplier_id) === supIdNum);
    }
    return outlets;
  }, [selectedPsrId, selectedSalesOfficerId, selectedSupplierId, psrs, salesOfficers, activeSupplier, outlets]);

  // Cascading change handlers
  const handleSupplierChange = (newSupId: string) => {
    setSelectedSupplierId(newSupId);
    setSelectedSalesOfficerId('ALL');
    setSelectedPsrId('ALL');
    setSelectedOutletId('ALL');
  };

  const handleSalesOfficerChange = (newSoId: string) => {
    setSelectedSalesOfficerId(newSoId);
    setSelectedPsrId('ALL');
    setSelectedOutletId('ALL');
  };

  const handlePsrChange = (newPsrId: string) => {
    setSelectedPsrId(newPsrId);
    setSelectedOutletId('ALL');
  };

  // Normalized search query
  const normalizedQuery = useMemo(() => searchQuery.trim().toLowerCase(), [searchQuery]);

  // Specific Filter Scope Derivations (Strict Single-Object Isolation)
  const validSupplierIds = useMemo(() => {
    if (selectedSupplierId !== 'ALL') {
      return new Set([Number(selectedSupplierId)]);
    }
    if (selectedSalesOfficerId !== 'ALL') {
      const so = salesOfficers.find((s) => String(s.id) === String(selectedSalesOfficerId));
      if (so && so.supplier_id) return new Set([Number(so.supplier_id)]);
    }
    if (selectedPsrId !== 'ALL') {
      const p = psrs.find((psr) => String(psr.id) === String(selectedPsrId));
      if (p && p.supplier_id) return new Set([Number(p.supplier_id)]);
    }
    if (selectedOutletId !== 'ALL') {
      const o = outlets.find((out) => String(out.outlet_id) === String(selectedOutletId));
      if (o && o.supplier_id) return new Set([Number(o.supplier_id)]);
    }
    return null;
  }, [selectedSupplierId, selectedSalesOfficerId, selectedPsrId, selectedOutletId, salesOfficers, psrs, outlets]);

  const validSalesOfficerIds = useMemo(() => {
    if (selectedSalesOfficerId !== 'ALL') {
      return new Set([Number(selectedSalesOfficerId)]);
    }
    if (selectedPsrId !== 'ALL') {
      const p = psrs.find((psr) => String(psr.id) === String(selectedPsrId));
      if (p && p.sales_officer_id) return new Set([Number(p.sales_officer_id)]);
    }
    if (selectedOutletId !== 'ALL') {
      const o = outlets.find((out) => String(out.outlet_id) === String(selectedOutletId));
      if (o?.assigned_psr_id) {
        const p = psrs.find((psr) => Number(psr.id) === Number(o.assigned_psr_id));
        if (p?.sales_officer_id) return new Set([Number(p.sales_officer_id)]);
      }
    }
    if (selectedSupplierId !== 'ALL') {
      return new Set(
        salesOfficers.filter((so) => String(so.supplier_id) === String(selectedSupplierId)).map((so) => Number(so.id))
      );
    }
    return null;
  }, [selectedSalesOfficerId, selectedPsrId, selectedOutletId, selectedSupplierId, psrs, outlets, salesOfficers]);

  const validPsrIds = useMemo(() => {
    if (selectedPsrId !== 'ALL') {
      return new Set([Number(selectedPsrId)]);
    }
    if (selectedOutletId !== 'ALL') {
      const o = outlets.find((out) => String(out.outlet_id) === String(selectedOutletId));
      if (o?.assigned_psr_id) return new Set([Number(o.assigned_psr_id)]);
      const targetPsrs = psrs.filter((p) => p.assigned_outlets?.some((out) => String(out.outlet_id) === String(selectedOutletId)));
      if (targetPsrs.length > 0) return new Set(targetPsrs.map((p) => Number(p.id)));
    }
    if (selectedSalesOfficerId !== 'ALL') {
      return new Set(
        psrs.filter((p) => String(p.sales_officer_id) === String(selectedSalesOfficerId)).map((p) => Number(p.id))
      );
    }
    if (selectedSupplierId !== 'ALL') {
      return new Set(
        psrs.filter((p) => String(p.supplier_id) === String(selectedSupplierId)).map((p) => Number(p.id))
      );
    }
    return null;
  }, [selectedPsrId, selectedOutletId, selectedSalesOfficerId, selectedSupplierId, outlets, psrs]);

  const validOutletIds = useMemo(() => {
    if (selectedOutletId !== 'ALL') {
      return new Set([Number(selectedOutletId)]);
    }
    if (selectedPsrId !== 'ALL' || selectedSalesOfficerId !== 'ALL' || selectedSupplierId !== 'ALL') {
      return new Set(availableOutlets.map((o) => Number(o.outlet_id)));
    }
    return null;
  }, [selectedOutletId, selectedPsrId, selectedSalesOfficerId, selectedSupplierId, availableOutlets]);

  const validProductIds = useMemo(() => {
    if (selectedProductId !== 'ALL') {
      return new Set([Number(selectedProductId)]);
    }
    return null;
  }, [selectedProductId]);

  // Filtered Hierarchy Suppliers (Strict Isolation: Only matching branches, zero extraneous parents/siblings)
  const filteredHierarchySuppliers = useMemo(() => {
    return suppliers.filter((sup) => {
      if (validSupplierIds && !validSupplierIds.has(Number(sup.supplier_id))) {
        return false;
      }

      let supOfficers = salesOfficers.filter((so) => Number(so.supplier_id) === Number(sup.supplier_id));
      if (validSalesOfficerIds) {
        supOfficers = supOfficers.filter((so) => validSalesOfficerIds.has(Number(so.id)));
      }
      if (
        (selectedSalesOfficerId !== 'ALL' || selectedPsrId !== 'ALL' || selectedOutletId !== 'ALL') &&
        supOfficers.length === 0
      ) {
        return false;
      }

      let supPsrs = psrs.filter((p) => Number(p.supplier_id) === Number(sup.supplier_id));
      if (validPsrIds) {
        supPsrs = supPsrs.filter((p) => validPsrIds.has(Number(p.id)));
      }
      if ((selectedPsrId !== 'ALL' || selectedOutletId !== 'ALL') && supPsrs.length === 0) {
        return false;
      }

      if (validProductIds) {
        const hasProductSale = supPsrs.some((p) =>
          p.product_sales?.some((ps) => validProductIds.has(Number(ps.product_id)))
        );
        const hasStock = allSupplierInventory.some(
          (item) => Number(item.supplier_id) === Number(sup.supplier_id) && validProductIds.has(Number(item.product_id))
        );
        if (!hasProductSale && !hasStock) return false;
      }

      if (normalizedQuery) {
        const supMatch =
          (sup.supplier_name || '').toLowerCase().includes(normalizedQuery) ||
          (sup.business_name || '').toLowerCase().includes(normalizedQuery) ||
          (sup.division_name || '').toLowerCase().includes(normalizedQuery) ||
          (sup.depot_address || '').toLowerCase().includes(normalizedQuery) ||
          String(sup.supplier_id).includes(normalizedQuery);

        const soMatch = supOfficers.some(
          (so) =>
            (so.name || '').toLowerCase().includes(normalizedQuery) ||
            (so.officer_code || '').toLowerCase().includes(normalizedQuery) ||
            (so.assigned_area || '').toLowerCase().includes(normalizedQuery) ||
            (so.city || '').toLowerCase().includes(normalizedQuery)
        );

        const psrMatch = supPsrs.some(
          (p) =>
            (p.name || '').toLowerCase().includes(normalizedQuery) ||
            (p.psr_code || '').toLowerCase().includes(normalizedQuery) ||
            (p.sub_route || '').toLowerCase().includes(normalizedQuery) ||
            p.assigned_outlets?.some((out) => (out.outlet_name || '').toLowerCase().includes(normalizedQuery)) ||
            p.product_sales?.some((ps) => (ps.product_name || '').toLowerCase().includes(normalizedQuery))
        );

        if (!supMatch && !soMatch && !psrMatch) return false;
      }

      return true;
    });
  }, [
    suppliers,
    salesOfficers,
    psrs,
    allSupplierInventory,
    validSupplierIds,
    validSalesOfficerIds,
    validPsrIds,
    validProductIds,
    selectedSalesOfficerId,
    selectedPsrId,
    selectedOutletId,
    normalizedQuery,
  ]);

  // Filtered Collections with Strict Single-Object Isolation
  const filteredPsrOrders = useMemo(() => {
    return psrOrders.filter((ord) => {
      if (validSupplierIds && !validSupplierIds.has(Number(ord.supplier_id))) {
        return false;
      }
      if (validSalesOfficerIds && !validSalesOfficerIds.has(Number(ord.sales_officer_id))) {
        return false;
      }
      if (validPsrIds && !validPsrIds.has(Number(ord.psr_id))) {
        return false;
      }
      if (validOutletIds && !validOutletIds.has(Number(ord.outlet_id))) {
        return false;
      }
      if (validProductIds && !validProductIds.has(Number(ord.product_id))) {
        return false;
      }
      if (startDate && ord.created_at && String(ord.created_at).slice(0, 10) < startDate) {
        return false;
      }
      if (endDate && ord.created_at && String(ord.created_at).slice(0, 10) > endDate) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        (ord.order_code || '').toLowerCase().includes(normalizedQuery) ||
        (ord.psr_name || '').toLowerCase().includes(normalizedQuery) ||
        (ord.outlet_name || '').toLowerCase().includes(normalizedQuery) ||
        (ord.product_name || '').toLowerCase().includes(normalizedQuery) ||
        (ord.sub_route || '').toLowerCase().includes(normalizedQuery) ||
        (ord.status || '').toLowerCase().includes(normalizedQuery)
      );
    });
  }, [psrOrders, validSupplierIds, validSalesOfficerIds, validPsrIds, validOutletIds, validProductIds, startDate, endDate, normalizedQuery]);

  // Filtered Ledger (Sub-tab: matrix)
  const filteredLedger = useMemo(() => {
    return ledger.filter((item) => {
      if (validSupplierIds && !validSupplierIds.has(Number(item.supplier_id))) {
        return false;
      }
      if (validOutletIds && !validOutletIds.has(Number(item.outlet_id))) {
        return false;
      }
      if (validProductIds && !validProductIds.has(Number(item.product_id))) {
        return false;
      }
      if (normalizedQuery === '') return true;
      return (
        item.outlet_name.toLowerCase().includes(normalizedQuery) ||
        item.brand.toLowerCase().includes(normalizedQuery) ||
        item.flavor_variant.toLowerCase().includes(normalizedQuery) ||
        item.sku.toLowerCase().includes(normalizedQuery) ||
        item.supplier_name.toLowerCase().includes(normalizedQuery) ||
        item.city.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [ledger, validSupplierIds, validOutletIds, validProductIds, normalizedQuery]);

  // Filtered Supplier Transactions
  const filteredSupplierTxns = useMemo(() => {
    return supplierTxns.filter((txn) => {
      if (validSupplierIds && !validSupplierIds.has(Number(txn.supplier_id))) {
        return false;
      }
      if (validOutletIds && txn.outlet_id && !validOutletIds.has(Number(txn.outlet_id))) {
        return false;
      }
      const txnDate = txn.transaction_date || txn.created_at;
      if (startDate && txnDate && String(txnDate).slice(0, 10) < startDate) {
        return false;
      }
      if (endDate && txnDate && String(txnDate).slice(0, 10) > endDate) {
        return false;
      }
      if (normalizedQuery === '') return true;
      const name = (txn.supplier_name || '').toLowerCase();
      const ref = (txn.reference_code || '').toLowerCase();
      const desc = (txn.description || '').toLowerCase();
      const type = (txn.transaction_type || txn.type || '').toLowerCase();
      return name.includes(normalizedQuery) || ref.includes(normalizedQuery) || desc.includes(normalizedQuery) || type.includes(normalizedQuery);
    });
  }, [supplierTxns, validSupplierIds, validOutletIds, startDate, endDate, normalizedQuery]);

  // Filtered Outlet Sales Receipts
  const filteredSalesLogs = useMemo(() => {
    return salesLogs.filter((sale) => {
      if (validOutletIds && !validOutletIds.has(Number(sale.outlet_id))) {
        return false;
      }
      if (validProductIds && !validProductIds.has(Number(sale.product_id))) {
        return false;
      }
      const sDate = sale.sale_date;
      if (startDate && sDate && String(sDate).slice(0, 10) < startDate) {
        return false;
      }
      if (endDate && sDate && String(sDate).slice(0, 10) > endDate) {
        return false;
      }
      if (normalizedQuery === '') return true;
      const code = (sale.sale_code || sale.order_code || '').toLowerCase();
      const outlet = (sale.outlet_name || '').toLowerCase();
      const prod = (sale.product_name || sale.brand || '').toLowerCase();
      const note = (sale.customer_notes || sale.customer_note || '').toLowerCase();
      return code.includes(normalizedQuery) || outlet.includes(normalizedQuery) || prod.includes(normalizedQuery) || note.includes(normalizedQuery);
    });
  }, [salesLogs, validOutletIds, validProductIds, startDate, endDate, normalizedQuery]);

  // Filtered Requisitions
  const filteredRequisitions = useMemo(() => {
    return requisitions.filter((req) => {
      if (validSupplierIds && req.supplier_id && !validSupplierIds.has(Number(req.supplier_id))) {
        return false;
      }
      if (validOutletIds && !validOutletIds.has(Number(req.outlet_id))) {
        return false;
      }
      if (validProductIds && !validProductIds.has(Number(req.product_id))) {
        return false;
      }
      const rDate = req.created_date || req.created_at;
      if (startDate && rDate && String(rDate).slice(0, 10) < startDate) {
        return false;
      }
      if (endDate && rDate && String(rDate).slice(0, 10) > endDate) {
        return false;
      }
      if (normalizedQuery === '') return true;
      const code = (req.requisition_code || '').toLowerCase();
      const outlet = (req.outlet_name || '').toLowerCase();
      const sup = (req.supplier_name || '').toLowerCase();
      const brand = (req.brand || req.product_name || '').toLowerCase();
      const status = (req.status || '').toLowerCase();
      return code.includes(normalizedQuery) || outlet.includes(normalizedQuery) || sup.includes(normalizedQuery) || brand.includes(normalizedQuery) || status.includes(normalizedQuery);
    });
  }, [requisitions, validSupplierIds, validOutletIds, validProductIds, startDate, endDate, normalizedQuery]);

  // Filtered Supplier Available Stocks
  const filteredSupplierStocks = useMemo(() => {
    return allSupplierInventory.filter((item) => {
      if (validSupplierIds && !validSupplierIds.has(Number(item.supplier_id))) {
        return false;
      }
      if (validProductIds && !validProductIds.has(Number(item.product_id))) {
        return false;
      }
      if (normalizedQuery === '') return true;
      const brand = (item.brand || '').toLowerCase();
      const flavor = (item.flavor_variant || '').toLowerCase();
      const sku = (item.sku || '').toLowerCase();
      const supplier = (item.supplier_name || '').toLowerCase();
      return brand.includes(normalizedQuery) || flavor.includes(normalizedQuery) || sku.includes(normalizedQuery) || supplier.includes(normalizedQuery);
    });
  }, [allSupplierInventory, validSupplierIds, validProductIds, normalizedQuery]);

  // Dynamic in-memory KPI Summary computed instantly from current active filters
  const computedSummary = useMemo(() => {
    const hasAnyFilter =
      selectedSupplierId !== 'ALL' ||
      selectedSalesOfficerId !== 'ALL' ||
      selectedPsrId !== 'ALL' ||
      selectedOutletId !== 'ALL' ||
      selectedProductId !== 'ALL' ||
      startDate !== '' ||
      endDate !== '';

    if (!hasAnyFilter && summary) {
      return summary;
    }

    const total_retail_revenue = filteredLedger.reduce((acc, row) => acc + (Number(row.revenue_generated) || 0), 0);
    const total_outlet_gross_profit = filteredLedger.reduce((acc, row) => acc + (Number(row.outlet_profit_earned) || 0), 0);
    const total_units_sold = filteredLedger.reduce((acc, row) => acc + (Number(row.units_sold) || 0), 0);
    const total_shelf_stock_units = filteredLedger.reduce((acc, row) => acc + (Number(row.current_shelf_stock) || 0), 0);

    const total_supplier_gross_profit = filteredSupplierTxns.reduce((acc, txn) => {
      const type = String(txn.transaction_type || txn.type || '').toUpperCase();
      if (type === 'OUTLET_SALE' || type === 'SO_BUFFER_SALE' || type === 'WHOLESALE_SALE') {
        return acc + (Number(txn.profit_amount ?? txn.supplier_profit_earned) || 0);
      }
      return acc;
    }, 0);

    const total_wholesale_revenue = filteredSupplierTxns.reduce((acc, txn) => {
      const type = String(txn.transaction_type || txn.type || '').toUpperCase();
      if (type === 'SO_BUFFER_SALE' || type === 'OUTLET_SALE' || type === 'WHOLESALE_SALE') {
        return acc + (Number(txn.amount) || 0);
      }
      return acc;
    }, 0);

    const total_psr_cases_sold = filteredPsrOrders.reduce((acc, ord) => acc + (Number(ord.quantity) || 0), 0);
    const total_psr_revenue = filteredPsrOrders.reduce((acc, ord) => acc + (Number(ord.total_amount) || 0), 0);
    const psrSet = new Set(filteredPsrOrders.map((ord) => ord.psr_id).filter(Boolean));
    const outletSet = new Set(filteredLedger.map((row) => row.outlet_id).filter(Boolean));
    const supplierSet = new Set(filteredLedger.map((row) => row.supplier_id).filter(Boolean));

    return {
      total_retail_revenue: total_retail_revenue || (summary?.total_retail_revenue ?? 0),
      total_outlet_gross_profit: total_outlet_gross_profit || (summary?.total_outlet_gross_profit ?? 0),
      total_wholesale_revenue: total_wholesale_revenue || (summary?.total_wholesale_revenue ?? 0),
      total_supplier_gross_profit: total_supplier_gross_profit || (summary?.total_supplier_gross_profit ?? 0),
      total_units_sold: total_units_sold || (summary?.total_units_sold ?? 0),
      total_shelf_stock_units: total_shelf_stock_units || (summary?.total_shelf_stock_units ?? 0),
      total_supplier_depot_stock: summary?.total_supplier_depot_stock ?? 0,
      total_central_depot_stock: summary?.total_central_depot_stock ?? 0,
      active_outlets_count: outletSet.size || (summary?.active_outlets_count ?? 0),
      active_suppliers_count: supplierSet.size || (summary?.active_suppliers_count ?? suppliers.length),
      total_psr_cases_sold,
      total_psr_revenue,
      total_sales_officers_count: availableSalesOfficers.length,
      total_psrs_count: psrSet.size || availablePsrs.length,
      total_psr_orders_count: filteredPsrOrders.length,
    };
  }, [
    summary,
    filteredLedger,
    filteredSupplierTxns,
    filteredPsrOrders,
    availableSalesOfficers,
    availablePsrs,
    selectedSupplierId,
    selectedSalesOfficerId,
    selectedPsrId,
    selectedOutletId,
    selectedProductId,
    startDate,
    endDate,
    suppliers.length,
  ]);

  const filteredPurchaseLedger = useMemo(() => {
    return supplierPurchaseLedger.filter((row) => {
      if (validSupplierIds && !validSupplierIds.has(Number(row.supplier_id))) {
        return false;
      }
      if (validProductIds && !validProductIds.has(Number(row.product_id))) {
        return false;
      }
      if (startDate || endDate) {
        const dStr = row.purchase_date ? String(row.purchase_date).slice(0, 10) : '';
        if (!dStr) return false;
        if (startDate && dStr < startDate) return false;
        if (endDate && dStr > endDate) return false;
      }
      if (normalizedQuery) {
        const hay = [
          row.supplier_name,
          row.requisition_code,
          row.product_name,
          row.sku,
          row.brand,
          row.status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [supplierPurchaseLedger, validSupplierIds, validProductIds, startDate, endDate, normalizedQuery]);

  const purchaseLedgerTotals = useMemo(() => {
    return filteredPurchaseLedger.reduce(
      (acc, r) => {
        acc.cases += Number(r.quantity || 0);
        acc.oz += calculateTotalOunces(r.quantity, r.size_volume);
        acc.worth += Number(r.total_price || 0);
        acc.reqIds.add(r.requisition_id);
        return acc;
      },
      { cases: 0, oz: 0, worth: 0, reqIds: new Set<number>() }
    );
  }, [filteredPurchaseLedger]);

  const groupedPurchaseLedger = useMemo(() => {
    type PurchaseGroup = {
      key: string;
      requisition_id: number;
      requisition_code: string;
      purchase_date: string;
      supplier_id: number;
      supplier_name: string;
      supplier_code?: string;
      district_name?: string;
      status: string;
      items: typeof filteredPurchaseLedger;
      totalCases: number;
      totalOz: number;
      totalAmount: number;
    };
    const map = new Map<string, PurchaseGroup>();
    filteredPurchaseLedger.forEach((row) => {
      const key = row.requisition_id
        ? `req-${row.requisition_id}`
        : `req-${row.requisition_code || 'none'}-sup-${row.supplier_id}`;
      let group = map.get(key);
      if (!group) {
        group = {
          key,
          requisition_id: row.requisition_id,
          requisition_code: row.requisition_code,
          purchase_date: row.purchase_date,
          supplier_id: row.supplier_id,
          supplier_name: row.supplier_name,
          supplier_code: row.supplier_code,
          district_name: row.district_name,
          status: row.status,
          items: [],
          totalCases: 0,
          totalOz: 0,
          totalAmount: 0,
        };
        map.set(key, group);
      }
      group.items.push(row);
      group.totalCases += Number(row.quantity || 0);
      group.totalOz += calculateTotalOunces(row.quantity, row.size_volume);
      group.totalAmount += Number(row.total_price || 0);
    });
    return Array.from(map.values());
  }, [filteredPurchaseLedger]);

  const filteredSoPsrRows = useMemo(() => {
    return psrs.filter((p) => {
      if (validSupplierIds && !validSupplierIds.has(Number(p.supplier_id))) return false;
      if (validSalesOfficerIds && !validSalesOfficerIds.has(Number(p.sales_officer_id))) return false;
      if (validPsrIds && !validPsrIds.has(Number(p.id))) return false;
      if (normalizedQuery) {
        const hay = [
          p.supplier_name,
          p.sales_officer_name,
          p.sales_officer_code,
          p.name,
          p.psr_code,
          p.sub_route,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [psrs, validSupplierIds, validSalesOfficerIds, validPsrIds, normalizedQuery]);

  // Export current table view as CSV
  const handleExportCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

    if (activeSubTab === 'purchase_ledger') {
      const headers = ['Purchase Date', 'Requisition Code', 'Supplier Name', 'Product', 'SKU', 'Quantity (Cases)', 'Unit Price (BDT)', 'Total Price (BDT)', 'Status'];
      csvContent += headers.map((h) => `"${h}"`).join(',') + '\n';
      filteredPurchaseLedger.forEach((r) => {
        const row = [
          r.purchase_date ? new Date(r.purchase_date).toLocaleDateString() : '',
          r.requisition_code || '',
          r.supplier_name || '',
          r.product_name || '',
          r.sku || '',
          r.quantity ?? 0,
          formatMoney(r.unit_price),
          formatMoney(r.total_price),
          r.status || '',
        ];
        csvContent += row.map((c) => `"${c}"`).join(',') + '\n';
      });
      downloadFile(csvContent, `fizzdrop-supplier-purchase-ledger-${timestamp}.csv`);
    } else if (activeSubTab === 'psr_orders') {
      const headers = ['Order Code', 'Date', 'Supplier Hub', 'Sales Officer', 'PSR Agent', 'Outlet Store', 'Sub-Route', 'Product Item', 'Quantity (Cases)', 'Unit Price (BDT)', 'Total (BDT)', 'Status', 'Urgency'];
      csvContent += headers.map((h) => `"${h}"`).join(',') + '\n';
      filteredPsrOrders.forEach((o) => {
        const row = [
          o.order_code,
          o.created_at || '',
          o.supplier_name || '',
          o.sales_officer_name || '',
          o.psr_name || '',
          o.outlet_name || '',
          o.sub_route || '',
          o.product_name || '',
          o.quantity,
          formatMoney(o.unit_price),
          formatMoney(o.total_amount),
          o.status,
          o.urgency,
        ];
        csvContent += row.map((c) => `"${c}"`).join(',') + '\n';
      });
      downloadFile(csvContent, `fizzdrop-psr-field-orders-${timestamp}.csv`);
    } else if (activeSubTab === 'master_hierarchy') {
      const headers = ['Supplier Name', 'Sales Officer', 'Officer Code', 'PSR Agent', 'PSR Code', 'Sub-Route', 'Target Cases', 'Achieved Cases', 'Total Sold Cases', 'Total PSR Revenue (BDT)', 'Assigned Outlets Count'];
      csvContent += headers.map((h) => `"${h}"`).join(',') + '\n';
      psrs.forEach((p) => {
        const row = [
          p.supplier_name || '',
          p.sales_officer_name || '',
          p.sales_officer_code || '',
          p.name,
          p.psr_code,
          p.sub_route,
          p.target_cases,
          p.achieved_cases,
          p.total_cases_sold,
          formatMoney(p.total_revenue),
          p.assigned_outlets_count,
        ];
        csvContent += row.map((c) => `"${c}"`).join(',') + '\n';
      });
      downloadFile(csvContent, `fizzdrop-master-supply-chain-team-${timestamp}.csv`);
    } else if (activeSubTab === 'matrix') {
      const headers = [
        'Outlet ID',
        'Outlet Name',
        'City',
        'Supplier Name',
        'Product Brand',
        'Variant',
        'SKU',
        'Packaging',
        'Supplier Buy Rate (BDT)',
        'Outlet Wholesale Rate (BDT)',
        'Retail MRP (BDT)',
        'Supplier Unit Profit (BDT)',
        'Outlet Unit Margin (BDT)',
        'Outlet Margin %',
        'Shelf Stock Units',
        'Units Sold',
        'Retail Revenue (BDT)',
        'Total Outlet Profit (BDT)',
      ];
      csvContent += headers.map((h) => `"${h}"`).join(',') + '\n';
      filteredLedger.forEach((r) => {
        const row = [
          r.outlet_id,
          r.outlet_name,
          r.city,
          r.supplier_name,
          r.brand,
          r.flavor_variant,
          r.sku,
          `${r.packaging} ${r.size_volume}`,
          formatMoney(r.supplier_buy_rate),
          formatMoney(r.outlet_wholesale_rate),
          formatMoney(r.retail_customer_mrp),
          formatMoney(r.supplier_unit_profit),
          formatMoney(r.outlet_unit_margin),
          `${formatMoney(r.outlet_margin_percent)}%`,
          r.current_shelf_stock,
          r.units_sold,
          formatMoney(r.revenue_generated),
          formatMoney(r.outlet_profit_earned),
        ];
        csvContent += row.map((cell) => `"${cell}"`).join(',') + '\n';
      });
      downloadFile(csvContent, `fizzdrop-commercial-matrix-${timestamp}.csv`);
    } else if (activeSubTab === 'supplier_stocks') {
      const headers = ['Supplier ID', 'Supplier Name', 'Product Brand', 'Variant', 'Packaging & Volume', 'SKU', 'Available Stock (Cases)', 'Unit Supplier Rate (BDT)', 'Stock Valuation (BDT)'];
      csvContent += headers.map((h) => `"${h}"`).join(',') + '\n';
      filteredSupplierStocks.forEach((s) => {
        const row = [
          s.supplier_id ?? '',
          s.supplier_name ?? '',
          s.brand,
          s.flavor_variant ?? '',
          `${s.packaging ?? ''} ${s.size_volume ?? ''}`.trim(),
          s.sku ?? '',
          s.current_stock,
          formatMoney(s.unit_price),
          formatMoney(s.total_value),
        ];
        csvContent += row.map((cell) => `"${cell}"`).join(',') + '\n';
      });
      downloadFile(csvContent, `fizzdrop-supplier-available-stocks-${timestamp}.csv`);
    } else if (activeSubTab === 'supplier_txns') {
      const headers = ['Txn ID', 'Supplier Name', 'Type', 'Reference Code', 'Amount (BDT)', 'Quantity', 'Profit (BDT)', 'Balance After (BDT)', 'Date', 'Description'];
      csvContent += headers.map((h) => `"${h}"`).join(',') + '\n';
      filteredSupplierTxns.forEach((t) => {
        const row = [
          t.transaction_id ?? t.id ?? '',
          t.supplier_name ?? '',
          t.transaction_type ?? t.type ?? '',
          t.reference_code ?? '',
          formatMoney(t.amount),
          t.quantity ?? '',
          formatMoney(t.profit_amount ?? t.supplier_profit_earned),
          formatMoney(t.balance_after),
          t.transaction_date ?? t.created_at ?? '',
          t.description ?? '',
        ];
        csvContent += row.map((cell) => `"${cell}"`).join(',') + '\n';
      });
      downloadFile(csvContent, `fizzdrop-supplier-transactions-${timestamp}.csv`);
    } else if (activeSubTab === 'outlet_sales') {
      const headers = ['Sale ID', 'Order Code', 'Outlet Name', 'Brand / Product', 'Variant', 'Qty', 'Unit Price', 'Total Amount', 'Outlet Profit', 'Sale Date', 'Customer Note'];
      csvContent += headers.map((h) => `"${h}"`).join(',') + '\n';
      filteredSalesLogs.forEach((s) => {
        const row = [
          s.sale_id ?? s.id ?? '',
          s.sale_code ?? s.order_code ?? '',
          s.outlet_name ?? '',
          s.product_name ?? `${s.brand || ''} ${s.flavor_variant || ''}`.trim(),
          s.flavor_variant ?? '',
          s.quantity ?? 1,
          formatMoney(s.unit_price),
          formatMoney(s.total_amount),
          formatMoney(s.estimated_outlet_profit ?? s.outlet_margin_earned),
          s.sale_date ?? '',
          s.customer_notes ?? s.customer_note ?? '',
        ];
        csvContent += row.map((cell) => `"${cell}"`).join(',') + '\n';
      });
      downloadFile(csvContent, `fizzdrop-outlet-sales-${timestamp}.csv`);
    } else {
      const headers = ['Req Code', 'Outlet Name', 'Supplier Name', 'Brand', 'Variant', 'Qty', 'Urgency', 'Status', 'Requested At', 'Dispatched At'];
      csvContent += headers.map((h) => `"${h}"`).join(',') + '\n';
      filteredRequisitions.forEach((req) => {
        const row = [
          req.requisition_code ?? '',
          req.outlet_name ?? '',
          req.supplier_name ?? '',
          req.brand ?? req.product_name ?? '',
          req.flavor_variant ?? '',
          req.requested_quantity ?? req.quantity ?? '',
          req.urgency ?? '',
          req.status ?? '',
          req.created_at ?? req.created_date ?? '',
          req.dispatched_at ?? '',
        ];
        csvContent += row.map((cell) => `"${cell}"`).join(',') + '\n';
      });
      downloadFile(csvContent, `fizzdrop-requisitions-${timestamp}.csv`);
    }
  };

  const downloadFile = (content: string, fileName: string) => {
    const encodedUri = encodeURI(content);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const hasActiveFilters =
    selectedSupplierId !== 'ALL' ||
    selectedSalesOfficerId !== 'ALL' ||
    selectedPsrId !== 'ALL' ||
    selectedOutletId !== 'ALL' ||
    selectedProductId !== 'ALL' ||
    selectedEntityType !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    searchQuery.trim() !== '';

  return (
    <div className="space-y-5">

      {/* 4 Reference-Style Summary KPI Cards (Superadmin Theme, No Graph) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#FFF9F0] rounded-xl border border-[#D9CBB8] p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#535E56] mb-2">
            <div className="w-7 h-7 rounded-lg bg-[#E3EDE5] border border-[#B8CBBE] text-[#101B14] flex items-center justify-center">
              <Calendar className="w-3.5 h-3.5" />
            </div>
            <span>Date period:</span>
          </div>
          <div className="text-sm font-black text-[#101B14] font-mono">
            {startDate || endDate
              ? `${startDate || '...'} - ${endDate || '...'}`
              : 'All Time'}
          </div>
          <div className="text-[10px] text-[#717E75] mt-1">
            {datePreset === 'ALL' ? 'Full ledger history' : `Preset: ${datePreset}`}
          </div>
        </div>

        <div className="bg-[#FFF9F0] rounded-xl border border-[#D9CBB8] p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#535E56] mb-2">
            <div className="w-7 h-7 rounded-lg bg-[#E3EDE5] border border-[#B8CBBE] text-[#101B14] flex items-center justify-center">
              <Package className="w-3.5 h-3.5" />
            </div>
            <span>Cases Purchased</span>
          </div>
          <div className="text-xl font-black text-[#101B14] font-mono">
            {purchaseLedgerTotals.cases.toLocaleString()}
          </div>
          <div className="text-[10px] text-emerald-700 font-bold mt-0.5">
            {purchaseLedgerTotals.reqIds.size} supplier orders ({filteredPurchaseLedger.length} lines)
          </div>
        </div>

        <div className="bg-[#FFF9F0] rounded-xl border border-[#D9CBB8] p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#535E56] mb-2">
            <div className="w-7 h-7 rounded-lg bg-[#E3EDE5] border border-[#B8CBBE] text-[#101B14] flex items-center justify-center">
              <DollarSign className="w-3.5 h-3.5" />
            </div>
            <span>Purchase Worth</span>
          </div>
          <div className="text-xl font-black text-[#101B14] font-mono">
            ৳{purchaseLedgerTotals.worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-emerald-700 font-bold mt-0.5">
            Retail rev: ৳{formatMoney(computedSummary?.total_retail_revenue ?? 0)}
          </div>
        </div>

        <div className="bg-[#FFF9F0] rounded-xl border border-[#D9CBB8] p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#535E56] mb-2">
            <div className="w-7 h-7 rounded-lg bg-[#E3EDE5] border border-[#B8CBBE] text-[#101B14] flex items-center justify-center">
              <Users className="w-3.5 h-3.5" />
            </div>
            <span>Network Scope</span>
          </div>
          <div className="text-xl font-black text-[#101B14] font-mono">
            {availableSalesOfficers.length} SOs • {filteredSoPsrRows.length} PSRs
          </div>
          <div className="text-[10px] text-[#535E56] font-semibold mt-0.5">
            {suppliers.length} suppliers • {computedSummary?.total_psr_cases_sold ?? 0} PSR cases sold
          </div>
        </div>
      </div>

      {/* Segmented Date Buttons (Reference Style) + Cascading Filters */}
      <div className="bg-[#FFF9F0] rounded-2xl border border-[#D9CBB8] shadow-xs p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#D9CBB8]">
          {/* Segmented Bar matching Reference Image: View All | Today | Yesterday | Week | Month */}
          <div className="inline-flex rounded-lg border border-[#D9CBB8] bg-white overflow-hidden self-start">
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
                  idx > 0 ? 'border-l border-[#D9CBB8]' : ''
                } ${
                  datePreset === item.key
                    ? 'bg-[#1B4332] text-white'
                    : 'bg-white text-[#101B14] hover:bg-[#E3EDE5]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {hasActiveFilters && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E3EDE5] text-[#101B14] border border-[#B8CBBE] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-700" /> Filtered View
              </span>
            )}
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#E3EDE5] text-[#101B14] font-semibold text-xs border border-[#D9CBB8] transition-all cursor-pointer"
              title="Export Current Table Records to CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>Export CSV</span>
            </button>
            <LoadingIndicator loading={loading} label="Syncing..." iconClassName="w-3.5 h-3.5" />
          </div>
        </div>

        {/* 6 Clean Cascading Selectors with Specific Object Focus */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {/* Specific Object Filter Scope */}
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Crosshair className="w-3 h-3 text-indigo-600" />
              <span>Target Object Focus</span>
            </label>
            <select
              value={selectedEntityType}
              onChange={(e) => setSelectedEntityType(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-indigo-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer"
            >
              <option value="ALL">🎯 All Objects</option>
              <option value="SUPPLIER">🏢 Suppliers Only</option>
              <option value="SALES_OFFICER">👔 Sales Officers Only</option>
              <option value="PSR">🛵 Field PSRs Only</option>
              <option value="OUTLET">🏪 Retail Outlets Only</option>
              <option value="PRODUCT">📦 Beverage SKUs Only</option>
            </select>
          </div>

          {/* 1. Supplier Selector */}
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Building2 className="w-3 h-3 text-indigo-500" />
              <span>1. Supplier Hub</span>
            </label>
            <select
              value={selectedSupplierId}
              onChange={(e) => handleSupplierChange(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer"
            >
              <option value="ALL">🏢 All Suppliers ({suppliers.length})</option>
              {suppliers.map((s) => (
                <option key={s.supplier_id} value={String(s.supplier_id)}>
                  {getSupplierDisplayName(s)}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Sales Officer Selector */}
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Briefcase className="w-3 h-3 text-blue-500" />
              <span>2. Sales Officer</span>
            </label>
            <select
              value={selectedSalesOfficerId}
              onChange={(e) => handleSalesOfficerChange(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer"
            >
              <option value="ALL">👔 All Sales Officers ({availableSalesOfficers.length})</option>
              {availableSalesOfficers.map((so) => (
                <option key={so.id} value={String(so.id)}>
                  {so.name} ({so.assigned_area || so.city})
                </option>
              ))}
            </select>
          </div>

          {/* 3. PSR Field Agent Selector */}
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
              <UserCheck className="w-3 h-3 text-teal-500" />
              <span>3. PSR Field Agent</span>
            </label>
            <select
              value={selectedPsrId}
              onChange={(e) => handlePsrChange(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all cursor-pointer"
            >
              <option value="ALL">🛵 All PSRs ({availablePsrs.length})</option>
              {availablePsrs.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name} ({p.sub_route || p.assigned_area})
                </option>
              ))}
            </select>
          </div>

          {/* 4. Retail Outlet Selector */}
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Store className="w-3 h-3 text-amber-500" />
              <span>4. Retail Outlet</span>
            </label>
            <select
              value={selectedOutletId}
              onChange={(e) => setSelectedOutletId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all cursor-pointer"
            >
              <option value="ALL">🏪 All Outlets ({availableOutlets.length})</option>
              {availableOutlets.map((o) => (
                <option key={o.outlet_id} value={String(o.outlet_id)}>
                  {o.outlet_name} ({o.city})
                </option>
              ))}
            </select>
          </div>

          {/* 5. Product SKU Selector */}
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Package className="w-3 h-3 text-purple-500" />
              <span>5. Product SKU</span>
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all cursor-pointer"
            >
              <option value="ALL">📦 All Products ({products.length})</option>
              {products.map((p) => (
                <option key={p.product_id} value={String(p.product_id)}>
                  {p.brand} {p.flavor_variant} ({p.sku})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Clean Controls Strip: Search & Custom Dates */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-2.5 pt-1">
          <div className="relative w-full md:max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search exact code, name, phone, area, route, or SKU..."
              className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="relative flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
            <span className="text-[10px] font-bold text-[#535E56] uppercase tracking-wider flex items-center gap-1">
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
                  ? 'bg-[#E3EDE5] border-[#1B4332] text-[#101B14] font-bold'
                  : 'bg-white border-[#D9CBB8] text-[#101B14] hover:bg-[#F5FAF7]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#1B4332]" />
              <span>{startDate ? new Date(startDate + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Select Start Date'}</span>
            </button>

            <span className="text-[#535E56] text-xs font-semibold">to</span>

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
                  ? 'bg-[#E3EDE5] border-[#1B4332] text-[#101B14] font-bold'
                  : 'bg-white border-[#D9CBB8] text-[#101B14] hover:bg-[#F5FAF7]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#1B4332]" />
              <span>{endDate ? new Date(endDate + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Select End Date'}</span>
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
                className="p-1.5 rounded-lg bg-white border border-[#D9CBB8] text-[#535E56] hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {openCalendar && (
              <div className="absolute right-0 top-full mt-2 z-50 w-72 rounded-2xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-xl p-3.5">
                <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-[#D9CBB8]">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                    className="p-1 rounded-lg bg-white border border-[#D9CBB8] text-[#101B14] hover:bg-[#E3EDE5] cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <div className="text-xs font-black text-[#101B14]">
                      {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </div>
                    <div className="text-[10px] font-semibold text-[#1B4332]">
                      {openCalendar === 'start' ? 'Pick Start Date' : 'Pick End Date'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                    className="p-1 rounded-lg bg-white border border-[#D9CBB8] text-[#101B14] hover:bg-[#E3EDE5] cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#535E56] mb-1">
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                    <div key={d} className="py-1">{d}</div>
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
                              ? 'bg-[#CFE0D2] text-[#101B14]'
                              : 'bg-white text-[#101B14] hover:bg-[#E3EDE5] border border-transparent hover:border-[#B8CBBE]'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    }
                    return cells;
                  })()}
                </div>

                <div className="mt-2.5 pt-2 border-t border-[#D9CBB8] flex items-center justify-between">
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
                    className="text-[11px] font-semibold text-[#535E56] hover:text-[#101B14] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Minimalist Active Scope Filter Chips (Only rendered when active) */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1 mr-1">
                <Filter className="w-3 h-3 text-emerald-600" /> Specific Filter Scope:
              </span>

              {selectedEntityType !== 'ALL' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 text-[11px] font-bold border border-indigo-200">
                  <span>Scope: {selectedEntityType.replace('_', ' ')}</span>
                  <button onClick={() => setSelectedEntityType('ALL')} className="hover:text-indigo-950 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {activeSupplier && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 text-[11px] font-semibold border border-indigo-200">
                  <span>Supplier: {getSupplierDisplayName(activeSupplier)}</span>
                  <button onClick={() => handleSupplierChange('ALL')} className="hover:text-indigo-950 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {activeSalesOfficer && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-800 text-[11px] font-semibold border border-blue-200">
                  <span>SO: {activeSalesOfficer.name}</span>
                  <button onClick={() => handleSalesOfficerChange('ALL')} className="hover:text-blue-950 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {activePsr && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-teal-50 text-teal-800 text-[11px] font-semibold border border-teal-200">
                  <span>PSR: {activePsr.name}</span>
                  <button onClick={() => handlePsrChange('ALL')} className="hover:text-teal-950 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {activeOutlet && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 text-[11px] font-semibold border border-amber-200">
                  <span>Outlet: {activeOutlet.outlet_name}</span>
                  <button onClick={() => setSelectedOutletId('ALL')} className="hover:text-amber-950 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedProductId !== 'ALL' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-purple-50 text-purple-800 text-[11px] font-semibold border border-purple-200">
                  <span>Product: {products.find((p) => String(p.product_id) === selectedProductId)?.brand}</span>
                  <button onClick={() => setSelectedProductId('ALL')} className="hover:text-purple-950 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {searchQuery && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-mono">
                  <span>"{searchQuery}"</span>
                  <button onClick={() => setSearchQuery('')} className="hover:text-slate-900 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] text-slate-400">Strict isolation active — zero extraneous objects shown</span>
              <button
                onClick={handleResetFilters}
                className="text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Tab Content Display */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <div className="w-8 h-8 border-3 border-indigo-600/20 border-t-indigo-600 rounded-full animate-spin" />
            <span className="text-xs font-medium text-slate-500">Querying master supply chain telemetry...</span>
          </div>
        ) : error ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto border border-rose-100">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">Telemetry Query Error</h3>
            <p className="text-xs text-rose-600 max-w-md mx-auto">{error}</p>
            <button
              onClick={fetchCommercialLogs}
              className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              Retry Connection
            </button>
          </div>
        ) : activeSubTab === 'purchase_ledger' ? (
          <div className="p-5 space-y-6 bg-[#FFF9F0]">
            {/* Plain Table 1: Supplier Purchases from Superadmin (Quantity, Price, Date) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-[#101B14]">
                    Supplier Goods Purchased from Superadmin
                  </h2>
                  <p className="text-[11px] text-[#535E56]">
                    Plain ledger showing which supplier bought goods, product, quantity (cases), unit &amp; total price, and purchase date.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#101B14] bg-[#E3EDE5] px-2.5 py-1 rounded-lg border border-[#B8CBBE]">
                  {groupedPurchaseLedger.length} orders ({filteredPurchaseLedger.length} products) • {purchaseLedgerTotals.cases.toLocaleString()} cases • ৳{purchaseLedgerTotals.worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>

              <div className="overflow-x-auto bg-white border border-[#D9CBB8]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#1B4332] text-white">
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Purchase Date</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Requisition</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Supplier &amp; District</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Order Quantity</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Quantity Oz</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Amount Spent</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupedPurchaseLedger.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 px-4 text-center text-xs text-[#535E56] border border-[#D9CBB8]">
                          No supplier purchase records match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      groupedPurchaseLedger.map((group) => {
                        const isExpanded = !!expandedPurchaseReqKeys[group.key];
                        return (
                          <React.Fragment key={group.key}>
                            <tr
                              onClick={() =>
                                setExpandedPurchaseReqKeys((prev) => ({
                                  ...prev,
                                  [group.key]: !prev[group.key],
                                }))
                              }
                              className="hover:bg-[#F5FAF7] transition-colors cursor-pointer"
                            >
                              <td className="py-2 px-3 font-mono text-[#101B14] border border-[#D9CBB8] whitespace-nowrap">
                                {group.purchase_date ? new Date(group.purchase_date).toLocaleDateString('en-GB') : '—'}
                              </td>
                              <td className="py-2 px-3 font-mono font-bold text-[#1B4332] border border-[#D9CBB8] whitespace-nowrap">
                                {group.requisition_code}
                              </td>
                              <td className="py-2 px-3 border border-[#D9CBB8]">
                                <div className="font-semibold text-[#101B14]">{group.supplier_name}</div>
                                <div className="text-[10px] font-mono text-[#535E56]">
                                  {group.supplier_code || `SUP-${group.supplier_id}`} (ID: {group.supplier_id}){group.district_name ? ` • ${group.district_name}` : ''}
                                </div>
                              </td>
                              <td className="py-2 px-3 border border-[#D9CBB8] whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedPurchaseReqKeys((prev) => ({
                                      ...prev,
                                      [group.key]: !prev[group.key],
                                    }));
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E3EDE5] hover:bg-[#D2E4D6] text-[#1B4332] border border-[#B8CBBE] font-mono font-bold text-xs transition cursor-pointer"
                                >
                                  <span>
                                    {group.totalCases.toLocaleString()} cases
                                    {group.items.length > 1 ? ` (${group.items.length} products)` : ''}
                                  </span>
                                  {isExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                </button>
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-[#1B4332] border border-[#D9CBB8] whitespace-nowrap">
                                {group.totalOz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-[#1B4332] border border-[#D9CBB8] whitespace-nowrap">
                                ৳{formatMoney(group.totalAmount)}
                              </td>
                              <td className="py-2 px-3 text-center border border-[#D9CBB8] whitespace-nowrap">
                                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#E3EDE5] text-[#101B14] border border-[#B8CBBE]">
                                  {group.status}
                                </span>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="bg-[#FAFDFB]">
                                <td colSpan={7} className="p-3 border border-[#D9CBB8]">
                                  <div className="overflow-x-auto border border-[#B8CBBE] rounded-lg bg-white">
                                    <table className="w-full text-left text-[11px] border-collapse">
                                      <thead>
                                        <tr className="bg-[#E3EDE5] text-[#101B14]">
                                          <th className="py-1.5 px-3 font-bold border-b border-[#B8CBBE]">Product, Size &amp; Category</th>
                                          <th className="py-1.5 px-3 font-bold border-b border-[#B8CBBE] text-right whitespace-nowrap">Quantity</th>
                                          <th className="py-1.5 px-3 font-bold border-b border-[#B8CBBE] text-right whitespace-nowrap">Quantity Oz</th>
                                          <th className="py-1.5 px-3 font-bold border-b border-[#B8CBBE] text-right whitespace-nowrap">Unit Price</th>
                                          <th className="py-1.5 px-3 font-bold border-b border-[#B8CBBE] text-right whitespace-nowrap">Amount Spent</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#E3EDE5]">
                                        {group.items.map((item, idx) => (
                                          <tr key={`${item.requisition_id}-${item.product_id}-${idx}`} className="hover:bg-[#F5FAF7]">
                                            <td className="py-1.5 px-3">
                                              <div className="font-semibold text-[#101B14]">{item.product_name}</div>
                                              <div className="text-[10px] font-mono text-[#535E56]">
                                                {item.sku}{item.size_volume ? ` • ${item.size_volume}` : ''}{item.packaging ? ` • ${item.packaging}` : ''}{item.category ? ` • ${item.category}` : ''}
                                              </div>
                                            </td>
                                            <td className="py-1.5 px-3 text-right font-mono font-bold text-[#101B14] whitespace-nowrap">
                                              {Number(item.quantity || 0).toLocaleString()} cases
                                            </td>
                                            <td className="py-1.5 px-3 text-right font-mono font-bold text-[#1B4332] whitespace-nowrap">
                                              {formatTotalOunces(item.quantity, item.size_volume)}
                                            </td>
                                            <td className="py-1.5 px-3 text-right font-mono text-[#535E56] whitespace-nowrap">
                                              ৳{formatMoney(item.unit_price)}
                                            </td>
                                            <td className="py-1.5 px-3 text-right font-mono font-bold text-[#1B4332] whitespace-nowrap">
                                              ৳{formatMoney(item.total_price)}
                                            </td>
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
                  {groupedPurchaseLedger.length > 0 && (
                    <tfoot>
                      <tr className="bg-[#E3EDE5] font-mono text-xs font-black text-[#101B14]">
                        <td colSpan={3} className="py-2 px-3 border border-[#D9CBB8] uppercase text-[10px]">
                          Total ({groupedPurchaseLedger.length} orders • {filteredPurchaseLedger.length} items)
                        </td>
                        <td className="py-2 px-3 border border-[#D9CBB8] whitespace-nowrap">
                          {purchaseLedgerTotals.cases.toLocaleString()} cases
                        </td>
                        <td className="py-2 px-3 text-right border border-[#D9CBB8] whitespace-nowrap text-[#1B4332]">
                          {purchaseLedgerTotals.oz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz
                        </td>
                        <td className="py-2 px-3 text-right border border-[#D9CBB8] whitespace-nowrap">
                          ৳{purchaseLedgerTotals.worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2 px-3 border border-[#D9CBB8]" />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>
        ) : activeSubTab === 'master_hierarchy' ? (
          /* =========================================================================
             SUB-TAB 1: MASTER SUPPLY CHAIN & PSR SALES HIERARCHY TREE
             Supplier -> Sales Officers -> PSRs -> Outlets & Products Sold
             ========================================================================= */
          <div className="p-5 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-oswald text-base font-bold uppercase tracking-wide text-slate-900 flex items-center gap-2">
                  <span>Supply Chain Master Tree & Field Product Sales</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
                    Master Data Access
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  Full multi-tier hierarchy: Regional Suppliers, Sales Officers under each supplier, Pre-Sales Officers (PSRs), allocated outlets, and individual product sales counts.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                  {filteredHierarchySuppliers.length} Suppliers
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-blue-50 text-blue-700 font-semibold border border-blue-200">
                  {salesOfficers.length} Sales Officers
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-teal-50 text-teal-700 font-semibold border border-teal-200">
                  {psrs.length} Field PSRs
                </span>
              </div>
            </div>

            {filteredHierarchySuppliers.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-xs">
                No suppliers found matching the active filters.
              </div>
            ) : (
              <div className="space-y-6">
                {filteredHierarchySuppliers.map((sup) => {
                  let supOfficers = salesOfficers.filter((so) => Number(so.supplier_id) === Number(sup.supplier_id));
                  if (validSalesOfficerIds) {
                    supOfficers = supOfficers.filter((so) => validSalesOfficerIds.has(Number(so.id)));
                  }
                  if (validPsrIds) {
                    supOfficers = supOfficers.filter((so) =>
                      psrs.some((p) => Number(p.sales_officer_id) === Number(so.id) && validPsrIds.has(Number(p.id)))
                    );
                  }
                  if (validOutletIds) {
                    supOfficers = supOfficers.filter((so) => {
                      const soPsrIds = new Set(psrs.filter((p) => Number(p.sales_officer_id) === Number(so.id)).map((p) => Number(p.id)));
                      return outlets.some((o) => validOutletIds.has(Number(o.outlet_id)) && o.assigned_psr_id && soPsrIds.has(Number(o.assigned_psr_id)));
                    });
                  }
                  if (validProductIds) {
                    supOfficers = supOfficers.filter((so) =>
                      psrs.some((p) => Number(p.sales_officer_id) === Number(so.id) && p.product_sales?.some((ps) => validProductIds.has(Number(ps.product_id))))
                    );
                  }
                  if (normalizedQuery) {
                    const supMatch =
                      (sup.supplier_name || '').toLowerCase().includes(normalizedQuery) ||
                      (sup.business_name || '').toLowerCase().includes(normalizedQuery) ||
                      (sup.division_name || '').toLowerCase().includes(normalizedQuery) ||
                      (sup.depot_address || '').toLowerCase().includes(normalizedQuery);

                    if (!supMatch) {
                      supOfficers = supOfficers.filter((so) => {
                        const soMatch =
                          (so.name || '').toLowerCase().includes(normalizedQuery) ||
                          (so.officer_code || '').toLowerCase().includes(normalizedQuery) ||
                          (so.city || '').toLowerCase().includes(normalizedQuery) ||
                          (so.assigned_area || '').toLowerCase().includes(normalizedQuery);
                        if (soMatch) return true;
                        const childPsrs = psrs.filter((p) => Number(p.sales_officer_id) === Number(so.id));
                        return childPsrs.some(
                          (p) =>
                            (p.name || '').toLowerCase().includes(normalizedQuery) ||
                            (p.psr_code || '').toLowerCase().includes(normalizedQuery) ||
                            (p.sub_route || '').toLowerCase().includes(normalizedQuery) ||
                            p.assigned_outlets?.some((out) => (out.outlet_name || '').toLowerCase().includes(normalizedQuery)) ||
                            p.product_sales?.some((ps) => (ps.product_name || '').toLowerCase().includes(normalizedQuery))
                        );
                      });
                    }
                  }

                  let supPsrs = psrs.filter((p) => Number(p.supplier_id) === Number(sup.supplier_id));
                  if (validSalesOfficerIds) {
                    supPsrs = supPsrs.filter((p) => validSalesOfficerIds.has(Number(p.sales_officer_id)));
                  }
                  if (validPsrIds) {
                    supPsrs = supPsrs.filter((p) => validPsrIds.has(Number(p.id)));
                  }
                  if (validOutletIds) {
                    supPsrs = supPsrs.filter((p) =>
                      p.assigned_outlets?.some((out) => validOutletIds.has(Number(out.outlet_id))) ||
                      outlets.some((o) => Number(o.assigned_psr_id) === Number(p.id) && validOutletIds.has(Number(o.outlet_id)))
                    );
                  }
                  if (validProductIds) {
                    supPsrs = supPsrs.filter((p) =>
                      p.product_sales?.some((ps) => validProductIds.has(Number(ps.product_id)))
                    );
                  }

                  const totalCasesSold = supPsrs.reduce((sum, p) => sum + (p.total_cases_sold || 0), 0);
                  const totalRev = supPsrs.reduce((sum, p) => sum + (p.total_revenue || 0), 0);

                  return (
                    <div
                      key={sup.supplier_id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/40 p-5 space-y-4 shadow-2xs hover:border-indigo-300 transition-all"
                    >
                      {/* Supplier Tier 1 Header */}
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200 bg-white p-4 rounded-xl border">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-600 text-white flex items-center justify-center font-bold text-lg shrink-0 shadow-xs">
                            <Building2 className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-oswald text-base font-bold text-slate-900 tracking-wide">
                                {getSupplierDisplayName(sup)}
                              </h4>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 border border-indigo-200">
                                {sup.division_name || 'Regional Hub'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                ID #{sup.supplier_id}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                              <span>Depot: <strong>{sup.depot_address || 'Regional Central Depot'}</strong></span>
                              <span>•</span>
                              <span>Phone: <strong>{sup.phone_number || 'N/A'}</strong></span>
                            </p>
                          </div>
                        </div>

                        {/* Supplier Quick Metrics */}
                        <div className="flex items-center gap-2 flex-wrap text-xs self-start lg:self-center">
                          <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-right">
                            <span className="text-[10px] text-slate-400 block font-bold uppercase">Depot Stock</span>
                            <span className="font-oswald font-black text-slate-800">
                              {getSupplierStockCount(sup)} cases
                            </span>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-right">
                            <span className="text-[10px] text-emerald-600 block font-bold uppercase">Commercial Wallet</span>
                            <span className="font-oswald font-black text-emerald-800">
                              ৳{formatMoney(sup.wallet_balance || 0)}
                            </span>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-right">
                            <span className="text-[10px] text-blue-600 block font-bold uppercase">PSR Cases Sold</span>
                            <span className="font-oswald font-black text-blue-800">
                              {totalCasesSold} cases (৳{formatMoney(totalRev)})
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Tier 2: Sales Officers Under this Supplier */}
                      <div className="space-y-3 pl-0 sm:pl-3">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                          <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                          <span>Sales Officers Under Supplier ({supOfficers.length})</span>
                        </div>

                        {supOfficers.length === 0 ? (
                          <div className="p-4 rounded-xl bg-white border border-dashed border-slate-200 text-center text-xs text-slate-400">
                            No Sales Officers registered under this regional supplier hub.
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {supOfficers.map((so) => {
                              let soPsrs = psrs.filter((p) => Number(p.sales_officer_id) === Number(so.id));
                              if (validPsrIds) {
                                soPsrs = soPsrs.filter((p) => validPsrIds.has(Number(p.id)));
                              }
                              if (validOutletIds) {
                                soPsrs = soPsrs.filter((p) =>
                                  p.assigned_outlets?.some((out) => validOutletIds.has(Number(out.outlet_id))) ||
                                  outlets.some((o) => Number(o.assigned_psr_id) === Number(p.id) && validOutletIds.has(Number(o.outlet_id)))
                                );
                              }
                              if (validProductIds) {
                                soPsrs = soPsrs.filter((p) =>
                                  p.product_sales?.some((ps) => validProductIds.has(Number(ps.product_id)))
                                );
                              }
                              if (normalizedQuery) {
                                const soMatch =
                                  (so.name || '').toLowerCase().includes(normalizedQuery) ||
                                  (so.officer_code || '').toLowerCase().includes(normalizedQuery) ||
                                  (so.city || '').toLowerCase().includes(normalizedQuery) ||
                                  (so.assigned_area || '').toLowerCase().includes(normalizedQuery);

                                if (!soMatch) {
                                  soPsrs = soPsrs.filter(
                                    (p) =>
                                      (p.name || '').toLowerCase().includes(normalizedQuery) ||
                                      (p.psr_code || '').toLowerCase().includes(normalizedQuery) ||
                                      (p.sub_route || '').toLowerCase().includes(normalizedQuery) ||
                                      p.assigned_outlets?.some((out) => (out.outlet_name || '').toLowerCase().includes(normalizedQuery)) ||
                                      p.product_sales?.some((ps) => (ps.product_name || '').toLowerCase().includes(normalizedQuery))
                                  );
                                }
                              }

                              const soCases = soPsrs.reduce((sum, p) => sum + (p.total_cases_sold || 0), 0);
                              const soRev = soPsrs.reduce((sum, p) => sum + (p.total_revenue || 0), 0);

                              return (
                                <div
                                  key={so.id}
                                  className="rounded-xl border border-slate-200/90 bg-white p-4 space-y-3 shadow-2xs"
                                >
                                  {/* SO Header Strip */}
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                                    <div className="flex items-center gap-2.5">
                                      <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                                        <Briefcase className="w-4 h-4" />
                                      </div>
                                      <div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <h5 className="font-bold text-slate-900 text-xs">
                                            {so.name}
                                          </h5>
                                          <span className="px-2 py-0.2 rounded-md text-[10px] font-mono font-bold bg-blue-100 text-blue-800 border border-blue-200">
                                            {so.officer_code}
                                          </span>
                                          <span className="px-2 py-0.2 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                                            {so.city} — {so.assigned_area}
                                          </span>
                                        </div>
                                        <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-2">
                                          <span>Phone: {so.phone}</span>
                                          <span>•</span>
                                          <span>Email: {so.email}</span>
                                          <span>•</span>
                                          <span>Monthly Target: ৳{formatMoney(so.monthly_target)}</span>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 self-start sm:self-auto text-xs">
                                      <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 font-bold border border-blue-100 text-[11px]">
                                        {soCases} Cases Sold by PSRs (৳{formatMoney(soRev)})
                                      </span>
                                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold border border-slate-200 text-[11px]">
                                        {soPsrs.length} Field PSRs
                                      </span>
                                    </div>
                                  </div>

                                  {/* Tier 3: PSRs Under this Sales Officer */}
                                  <div className="space-y-2.5 pt-1">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                                      <UserCheck className="w-3 h-3 text-teal-600" />
                                      <span>Pre-Sales Officers (PSRs) Under {so.name} ({soPsrs.length})</span>
                                    </span>

                                    {soPsrs.length === 0 ? (
                                      <div className="p-3 rounded-lg bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-400">
                                        No PSR field officers assigned under this Sales Officer.
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-1 gap-3">
                                        {soPsrs.map((psr) => {
                                          let psrSales = psr.product_sales || [];
                                          if (validProductIds) {
                                            psrSales = psrSales.filter((ps) => validProductIds.has(Number(ps.product_id)));
                                          }
                                          if (normalizedQuery) {
                                            const psrMatch =
                                              (psr.name || '').toLowerCase().includes(normalizedQuery) ||
                                              (psr.psr_code || '').toLowerCase().includes(normalizedQuery) ||
                                              (psr.sub_route || '').toLowerCase().includes(normalizedQuery);
                                            if (!psrMatch) {
                                              psrSales = psrSales.filter((ps) =>
                                                (ps.product_name || '').toLowerCase().includes(normalizedQuery)
                                              );
                                            }
                                          }

                                          let psrOutlets = psr.assigned_outlets || [];
                                          if (validOutletIds) {
                                            psrOutlets = psrOutlets.filter((out) => validOutletIds.has(Number(out.outlet_id)));
                                          }
                                          if (normalizedQuery) {
                                            const psrMatch =
                                              (psr.name || '').toLowerCase().includes(normalizedQuery) ||
                                              (psr.psr_code || '').toLowerCase().includes(normalizedQuery) ||
                                              (psr.sub_route || '').toLowerCase().includes(normalizedQuery);
                                            if (!psrMatch) {
                                              psrOutlets = psrOutlets.filter((out) =>
                                                (out.outlet_name || '').toLowerCase().includes(normalizedQuery)
                                              );
                                            }
                                          }

                                          return (
                                            <div
                                              key={psr.id}
                                              className="p-3.5 rounded-xl border border-teal-200/80 bg-teal-50/20 space-y-3 hover:border-teal-400 transition-all"
                                            >
                                              {/* PSR Information Header */}
                                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                  <div className="w-7 h-7 rounded-lg bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-xs shrink-0">
                                                    <UserCheck className="w-3.5 h-3.5" />
                                                  </div>
                                                  <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                      <span className="font-bold text-slate-900 text-xs">
                                                        {psr.name}
                                                      </span>
                                                      <span className="px-2 py-0.2 rounded-md text-[10px] font-mono font-bold bg-teal-100 text-teal-900 border border-teal-200">
                                                        {psr.psr_code}
                                                      </span>
                                                      <span className="px-2 py-0.2 rounded-md text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                                        {psr.status}
                                                      </span>
                                                    </div>
                                                    <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                                                      <span>Phone: {psr.phone}</span>
                                                      <span>•</span>
                                                      <span>Route: <strong className="text-slate-700">{psr.sub_route || 'Not assigned'}</strong></span>
                                                      <span>•</span>
                                                      <span>Area: {psr.assigned_area}</span>
                                                    </div>
                                                  </div>
                                                </div>

                                                {/* PSR Sales Metrics Total */}
                                                <div className="flex items-center gap-2 self-start sm:self-auto text-xs">
                                                  <div className="px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-right">
                                                    <span className="text-[9px] text-slate-400 block font-bold uppercase">Total Cases Sold</span>
                                                    <span className="font-oswald font-black text-teal-800 text-sm">
                                                      {psr.total_cases_sold} cases
                                                    </span>
                                                  </div>
                                                  <div className="px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-right">
                                                    <span className="text-[9px] text-slate-400 block font-bold uppercase">Total PSR Revenue</span>
                                                    <span className="font-oswald font-black text-emerald-700 text-sm">
                                                      ৳{formatMoney(psr.total_revenue)}
                                                    </span>
                                                  </div>
                                                </div>
                                              </div>

                                              {/* PSR Target Progress Bar */}
                                              {psr.target_cases > 0 && (
                                                <div className="p-2.5 rounded-lg bg-white border border-slate-200/80 space-y-1.5">
                                                  <div className="flex items-center justify-between text-[11px]">
                                                    <span className="font-medium text-slate-600 flex items-center gap-1">
                                                      <TargetIcon className="w-3 h-3 text-indigo-600" />
                                                      <span>Assigned Target: <strong>{psr.target_cases} cases</strong> ({psr.target_sku_ounces || 'All SKUs'})</span>
                                                    </span>
                                                    <span className="font-mono font-bold text-indigo-700 text-xs">
                                                      {psr.achieved_cases} of {psr.target_cases} cases ({psr.target_progress_pct}%)
                                                    </span>
                                                  </div>
                                                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                                    <div
                                                      className="h-full rounded-full bg-gradient-to-r from-teal-500 to-indigo-600 transition-all duration-500"
                                                      style={{ width: `${Math.min(100, Math.max(2, psr.target_progress_pct))}%` }}
                                                    />
                                                  </div>
                                                </div>
                                              )}

                                              {/* Products Sold Breakdown by this PSR */}
                                              <div className="space-y-1.5 pt-0.5">
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                                                  <Package className="w-3 h-3 text-blue-500" />
                                                  <span>Products Sold by {psr.name} ({psrSales.length} Beverage SKUs)</span>
                                                </span>

                                                {psrSales.length === 0 ? (
                                                  <div className="p-2 rounded-lg bg-white border border-dashed border-slate-200 text-[11px] text-slate-400 text-center">
                                                    {validProductIds || normalizedQuery ? 'No matching product orders found for this filter.' : 'No outlet orders booked by this PSR yet.'}
                                                  </div>
                                                ) : (
                                                  <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                                                    <table className="w-full text-left text-xs">
                                                      <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200">
                                                        <tr>
                                                          <th className="py-1.5 px-3">Beverage Product SKU</th>
                                                          <th className="py-1.5 px-3 text-right">Cases Sold</th>
                                                          <th className="py-1.5 px-3 text-right">Order Value (৳)</th>
                                                          <th className="py-1.5 px-3 text-center">Orders Count</th>
                                                        </tr>
                                                      </thead>
                                                      <tbody className="divide-y divide-slate-100">
                                                        {psrSales.map((ps) => (
                                                          <tr key={ps.product_id} className="hover:bg-slate-50">
                                                            <td className="py-1.5 px-3 font-semibold text-slate-900">
                                                              {ps.product_name}
                                                            </td>
                                                            <td className="py-1.5 px-3 text-right font-oswald font-black text-indigo-700">
                                                              {ps.total_cases_sold} <span className="text-[10px] font-sans font-normal text-slate-400">cases</span>
                                                            </td>
                                                            <td className="py-1.5 px-3 text-right font-mono font-bold text-emerald-700">
                                                              ৳{formatMoney(ps.total_amount)}
                                                            </td>
                                                            <td className="py-1.5 px-3 text-center font-semibold text-slate-600">
                                                              {ps.orders_count}
                                                            </td>
                                                          </tr>
                                                        ))}
                                                      </tbody>
                                                    </table>
                                                  </div>
                                                )}
                                              </div>

                                              {/* Allocated Outlets to this PSR */}
                                              <div className="space-y-1 pt-0.5">
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                                                  <Store className="w-3 h-3 text-amber-600" />
                                                  <span>Allocated Retail Outlets ({psrOutlets.length} Shops)</span>
                                                </span>

                                                {psrOutlets.length === 0 ? (
                                                  <span className="text-[11px] text-slate-400 italic block">
                                                    {validOutletIds || normalizedQuery ? 'No matching retail outlets found for this filter.' : 'No retail outlets allocated to this PSR yet.'}
                                                  </span>
                                                ) : (
                                                  <div className="flex items-center gap-1.5 flex-wrap">
                                                    {psrOutlets.map((shop) => (
                                                      <span
                                                        key={shop.outlet_id}
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-800 shadow-2xs"
                                                      >
                                                        <Store className="w-3 h-3 text-amber-500" />
                                                        <span>{shop.outlet_name} ({shop.branch_name || shop.city})</span>
                                                        {shop.sub_route && (
                                                          <span className="text-[9px] text-slate-400 font-mono">[{shop.sub_route}]</span>
                                                        )}
                                                      </span>
                                                    ))}
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeSubTab === 'psr_orders' ? (
          /* =========================================================================
             SUB-TAB 2: PSR FIELD ORDERS AUDIT LOG
             Line-item audit of every single field visit order taken by PSRs
             ========================================================================= */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Order Code</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Supplier Hub</th>
                  <th className="py-3 px-4">Sales Officer</th>
                  <th className="py-3 px-4">PSR Agent</th>
                  <th className="py-3 px-4">Outlet Store</th>
                  <th className="py-3 px-4">Beverage Product</th>
                  <th className="py-3 px-3 text-right">Cases</th>
                  <th className="py-3 px-3 text-right">Unit Price</th>
                  <th className="py-3 px-4 text-right">Total (৳)</th>
                  <th className="py-3 px-3 text-center">Urgency</th>
                  <th className="py-3 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPsrOrders.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-slate-400">
                      No PSR field orders match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredPsrOrders.map((ord) => (
                    <tr
                      key={ord.id}
                      className="hover:bg-indigo-50/30 transition-colors group cursor-pointer"
                      onClick={() => setInspectedItem({ type: 'psr_order', data: ord })}
                    >
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-orange-600">
                          {ord.order_code}
                        </span>
                        <div className="text-[10px] text-slate-400">#{ord.id}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-500 text-[11px] font-mono">
                        {ord.created_at ? new Date(ord.created_at).toLocaleString() : 'Just now'}
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">
                        {ord.supplier_name || 'Dhaka Metropolitan Hub'}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {ord.sales_officer_name || 'Sales Officer'}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span>{ord.psr_name || 'PSR Agent'}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900 block">{ord.outlet_name}</span>
                        {ord.sub_route && (
                          <span className="text-[10px] text-slate-400 font-mono block">{ord.sub_route}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {ord.product_name}
                      </td>
                      <td className="py-3 px-3 text-right font-oswald text-sm font-black text-indigo-700">
                        {ord.quantity}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700">
                        ৳{formatMoney(ord.unit_price)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 text-sm">
                        ৳{formatMoney(ord.total_amount)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            ord.urgency === 'HIGH' || ord.urgency === 'CRITICAL'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {ord.urgency || 'NORMAL'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            ord.status === 'DELIVERED' || ord.status === 'DISPATCHED'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : ord.status === 'APPROVED_BY_SO'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {ord.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : activeSubTab === 'matrix' ? (
          /* =========================================================================
             SUB-TAB 3: OUTLET PRODUCT PERFORMANCE MATRIX (Profit, Stocks, Price)
             ========================================================================= */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Franchise Outlet</th>
                  <th className="py-3 px-4">Beverage Product</th>
                  <th className="py-3 px-3 text-right">Supplier Buy Rate</th>
                  <th className="py-3 px-3 text-right">Wholesale Rate</th>
                  <th className="py-3 px-3 text-right">Retail MRP</th>
                  <th className="py-3 px-3 text-right">Supplier Unit Profit</th>
                  <th className="py-3 px-3 text-right">Outlet Margin</th>
                  <th className="py-3 px-3 text-center">Shelf Stock</th>
                  <th className="py-3 px-3 text-right">Sold Qty</th>
                  <th className="py-3 px-3 text-right">Retail Revenue</th>
                  <th className="py-3 px-4 text-right">Total Outlet Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLedger.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-400">
                      No commercial records match the selected supplier, outlet, or date filters.
                    </td>
                  </tr>
                ) : (
                  filteredLedger.map((row) => (
                    <tr
                      key={`${row.outlet_id}-${row.product_id}`}
                      className="hover:bg-indigo-50/30 transition-colors group cursor-pointer"
                      onClick={() => setInspectedItem({ type: 'matrix', data: row })}
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                          <span>{row.outlet_name}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <span>{row.city}</span>
                          <span>•</span>
                          <span className="text-indigo-600 truncate max-w-[140px]" title={row.supplier_name}>
                            {row.supplier_name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{row.brand} {row.flavor_variant}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {row.sku} • {row.size_volume} {row.packaging}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-600">
                        ৳{formatMoney(row.supplier_buy_rate)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-slate-800">
                        ৳{formatMoney(row.outlet_wholesale_rate)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                        ৳{formatMoney(row.retail_customer_mrp)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-indigo-700">
                        +৳{formatMoney(row.supplier_unit_profit)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-teal-700">
                        +৳{formatMoney(row.outlet_unit_margin)}{' '}
                        <span className="text-[10px] font-normal text-slate-400">({formatMoney(row.outlet_margin_percent)}%)</span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            row.stock_status === 'OUT_OF_STOCK'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : row.stock_status === 'LOW_STOCK'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {row.current_shelf_stock} units
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-oswald text-sm font-black text-slate-800">
                        {row.units_sold}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                        ৳{formatMoney(row.revenue_generated)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-teal-700 text-sm">
                        ৳{formatMoney(row.outlet_profit_earned)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : activeSubTab === 'supplier_stocks' ? (
          /* =========================================================================
             SUB-TAB 4: SUPPLIER AVAILABLE STOCKS
             ========================================================================= */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Regional Supplier Hub</th>
                  <th className="py-3 px-4">Beverage Product SKU</th>
                  <th className="py-3 px-3 text-center">Health</th>
                  <th className="py-3 px-3 text-right">Available Depot Cases</th>
                  <th className="py-3 px-3 text-right">Quantity Oz</th>
                  <th className="py-3 px-3 text-right">Supplier Unit Buy Rate</th>
                  <th className="py-3 px-4 text-right">Stock Valuation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSupplierStocks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No supplier stocks found matching the active filters.
                    </td>
                  </tr>
                ) : (
                  filteredSupplierStocks.map((item, idx) => (
                    <tr
                      key={`${item.supplier_id}-${item.product_id}-${idx}`}
                      className="hover:bg-indigo-50/30 transition-colors"
                    >
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {item.supplier_name || 'Regional Supplier Depot'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{item.brand} {item.flavor_variant}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {item.sku} • {item.size_volume} {item.packaging}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            item.current_stock === 0
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : item.current_stock <= 20
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {item.current_stock === 0 ? 'Out of Stock' : item.current_stock <= 20 ? 'Low Stock' : 'In Stock'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-oswald text-sm font-black text-slate-900">
                        {item.current_stock} cases
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#1B4332] whitespace-nowrap">
                        {formatTotalOunces(item.current_stock, item.size_volume)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700">
                        ৳{formatMoney(item.unit_price)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 text-sm">
                        ৳{formatMoney(item.total_value)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : activeSubTab === 'supplier_txns' ? (
          /* =========================================================================
             SUB-TAB 5: SUPPLIER TRANSACTIONS & PROFIT LOGS
             ========================================================================= */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Txn Code</th>
                  <th className="py-3 px-4">Supplier Hub</th>
                  <th className="py-3 px-4">Type & Nature</th>
                  <th className="py-3 px-4">Details / Description</th>
                  <th className="py-3 px-3 text-right">Amount (৳)</th>
                  <th className="py-3 px-3 text-right">Profit Earned</th>
                  <th className="py-3 px-4 text-right">Wallet Balance After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSupplierTxns.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No supplier transactions match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredSupplierTxns.map((t, idx) => (
                    <tr
                      key={t.transaction_id || t.id || idx}
                      className="hover:bg-indigo-50/30 transition-colors group cursor-pointer"
                      onClick={() => setInspectedItem({ type: 'supplier_txn', data: t })}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-indigo-700">
                        {t.reference_code || `TXN-${t.transaction_id || t.id}`}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {t.supplier_name || 'Regional Supplier Depot'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                          {t.transaction_type || t.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 truncate max-w-[240px]" title={t.description}>
                        {t.description || '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                        ৳{formatMoney(t.amount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                        +৳{formatMoney(t.profit_amount ?? t.supplier_profit_earned)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-600">
                        ৳{formatMoney(t.balance_after)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : activeSubTab === 'outlet_sales' ? (
          /* =========================================================================
             SUB-TAB 6: OUTLET CUSTOMER SALES RECEIPTS
             ========================================================================= */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Receipt / Order</th>
                  <th className="py-3 px-4">Franchise Outlet</th>
                  <th className="py-3 px-4">Product Purchased</th>
                  <th className="py-3 px-3 text-center">Qty</th>
                  <th className="py-3 px-3 text-right">Unit MRP</th>
                  <th className="py-3 px-3 text-right">Total Paid</th>
                  <th className="py-3 px-4 text-right">Outlet Margin Earned</th>
                  <th className="py-3 px-4">Sale Date & Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSalesLogs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      No customer sales receipts match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredSalesLogs.map((sale, idx) => (
                    <tr
                      key={sale.sale_id || sale.id || idx}
                      className="hover:bg-indigo-50/30 transition-colors group cursor-pointer"
                      onClick={() => setInspectedItem({ type: 'sale', data: sale })}
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-indigo-700">
                          {sale.sale_code || sale.order_code || `SL-${sale.id || sale.sale_id || 'TXN'}`}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span>{sale.outlet_name || 'Outlet Branch'}</span>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {sale.product_name || `${sale.brand || ''} ${sale.flavor_variant || ''}`.trim() || 'Beverage Product'}
                      </td>
                      <td className="py-3 px-3 text-center font-oswald text-sm font-black text-slate-800">
                        {sale.quantity ?? 1}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700">
                        ৳{formatMoney(sale.unit_price)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                        ৳{formatMoney(sale.total_amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-teal-700 text-sm">
                        +৳{formatMoney(sale.estimated_outlet_profit ?? sale.outlet_margin_earned)}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">
                        {sale.sale_date ? new Date(sale.sale_date).toLocaleString() : 'N/A'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* =========================================================================
             SUB-TAB 7: REQUISITIONS & BUFFER STOCKS
             ========================================================================= */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Req Code</th>
                  <th className="py-3 px-4">Franchise Outlet</th>
                  <th className="py-3 px-4">Responsible Supplier</th>
                  <th className="py-3 px-4">Beverage Product</th>
                  <th className="py-3 px-3 text-center">Requested Quantity</th>
                  <th className="py-3 px-3 text-center">Urgency</th>
                  <th className="py-3 px-3 text-center">Dispatch Status</th>
                  <th className="py-3 px-4">Requested Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequisitions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      No stock requisitions found matching the active filters.
                    </td>
                  </tr>
                ) : (
                  filteredRequisitions.map((req, idx) => (
                    <tr
                      key={req.requisition_id || req.id || idx}
                      className="hover:bg-indigo-50/30 transition-colors group cursor-pointer"
                      onClick={() => setInspectedItem({ type: 'requisition', data: req })}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-indigo-700">
                        {req.requisition_code || `REQ-${req.id || req.requisition_id}`}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {req.outlet_name || 'Outlet Branch'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {req.supplier_name || 'Pending Hub Allotment'}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {req.brand || req.product_name || 'Beverage Product'} {req.flavor_variant || ''}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-indigo-700">
                        {req.requested_quantity ?? req.quantity ?? 0} cases
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            req.urgency === 'CRITICAL'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : req.urgency === 'URGENT'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {req.urgency || 'STANDARD'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            req.status === 'FULFILLED' || req.status === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : req.status === 'DISPATCHED'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {req.status || 'PENDING'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">
                        {req.created_at || req.created_date ? new Date(req.created_at || req.created_date!).toLocaleDateString() : 'N/A'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Row Inspection Audit Modal */}
      {inspectedItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl p-6 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">
                  Audit Telemetry Record Details ({inspectedItem.type.toUpperCase()})
                </h3>
              </div>
              <button
                onClick={() => setInspectedItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[70vh] overflow-y-auto space-y-2 text-xs">
              {Object.entries(inspectedItem.data).map(([key, val]) => (
                <div key={key} className="flex items-start justify-between py-1.5 border-b border-slate-100">
                  <span className="font-mono text-slate-400 capitalize">{key.replace(/_/g, ' ')}:</span>
                  <span className="font-semibold text-slate-900 text-right max-w-[260px] truncate">
                    {typeof val === 'number'
                      ? key.includes('rate') || key.includes('price') || key.includes('amount') || key.includes('revenue') || key.includes('profit') || key.includes('margin') || key.includes('cost')
                        ? `৳${formatMoney(val)}`
                        : val.toString()
                      : typeof val === 'object' && val !== null
                      ? JSON.stringify(val)
                      : String(val ?? 'N/A')}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setInspectedItem(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800"
              >
                Close Audit View
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Target Icon Helper Component
const TargetIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);
