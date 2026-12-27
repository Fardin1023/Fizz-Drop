import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import React, { useState, useEffect } from 'react';
import {
  Boxes,
  Gift,
  Plus,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  MapPin,
  Package,
  Layers,
  ArrowRight,
  ClipboardList,
  Store,
  DollarSign,
  Truck,
  Sparkles,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Trash2,
  Edit2,
  GitFork,
  User,
  ShieldCheck,
  ArrowDownRight,
  Award,
  UserCheck,
  Users,
} from 'lucide-react';
import { TradeOfferFreeProductsSection } from './TradeOfferFreeProductsSection';

interface FreeStockAllocation {
  id: number;
  offer_id?: number;
  offer_title?: string;
  district_id: number;
  district_name: string;
  division_name: string;
  product_id: number;
  product_name: string;
  sku?: string;
  category?: string;
  offered_cases: number;
  supplied_cases: number;
  remaining_cases: number;
  unit_value: number;
  total_offered_value: number;
  total_supplied_value: number;
  remaining_value: number;
  status: string;
  notes?: string;
  created_at: string;
}

interface FreeStockTransaction {
  id: number;
  free_stock_id?: number;
  offer_id?: number;
  offer_title?: string;
  requisition_code: string;
  district_id?: number;
  district_name?: string;
  outlet_id: number;
  outlet_name: string;
  supplier_id?: number;
  supplier_name?: string;
  sales_officer_id?: number;
  sales_officer_name?: string;
  psr_id?: number;
  psr_name?: string;
  sub_route?: string;
  remaining_cases?: number;
  echelon_stage?: string;
  product_id: number;
  product_name: string;
  cases_supplied: number;
  unit_value: number;
  total_value: number;
  status: string;
  transaction_date: string;
}

interface ProductRemainingSummary {
  product_id: number;
  product_name: string;
  sku: string;
  category: string;
  unit_value: number;
  offered_cases: number;
  supplied_cases: number;
  remaining_cases: number;
  remaining_value: number;
}

interface OutletHierarchyNode {
  outlet_id: number;
  outlet_name: string;
  location_address?: string;
  address?: string;
  area?: string;
  city?: string;
  sub_route?: string;
  phone?: string;
  free_cases_received: number;
  transactions?: any[];
}

interface PsrHierarchyNode {
  psr_id: number;
  psr_name: string;
  psr_code: string;
  phone: string;
  sub_route: string;
  assigned_area: string;
  total_free_cases_handled: number;
  outlets: OutletHierarchyNode[];
}

interface SalesOfficerHierarchyNode {
  sales_officer_id: number;
  sales_officer_name: string;
  officer_code: string;
  phone: string;
  assigned_area: string;
  city: string;
  total_free_cases_allocated: number;
  total_free_cases_distributed: number;
  remaining_so_free_cases: number;
  psrs: PsrHierarchyNode[];
}

interface SupplierHierarchyNode {
  supplier_id: number;
  supplier_name: string;
  supplier_code: string;
  depot_address: string;
  division_name: string;
  primary_district_id: number;
  total_free_cases_allocated: number;
  total_free_cases_supplied: number;
  remaining_depot_free_cases: number;
  sales_officers: SalesOfficerHierarchyNode[];
}

interface MultiEchelonTraceResponse {
  total_free_stocks_allocated: number;
  total_free_stocks_supplied: number;
  total_remaining_free_stocks: number;
  total_offered_value: number;
  total_supplied_value: number;
  total_remaining_value: number;
  product_remaining_summary: ProductRemainingSummary[];
  echelon_hierarchy: SupplierHierarchyNode[];
  transactions: FreeStockTransaction[];
}

interface FreeStockMetrics {
  total_allocations: number;
  total_transactions: number;
  total_offered_cases: number;
  total_supplied_cases: number;
  total_remaining_cases: number;
  total_offered_value: number;
  total_supplied_value: number;
  total_remaining_value: number;
  district_breakdown: Array<{
    district_name: string;
    offered_cases: number;
    supplied_cases: number;
    offered_value: number;
    supplied_value: number;
  }>;
  product_breakdown: Array<{
    product_name: string;
    offered_cases: number;
    supplied_cases: number;
    offered_value: number;
    supplied_value: number;
  }>;
}

