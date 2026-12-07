import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import React, { useState, useEffect } from 'react';
import {
  Boxes,
  Store,
  MapPin,
  RefreshCw,
  Search,
  Plus,
  Truck,
  TrendingUp,
  Package,
  Calendar,
  ChevronDown,
  ChevronUp,
  ArrowRight,
} from 'lucide-react';
import { SupplyStockModal, type ProductOption, type OutletOption } from './SupplyStockModal';
import pepsiImg from '../../assets/img/pepsi.PNG';
import sevenUpImg from '../../assets/img/7up.PNG';
import dewImg from '../../assets/img/mountain dew.PNG';
import mirindaImg from '../../assets/img/mirinda.PNG';
import sliceImg from '../../assets/img/slice.PNG';
import aquafinaImg from '../../assets/img/aquafina.PNG';

const getBrandImage = (brand: string): string => {
  const b = (brand || '').toLowerCase();
  if (b.includes('pepsi')) return pepsiImg;
  if (b.includes('7up') || b.includes('seven')) return sevenUpImg;
  if (b.includes('dew') || b.includes('mountain')) return dewImg;
  if (b.includes('mirinda')) return mirindaImg;
  if (b.includes('slice')) return sliceImg;
  if (b.includes('aquafina') || b.includes('water')) return aquafinaImg;
  return pepsiImg;
};

interface OutletAllocation {
  outlet_id: number;
  outlet_name: string;
  location_address?: string;
  contact_phone?: string;
  stock_quantity: number;
  status?: string;
  last_updated?: string;
}

interface ProductDistribution {
  product_id: number;
  brand: string;
  flavor_variant: string;
  sku: string;
  base_price: number;
  expiry_date?: string;
  image_url?: string;
  total_stock: number;
  outlet_allocations: OutletAllocation[];
}

