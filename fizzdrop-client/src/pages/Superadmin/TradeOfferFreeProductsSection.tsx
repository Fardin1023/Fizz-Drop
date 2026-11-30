import React, { useState, useEffect } from 'react';
import {
  Gift,
  Boxes,
  RefreshCw,
  Search,
  Plus,
  CheckCircle2,
  AlertCircle,
  Tag,
  Coins,
  TrendingUp,
  Package,
  Layers,
  ArrowUpRight,
  ShieldCheck,
  Building2,
  Trash2,
  MapPin,
} from 'lucide-react';

interface FreeProductTradeScheme {
  offer_id: number;
  title: string;
  buy_product_name: string;
  buy_quantity_cases: number;
  free_quantity_cases: number;
  district_name: string;
  status: string;
}

interface FreeProductAllocation {
  id: number;
  district_id: number;
  district_name: string;
  offered_cases: number;
  supplied_cases: number;
  remaining_cases: number;
  status: string;
}

interface FreeProductData {
  product_id: number;
  product_name: string;
  brand: string;
  flavor_variant: string;
  size_volume: string;
  sku: string;
  category: string;
  unit_value: number;
  offered_cases: number;
  supplied_cases: number;
  remaining_cases: number;
  remaining_value: number;
  offers: FreeProductTradeScheme[];
  allocations: FreeProductAllocation[];
}

interface CatalogProduct {
  product_id: number;
  brand: string;
  flavor_variant: string;
  packaging?: string;
  size_volume?: string;
  sku: string;
  category: string;
  base_price?: number;
  supplier_price?: number;
  outlet_price?: number;
  retail_price?: number;
}

interface DistrictOption {
  id: number;
  name: string;
  division: string;
}

