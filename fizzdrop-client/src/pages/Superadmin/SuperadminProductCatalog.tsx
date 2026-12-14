import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import React, { useState, useEffect } from 'react';
import {
  Package,
  Plus,
  Search,
  Trash2,
  RefreshCw,
  Boxes,
  Layers,
  AlertCircle,
  CheckCircle2,
  Edit3,
  Coins,
  MapPin,
  TableProperties,
  Gift,
  Power,
  X,
  History,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatTotalOunces } from '../../utils/formatOunces';
import { ProductFormModal } from '../Admin/ProductFormModal';
import { DistrictPricingStudio } from './DistrictPricingStudio';
import { SuperadminPriceBoard } from './SuperadminPriceBoard';
import { TradeOfferFreeProductsSection } from './TradeOfferFreeProductsSection';

interface ProductRecord {
  product_id: number;
  brand: string;
  flavor_variant: string;
  packaging: string;
  size_volume: string;
  sku: string;
  base_price: number | string;
  supplier_price?: number | string;
  outlet_price?: number | string;
  retail_price?: number | string;
  category: string;
  expiry_date?: string;
  image_url?: string;
  total_stock?: number;
  central_stock?: number;
  is_active?: boolean;
}

interface RestockLogRecord {
  id: number;
  product_id: number;
  product_name: string;
  sku: string;
  previous_stock: number;
  added_quantity: number;
  updated_stock: number;
  notes?: string;
  created_at: string | null;
}