export const StockDistributionView: React.FC = () => {
  const [distribution, setDistribution] = useState<ProductDistribution[]>([]);
  const [outlets, setOutlets] = useState<OutletOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [selectedOutletFilter, setSelectedOutletFilter] = useState<string>('ALL');
  const [trackingTab, setTrackingTab] = useState<'flow' | 'matrix'>('flow');
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [stockTracking, setStockTracking] = useState<{
    suppliers: any[];
    sales_officers: any[];
    psrs: any[];
    outlets: any[];
    supplier_to_so: any[];
    so_to_outlet: any[];
  }>({ suppliers: [], sales_officers: [], psrs: [], outlets: [], supplier_to_so: [], so_to_outlet: [] });

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  
  // Supply Stock Modal state
  const [isSupplyModalOpen, setIsSupplyModalOpen] = useState<boolean>(false);
  const [targetProduct, setTargetProduct] = useState<number | null>(null);
  const [targetOutlet, setTargetOutlet] = useState<number | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [distRes, outRes, trackRes] = await Promise.all([
        fetch('http://localhost:8080/api/inventory/distribution'),
        fetch('http://localhost:8080/api/outlets'),
        fetch('http://localhost:8080/api/admin/stock-tracking'),
      ]);

      if (distRes.ok) {
        const distData = await distRes.json();
        setDistribution(Array.isArray(distData) ? distData : []);
      }
      if (trackRes.ok) {
        const trackData = await trackRes.json();
        setStockTracking({
          suppliers: Array.isArray(trackData?.suppliers) ? trackData.suppliers : [],
          sales_officers: Array.isArray(trackData?.sales_officers) ? trackData.sales_officers : [],
          psrs: Array.isArray(trackData?.psrs) ? trackData.psrs : [],
          outlets: Array.isArray(trackData?.outlets) ? trackData.outlets : [],
          supplier_to_so: Array.isArray(trackData?.supplier_to_so) ? trackData.supplier_to_so : [],
          so_to_outlet: Array.isArray(trackData?.so_to_outlet) ? trackData.so_to_outlet : [],
        });
      }
      if (outRes.ok) {
        const outData = await outRes.json();
        const normalized: OutletOption[] = (Array.isArray(outData) ? outData : []).map((o: any) => ({
          outlet_id: o.outlet_id ?? o.outletId,
          outlet_name: o.outlet_name ?? o.outletName ?? 'Outlet',
          location_address: o.location_address ?? o.locationAddress ?? '',
          contact_phone: o.contact_phone ?? o.contactPhone ?? '',
          status: o.status ?? 'Active',
        }));
        setOutlets(normalized);
      }
    } catch (err) {
      console.error('Error fetching stock distribution:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const totalUnitsAcrossNetwork = distribution.reduce((acc, p) => acc + (p.total_stock || 0), 0);

  const filtered = distribution.filter((p) => {
    const term = search.toLowerCase();
    const matchesSearch =
      p.brand.toLowerCase().includes(term) ||
      p.flavor_variant.toLowerCase().includes(term) ||
      p.sku.toLowerCase().includes(term);

    const matchesOutlet =
      selectedOutletFilter === 'ALL' ||
      p.outlet_allocations.some(
        (a) => String(a.outlet_id) === String(selectedOutletFilter) && a.stock_quantity > 0
      );

    return matchesSearch && matchesOutlet;
  });

  // Prepare product options for modal
  const productOptions: ProductOption[] = distribution.map((p) => ({
    product_id: p.product_id,
    brand: p.brand,
    flavor_variant: p.flavor_variant,
    sku: p.sku,
    base_price: p.base_price,
    image_url: p.image_url,
    total_stock: p.total_stock,
    available_outlets: p.outlet_allocations.map((a) => ({
      outlet_id: a.outlet_id,
      stock_quantity: a.stock_quantity,
    })),
  }));

  const handleOpenSupply = (prodId?: number, outId?: number) => {
    setTargetProduct(prodId ?? null);
    setTargetOutlet(outId ?? null);
    setIsSupplyModalOpen(true);
  };

  const handleSupplied = () => {
    setActionMsg('Franchise stock updated successfully!');
    setTimeout(() => setActionMsg(null), 3000);
    fetchData();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Toast Notification */}
      {actionMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between shadow-2xs">
          <span>{actionMsg}</span>
          <button onClick={() => setActionMsg(null)} className="text-slate-400 hover:text-slate-600">
            ✕
          </button>
        </div>
      )}

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 block">
              Total Network Stock
            </span>
            <span className="font-oswald text-2xl font-black text-blue-600">
              {totalUnitsAcrossNetwork} units
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Dispatched to all hubs</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 2 */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 block">
              Active Database Outlets
            </span>
            <span className="font-oswald text-2xl font-black text-zinc-900">
              {outlets.length} Hubs
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Physical retail stores</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Store className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 3 */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 block">
              Catalog SKUs Supplied
            </span>
            <span className="font-oswald text-2xl font-black text-indigo-600">
              {distribution.length} SKUs
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Beverage variants</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 4 */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 block">
              Average Units Per Hub
            </span>
            <span className="font-oswald text-2xl font-black text-cyan-600">
              {outlets.length > 0 ? Math.round(totalUnitsAcrossNetwork / outlets.length) : 0} units
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Evenly balanced stock</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Action & Filter Bar */}
      <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by brand, SKU, flavor variant..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-zinc-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>

        {/* Outlet Filter */}
        <div className="flex items-center gap-2">
          <select
            value={selectedOutletFilter}
            onChange={(e) => setSelectedOutletFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-zinc-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            <option value="ALL">All Franchise Outlets ({outlets.length})</option>
            {outlets.map((o) => (
              <option key={o.outlet_id} value={o.outlet_id}>
                {o.outlet_name}
              </option>
            ))}
          </select>

          <LoadingIndicator loading={Boolean(loading)} iconClassName="w-3.5 h-3.5" />

          <button
            onClick={() => handleOpenSupply(undefined, selectedOutletFilter !== 'ALL' ? Number(selectedOutletFilter) : undefined)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-xs shadow-md shadow-blue-500/20 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Supply Stock to Outlet</span>
          </button>
        </div>
      </div>

        <div className="space-y-5">
          {/* 1. Superadmin -> Supplier (with SKU dropdown under total amount) */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">1. Stocks Supplied to Suppliers</h3>
                <p className="text-[11px] text-slate-500">Click the SKU dropdown under each supplier&apos;s total amount to view SKU-wise quantities.</p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-600">{stockTracking.suppliers.length} Suppliers</span>
            </div>
            <div className="divide-y divide-slate-100">
              {stockTracking.suppliers
                .filter((s: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (s.name || '').toLowerCase().includes(q) ||
                    (s.code || '').toLowerCase().includes(q) ||
                    (s.division || '').toLowerCase().includes(q) ||
                    (s.products || []).some((p: any) => (p.product_name || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q))
                  );
                })
                .map((sup: any) => {
                  const key = `sup_${sup.id}`;
                  const isOpen = Boolean(expandedKeys[key]);
                  const skus = sup.products || [];
                  return (
                    <div key={sup.id} className="p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-slate-900">{sup.name}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {sup.code} • {sup.division || 'Division'}
                          </div>
                        </div>
                        <div className="sm:text-right">
                          <div className="font-mono font-black text-base text-emerald-700">
                            {sup.total_cases_given ?? 0} Cases Supplied
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleExpand(key)}
                            className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer transition-colors"
                          >
                            <span>SKU Details ({skus.length})</span>
                            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 overflow-x-auto">
                          {skus.length === 0 ? (
                            <p className="p-3 text-xs text-slate-500">No SKUs supplied to this supplier yet.</p>
                          ) : (
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-100 text-[10px] font-mono uppercase text-slate-500 border-b border-slate-200">
                                <tr>
                                  <th className="py-2 px-3">SKU</th>
                                  <th className="py-2 px-3">Product Name</th>
                                  <th className="py-2 px-3 text-right">Quantity Supplied</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70 bg-white">
                                {skus.map((p: any, idx: number) => (
                                  <tr key={idx}>
                                    <td className="py-2 px-3 font-mono font-bold text-slate-700">{p.sku || `#${p.product_id}`}</td>
                                    <td className="py-2 px-3 font-medium text-slate-900">{p.product_name || 'Product'}</td>
                                    <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">{p.cases_given ?? 0} cases</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              {stockTracking.suppliers.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500">No suppliers found.</div>
              )}
            </div>
          </div>

          {/* 2. Supplier -> Sales Officer (SO) Sales */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">2. Stocks Sold by Supplier to Sales Officer (SO)</h3>
                <p className="text-[11px] text-slate-500">Shows which supplier sold stock to which SO, with SKU quantity details.</p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-600">{stockTracking.supplier_to_so.length} Records</span>
            </div>
            <div className="divide-y divide-slate-100">
              {stockTracking.supplier_to_so
                .filter((row: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (row.supplier_name || '').toLowerCase().includes(q) ||
                    (row.so_name || '').toLowerCase().includes(q) ||
                    (row.so_code || '').toLowerCase().includes(q) ||
                    (row.products || []).some((p: any) => (p.product_name || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q))
                  );
                })
                .map((row: any) => {
                  const key = `sup_so_${row.key}`;
                  const isOpen = Boolean(expandedKeys[key]);
                  const skus = row.products || [];
                  return (
                    <div key={row.key} className="p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <div>
                            <span className="font-bold text-slate-900 block">{row.supplier_name}</span>
                            <span className="text-[10px] font-mono text-slate-400">{row.supplier_code}</span>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                          <div>
                            <span className="font-bold text-blue-700 block">{row.so_name}</span>
                            <span className="text-[10px] font-mono text-slate-500">{row.so_code} • {row.so_area}</span>
                          </div>
                        </div>
                        <div className="sm:text-right">
                          <div className="font-mono font-black text-base text-blue-700">
                            {row.total_cases_sold ?? 0} Cases Sold
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleExpand(key)}
                            className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer transition-colors"
                          >
                            <span>SKU Details ({skus.length})</span>
                            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-100 text-[10px] font-mono uppercase text-slate-500 border-b border-slate-200">
                              <tr>
                                <th className="py-2 px-3">SKU</th>
                                <th className="py-2 px-3">Product Name</th>
                                <th className="py-2 px-3 text-right">Quantity Sold to SO</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70 bg-white">
                              {skus.map((p: any, idx: number) => (
                                <tr key={idx}>
                                  <td className="py-2 px-3 font-mono font-bold text-slate-700">{p.sku || `#${p.product_id}`}</td>
                                  <td className="py-2 px-3 font-medium text-slate-900">{p.product_name || 'Product'}</td>
                                  <td className="py-2 px-3 text-right font-mono font-bold text-blue-700">{p.quantity ?? 0} cases</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              {stockTracking.supplier_to_so.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500">No Supplier-to-SO stock sales recorded yet.</div>
              )}
            </div>
          </div>

          {/* 3. Sales Officer (SO) -> Outlet Sales */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">3. Stocks Sold by Sales Officer (SO) to Outlets</h3>
                <p className="text-[11px] text-slate-500">Shows which SO sold stock to which retail outlet, with SKU quantity details.</p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-600">{stockTracking.so_to_outlet.length} Records</span>
            </div>
            <div className="divide-y divide-slate-100">
              {stockTracking.so_to_outlet
                .filter((row: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (row.so_name || '').toLowerCase().includes(q) ||
                    (row.so_code || '').toLowerCase().includes(q) ||
                    (row.outlet_name || '').toLowerCase().includes(q) ||
                    (row.products || []).some((p: any) => (p.product_name || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q))
                  );
                })
                .map((row: any) => {
                  const key = `so_out_${row.key}`;
                  const isOpen = Boolean(expandedKeys[key]);
                  const skus = row.products || [];
                  return (
                    <div key={row.key} className="p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <div>
                            <span className="font-bold text-blue-700 block">{row.so_name}</span>
                            <span className="text-[10px] font-mono text-slate-500">{row.so_code} • {row.so_area}</span>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                          <div>
                            <span className="font-bold text-indigo-700 block">{row.outlet_name}</span>
                            <span className="text-[10px] font-mono text-slate-500">{[row.outlet_area, row.outlet_city].filter(Boolean).join(', ')}</span>
                          </div>
                        </div>
                        <div className="sm:text-right">
                          <div className="font-mono font-black text-base text-indigo-700">
                            {row.total_quantity_sold ?? 0} Cases/Units Sold
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleExpand(key)}
                            className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer transition-colors"
                          >
                            <span>SKU Details ({skus.length})</span>
                            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-100 text-[10px] font-mono uppercase text-slate-500 border-b border-slate-200">
                              <tr>
                                <th className="py-2 px-3">SKU</th>
                                <th className="py-2 px-3">Product Name</th>
                                <th className="py-2 px-3 text-right">Quantity Sold to Outlet</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70 bg-white">
                              {skus.map((p: any, idx: number) => (
                                <tr key={idx}>
                                  <td className="py-2 px-3 font-mono font-bold text-slate-700">{p.sku || `#${p.product_id}`}</td>
                                  <td className="py-2 px-3 font-medium text-slate-900">{p.product_name || 'Product'}</td>
                                  <td className="py-2 px-3 text-right font-mono font-bold text-indigo-700">{p.quantity ?? 0}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              {stockTracking.so_to_outlet.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500">No SO-to-Outlet stock sales recorded yet.</div>
              )}
            </div>
          </div>
        </div>

      {/* Modal */}
      <SupplyStockModal
        isOpen={isSupplyModalOpen}
        onClose={() => setIsSupplyModalOpen(false)}
        onSupplied={handleSupplied}
        products={productOptions}
        outlets={outlets}
        initialProductId={targetProduct}
        initialOutletId={targetOutlet}
      />
    </div>
  );
};

export default StockDistributionView;