interface DistrictOption {
  id: number;
  name: string;
  division: string;
}

interface ProductOption {
  product_id: number;
  brand: string;
  flavor_variant: string;
  size_volume?: string;
  outlet_price?: number;
  category?: string;
}

export const SuperadminFreeStockManagement: React.FC = () => {
  const [allocations, setAllocations] = useState<FreeStockAllocation[]>([]);
  const [transactions, setTransactions] = useState<FreeStockTransaction[]>([]);
  const [metrics, setMetrics] = useState<FreeStockMetrics | null>(null);
  const [districts, setDistricts] = useState<DistrictOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Active Sub-tab: 'trade-offer-products' vs 'multi-echelon-trace' vs 'allocations' vs 'transactions'
  const [activeSubTab, setActiveSubTab] = useState<'trade-offer-products' | 'multi-echelon-trace' | 'allocations' | 'transactions'>('trade-offer-products');

  // Multi-Echelon Trace & Hierarchy State
  const [traceData, setTraceData] = useState<MultiEchelonTraceResponse | null>(null);
  const [traceLoading, setTraceLoading] = useState(false);
  const [expandedSuppliers, setExpandedSuppliers] = useState<Record<number, boolean>>({});
  const [expandedSos, setExpandedSos] = useState<Record<number, boolean>>({});
  const [expandedPsrs, setExpandedPsrs] = useState<Record<number, boolean>>({});

  // Filters
  const [selectedDistrict, setSelectedDistrict] = useState<string>('ALL');
  const [selectedProduct, setSelectedProduct] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Allocate Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);

  // PSR -> Outlet Free Stock Claims & Supplier Compensation Log
  const [psrFreeClaims, setPsrFreeClaims] = useState<any[]>([]);
  const [psrClaimsLoading, setPsrClaimsLoading] = useState<boolean>(true);
  const [psrClaimStatusFilter, setPsrClaimStatusFilter] = useState<'ALL' | 'PENDING_COMPENSATION' | 'COMPENSATED'>('ALL');
  const [psrClaimSearch, setPsrClaimSearch] = useState<string>('');
  const [allottingClaimId, setAllottingClaimId] = useState<number | null>(null);
  const [allottingGroupKey, setAllottingGroupKey] = useState<string | null>(null);
  const [expandedClaimGroups, setExpandedClaimGroups] = useState<Record<string, boolean>>({});

  const handleAllotFreeStockBulk = async (groupKey: string, claimIds: number[]) => {
    if (!claimIds.length) return;
    setAllottingGroupKey(groupKey);
    try {
      const res = await fetch('http://localhost:8080/api/v1/psr/free-stock-claims/compensate-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim_ids: claimIds }),
      });
      if (res.ok) {
        await fetchPsrFreeClaims();
        try {
          const ch = new BroadcastChannel('fizzdrop_realtime_events');
          ch.postMessage({ type: 'REQUISITION_ACTION' });
          ch.postMessage({ type: 'STOCK_DISPATCHED', recipientRole: 'SUPPLIER' });
          ch.postMessage({ type: 'SUPPLIER_WALLET_UPDATED' });
          ch.close();
        } catch {}
      }
    } catch {} finally {
      setAllottingGroupKey(null);
    }
  };

  const handleAllotFreeStockClaim = async (claimId: number) => {
    setAllottingClaimId(claimId);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/psr/free-stock-claims/${claimId}/compensate`, {
        method: 'POST',
      });
      if (res.ok) {
        await fetchPsrFreeClaims();
        try {
          const ch = new BroadcastChannel('fizzdrop_realtime_events');
          ch.postMessage({ type: 'REQUISITION_ACTION' });
          ch.postMessage({ type: 'STOCK_DISPATCHED', recipientRole: 'SUPPLIER' });
          ch.postMessage({ type: 'SUPPLIER_WALLET_UPDATED' });
          ch.close();
        } catch {}
      }
    } catch {} finally {
      setAllottingClaimId(null);
    }
  };

  const fetchPsrFreeClaims = async () => {
    setPsrClaimsLoading(true);
    try {
      const res = await fetch('http://localhost:8080/api/v1/psr/free-stock-claims');
      if (res.ok) {
        const rows = await res.json();
        setPsrFreeClaims(Array.isArray(rows) ? rows : []);
      }
    } catch {} finally {
      setPsrClaimsLoading(false);
    }
  };
  const [submitting, setSubmitting] = useState(false);
  const [formDistrictId, setFormDistrictId] = useState<number | ''>('');
  const [formProductId, setFormProductId] = useState<number | ''>('');
  const [formOfferedCases, setFormOfferedCases] = useState<number>(50);
  const [formUnitValue, setFormUnitValue] = useState<number>(15.00);
  const [formTitle, setFormTitle] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const toggleSupplier = (supId: number) => {
    setExpandedSuppliers((prev) => ({ ...prev, [supId]: !prev[supId] }));
  };

  const toggleSo = (soId: number) => {
    setExpandedSos((prev) => ({ ...prev, [soId]: !prev[soId] }));
  };

  const togglePsr = (psrId: number) => {
    setExpandedPsrs((prev) => ({ ...prev, [psrId]: !prev[psrId] }));
  };

  const fetchFreeStockData = async () => {
    setLoading(true);
    setTraceLoading(true);
    setError(null);
    try {
      // 1. Fetch metrics
      const metricsRes = await fetch('http://localhost:8080/api/v1/free-stocks/metrics');
      if (metricsRes.ok) {
        const metricsData = await metricsRes.json();
        setMetrics(metricsData);
      }

      // 2. Fetch allocations
      const allocRes = await fetch('http://localhost:8080/api/v1/free-stocks');
      if (allocRes.ok) {
        const allocData = await allocRes.json();
        setAllocations(allocData);
      }

      // 3. Fetch transactions
      const txRes = await fetch('http://localhost:8080/api/v1/free-stocks/transactions');
      if (txRes.ok) {
        const txData = await txRes.json();
        setTransactions(txData);
      }

      // 3b. Fetch Multi-Echelon Trace & Hierarchy Data
      const traceRes = await fetch('http://localhost:8080/api/v1/free-stocks/multi-echelon-trace');
      if (traceRes.ok) {
        const traceJson: MultiEchelonTraceResponse = await traceRes.json();
        setTraceData(traceJson);
        // Automatically expand the suppliers and SOs initially
        const initSup: Record<number, boolean> = {};
        const initSo: Record<number, boolean> = {};
        const initPsr: Record<number, boolean> = {};
        traceJson.echelon_hierarchy?.forEach((s, idx) => {
          if (idx === 0) initSup[s.supplier_id] = true;
          s.sales_officers?.forEach((so) => {
            initSo[so.sales_officer_id] = true;
            so.psrs?.forEach((p) => {
              initPsr[p.psr_id] = true;
            });
          });
        });
        setExpandedSuppliers(initSup);
        setExpandedSos(initSo);
        setExpandedPsrs(initPsr);
      }

      // 4. Fetch districts
      const distRes = await fetch('http://localhost:8080/api/v1/pricing/districts');
      if (distRes.ok) {
        const distData = await distRes.json();
        setDistricts(distData);
        if (distData.length > 0 && formDistrictId === '') {
          setFormDistrictId(distData[0].id);
        }
      }

      // 5. Fetch products
      const prodRes = await fetch('http://localhost:8080/api/products');
      if (prodRes.ok) {
        const prodData = await prodRes.json();
        const list = Array.isArray(prodData) ? prodData : (prodData.products || []);
        setProducts(list);
        if (list.length > 0 && formProductId === '') {
          setFormProductId(list[0].product_id);
          if (list[0].outlet_price) {
            setFormUnitValue(Number(list[0].outlet_price));
          }
        }
      }
    } catch (err: any) {
      console.error('Error fetching free stocks data:', err);
      setError('Failed to load free stocks data.');
    } finally {
      setLoading(false);
      setTraceLoading(false);
    }
  };

  useEffect(() => {
    fetchFreeStockData();
    fetchPsrFreeClaims();
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel('fizzdrop_realtime_events');
      ch.onmessage = (e) => {
        if (e.data?.type === 'NEW_PSR_ORDER' || e.data?.type === 'REQUISITION_ACTION') {
          fetchPsrFreeClaims();
        }
      };
    } catch {}
    return () => {
      if (ch) ch.close();
    };
  }, []);

  const handleProductChange = (prodId: number) => {
    setFormProductId(prodId);
    const prod = products.find((p) => p.product_id === prodId);
    if (prod && prod.outlet_price) {
      setFormUnitValue(Number(prod.outlet_price));
    }
  };

  const handleCreateAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDistrictId || !formProductId) {
      alert('Please select district and beverage product.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('http://localhost:8080/api/v1/free-stocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          district_id: Number(formDistrictId),
          product_id: Number(formProductId),
          offered_cases: Number(formOfferedCases),
          unit_value: Number(formUnitValue),
          offer_title: formTitle.trim() || undefined,
          notes: formNotes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to allocate free stock.');
      }

      setSuccessMsg(data.message || 'Free stock allocated successfully!');
      setIsModalOpen(false);
      setFormNotes('');
      setFormTitle('');
      await fetchFreeStockData();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Error creating free stock allocation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAllocation = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this free stock allocation record?')) return;
    try {
      const res = await fetch(`http://localhost:8080/api/v1/free-stocks/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setAllocations((prev) => prev.filter((a) => a.id !== id));
        setSuccessMsg('Allocation removed successfully.');
        setTimeout(() => setSuccessMsg(null), 3000);
        fetchFreeStockData();
      }
    } catch (err) {
      console.error('Error deleting allocation:', err);
    }
  };

  // Filtered allocations
  const filteredAllocations = allocations.filter((a) => {
    if (selectedDistrict !== 'ALL' && String(a.district_id) !== selectedDistrict) return false;
    if (selectedProduct !== 'ALL' && String(a.product_id) !== selectedProduct) return false;
    if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchDist = a.district_name?.toLowerCase().includes(q);
      const matchProd = a.product_name?.toLowerCase().includes(q);
      const matchTitle = a.offer_title?.toLowerCase().includes(q);
      if (!matchDist && !matchProd && !matchTitle) return false;
    }
    return true;
  });

  // Filtered transactions
  const filteredTransactions = transactions.filter((t) => {
    if (selectedDistrict !== 'ALL' && String(t.district_id) !== selectedDistrict) return false;
    if (selectedProduct !== 'ALL' && String(t.product_id) !== selectedProduct) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchReq = t.requisition_code?.toLowerCase().includes(q);
      const matchOutlet = t.outlet_name?.toLowerCase().includes(q);
      const matchProd = t.product_name?.toLowerCase().includes(q);
      const matchTitle = t.offer_title?.toLowerCase().includes(q);
      if (!matchReq && !matchOutlet && !matchProd && !matchTitle) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-in text-[#2C251F]">
      {/* PSR Free Stock Claims & Supplier Compensation Log */}
      <div className="bg-white rounded-2xl border border-[#D9CBB8] shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E5DECF] bg-[#FFFDF7] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-[#101B14] flex items-center gap-2">
              <Gift className="w-4 h-4 text-emerald-700" />
              <span>Free Stocks Log (PSR → Outlet &amp; Superadmin Compensation)</span>
            </h2>
            <p className="text-[11px] text-[#5C5042] mt-0.5">
              Every free case given by a PSR to an outlet is deducted from the supplier&apos;s main stash and compensated free of charge on the supplier&apos;s next Superadmin order.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={psrClaimStatusFilter}
              onChange={(e) => setPsrClaimStatusFilter(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-[#D9CBB8] text-xs font-bold text-[#101B14] cursor-pointer"
            >
              <option value="ALL">All Statuses ({psrFreeClaims.length})</option>
              <option value="PENDING_COMPENSATION">
                Pending Compensation ({psrFreeClaims.filter((c) => c.status === 'PENDING_COMPENSATION').length})
              </option>
              <option value="COMPENSATED">
                Compensated ({psrFreeClaims.filter((c) => c.status === 'COMPENSATED').length})
              </option>
            </select>
            <input
              type="text"
              value={psrClaimSearch}
              onChange={(e) => setPsrClaimSearch(e.target.value)}
              placeholder="Search outlet, supplier, PSR, product..."
              className="px-3 py-1.5 rounded-xl bg-white border border-[#D9CBB8] text-xs text-[#101B14] w-56"
            />
            {psrClaimsLoading && (
              <span className="px-2.5 py-1.5 rounded-xl bg-[#324438] text-[#EBFFD8] text-xs font-bold flex items-center gap-1">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Loading...</span>
              </span>
            )}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[440px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#324438] text-[#EBFFD8]">
                <th className="py-2.5 px-3 font-bold border border-[#425A4A]">Date</th>
                <th className="py-2.5 px-3 font-bold border border-[#425A4A]">Supplier</th>
                <th className="py-2.5 px-3 font-bold border border-[#425A4A]">Orders &amp; Breakdown</th>
                <th className="py-2.5 px-3 font-bold border border-[#425A4A]">Free Product(s)</th>
                <th className="py-2.5 px-3 font-bold border border-[#425A4A] text-right">Total Free Qty</th>
                <th className="py-2.5 px-3 font-bold border border-[#425A4A] text-center">Compensation Status</th>
                <th className="py-2.5 px-3 font-bold border border-[#425A4A]">Compensated Order</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const filtered = psrFreeClaims.filter((c) => {
                  if (psrClaimStatusFilter !== 'ALL' && c.status !== psrClaimStatusFilter) return false;
                  if (psrClaimSearch.trim()) {
                    const q = psrClaimSearch.trim().toLowerCase();
                    const hay = [c.order_code, c.psr_name, c.outlet_name, c.supplier_name, c.purchased_product_name, c.free_product_name, c.compensated_requisition_code]
                      .filter(Boolean).join(' ').toLowerCase();
                    if (!hay.includes(q)) return false;
                  }
                  return true;
                });
                if (filtered.length === 0) {
                  return (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-[#5C5042] border border-[#E5DECF]">
                        No PSR free stock offer records found.
                      </td>
                    </tr>
                  );
                }

                // Group pending claims by supplier_id for bulk allotment; group compensated claims by supplier_id + compensated_requisition_code
                const groupMap = new Map<string, {
                  groupKey: string;
                  supplierId: number;
                  supplierName: string;
                  status: string;
                  compCode: string;
                  latestDate: string;
                  claims: any[];
                  totalFreeQty: number;
                  prodTotals: Map<string, number>;
                }>();

                filtered.forEach((c) => {
                  const sid = Number(c.supplier_id || 0);
                  const isComp = c.status === 'COMPENSATED';
                  const compCode = isComp ? String(c.compensated_requisition_code || 'Compensated') : 'PENDING';
                  const gKey = isComp ? `COMP_${sid}_${compCode}` : `PEND_${sid}`;
                  let grp = groupMap.get(gKey);
                  if (!grp) {
                    grp = {
                      groupKey: gKey,
                      supplierId: sid,
                      supplierName: c.supplier_name || `Supplier #${sid}`,
                      status: isComp ? 'COMPENSATED' : 'PENDING_COMPENSATION',
                      compCode,
                      latestDate: c.compensated_at || c.created_at || '',
                      claims: [],
                      totalFreeQty: 0,
                      prodTotals: new Map<string, number>(),
                    };
                    groupMap.set(gKey, grp);
                  }
                  grp.claims.push(c);
                  const fq = Number(c.free_quantity || 0);
                  grp.totalFreeQty += fq;
                  const fname = String(c.free_product_name || 'Free Stock');
                  grp.prodTotals.set(fname, (grp.prodTotals.get(fname) || 0) + fq);
                });

                const grouped = Array.from(groupMap.values());
                return grouped.map((grp) => {
                  const isExpanded = !!expandedClaimGroups[grp.groupKey];
                  const isComp = grp.status === 'COMPENSATED';
                  const claimIds = grp.claims.map((c) => Number(c.id)).filter((id) => id > 0);
                  return (
                    <React.Fragment key={grp.groupKey}>
                      <tr className="hover:bg-[#FFFDF7]">
                        <td className="py-2 px-3 font-mono border border-[#E5DECF] whitespace-nowrap">
                          {grp.latestDate ? new Date(grp.latestDate).toLocaleDateString('en-GB') : '—'}
                        </td>
                        <td className="py-2 px-3 border border-[#E5DECF] font-semibold text-[#101B14]">
                          {grp.supplierName}
                        </td>
                        <td className="py-2 px-3 border border-[#E5DECF] whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedClaimGroups((prev) => ({
                                ...prev,
                                [grp.groupKey]: !prev[grp.groupKey],
                              }))
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F2E6D5]/70 hover:bg-[#F2E6D5] border border-[#D9CBB8] text-xs font-mono font-bold text-[#101B14] cursor-pointer transition"
                          >
                            <span>
                              {grp.claims.length} {grp.claims.length === 1 ? 'order' : 'orders'}
                            </span>
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </td>
                        <td className="py-2 px-3 border border-[#E5DECF]">
                          <div className="flex flex-wrap gap-1">
                            {Array.from(grp.prodTotals.entries()).map(([pname, qty]) => (
                              <span
                                key={pname}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900"
                              >
                                {pname} <span className="font-mono">(+{qty} bottles)</span>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-black text-emerald-700 border border-[#E5DECF] whitespace-nowrap">
                          +{grp.totalFreeQty} bottles
                        </td>
                        <td className="py-2 px-3 text-center border border-[#E5DECF] whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                            isComp
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}>
                            {isComp ? 'COMPENSATED' : 'PENDING'}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] border border-[#E5DECF] whitespace-nowrap">
                          {isComp ? (
                            <span>{grp.compCode}</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAllotFreeStockBulk(grp.groupKey, claimIds)}
                              disabled={allottingGroupKey === grp.groupKey}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#324438] hover:bg-[#25332A] text-[#EBFFD8] font-sans font-bold text-[11px] transition cursor-pointer disabled:opacity-50"
                            >
                              <Gift className="w-3 h-3" />
                              <span>
                                {allottingGroupKey === grp.groupKey
                                  ? 'Allotting...'
                                  : `Allot Free Stock (+${grp.totalFreeQty} bottles)`}
                              </span>
                            </button>
                          )}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[#FFF9F0]/60">
                          <td colSpan={7} className="p-3 border border-[#E5DECF]">
                            <div className="rounded-xl bg-white border border-[#D9CBB8] overflow-hidden">
                              <div className="px-3 py-1.5 bg-[#F2E6D5]/60 border-b border-[#D9CBB8] flex items-center justify-between text-[11px] font-bold text-[#101B14]">
                                <span>Itemized Free Stock Orders — {grp.supplierName}</span>
                                <span className="font-mono">Total: +{grp.totalFreeQty} bottles</span>
                              </div>
                              <table className="w-full text-left text-[11px] border-collapse">
                                <thead className="bg-slate-50 text-[10px] uppercase text-slate-600 border-b border-slate-200">
                                  <tr>
                                    <th className="py-1.5 px-3">Date</th>
                                    <th className="py-1.5 px-3">Order Code</th>
                                    <th className="py-1.5 px-3">PSR</th>
                                    <th className="py-1.5 px-3">Outlet</th>
                                    <th className="py-1.5 px-3">Purchased Product</th>
                                    <th className="py-1.5 px-3">Free Product</th>
                                    <th className="py-1.5 px-3 text-right">Free Qty</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {grp.claims.map((c) => (
                                    <tr key={c.id} className="hover:bg-slate-50">
                                      <td className="py-1.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                                        {c.created_at ? new Date(c.created_at).toLocaleDateString('en-GB') : '—'}
                                      </td>
                                      <td className="py-1.5 px-3 font-mono font-bold text-[#324438] whitespace-nowrap">
                                        {c.order_code || '—'}
                                      </td>
                                      <td className="py-1.5 px-3 font-semibold">{c.psr_name || `PSR #${c.psr_id}`}</td>
                                      <td className="py-1.5 px-3 font-semibold text-[#101B14]">{c.outlet_name || `Outlet #${c.outlet_id}`}</td>
                                      <td className="py-1.5 px-3">
                                        {c.purchased_product_name || '—'} ({Number(c.purchased_quantity || 0)} cs)
                                      </td>
                                      <td className="py-1.5 px-3 font-bold text-emerald-800">{c.free_product_name}</td>
                                      <td className="py-1.5 px-3 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                                        +{Number(c.free_quantity || 0)} bottles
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
                });
              })()}
            </tbody>
          </table>
        </div>
      </div>

      {/* ALLOCATE FREE STOCK MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#D9CBB8] overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-[#324438] to-[#1E2D24] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-white/10 text-[#EBFFD8]">
                  <Boxes className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Allocate Extra Free Stock</h3>
                  <p className="text-xs text-white/70">
                    Grant free beverage stock inventory to a specific district territory
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateAllocation} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* Target District */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Target District *
                </label>
                <select
                  value={formDistrictId}
                  onChange={(e) => setFormDistrictId(Number(e.target.value))}
                  required
                  className="w-full p-2.5 text-xs rounded-xl border border-[#D9CBB8] bg-white text-gray-900 font-semibold focus:border-[#324438]"
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.division} Division)
                    </option>
                  ))}
                </select>
              </div>

              {/* Free Stock Product */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Beverage Product (Free Stock) *
                </label>
                <select
                  value={formProductId}
                  onChange={(e) => handleProductChange(Number(e.target.value))}
                  required
                  className="w-full p-2.5 text-xs rounded-xl border border-[#D9CBB8] bg-white text-gray-900 font-semibold focus:border-[#324438]"
                >
                  {products.map((p) => (
                    <option key={p.product_id} value={p.product_id}>
                      {p.brand} {p.flavor_variant} ({p.size_volume || 'Standard'}) - Base: ৳{p.outlet_price || 15}
                    </option>
                  ))}
                </select>
              </div>

              {/* Quantity & Unit Value */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Offered Bottles *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formOfferedCases}
                    onChange={(e) => setFormOfferedCases(Math.max(1, parseInt(e.target.value) || 1))}
                    required
                    className="w-full p-2 text-xs rounded-lg border border-[#D9CBB8] text-gray-900 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Unit Value per Case (৳) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={formUnitValue}
                    onChange={(e) => setFormUnitValue(parseFloat(e.target.value) || 0)}
                    required
                    className="w-full p-2 text-xs rounded-lg border border-[#D9CBB8] text-gray-900 font-mono font-bold"
                  />
                </div>
              </div>

              {/* Calculated Total Subsidy Box */}
              <div className="p-3.5 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[11px] text-purple-800 font-bold block">Total Subsidy Valuation:</span>
                  <span className="text-base font-black text-purple-950 font-mono">
                    ৳{(formOfferedCases * formUnitValue).toFixed(2)}
                  </span>
                </div>
                <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
                  Admin Funded
                </span>
              </div>

              {/* Title / Description */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Scheme Reference / Title
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Special Extra Stock Subsidy Grant"
                  className="w-full p-2 text-xs rounded-lg border border-[#D9CBB8] text-gray-900"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Administrative Notes
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Special instructions or commercial terms..."
                  className="w-full p-2 text-xs rounded-lg border border-[#D9CBB8] text-gray-900"
                />
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#324438] hover:bg-[#25332A] text-[#EBFFD8] font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Save Free Stock Allocation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