export const TradeOfferFreeProductsSection: React.FC = () => {
  const [products, setProducts] = useState<FreeProductData[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>([]);
  const [districts, setDistricts] = useState<DistrictOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Top-Up Modal State
  const [topUpModalProduct, setTopUpModalProduct] = useState<FreeProductData | null>(null);
  const [topUpCases, setTopUpCases] = useState<number>(50);
  const [submittingTopUp, setSubmittingTopUp] = useState<boolean>(false);

  // Add Product to Free Stocks Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [selectedCatalogProductId, setSelectedCatalogProductId] = useState<number | ''>('');
  const [selectedDistrictId, setSelectedDistrictId] = useState<number>(1); // Default Dhaka (1)
  const [newFreeCases, setNewFreeCases] = useState<number>(100);
  const [newUnitValue, setNewUnitValue] = useState<number>(20);
  const [newOfferTitle, setNewOfferTitle] = useState<string>('');
  const [newNotes, setNewNotes] = useState<string>('');
  const [submittingAdd, setSubmittingAdd] = useState<boolean>(false);

  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchFreeProducts = async () => {
    setLoading(true);
    try {
      const [freeRes, catRes, distRes] = await Promise.all([
        fetch('http://localhost:8080/api/v1/free-stocks/trade-offer-products'),
        fetch('http://localhost:8080/api/products'),
        fetch('http://localhost:8080/api/v1/districts'),
      ]);

      if (freeRes.ok) {
        const freeData = await freeRes.json();
        setProducts(Array.isArray(freeData) ? freeData : []);
      } else {
        setProducts([]);
      }

      if (catRes.ok) {
        const catData = await catRes.json();
        const list = Array.isArray(catData) ? catData : (catData.products || []);
        setCatalogProducts(list);
      }

      if (distRes.ok) {
        const distData = await distRes.json();
        setDistricts(Array.isArray(distData) ? distData : []);
      }
    } catch (err) {
      console.error('Error fetching trade offer free products:', err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFreeProducts();
  }, []);

  const handleOpenAddModal = () => {
    const existingIds = new Set(products.map((p) => p.product_id));
    const availableProd = catalogProducts.find((p) => !existingIds.has(p.product_id)) || catalogProducts[0];

    if (availableProd) {
      setSelectedCatalogProductId(availableProd.product_id);
      const rate = Number(availableProd.outlet_price || availableProd.base_price || 20);
      setNewUnitValue(rate);
      setNewOfferTitle(`Trade Scheme Free Bonus: ${availableProd.brand} ${availableProd.flavor_variant}`);
    } else {
      setSelectedCatalogProductId('');
      setNewUnitValue(20);
      setNewOfferTitle('Trade Scheme Promotional Free Stock');
    }

    setSelectedDistrictId(1);
    setNewFreeCases(100);
    setNewNotes('Dedicated promotional trade offer free stock pool allotted by Superadmin.');
    setIsAddModalOpen(true);
  };

  const handleCatalogProductChange = (prodId: number) => {
    setSelectedCatalogProductId(prodId);
    const prod = catalogProducts.find((p) => p.product_id === prodId);
    if (prod) {
      const rate = Number(prod.outlet_price || prod.base_price || 20);
      setNewUnitValue(rate);
      setNewOfferTitle(`Trade Scheme Free Bonus: ${prod.brand} ${prod.flavor_variant} (${prod.size_volume || 'Std'})`);
    }
  };

  const handleAddProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCatalogProductId) {
      alert('Please choose a beverage product from the catalog.');
      return;
    }

    setSubmittingAdd(true);
    setStatusMsg(null);

    try {
      const chosenProd = catalogProducts.find((p) => p.product_id === Number(selectedCatalogProductId));
      const res = await fetch('http://localhost:8080/api/v1/free-stocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          district_id: Number(selectedDistrictId),
          product_id: Number(selectedCatalogProductId),
          offered_cases: Number(newFreeCases),
          unit_value: Number(newUnitValue),
          offer_title: newOfferTitle.trim() || undefined,
          notes: newNotes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMsg({
          text: `Successfully added "${chosenProd?.brand} ${chosenProd?.flavor_variant}" to Free Stocks pool (+${newFreeCases} cases)!`,
          type: 'success',
        });
        setIsAddModalOpen(false);
        await fetchFreeProducts();
      } else {
        throw new Error(data.error || 'Failed to add product to free stocks.');
      }
    } catch (err: any) {
      setStatusMsg({
        text: err.message || 'Error communicating with backend API',
        type: 'error',
      });
    } finally {
      setSubmittingAdd(false);
    }
  };

  const handleTopUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topUpModalProduct) return;
    setSubmittingTopUp(true);
    setStatusMsg(null);

    try {
      const distId = topUpModalProduct.allocations?.[0]?.district_id || 1;
      const res = await fetch('http://localhost:8080/api/v1/free-stocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          district_id: distId,
          product_id: topUpModalProduct.product_id,
          offered_cases: Number(topUpCases),
          unit_value: topUpModalProduct.unit_value,
          notes: `Administrative free pool top-up (+${topUpCases} cases) for trade schemes.`,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMsg({
          text: `Successfully added +${topUpCases} cases to free promotional stock pool for ${topUpModalProduct.product_name}!`,
          type: 'success',
        });
        setTopUpModalProduct(null);
        await fetchFreeProducts();
      } else {
        throw new Error(data.error || 'Failed to top up free stock.');
      }
    } catch (err: any) {
      setStatusMsg({
        text: err.message || 'Error communicating with backend API',
        type: 'error',
      });
    } finally {
      setSubmittingTopUp(false);
    }
  };

  const handleDeleteAllocation = async (allocId: number, prodName: string) => {
    if (!window.confirm(`Are you sure you want to remove "${prodName}" from the Free Stocks pool?`)) {
      return;
    }
    try {
      const res = await fetch(`http://localhost:8080/api/v1/free-stocks/${allocId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setStatusMsg({
          text: `Successfully removed free stock allocation for "${prodName}".`,
          type: 'success',
        });
        await fetchFreeProducts();
      } else {
        throw new Error('Failed to remove allocation.');
      }
    } catch (err: any) {
      setStatusMsg({
        text: err.message || 'Failed to remove free stock allocation.',
        type: 'error',
      });
    }
  };

  const filtered = products.filter((p) => {
    const q = searchTerm.toLowerCase();
    return (
      (p.product_name || '').toLowerCase().includes(q) ||
      (p.brand || '').toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q) ||
      (p.flavor_variant || '').toLowerCase().includes(q) ||
      p.offers?.some((o) => o.title?.toLowerCase().includes(q) || o.buy_product_name?.toLowerCase().includes(q))
    );
  });

  const totalPoolCases = products.reduce((acc, p) => acc + (p.offered_cases || 0), 0);
  const totalSuppliedCases = products.reduce((acc, p) => acc + (p.supplied_cases || 0), 0);
  const totalAvailableCases = products.reduce((acc, p) => acc + (p.remaining_cases || 0), 0);
  const totalPoolValue = products.reduce((acc, p) => acc + (Number(p.remaining_value) || 0), 0);

  const selectedCatalogProductObj = catalogProducts.find(
    (p) => p.product_id === Number(selectedCatalogProductId)
  );

  return (
    <div className="space-y-4">
      {/* Alert Notification */}
      {statusMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            statusMsg.type === 'success'
              ? 'bg-[#DEFDEF] text-[#101B14] border-[#B8CBBE]'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
          <button
            onClick={() => setStatusMsg(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer font-bold ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FAF6EE] via-[#F4EFE6] to-[#EAE3D2] border border-[#D9CBB8] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-[#324438] text-white rounded-xl shadow-xs">
            <Gift className="w-5 h-5 text-[#EBFFD8]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black text-[#101B14] uppercase tracking-wide">
                Products Offered Free on Trade Offers
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DEFDEF] text-[#122018] border border-[#B8CBBE]">
                Strict Free Stock Isolation
              </span>
            </div>
            <p className="text-xs text-[#535E56] mt-0.5">
              Superadmin can choose any beverage product to enroll in the Free Stocks pool for promotional trade schemes. Stock is cut strictly from this pool — commercial warehouse stock remains untouched.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          {/* Main Action: Choose Product to Add to Free Stocks */}
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#324438] hover:bg-[#25332A] text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4 text-[#EBFFD8]" />
            <span>Choose & Add Product to Free Stocks</span>
          </button>

          <button
            type="button"
            onClick={fetchFreeProducts}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF8F5] text-[#101B14] border border-[#D9CBB8] text-xs font-bold transition-all shadow-2xs cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#324438]' : ''}`} />
            <span>Refresh Pool</span>
          </button>
        </div>
      </div>

      {/* High-Level Stat Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-xl bg-white border border-[#D9CBB8] shadow-2xs">
          <div className="flex items-center justify-between text-[#535E56] text-[11px] font-bold">
            <span>Free Products Active</span>
            <Package className="w-3.5 h-3.5 text-[#324438]" />
          </div>
          <div className="text-lg font-black text-[#101B14] mt-1 font-mono">
            {products.length} <span className="text-xs font-normal text-slate-500">Products</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Enrolled promotional SKUs</div>
        </div>

        <div className="p-3 rounded-xl bg-white border border-[#D9CBB8] shadow-2xs">
          <div className="flex items-center justify-between text-emerald-800 text-[11px] font-bold">
            <span>Available Free Stock</span>
            <Boxes className="w-3.5 h-3.5 text-emerald-700" />
          </div>
          <div className="text-lg font-black text-emerald-950 mt-1 font-mono">
            {totalAvailableCases} <span className="text-xs font-normal text-emerald-700">Cases</span>
          </div>
          <div className="text-[10px] text-emerald-700/80 mt-0.5">Ready to grant on requisitions</div>
        </div>

        <div className="p-3 rounded-xl bg-white border border-[#D9CBB8] shadow-2xs">
          <div className="flex items-center justify-between text-[#535E56] text-[11px] font-bold">
            <span>Supplied & Dispatched</span>
            <Building2 className="w-3.5 h-3.5 text-[#535E56]" />
          </div>
          <div className="text-lg font-black text-[#101B14] mt-1 font-mono">
            {totalSuppliedCases} <span className="text-xs font-normal text-slate-500">Cases</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Granted to suppliers & SOs</div>
        </div>

        <div className="p-3 rounded-xl bg-white border border-[#D9CBB8] shadow-2xs">
          <div className="flex items-center justify-between text-amber-900 text-[11px] font-bold">
            <span>Free Pool Valuation</span>
            <Coins className="w-3.5 h-3.5 text-amber-700" />
          </div>
          <div className="text-lg font-black text-amber-950 mt-1 font-mono">
            ৳{totalPoolValue.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </div>
          <div className="text-[10px] text-amber-800/80 mt-0.5">Total subsidized stock value</div>
        </div>
      </div>

      {/* Search Bar & Action Filter */}
      <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-[#D9CBB8] shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search free product name, brand, SKU, or linked scheme..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#324438]"
          />
        </div>
        <div className="text-xs text-[#535E56] font-medium pr-1">
          Showing <span className="font-bold text-[#101B14]">{filtered.length}</span> of {products.length} free products
        </div>
      </div>

      {/* Main Free Products Grid */}
      {loading ? (
        <div className="p-12 text-center rounded-2xl bg-white border border-[#D9CBB8] shadow-2xs space-y-2">
          <RefreshCw className="w-6 h-6 animate-spin text-[#324438] mx-auto" />
          <p className="text-xs font-bold text-[#535E56]">Loading trade offer free products pool...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white border border-[#D9CBB8] shadow-2xs space-y-3">
          <Gift className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-[#101B14]">No Free Promotional Products in Pool</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Choose any product from the catalog to enroll it into the promotional Free Stocks pool.
          </p>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#324438] hover:bg-[#25332A] text-white text-xs font-bold shadow-xs cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4 text-[#EBFFD8]" />
            <span>Choose Product to Add to Free Stocks</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {filtered.map((item) => (
            <div
              key={item.product_id}
              className="p-4 rounded-2xl bg-white border border-[#D9CBB8] shadow-xs hover:border-[#9EB4A4] transition-all flex flex-col justify-between space-y-3"
            >
              {/* Top Row: Product Identity */}
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-[#DEFDEF] text-[#122018] border border-[#B8CBBE] shrink-0">
                      <Gift className="w-4 h-4 text-emerald-800" />
                    </div>
                    <div>
                      <h3 className="text-xs font-black text-[#101B14]">
                        {item.brand} {item.flavor_variant ? `• ${item.flavor_variant}` : ''}
                      </h3>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono mt-0.5">
                        <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 border border-slate-200">
                          {item.sku}
                        </span>
                        {item.size_volume && <span>{item.size_volume}</span>}
                        {item.category && <span className="capitalize">• {item.category}</span>}
                      </div>
                    </div>
                  </div>

                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#FAF6EE] text-[#535E56] border border-[#D9CBB8] shrink-0 font-mono">
                    ৳{Number(item.unit_value || 0).toFixed(2)} / case
                  </span>
                </div>

                {/* Linked Trade Schemes & Allocations */}
                <div className="mt-3 p-2.5 rounded-xl bg-[#FAF8F5] border border-[#EBE3D5] space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold text-[#535E56] uppercase tracking-wide">
                    <div className="flex items-center gap-1.5">
                      <Tag className="w-3 h-3 text-[#324438]" />
                      <span>Applied In Trade Scheme(s):</span>
                    </div>
                    {item.allocations?.[0]?.district_name && (
                      <span className="flex items-center gap-1 text-[9px] font-normal text-slate-500">
                        <MapPin className="w-2.5 h-2.5 text-slate-400" />
                        {item.allocations[0].district_name}
                      </span>
                    )}
                  </div>
                  {item.offers && item.offers.length > 0 ? (
                    <div className="space-y-1">
                      {item.offers.map((off) => (
                        <div
                          key={off.offer_id}
                          className="flex items-center justify-between text-[11px] bg-white p-1.5 rounded-lg border border-[#E5DECF]"
                        >
                          <span className="font-semibold text-[#101B14] truncate mr-2">
                            {off.title}
                          </span>
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#DEFDEF] text-emerald-900 border border-[#B8CBBE] shrink-0">
                            +{off.free_quantity_cases} Free / {off.buy_quantity_cases} cs
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500 font-medium bg-white p-1.5 rounded-lg border border-[#E5DECF] flex items-center justify-between">
                      <span>Direct promotional free stock pool</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 font-bold">
                        Superadmin Enrolled
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Stock Ledger Numbers & Actions */}
              <div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                  <div className="p-2 rounded-xl bg-emerald-50/70 border border-emerald-100">
                    <div className="text-[10px] font-bold text-emerald-800 uppercase">Remaining Pool</div>
                    <div className="text-sm font-black text-emerald-950 font-mono mt-0.5">
                      {item.remaining_cases} <span className="text-[10px] font-normal">cases</span>
                    </div>
                  </div>

                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Supplied</div>
                    <div className="text-sm font-black text-slate-800 font-mono mt-0.5">
                      {item.supplied_cases} <span className="text-[10px] font-normal">cases</span>
                    </div>
                  </div>

                  <div className="p-2 rounded-xl bg-amber-50/60 border border-amber-100">
                    <div className="text-[10px] font-bold text-amber-800 uppercase">Total Offered</div>
                    <div className="text-sm font-black text-amber-950 font-mono mt-0.5">
                      {item.offered_cases} <span className="text-[10px] font-normal">cases</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 mt-3 pt-2">
                  <div className="text-[11px] text-[#535E56]">
                    Subsidy Value: <span className="font-bold text-[#101B14] font-mono">৳{Number(item.remaining_value || 0).toLocaleString()}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Remove button if allocation exists */}
                    {item.allocations && item.allocations.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteAllocation(item.allocations[0].id, item.product_name)}
                        title="Remove product from free stock pool"
                        className="p-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setTopUpModalProduct(item);
                        setTopUpCases(50);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#324438] hover:bg-[#25332A] text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#EBFFD8]" />
                      <span>Top-Up Free Stock</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL 1: CHOOSE & ADD PRODUCT TO FREE STOCKS */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="relative w-full max-w-lg rounded-2xl bg-white border border-[#D9CBB8] shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-[#DEFDEF] text-[#122018] border border-[#B8CBBE]">
                  <Gift className="w-5 h-5 text-emerald-800" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-[#101B14] uppercase tracking-wide">
                    Choose Product to Add to Free Stocks
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Enroll any catalog beverage into the dedicated promotional free stock pool
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleAddProductSubmit} className="space-y-3.5">
              {/* Product Selector */}
              <div>
                <label className="block text-xs font-bold text-[#101B14] mb-1">
                  Select Product from Catalog <span className="text-rose-600">*</span>
                </label>
                <select
                  value={selectedCatalogProductId}
                  onChange={(e) => handleCatalogProductChange(Number(e.target.value))}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-zinc-900 font-semibold focus:outline-none focus:ring-1 focus:ring-[#324438] bg-white"
                >
                  <option value="" disabled>-- Select a beverage product --</option>
                  {catalogProducts.map((p) => {
                    const alreadyInPool = products.some((fp) => fp.product_id === p.product_id);
                    return (
                      <option key={p.product_id} value={p.product_id}>
                        {p.brand} {p.flavor_variant} ({p.size_volume || 'Standard'}) • SKU: {p.sku} {alreadyInPool ? '✓ [Currently in Pool]' : ''}
                      </option>
                    );
                  })}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  Choose any beverage from your master catalog to allocate promotional free stock for trade offers.
                </p>
              </div>

              {/* Target Territory District */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#101B14] mb-1">
                    Target District / Territory <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={selectedDistrictId}
                    onChange={(e) => setSelectedDistrictId(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-zinc-900 font-semibold focus:outline-none focus:ring-1 focus:ring-[#324438] bg-white"
                  >
                    {districts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.division})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#101B14] mb-1">
                    Free Stock Cases to Allot <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10000"
                    value={newFreeCases}
                    onChange={(e) => setNewFreeCases(Math.max(1, parseInt(e.target.value) || 0))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-[#324438]"
                  />
                </div>
              </div>

              {/* Unit Value & Scheme Title */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#101B14] mb-1">
                    Promotional Subsidy Rate (৳ / Case) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newUnitValue}
                    onChange={(e) => setNewUnitValue(Math.max(0, parseFloat(e.target.value) || 0))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-[#324438]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#101B14] mb-1">
                    Scheme Title / Offer Label
                  </label>
                  <input
                    type="text"
                    value={newOfferTitle}
                    onChange={(e) => setNewOfferTitle(e.target.value)}
                    placeholder="e.g. Trade Scheme Bonus Stock"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-1 focus:ring-[#324438]"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-[#101B14] mb-1">
                  Promotional Audit Notes
                </label>
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Audit justification for free stock allotment..."
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-1 focus:ring-[#324438] resize-none"
                />
              </div>

              {/* Summary Preview Box */}
              {selectedCatalogProductObj && (
                <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DECF] space-y-1.5 text-xs">
                  <div className="font-bold text-[#101B14] flex items-center justify-between">
                    <span>
                      {selectedCatalogProductObj.brand} {selectedCatalogProductObj.flavor_variant} ({selectedCatalogProductObj.size_volume || 'Std'})
                    </span>
                    <span className="font-mono text-emerald-800">
                      +{newFreeCases} Cases Free Pool
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                    <span>SKU: {selectedCatalogProductObj.sku}</span>
                    <span>Total Subsidized Value: ৳{(newFreeCases * newUnitValue).toLocaleString()}</span>
                  </div>
                  <div className="text-[10px] text-emerald-800 bg-emerald-100/60 p-1.5 rounded-lg border border-emerald-200 flex items-center gap-1.5 mt-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>
                      <strong>Strict Stock Isolation:</strong> Cases are credited exclusively to the <u>Free Stocks pool</u>. Central commercial inventory will NOT be reduced.
                    </span>
                  </div>
                </div>
              )}

              {/* Modal Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  disabled={submittingAdd}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAdd}
                  className="px-4 py-1.5 rounded-xl bg-[#324438] hover:bg-[#25332A] text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {submittingAdd && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Add Product to Free Stocks (+{newFreeCases} Cases)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: QUICK TOP-UP MODAL */}
      {topUpModalProduct && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="relative w-full max-w-md rounded-2xl bg-white border border-[#D9CBB8] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#DEFDEF] text-[#122018]">
                  <Gift className="w-4 h-4 text-emerald-800" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-[#101B14]">Top Up Free Stock Pool</h4>
                  <p className="text-[11px] text-slate-500">
                    Allot additional free promotional cases for trade offers
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTopUpModalProduct(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleTopUpSubmit} className="space-y-3">
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DECF] text-xs space-y-1">
                <div className="font-bold text-[#101B14]">{topUpModalProduct.product_name}</div>
                <div className="text-slate-500 font-mono text-[11px]">SKU: {topUpModalProduct.sku}</div>
                <div className="text-emerald-800 font-bold text-[11px] pt-1">
                  Current Free Pool Remaining: {topUpModalProduct.remaining_cases} cases
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#101B14] mb-1">
                  Additional Free Cases to Add
                </label>
                <input
                  type="number"
                  min="1"
                  max="10000"
                  value={topUpCases}
                  onChange={(e) => setTopUpCases(Math.max(1, parseInt(e.target.value) || 0))}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono font-bold focus:outline-none focus:ring-1 focus:ring-[#324438]"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  These cases will be credited exclusively to the free promotional stock ledger, ready to be granted to suppliers and sales officers for trade offers.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setTopUpModalProduct(null)}
                  disabled={submittingTopUp}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingTopUp}
                  className="px-4 py-1.5 rounded-xl bg-[#324438] hover:bg-[#25332A] text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {submittingTopUp && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Allotment (+{topUpCases} Cases)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