export const SuperadminProductCatalog: React.FC = () => {
  const { token } = useAuth();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null);
  const [actionMsg, setActionMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [viewMode, setViewMode] = useState<'catalog' | 'district-pricing' | 'price-board' | 'free-products'>('catalog');
  const [studioDistrictId, setStudioDistrictId] = useState<number>(1);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [statusPopup, setStatusPopup] = useState<{
    productName: string;
    sku: string;
    isActive: boolean;
  } | null>(null);
  const [restockLogs, setRestockLogs] = useState<RestockLogRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [addStockTarget, setAddStockTarget] = useState<ProductRecord | null>(null);
  const [addStockQty, setAddStockQty] = useState<string>('');
  const [addStockNotes, setAddStockNotes] = useState<string>('');
  const [addingStock, setAddingStock] = useState<boolean>(false);

  useEffect(() => {
    if (!statusPopup) return;
    const timer = setTimeout(() => setStatusPopup(null), 3200);
    return () => clearTimeout(timer);
  }, [statusPopup]);

  const fetchCatalogAndBranches = async () => {
    setLoading(true);
    try {
      const prodRes = await fetch('http://localhost:8080/api/products?includeInactive=true');

      if (prodRes.ok) {
        const prodData = await prodRes.json();
        setProducts(Array.isArray(prodData) ? prodData : []);
      } else {
        setProducts([]);
      }
    } catch (err) {
      console.error('Error fetching master products catalog:', err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchStockHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('http://localhost:8080/api/products/stock-history');
      if (res.ok) {
        const data = await res.json();
        setRestockLogs(Array.isArray(data.history) ? data.history : []);
      }
    } catch (err) {
      console.error('Error fetching stock restock history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchCatalogAndBranches();
    fetchStockHistory();
  }, []);

  // Real-time listener for price updates set by Supplier
  useEffect(() => {
    try {
      const channel = new BroadcastChannel('fizzdrop_realtime_events');
      channel.onmessage = (event) => {
        if (event.data?.type === 'PRICE_UPDATED' || event.data?.type === 'PRODUCT_UPDATED') {
          fetchCatalogAndBranches();
        }
      };
      return () => channel.close();
    } catch (e) {}
  }, []);


  const handleOpenCreateModal = () => {
    setEditingProduct(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (p: ProductRecord) => {
    setEditingProduct(p);
    setIsModalOpen(true);
  };

  const handleOpenAddStockModal = (p: ProductRecord) => {
    setAddStockTarget(p);
    setAddStockQty('');
    setAddStockNotes('');
  };

  const handleAddStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addStockTarget) return;
    const qty = parseInt(addStockQty.trim(), 10);
    if (isNaN(qty) || qty <= 0) {
      setActionMsg({ text: 'Please enter a valid positive number of cases to add.', type: 'error' });
      return;
    }

    setAddingStock(true);
    try {
      const res = await fetch(`http://localhost:8080/api/products/${addStockTarget.product_id}/add-stock`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
        },
        body: JSON.stringify({
          quantity: qty,
          notes: addStockNotes.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg({ text: data.error || 'Failed to add stock.', type: 'error' });
        return;
      }

      setActionMsg({
        text: data.message || `Added ${qty} cases successfully.`,
        type: 'success',
      });
      setAddStockTarget(null);
      setAddStockQty('');
      setAddStockNotes('');
      await Promise.all([fetchCatalogAndBranches(), fetchStockHistory()]);
    } catch (err) {
      console.error('Error adding stock:', err);
      setActionMsg({ text: 'Network error while adding stock.', type: 'error' });
    } finally {
      setAddingStock(false);
    }
  };

  const handleToggleStatus = async (p: ProductRecord) => {
    setTogglingId(p.product_id);
    try {
      const res = await fetch(`http://localhost:8080/api/products/${p.product_id}/toggle-status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg({ text: data.error || 'Failed to update product status.', type: 'error' });
        return;
      }

      const nextActive = Boolean(data.is_active);
      setProducts((prev) =>
        prev.map((item) =>
          item.product_id === p.product_id ? { ...item, is_active: nextActive } : item
        )
      );
      setStatusPopup({
        productName: `${p.brand} ${p.flavor_variant}`,
        sku: p.sku,
        isActive: nextActive,
      });

      try {
        const bc = new BroadcastChannel('fizzdrop_realtime_events');
        bc.postMessage({ type: 'PRODUCT_UPDATED', product_id: p.product_id, is_active: nextActive });
        bc.close();
      } catch (e) {}
    } catch (err: any) {
      setActionMsg({ text: err.message || 'Error communicating with backend API', type: 'error' });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!window.confirm(`Are you sure you want to permanently remove "${name}" from the master database?`)) {
      return;
    }

    try {
      const res = await fetch(`http://localhost:8080/api/products/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      });

      if (res.ok) {
        setActionMsg({ text: `Removed "${name}" from master catalog.`, type: 'success' });
        setTimeout(() => setActionMsg(null), 3500);
        fetchCatalogAndBranches();
      } else {
        const errData = await res.json().catch(() => ({}));
        setActionMsg({
          text: errData.error || 'Failed to remove product.',
          type: 'error',
        });
      }
    } catch (err: any) {
      setActionMsg({ text: err.message || 'Error communicating with backend API', type: 'error' });
    }
  };

  const categories = ['ALL', ...Array.from(new Set(products.map((p) => p.category).filter(Boolean)))];

  const filteredProducts = products.filter((p) => {
    const term = search.toLowerCase();
    const matchesSearch =
      (p.brand || '').toLowerCase().includes(term) ||
      (p.flavor_variant || '').toLowerCase().includes(term) ||
      (p.sku || '').toLowerCase().includes(term) ||
      (p.category || '').toLowerCase().includes(term);

    const matchesCategory =
      selectedCategory === 'ALL' ||
      (p.category || '').toLowerCase() === selectedCategory.toLowerCase();

    return matchesSearch && matchesCategory;
  });

  const totalCentralCases = products.reduce((sum, p) => sum + (p.central_stock || p.total_stock || 0), 0);

  return (
    <div className="space-y-2.5">
      {/* Small Animated Top-Center Status Window */}
      {statusPopup && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] w-[92vw] max-w-md animate-in fade-in slide-in-from-top-6 duration-300 pointer-events-auto">
          <div
            className={`rounded-2xl border-2 shadow-2xl px-4 py-3.5 flex items-center gap-3 backdrop-blur-md ${
              statusPopup.isActive
                ? 'bg-emerald-50/95 border-emerald-400 text-emerald-950'
                : 'bg-amber-50/95 border-amber-400 text-amber-950'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                statusPopup.isActive ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
              }`}
            >
              <Power className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-black uppercase tracking-wider">
                {statusPopup.isActive ? 'Product Activated' : 'Product Deactivated'}
              </div>
              <div className="text-xs font-semibold truncate mt-0.5">
                {statusPopup.productName}{' '}
                <span className="font-mono opacity-75">({statusPopup.sku})</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStatusPopup(null)}
              className="p-1 rounded-lg hover:bg-black/10 transition cursor-pointer shrink-0"
              aria-label="Close status popup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Action Notification Alert */}
      {actionMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            actionMsg.type === 'success'
              ? 'bg-[#DEFDEF] text-[#101B14] border-[#B8CBBE]'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{actionMsg.text}</span>
          </div>
          <button
            onClick={() => setActionMsg(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer font-bold ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* View Mode Toggle: Master Catalog vs District Pricing Studio vs Price Board */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F2E6D5]/80 rounded-xl w-full sm:w-fit max-w-full border border-[#D9CBB8]">
        <button
          type="button"
          onClick={() => setViewMode('catalog')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            viewMode === 'catalog'
              ? 'bg-[#B8CBBE] text-[#101B14] shadow-xs border border-[#9EB4A4]'
              : 'text-[#535E56] hover:text-[#101B14]'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>Master Beverage Catalog ({products.length} SKUs)</span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('price-board')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            viewMode === 'price-board'
              ? 'bg-[#B8CBBE] text-[#101B14] shadow-xs border border-[#9EB4A4]'
              : 'text-[#535E56] hover:text-[#101B14]'
          }`}
        >
          <TableProperties className="w-3.5 h-3.5" />
          <span>Price Board (All 64 Districts)</span>
          <span className={`text-[9px] px-1.5 py-0.2 rounded-md font-mono ${
            viewMode === 'price-board' ? 'bg-[#FFF9F0] text-[#101B14]' : 'bg-[#CFE0D2] text-[#122018]'
          }`}>
            Live Board
          </span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('district-pricing')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            viewMode === 'district-pricing'
              ? 'bg-[#B8CBBE] text-[#101B14] shadow-xs border border-[#9EB4A4]'
              : 'text-[#535E56] hover:text-[#101B14]'
          }`}
        >
          <Coins className="w-3.5 h-3.5" />
          <span>District Pricing Allotment Studio (64 Districts)</span>
          <span className={`text-[9px] px-1.5 py-0.2 rounded-md font-mono ${
            viewMode === 'district-pricing' ? 'bg-[#FFF9F0] text-[#101B14]' : 'bg-[#CFE0D2] text-[#122018]'
          }`}>
            64 Districts
          </span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('free-products')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            viewMode === 'free-products'
              ? 'bg-[#B8CBBE] text-[#101B14] shadow-xs border border-[#9EB4A4]'
              : 'text-[#535E56] hover:text-[#101B14]'
          }`}
        >
          <Gift className="w-3.5 h-3.5" />
          <span>🎁 Free Products on Trade Offers</span>
          <span className={`text-[9px] px-1.5 py-0.2 rounded-md font-mono ${
            viewMode === 'free-products' ? 'bg-[#FFF9F0] text-[#101B14]' : 'bg-[#CFE0D2] text-[#122018]'
          }`}>
            Trade Scheme Pool
          </span>
        </button>
      </div>

      {viewMode === 'free-products' ? (
        <TradeOfferFreeProductsSection />
      ) : viewMode === 'price-board' ? (
        <SuperadminPriceBoard
          catalogProducts={products}
          onOpenPricingStudio={(distId) => {
            setStudioDistrictId(distId);
            setViewMode('district-pricing');
          }}
        />
      ) : viewMode === 'district-pricing' ? (
        <DistrictPricingStudio initialDistrictId={studioDistrictId} />
      ) : (
        <>
          {/* Top Header Card */}
          <div className="px-4 py-3 rounded-2xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div className="min-w-0 w-full md:w-auto">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-[9px] font-mono uppercase tracking-wider font-bold text-[#101B14] bg-[#CFE0D2] px-2 py-0.5 rounded border border-[#B8CBBE]">
                  CENTRAL PRODUCT MASTER
                </span>
                <span className="text-xs text-[#8C988F]">•</span>
                <span className="text-xs font-mono font-semibold text-[#535E56]">
                  Superadmin Product & Pricing Control
                </span>
              </div>
              <h2 className="font-oswald text-lg sm:text-xl font-black text-[#101B14] uppercase tracking-tight mt-0.5">
                Master Products & Multi-Tier Pricing
              </h2>
              <p className="text-xs text-[#535E56] max-w-2xl leading-relaxed">
                Input, edit, and fine-tune beverage specifications, SKUs, 3-tier multi-echelon pricing, and central depot stock.
              </p>
            </div>

            {/* Primary CTA: Input Product Details */}
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="py-1.5 px-3.5 rounded-xl bg-[#B8CBBE] hover:bg-[#CFE0D2] text-[#101B14] font-bold text-xs shadow-xs border border-[#9EB4A4] flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap active:scale-95 shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-[#101B14]" />
              <span>Input Product Details</span>
            </button>
          </div>

          {/* Telemetry Metric Badges */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <div className="px-3.5 py-2.5 rounded-xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-2xs flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#535E56] block font-mono">
                  Total Cataloged SKUs
                </span>
                <span className="text-xl font-black font-oswald text-[#101B14] mt-0.5 block">
                  {loading && products.length === 0 ? (
                    <span className="inline-block w-8 h-6 bg-slate-200 rounded animate-pulse" />
                  ) : (
                    products.length
                  )}
                </span>
                <span className="text-[10px] text-[#717E75]">Live products in database</span>
              </div>
              <div className="w-8 h-8 rounded-lg bg-[#CFE0D2] text-[#101B14] flex items-center justify-center border border-[#B8CBBE] shrink-0">
                <Package className="w-4 h-4" />
              </div>
            </div>

            <div className="px-3.5 py-2.5 rounded-xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-2xs flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#535E56] block font-mono">
                  Central Stock Pool
                </span>
                <span className="text-xl font-black font-oswald text-[#101B14] mt-0.5 block">
                  {loading && products.length === 0 ? (
                    <span className="inline-block w-16 h-6 bg-slate-200 rounded animate-pulse" />
                  ) : (
                    totalCentralCases.toLocaleString()
                  )}
                </span>
                <span className="text-[10px] text-[#717E75]">Cases available for supplier requisitions</span>
              </div>
              <div className="w-8 h-8 rounded-lg bg-[#CFE0D2] text-[#101B14] flex items-center justify-center border border-[#B8CBBE] shrink-0">
                <Boxes className="w-4 h-4" />
              </div>
            </div>

            <div className="px-3.5 py-2.5 rounded-xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-2xs flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#535E56] block font-mono">
                  Product Categories
                </span>
                <span className="text-xl font-black font-oswald text-[#101B14] mt-0.5 block">
                  {loading && products.length === 0 ? (
                    <span className="inline-block w-8 h-6 bg-slate-200 rounded animate-pulse" />
                  ) : (
                    categories.filter((c) => c !== 'ALL').length
                  )}
                </span>
                <span className="text-[10px] text-[#717E75]">Active beverage segments</span>
              </div>
              <div className="w-8 h-8 rounded-lg bg-[#CFE0D2] text-[#101B14] flex items-center justify-center border border-[#B8CBBE] shrink-0">
                <Layers className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="px-3 py-2 rounded-xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-2xs flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 w-full sm:w-auto sm:min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#535E56]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by SKU, brand, flavor, or category..."
                aria-label="Search master products by SKU, brand, flavor, or category"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white border border-[#D9CBB8] text-xs text-[#101B14] placeholder-[#8C988F] focus:outline-none focus:ring-2 focus:ring-[#B8CBBE]"
              />
            </div>

            <div className="flex items-center gap-2">
              {/* Category Filter */}
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Filter products by beverage category"
                className="px-2.5 py-1.5 rounded-lg bg-white border border-[#D9CBB8] text-xs text-[#101B14] font-medium focus:outline-none cursor-pointer"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    Category: {c}
                  </option>
                ))}
              </select>

              {/* Refresh Button */}
              <LoadingIndicator loading={Boolean(loading)} iconClassName="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Catalog Table */}
          <div className="rounded-2xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-xs overflow-hidden">
        {loading && products.length === 0 ? (
          <div className="overflow-x-auto" role="status" aria-label="Loading master products from database">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold font-mono text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Beverage Product</th>
                  <th className="py-3.5 px-4">SKU Token</th>
                  <th className="py-3.5 px-4">Packaging & Size</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">3-Tier Commercial Pricing</th>
                  <th className="py-3.5 px-4 text-center">Superadmin Central Stock</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-slate-200/80 shrink-0" />
                        <div className="space-y-1.5 flex-1">
                          <div className="h-3.5 bg-slate-200 rounded w-28" />
                          <div className="h-2.5 bg-slate-100 rounded w-16" />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4"><div className="h-4 bg-slate-200/80 rounded w-20" /></td>
                    <td className="py-3.5 px-4"><div className="h-3.5 bg-slate-200/80 rounded w-16" /></td>
                    <td className="py-3.5 px-4"><div className="h-4 bg-slate-200/80 rounded w-14" /></td>
                    <td className="py-3.5 px-4"><div className="h-7 bg-slate-100 rounded w-28" /></td>
                    <td className="py-3.5 px-4 text-center"><div className="h-4 bg-slate-200/80 rounded w-12 mx-auto" /></td>
                    <td className="py-3.5 px-4 text-right"><div className="h-6 bg-slate-200/80 rounded w-14 ml-auto" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-16 px-4 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto shadow-xs">
              <Package className="w-7 h-7" />
            </div>
            <div>
              <h3 className="font-oswald text-lg font-bold text-zinc-800 uppercase">
                {products.length === 0
                  ? 'Master Product Catalog is Empty'
                  : 'No Products Match Your Search'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                {products.length === 0
                  ? 'No products exist in the database yet. As Superadmin, click "Input Product Details" to register the first beverage product with its central stock.'
                  : 'Try clearing your search keyword or selecting "Category: ALL" to view the registered products.'}
              </p>
            </div>
            {products.length === 0 && (
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-xs shadow-md shadow-blue-500/20 cursor-pointer active:scale-95 transition-all"
              >
                <Plus className="w-3.5 h-3.5 text-white" />
                <span>Input Product Details Now</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F2E6D5]/80 text-[10px] font-bold font-mono text-[#101B14] uppercase tracking-wider border-b border-[#D9CBB8]">
                <tr>
                  <th className="py-2.5 px-3.5">Beverage Product</th>
                  <th className="py-2.5 px-3.5">SKU Token</th>
                  <th className="py-2.5 px-3.5">Packaging & Size</th>
                  <th className="py-2.5 px-3.5">Category</th>
                  <th className="py-2.5 px-3.5">3-Tier Commercial Pricing</th>
                  <th className="py-2.5 px-3.5 text-center">Superadmin Central Stock</th>
                  <th className="py-2.5 px-3.5 text-right">Quantity Oz</th>
                  <th className="py-2.5 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9CBB8]/40">
                {filteredProducts.map((p) => {
                  const centralStock = p.central_stock || p.total_stock || 0;
                  const isActive = p.is_active !== false;
                  const buyRate = Number(p.supplier_price ?? p.base_price ?? 0);
                  const outletRate = Number(p.outlet_price ?? (buyRate * 1.15));
                  const retailMRP = Number(p.retail_price ?? (outletRate * 1.15));

                  return (
                    <tr key={p.product_id} className={`hover:bg-[#F2E6D5]/30 transition-colors ${!isActive ? 'opacity-65 bg-slate-50/60' : ''}`}>
                      <td className="py-2.5 px-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                            {p.image_url ? (
                              <img
                                src={p.image_url}
                                alt={`${p.brand} ${p.flavor_variant}`}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-contain p-1"
                              />
                            ) : (
                              <span className="font-oswald font-bold text-xs text-indigo-700">
                                {p.brand.substring(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-zinc-900 text-xs">
                                {p.brand} {p.flavor_variant}
                              </span>
                              <span
                                className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full border ${
                                  isActive
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-100 text-amber-800 border-amber-300'
                                }`}
                              >
                                {isActive ? 'Active' : 'Deactivated'}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono">
                              Product ID #{p.product_id}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 text-[11px]">
                          {p.sku}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-medium text-zinc-800 block text-xs">
                          {p.packaging}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {p.size_volume}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {p.category}
                        </span>
                      </td>

                      {/* 3-Tier Multi-Echelon Pricing Pill Breakdown */}
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-mono">
                            <span className="text-slate-400 w-16 uppercase text-[9px] font-bold">Buy:</span>
                            <span className="font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-100">
                              ৳{buyRate.toFixed(2)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] font-mono">
                            <span className="text-slate-400 w-16 uppercase text-[9px] font-bold">Outlet / SO:</span>
                            <span className="font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-100 flex items-center gap-1">
                              ৳{outletRate.toFixed(2)}
                              {p.outlet_price != null && (
                                <span className="text-[8px] px-1 py-0.2 rounded bg-emerald-100 text-emerald-800 font-sans font-bold uppercase" title="Superadmin Allotted District Rate">
                                  Allotted
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] font-mono">
                            <span className="text-slate-400 w-16 uppercase text-[9px] font-bold">Retail MRP:</span>
                            <span className="font-bold text-purple-700 bg-purple-50 px-1.5 py-0.2 rounded border border-purple-100">
                              ৳{retailMRP.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span className="font-mono font-extrabold text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 inline-block">
                          {centralStock.toLocaleString()} cases
                        </span>
                        <span className="text-[9px] font-mono text-slate-400 block mt-0.5">
                          Available for Suppliers
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right font-mono font-bold text-[#1E3A2F] whitespace-nowrap">
                        {formatTotalOunces(centralStock, p.size_volume)}
                      </td>

                      {/* Actions: Activate/Deactivate, Edit, District Pricing & Delete */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* ACTIVATE / DEACTIVATE BUTTON */}
                          <button
                            type="button"
                            disabled={togglingId === p.product_id}
                            onClick={() => handleToggleStatus(p)}
                            aria-label={`${isActive ? 'Deactivate' : 'Activate'} ${p.brand} ${p.flavor_variant}`}
                            className={`p-1.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-1 font-bold text-xs disabled:opacity-50 ${
                              isActive
                                ? 'text-amber-700 hover:bg-amber-50 border-transparent hover:border-amber-200'
                                : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                            }`}
                            title={isActive ? 'Deactivate this product' : 'Activate this product'}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">{isActive ? 'Deactivate' : 'Activate'}</span>
                          </button>

                          {/* ALLOT DISTRICT PRICING BUTTON */}
                          <button
                            type="button"
                            onClick={() => {
                              setViewMode('district-pricing');
                            }}
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 transition-colors cursor-pointer flex items-center gap-1 font-bold text-xs"
                            title="Allot district-level pricing for this product"
                          >
                            <Coins className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="hidden sm:inline">District Rates</span>
                          </button>

                          {/* ADD STOCK BUTTON */}
                          <button
                            type="button"
                            onClick={() => handleOpenAddStockModal(p)}
                            aria-label={`Add stock for ${p.brand} ${p.flavor_variant}`}
                            className="px-2 py-1 rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer flex items-center gap-1 font-bold text-xs"
                            title="Add cases to central warehouse stock"
                          >
                            <Plus className="w-3.5 h-3.5 text-emerald-700" />
                            <span className="hidden sm:inline">Add Stock</span>
                          </button>

                          {/* EDIT PRODUCT BUTTON */}
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(p)}
                            aria-label={`Edit ${p.brand} ${p.flavor_variant}`}
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 border border-transparent hover:border-blue-200 transition-colors cursor-pointer flex items-center gap-1 font-bold text-xs"
                            title="Edit product specifications, pricing, and central stock"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                            <span className="hidden sm:inline">Edit</span>
                          </button>

                          {/* DELETE PRODUCT BUTTON */}
                          <button
                            type="button"
                            onClick={() => handleDelete(p.product_id, `${p.brand} ${p.flavor_variant}`)}
                            aria-label={`Permanently delete ${p.brand} ${p.flavor_variant} from database`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                            title="Permanently remove product from master catalog"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

          {/* Central Stock Restock History */}
          <div className="rounded-2xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-xs overflow-hidden mt-6">
            <div className="px-4 py-3 bg-[#E3EDE5] border-b border-[#D9CBB8] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#CFE0D2] border border-[#B8CBBE] flex items-center justify-center text-[#101B14]">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#101B14]">Central Stock Restock History</h3>
                  <p className="text-[10px] text-[#535E56]">
                    Record of previous stock counts, added cases, and updated stock counts
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={fetchStockHistory}
                disabled={loadingHistory}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#D9CBB8] hover:bg-slate-50 text-xs font-semibold text-[#101B14] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
                Refresh Log
              </button>
            </div>

            {restockLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#535E56]">
                No stock additions recorded yet. Use <span className="font-bold text-emerald-700">+ Add Stock</span> on any product above to record a restock.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold font-mono text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Date & Time</th>
                      <th className="py-2.5 px-4">Product & SKU</th>
                      <th className="py-2.5 px-4 text-center">Previous Stock</th>
                      <th className="py-2.5 px-4 text-center">Added Cases</th>
                      <th className="py-2.5 px-4 text-center">Updated Stock</th>
                      <th className="py-2.5 px-4">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {restockLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {log.created_at ? new Date(log.created_at).toLocaleString() : '—'}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-bold text-slate-900">{log.product_name}</div>
                          <div className="text-[10px] font-mono text-slate-500">{log.sku}</div>
                        </td>
                        <td className="py-2.5 px-4 text-center font-mono font-semibold text-slate-600">
                          {log.previous_stock.toLocaleString()} cases
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                            +{log.added_quantity.toLocaleString()} cases
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <span className="font-mono font-extrabold text-slate-900 bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-200">
                            {log.updated_stock.toLocaleString()} cases
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 max-w-[240px] truncate" title={log.notes || ''}>
                          {log.notes || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Superadmin Product Input & Edit Modal */}
      <ProductFormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingProduct(null);
        }}
        onProductCreated={fetchCatalogAndBranches}
        productToEdit={editingProduct}
      />

      {/* Add Central Stock Modal */}
      {addStockTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-stock-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#E3EDE5] border-b border-[#D9CBB8] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700">
                  <Boxes className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="add-stock-modal-title" className="text-sm font-bold text-[#101B14]">
                    Add Central Stock
                  </h3>
                  <p className="text-[11px] text-[#535E56]">
                    {addStockTarget.brand} {addStockTarget.flavor_variant} ({addStockTarget.sku})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAddStockTarget(null)}
                aria-label="Close Add Stock modal"
                className="p-1 rounded-lg text-slate-500 hover:bg-white/70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddStockSubmit} className="p-5 space-y-4">
              {(() => {
                const prev = Number(addStockTarget.central_stock ?? addStockTarget.total_stock ?? 0);
                const parsedAdd = parseInt(addStockQty || '0', 10);
                const validAdd = !isNaN(parsedAdd) && parsedAdd > 0 ? parsedAdd : 0;
                const next = prev + validAdd;
                return (
                  <div className="grid grid-cols-3 items-center gap-2 p-3 rounded-xl bg-white border border-[#D9CBB8]">
                    <div className="text-center">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Previous Stock
                      </span>
                      <span className="font-mono font-extrabold text-sm text-slate-700">
                        {prev.toLocaleString()}
                      </span>
                      <span className="block text-[10px] text-slate-400">cases</span>
                    </div>
                    <div className="flex flex-col items-center justify-center text-emerald-600">
                      <span className="font-mono font-bold text-xs">
                        +{validAdd.toLocaleString()}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </div>
                    <div className="text-center">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                        Updated Stock
                      </span>
                      <span className="font-mono font-extrabold text-sm text-emerald-700">
                        {next.toLocaleString()}
                      </span>
                      <span className="block text-[10px] text-emerald-600">cases</span>
                    </div>
                  </div>
                );
              })()}

              <div>
                <label
                  htmlFor="add-stock-qty-input"
                  className="block text-xs font-bold text-[#101B14] mb-1"
                >
                  Cases to Add *
                </label>
                <input
                  id="add-stock-qty-input"
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={addStockQty}
                  onChange={(e) => setAddStockQty(e.target.value)}
                  placeholder="e.g. 300"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#D9CBB8] text-sm font-mono text-[#101B14] focus:outline-none focus:ring-2 focus:ring-emerald-300"
                  autoFocus
                />
              </div>

              <div>
                <label
                  htmlFor="add-stock-notes-input"
                  className="block text-xs font-bold text-[#101B14] mb-1"
                >
                  Restock Notes (optional)
                </label>
                <input
                  id="add-stock-notes-input"
                  type="text"
                  value={addStockNotes}
                  onChange={(e) => setAddStockNotes(e.target.value)}
                  placeholder="e.g. Factory batch #402 replenishment"
                  maxLength={500}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#D9CBB8] text-xs text-[#101B14] focus:outline-none focus:ring-2 focus:ring-emerald-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddStockTarget(null)}
                  className="px-3.5 py-2 rounded-lg bg-white border border-[#D9CBB8] text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingStock}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {addingStock ? 'Adding...' : 'Confirm Add Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperadminProductCatalog;
