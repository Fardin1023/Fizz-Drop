import React, { useState, useEffect } from 'react';
import { formatOunces } from '../../utils/formatOunces';
import {
  MapPin,
  Search,
  Plus,
  Minus,
  Truck,
  Send,
  Package,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  Printer,
  Wallet,
  ChevronDown,
  ChevronUp,
  Receipt,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { broadcastRealtimeEvent } from '../../utils/broadcast';
import { InvoiceModal, type InvoiceData } from '../../components/Invoice/InvoiceModal';
import { SupplierWalletModal } from './SupplierWalletModal';
import { StripePaymentModal } from '../../components/Payment/StripePaymentModal';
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

interface ProductCatalogItem {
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
  supplier_stock?: number;
}

interface SupplierRequestStockProps {
  onRequisitionSubmitted?: (requisitionCode: string) => void;
  onNavigateToSettings?: () => void;
  initialProductId?: number;
  walletBalanceProp?: number;
  onWalletUpdated?: (newBalance: number) => void;
}

export const SupplierRequestStock: React.FC<SupplierRequestStockProps> = ({
  onRequisitionSubmitted,
  onNavigateToSettings,
  initialProductId,
  walletBalanceProp,
  onWalletUpdated: propOnWalletUpdated,
}) => {
  const { token, user } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [products, setProducts] = useState<ProductCatalogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Quantities selected: productId -> quantity
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [destinationDistrictId, setDestinationDistrictId] = useState<number | null>(null);
  const [urgency, setUrgency] = useState<'LOW' | 'NORMAL' | 'CRITICAL'>('NORMAL');
  const [remarks, setRemarks] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('CORPORATE_BANK_TRANSFER');
  const [paymentReference, setPaymentReference] = useState<string>('');
  const [submittedRequisition, setSubmittedRequisition] = useState<InvoiceData | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [walletBalance, setWalletBalance] = useState<number>(() => {
    try {
      const cached = localStorage.getItem('fizzdrop_supplier_wallet');
      if (cached) {
        const val = parseFloat(cached);
        if (!isNaN(val) && val < 100000000000) {
          return val;
        }
      }
      return 0;
    } catch {
      return 0;
    }
  });
  const [isWalletModalOpen, setIsWalletModalOpen] = useState<boolean>(false);
  const [isStripeModalOpen, setIsStripeModalOpen] = useState<boolean>(false);
  const [pendingStripeReq, setPendingStripeReq] = useState<any>(null);
  const [showPriceBreakdown, setShowPriceBreakdown] = useState<boolean>(true);

  const refreshWallet = async () => {
    try {
      const res = await fetch(`http://localhost:8080/api/v1/supplier/wallet?userId=${user?.user_id || 4}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.wallet_balance !== undefined) {
          const bal = Number(data.wallet_balance);
          setWalletBalance(bal);
          localStorage.setItem('fizzdrop_supplier_wallet', bal.toString());
          if (propOnWalletUpdated) propOnWalletUpdated(bal);
        }
      }
    } catch (e) {
      console.error('Failed to refresh wallet in SupplierRequestStock:', e);
    }
  };

  useEffect(() => {
    if (walletBalanceProp !== undefined) {
      setWalletBalance(walletBalanceProp);
    }
  }, [walletBalanceProp]);

  useEffect(() => {
    const handleWalletUpdated = (e: any) => {
      if (e.detail?.balance !== undefined) {
        setWalletBalance(Number(e.detail.balance));
      } else {
        refreshWallet();
      }
    };
    window.addEventListener('fizzdrop_wallet_updated', handleWalletUpdated);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'fizzdrop_supplier_wallet' && e.newValue) {
        const val = parseFloat(e.newValue);
        if (!isNaN(val)) setWalletBalance(val);
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('fizzdrop_wallet_updated', handleWalletUpdated);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [profRes, prodRes] = await Promise.all([
        fetch(`http://localhost:8080/api/v1/supplier/profile?userId=${user?.user_id || 4}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }),
        fetch(`http://localhost:8080/api/products?userId=${user?.user_id || 4}`),
      ]);

      if (profRes.ok) {
        const profData = await profRes.json();
        setProfile(profData);
        if (profData && profData.wallet_balance !== undefined) {
          const bal = Number(profData.wallet_balance);
          setWalletBalance(bal);
          localStorage.setItem('fizzdrop_supplier_wallet', bal.toString());
        }
        if (profData.primary_district_id) {
          setDestinationDistrictId(profData.primary_district_id);
        }
        if (profData.default_payment_method) {
          setPaymentMethod(profData.default_payment_method);
        }
      }
      if (prodRes.ok) {
        const prodData = await prodRes.json();
        setProducts(Array.isArray(prodData) ? prodData : []);
      }
    } catch (err) {
      console.error('Error fetching requisition catalog:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchProductsForDistrict = async (dId: number) => {
    try {
      const res = await fetch(`http://localhost:8080/api/products?userId=${user?.user_id || 4}&districtId=${dId}`);
      if (res.ok) {
        const prodData = await res.json();
        setProducts(Array.isArray(prodData) ? prodData : []);
      }
    } catch (e) {
      console.warn('Error fetching district products:', e);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (initialProductId && products.some((p) => p.product_id === initialProductId)) {
      setQuantities((prev) => ({
        ...prev,
        [initialProductId]: prev[initialProductId] || 10,
      }));
    }
  }, [initialProductId, products]);

  const getCentralAvailable = (productId: number): number => {
    const prod = products.find((p) => p.product_id === productId);
    return Math.max(0, Number(prod?.central_stock ?? 0));
  };

  const handleQtyChange = (productId: number, delta: number) => {
    const prod = products.find((p) => p.product_id === productId);
    const maxCentral = getCentralAvailable(productId);
    setQuantities((prev) => {
      const current = prev[productId] || 0;
      const rawNext = Math.max(0, current + delta);
      if (rawNext > maxCentral) {
        const label = prod ? `${prod.brand} ${prod.flavor_variant}`.trim() : 'this product';
        setErrorMsg(`Cannot order more than Superadmin available stock (${maxCentral} cases) for ${label}.`);
      }
      const next = Math.min(maxCentral, rawNext);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: next };
    });
  };

  const handleManualQty = (productId: number, val: string) => {
    const prod = products.find((p) => p.product_id === productId);
    const maxCentral = getCentralAvailable(productId);
    const num = parseInt(val, 10);
    const rawSafe = isNaN(num) ? 0 : Math.max(0, num);
    if (rawSafe > maxCentral) {
      const label = prod ? `${prod.brand} ${prod.flavor_variant}`.trim() : 'this product';
      setErrorMsg(`Cannot order more than Superadmin available stock (${maxCentral} cases) for ${label}.`);
    }
    const safe = Math.min(maxCentral, rawSafe);
    setQuantities((prev) => {
      if (safe === 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: safe };
    });
  };

  const selectedEntries = Object.entries(quantities).map(([pId, qty]) => {
    const prod = products.find((p) => p.product_id === Number(pId));
    return {
      product: prod,
      quantity: qty,
    };
  }).filter((e) => e.product && e.quantity > 0);

  const totalCasesRequested = selectedEntries.reduce((sum, e) => sum + e.quantity, 0);

  const subtotal = selectedEntries.reduce(
    (sum, e) => sum + (Number(e.product!.supplier_price || e.product!.base_price || 48) * e.quantity),
    0
  );
  const vatAmount = subtotal * 0.05;
  const grandTotal = subtotal + vatAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedEntries.length === 0) {
      setErrorMsg('Please select at least one beverage line and quantity before submitting.');
      return;
    }

    const overLimit = selectedEntries.find((entry) => entry.quantity > Math.max(0, Number(entry.product?.central_stock ?? 0)));
    if (overLimit && overLimit.product) {
      const maxAvail = Math.max(0, Number(overLimit.product.central_stock ?? 0));
      setErrorMsg(
        `Requested quantity (${overLimit.quantity} cases) for ${overLimit.product.brand} ${overLimit.product.flavor_variant} exceeds Superadmin available stock (${maxAvail} cases).`
      );
      return;
    }

    if (grandTotal > walletBalance) {
      setErrorMsg(`Insufficient SO-Allocated Wallet Budget! Your available budget is ৳${walletBalance.toFixed(2)}, but this requisition order requires ৳${grandTotal.toFixed(2)}. Shortfall: ৳${(grandTotal - walletBalance).toFixed(2)}. Please request a higher budget allocation from your Sales Officer.`);
      setIsWalletModalOpen(true);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const payload = {
        district_id: Number(destinationDistrictId || profile?.primary_district_id || 1),
        urgency,
        supplier_remarks: remarks,
        payment_method: paymentMethod,
        payment_reference: paymentReference,
        items: selectedEntries.map((e) => ({
          product_id: e.product!.product_id,
          requested_quantity: e.quantity,
        })),
      };

      const res = await fetch(`http://localhost:8080/api/v1/supplier/requisitions?userId=${user?.user_id || 4}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to submit stock requisition.');
      }

      const created = await res.json();
      setSubmittedRequisition(created);

      if (paymentMethod === 'STRIPE_CARD') {
        setPendingStripeReq(created);
        setIsStripeModalOpen(true);
      } else {
        setSuccessMsg(`Requisition ${created.requisition_code} submitted successfully with PENDING status! Tax Invoice is available below.`);
      }
      const remainingBal = Math.max(0, walletBalance - grandTotal);
      setWalletBalance(remainingBal);
      localStorage.setItem('fizzdrop_supplier_wallet', remainingBal.toString());
      window.dispatchEvent(new CustomEvent('fizzdrop_wallet_updated', { detail: { balance: remainingBal } }));
      setQuantities({});
      setRemarks('');
      setUrgency('NORMAL');

      // Broadcast real-time alert to Superadmin
      broadcastRealtimeEvent({
        type: 'NEW_REQUISITION',
        recipientRole: 'SUPERADMIN',
        title: `New Stock Requisition: ${created.requisition_code}`,
        message: `Supplier submitted a requisition ticket for ${totalCasesRequested} cases (${selectedEntries.length} SKUs). Payment Method: ${paymentMethod.replace(/_/g, ' ')}.`,
        referenceCode: created.requisition_code,
        referenceId: created.id,
      });

      // Allow user to download invoice right away or navigate
      if (onRequisitionSubmitted) {
        setTimeout(() => onRequisitionSubmitted(created.requisition_code), 3500);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error communicating with server');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredProducts = products.filter((p) => {
    const term = search.toLowerCase();
    const matchesSearch =
      p.brand.toLowerCase().includes(term) ||
      p.flavor_variant.toLowerCase().includes(term) ||
      p.sku.toLowerCase().includes(term);
    const matchesCat = selectedCategory === 'ALL' || p.category.toLowerCase() === selectedCategory.toLowerCase();
    return matchesSearch && matchesCat;
  });

  const categories = ['ALL', ...Array.from(new Set(products.map((p) => p.category).filter(Boolean)))];

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
        <span className="text-xs font-mono text-slate-500 font-semibold">Loading product requisition catalog...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1. Pinned Operating District Header Banner */}
      <div className="rounded-3xl bg-white border border-slate-200/90 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                {profile?.division_name || 'Dhaka'} DIVISION
              </span>
              <h2 className="font-oswald text-base font-bold text-zinc-900 uppercase tracking-tight">
                Territory: <strong className="text-blue-600">{profile?.assigned_districts?.length || 1} Covered {profile?.assigned_districts?.length === 1 ? 'City' : 'Cities'}</strong>
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
              <span>Depot: <strong className="text-zinc-700">{profile?.business_name || 'Central Beverage Depot'}</strong></span>
              <span>• Primary Hub: <strong className="text-blue-700">{profile?.district_name || 'Dhaka'}</strong></span>
              {profile?.assigned_districts && profile.assigned_districts.length > 1 && (
                <span className="text-[11px] text-slate-400">
                  (Cities: {profile.assigned_districts.map((d: any) => d.name).join(', ')})
                </span>
              )}
            </p>
          </div>
        </div>

        {onNavigateToSettings && (
          <button
            type="button"
            onClick={onNavigateToSettings}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline flex items-center gap-1 shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <span>View Superadmin Allotment</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Main Grid: Left Column = Product Picker Grid (2/3); Right Column = Requisition Summary & Commit (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Product Search & Counter Grid */}
        <div className="lg:col-span-2 space-y-4">
          
          {/* Filter Bar */}
          <div className="rounded-2xl bg-white border border-slate-200/90 p-3 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products by brand, flavor, or SKU..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-zinc-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-zinc-800 font-medium focus:outline-none cursor-pointer"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  Category: {c}
                </option>
              ))}
            </select>
          </div>

          {/* Product Cards Grid or Zero-Data Empty State */}
          {filteredProducts.length === 0 ? (
            <div className="py-16 px-4 rounded-3xl bg-white border border-slate-200/90 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto shadow-xs">
                <Package className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-oswald text-base font-bold text-zinc-800 uppercase">
                  {products.length === 0
                    ? 'No Products Available from Superadmin'
                    : 'No Products Match Your Filter'}
                </h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                  {products.length === 0
                    ? 'The central product catalog is currently empty. Once Superadmin registers products and central warehouse stock, they will appear here for you to order.'
                    : 'Try searching with another keyword or resetting the category filter.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {filteredProducts.map((p) => {
              const displayImg = p.image_url || getBrandImage(p.brand);
              const qty = quantities[p.product_id] || 0;
              const isSelected = qty > 0;

              return (
                <div
                  key={p.product_id}
                  className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between ${
                    isSelected
                      ? 'bg-blue-50/70 border-blue-400 ring-2 ring-blue-500/20 shadow-sm'
                      : 'bg-white border-slate-200/90 hover:border-slate-300 shadow-2xs'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 rounded-xl bg-slate-50 border border-slate-200/80 p-1 flex items-center justify-center shrink-0">
                      <img
                        src={displayImg}
                        alt={p.brand}
                        className="max-h-full max-w-full object-contain filter drop-shadow-xs"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = getBrandImage(p.brand);
                        }}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 font-mono">
                          {p.brand}
                        </span>
                        <span className="text-[9px] font-bold font-mono px-2 py-0.2 rounded-full uppercase bg-purple-50 text-purple-700 border border-purple-200">
                          {p.category || 'Beverage'}
                        </span>
                      </div>

                      <h3 className="font-bold text-sm text-zinc-900 truncate mt-0.5">
                        {p.brand} {p.flavor_variant} <span className="text-[11px] font-mono text-slate-500">({formatOunces(p.size_volume)})</span>
                      </h3>

                      <div className="flex items-center justify-between text-xs mt-1">
                        <div>
                          <span className="font-oswald font-bold text-blue-700">
                            ৳{Number(p.supplier_price || p.base_price || 0).toFixed(2)}
                          </span>
                          <span className="text-[9px] font-mono text-slate-500 block">
                            Buy Rate (Tier 1)
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-oswald font-bold text-indigo-700">
                            ৳{Number(p.outlet_price || (Number(p.base_price || 0) * 1.15)).toFixed(2)}
                          </span>
                          <span className="text-[9px] font-mono text-emerald-600 block">
                            Sell Rate (Tier 2)
                          </span>
                        </div>
                      </div>

                      {/* Stock Telemetry Badges */}
                      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                        <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-md border flex items-center gap-1 ${
                          (p.supplier_stock || 0) > 0
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            (p.supplier_stock || 0) > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                          }`}></span>
                          Depot Stock: {p.supplier_stock || 0} cases
                        </span>
                        <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-md border ${
                          (p.central_stock ?? 0) > 0
                            ? 'text-slate-600 bg-slate-50 border-slate-200'
                            : 'text-rose-700 bg-rose-50 border-rose-200 font-bold'
                        }`}>
                          Central Pool: {p.central_stock ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quantity Counter Control */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-600">
                      Request Cases:
                    </span>

                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200">
                      <button
                        type="button"
                        onClick={() => handleQtyChange(p.product_id, -10)}
                        disabled={qty <= 0}
                        className="w-7 h-7 rounded-lg bg-white text-slate-700 font-bold hover:bg-slate-50 flex items-center justify-center transition-colors shadow-2xs cursor-pointer active:scale-90 disabled:opacity-40 disabled:cursor-not-allowed"
                        title="Subtract 10 cases"
                      >
                        <Minus className="w-3 h-3" />
                      </button>

                      <input
                        type="number"
                        min="0"
                        max={Math.max(0, Number(p.central_stock ?? 0))}
                        disabled={(p.central_stock ?? 0) <= 0}
                        value={qty || ''}
                        onChange={(e) => handleManualQty(p.product_id, e.target.value)}
                        placeholder="0"
                        className="w-12 text-center text-xs font-mono font-bold bg-transparent text-zinc-900 focus:outline-none disabled:opacity-50"
                      />

                      <button
                        type="button"
                        onClick={() => handleQtyChange(p.product_id, 10)}
                        disabled={qty >= Math.max(0, Number(p.central_stock ?? 0))}
                        className="w-7 h-7 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-500 flex items-center justify-center transition-colors shadow-2xs cursor-pointer active:scale-90 disabled:opacity-40 disabled:cursor-not-allowed"
                        title={(p.central_stock ?? 0) <= 0 ? 'Out of Superadmin central stock' : 'Add 10 cases'}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
          )}
        </div>

        {/* Right Column: Requisition Summary, Urgency Selector & Submission */}
        <div className="space-y-4">
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-4 sticky top-20"
          >
            <div className="border-b border-slate-100 pb-3">
              <h3 className="font-oswald text-base font-bold uppercase text-zinc-900 tracking-tight flex items-center gap-2">
                <Truck className="w-4 h-4 text-blue-600" />
                Requisition Order Summary
              </h3>
              <p className="text-[11px] text-slate-500">
                Destination: <strong className="text-zinc-800">{profile?.district_name || 'Dhaka'} Depot</strong>
              </p>
            </div>

            {/* Selected Items List */}
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {selectedEntries.length === 0 ? (
                <div className="py-8 text-center text-slate-400 space-y-1">
                  <Package className="w-6 h-6 mx-auto opacity-50" />
                  <p className="text-xs">No beverages selected yet.</p>
                  <p className="text-[10px] text-slate-400">Use the (+) buttons on the left to add requested quantities.</p>
                </div>
              ) : (
                selectedEntries.map((e) => (
                  <div
                    key={e.product!.product_id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-bold text-zinc-900 truncate">
                        {e.product!.brand} {e.product!.flavor_variant}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400">
                        {formatOunces(e.product!.size_volume)} • {e.product!.packaging}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-xs text-blue-700 bg-blue-100/70 px-2 py-0.5 rounded-lg shrink-0">
                      {e.quantity} cases
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Total Counter Box */}
            <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200/80 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-blue-800 tracking-wider block">
                  Total Requisition
                </span>
                <span className="text-[11px] text-blue-600 font-medium">
                  {selectedEntries.length} unique SKU lines
                </span>
              </div>
              <span className="font-oswald text-2xl font-black text-blue-700">
                {totalCasesRequested} <span className="text-xs font-sans font-bold">cases</span>
              </span>
            </div>

            {/* Per-Product Price Breakdown Dropdown */}
            {selectedEntries.length > 0 && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowPriceBreakdown((prev) => !prev)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-emerald-100/50 transition-colors cursor-pointer"
                  aria-expanded={showPriceBreakdown}
                >
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                    <Receipt className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Per-Product Price Breakdown</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-800">
                    <span>৳{grandTotal.toFixed(2)}</span>
                    {showPriceBreakdown ? (
                      <ChevronUp className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-emerald-700" />
                    )}
                  </span>
                </button>

                {showPriceBreakdown && (
                  <div className="px-3.5 pb-3 pt-1 border-t border-emerald-200/80 bg-white space-y-2">
                    <div className="divide-y divide-slate-100 max-h-44 overflow-y-auto">
                      {selectedEntries.map((e) => {
                        const unitRate = Number(e.product!.supplier_price || e.product!.base_price || 48);
                        const lineTotal = unitRate * e.quantity;
                        return (
                          <div key={e.product!.product_id} className="py-1.5 flex items-start justify-between gap-2 text-[11px]">
                            <div className="min-w-0">
                              <p className="font-bold text-zinc-900 truncate">
                                {e.product!.brand} {e.product!.flavor_variant}
                              </p>
                              <p className="text-[10px] font-mono text-slate-500">
                                {formatOunces(e.product!.size_volume)} • {e.quantity} × ৳{unitRate.toFixed(2)}
                              </p>
                            </div>
                            <span className="font-mono font-bold text-emerald-800 shrink-0">
                              ৳{lineTotal.toFixed(2)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-slate-200 space-y-1 text-[11px] font-mono">
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Subtotal</span>
                        <span>৳{subtotal.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Wholesale VAT (5%)</span>
                        <span>৳{vatAmount.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between font-bold text-xs text-emerald-900 pt-1 border-t border-dashed border-slate-200">
                        <span>Total Payable</span>
                        <span>৳{grandTotal.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Destination City Selection within Supplier's Single Division */}
            <div className="space-y-1.5 p-3.5 rounded-2xl bg-gradient-to-r from-blue-50/70 to-indigo-50/50 border border-blue-200/80">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-blue-950 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  Destination City ({profile?.division_name || 'Dhaka'} Division) *
                </span>
                <span className="text-[10px] text-blue-600 font-mono font-bold">
                  {profile?.assigned_districts?.length || 1} available
                </span>
              </label>

              {profile?.assigned_districts && profile.assigned_districts.length > 1 ? (
                <select
                  value={destinationDistrictId || profile?.primary_district_id || ''}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setDestinationDistrictId(n);
                    fetchProductsForDistrict(n);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs font-bold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer shadow-2xs"
                >
                  {profile.assigned_districts.map((d: any) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {d.id === profile?.primary_district_id ? '★ (Primary Hub)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs font-semibold text-zinc-800 shadow-2xs">
                  <span>{profile?.district_name || 'Dhaka'} ({profile?.division_name || 'Dhaka'} Division)</span>
                  <span className="text-[10px] text-blue-600 font-mono font-bold">Primary Hub</span>
                </div>
              )}
              <p className="text-[10px] text-slate-500">
                Stock requisition delivery destination will be assigned to this depot territory.
              </p>
            </div>

            {/* Commercial Payment Method Selection */}
            <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-800 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-indigo-600" />
                <span>Consignment Payment Method *</span>
              </label>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'STRIPE_CARD', label: 'Stripe Card', desc: 'Instant Card / Digital' },
                  { id: 'CORPORATE_BANK_TRANSFER', label: 'Bank Wire / EFT', desc: 'Dutch-Bangla / BRAC' },
                  { id: 'BKASH_MERCHANT', label: 'bKash B2B', desc: 'Merchant Direct' },
                  { id: 'NET_30_CREDIT', label: 'Net-30 Terms', desc: 'Corporate Credit' },
                  { id: 'COMPANY_CHEQUE', label: 'Company Cheque', desc: 'On Depot Delivery' },
                ].map((pm) => (
                  <label
                    key={pm.id}
                    className={`p-2 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                      paymentMethod === pm.id
                        ? 'bg-indigo-50/80 ring-2 ring-indigo-500 border-indigo-400 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{pm.label}</span>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={pm.id}
                        checked={paymentMethod === pm.id}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="sr-only"
                      />
                    </div>
                    <span className="text-[9px] font-mono text-slate-500">{pm.desc}</span>
                  </label>
                ))}
              </div>

              {/* Payment Reference Input */}
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="Optional Bank Slip # / Cheque # / TrxID..."
                className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            {/* Commercial Wallet Telemetry Box */}
            <div className={`p-3.5 rounded-2xl border transition-all ${
              grandTotal > walletBalance && selectedEntries.length > 0
                ? 'bg-rose-50/90 border-rose-300 text-rose-950'
                : 'bg-emerald-50/70 border-emerald-200/90 text-emerald-950'
            }`}>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Wallet className={`w-4 h-4 ${grandTotal > walletBalance && selectedEntries.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`} />
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    SO-Allocated Wallet Budget
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    refreshWallet();
                    setIsWalletModalOpen(true);
                  }}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer shadow-2xs"
                >
                  View Budget
                </button>
              </div>

              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-600">Available Balance:</span>
                <span className="font-oswald text-lg font-black text-slate-900">
                  ৳ {walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>

              {selectedEntries.length > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-200/80 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-500">Coverage Status:</span>
                  {grandTotal > walletBalance ? (
                    <span className="font-bold text-rose-700 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                      Shortfall: ৳ {(grandTotal - walletBalance).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  ) : (
                    <span className="font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Funds Ready (৳ {(walletBalance - grandTotal).toLocaleString('en-US', { minimumFractionDigits: 2 })} after order)
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Urgency Radio Selector */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                Logistics Urgency *
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'LOW', label: 'Low', desc: 'Buffer', color: 'border-slate-200 text-slate-700' },
                  { id: 'NORMAL', label: 'Standard', desc: 'Routine', color: 'border-blue-300 text-blue-700 bg-blue-50' },
                  { id: 'CRITICAL', label: 'Critical', desc: 'Stock-Out', color: 'border-rose-300 text-rose-700 bg-rose-50' },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    className={`p-2 rounded-xl border text-center cursor-pointer transition-all flex flex-col justify-center ${
                      urgency === opt.id
                        ? 'ring-2 ring-blue-500 bg-blue-50/80 border-blue-400 font-bold shadow-2xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="urgency"
                      value={opt.id}
                      checked={urgency === opt.id}
                      onChange={() => setUrgency(opt.id as any)}
                      className="sr-only"
                    />
                    <span className="text-xs font-bold">{opt.label}</span>
                    <span className="text-[9px] font-mono opacity-70">{opt.desc}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Supplier Remarks */}
            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                Supplier Operations Remarks
              </label>
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Specific delivery window, offload bay, or emergency shortage note..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-none"
              />
            </div>

            {/* Submit Requisition CTA */}
            {grandTotal > walletBalance && selectedEntries.length > 0 ? (
              <button
                type="button"
                onClick={() => setIsWalletModalOpen(true)}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-600 via-rose-600 to-indigo-700 hover:from-amber-500 hover:to-indigo-600 text-white font-bold text-xs shadow-md shadow-rose-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
              >
                <Wallet className="w-4 h-4" />
                <span>Insufficient SO Budget (Shortfall: ৳{(grandTotal - walletBalance).toFixed(2)})</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting || selectedEntries.length === 0}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 disabled:opacity-40 text-white font-bold text-xs shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Submitting to Superadmin...' : 'Commit Stock Requisition'}</span>
              </button>
            )}

            {/* Immediate Download Invoice Action if just submitted */}
            {submittedRequisition && (
              <button
                type="button"
                onClick={() => setIsInvoiceOpen(true)}
                className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <Printer className="w-3.5 h-3.5 text-cyan-400" />
                <span>View & Download Tax Invoice ({submittedRequisition.requisition_code})</span>
              </button>
            )}
          </form>
        </div>
      </div>

      {/* Downloadable Tax Invoice Modal */}
      <InvoiceModal
        invoice={submittedRequisition}
        isOpen={isInvoiceOpen}
        onClose={() => setIsInvoiceOpen(false)}
      />

      {/* Commercial Wallet & Top-up Modal */}
      <SupplierWalletModal
        isOpen={isWalletModalOpen}
        onClose={() => {
          setIsWalletModalOpen(false);
          refreshWallet();
        }}
        initialBalance={walletBalance}
        supplierId={profile?.id || 1}
        userId={user?.user_id}
        requiredAmount={grandTotal > walletBalance ? (grandTotal - walletBalance) : undefined}
        onWalletUpdated={(newBal) => {
          setWalletBalance(newBal);
          localStorage.setItem('fizzdrop_supplier_wallet', newBal.toString());
          if (propOnWalletUpdated) propOnWalletUpdated(newBal);
          window.dispatchEvent(new CustomEvent('fizzdrop_wallet_updated', { detail: { balance: newBal } }));
        }}
      />

      {/* Embedded Stripe Elements Modal for Stock Requisition Payment */}
      {pendingStripeReq && (
        <StripePaymentModal
          isOpen={isStripeModalOpen}
          onClose={() => setIsStripeModalOpen(false)}
          amount={grandTotal}
          paymentType="STOCK_REQUISITION"
          title={`Stock Consignment Payment: ${pendingStripeReq.requisition_code}`}
          description={`Central Depot Stock Consignment ${pendingStripeReq.requisition_code} (${totalCasesRequested} cases)`}
          referenceId={pendingStripeReq.id}
          metadata={{
            requisition_id: String(pendingStripeReq.id),
            supplier_id: String(profile?.id || 1),
          }}
          payloadData={{
            requisition_id: pendingStripeReq.id,
            supplier_id: profile?.id || 1,
          }}
          onSuccess={(confirmData) => {
            setSuccessMsg(`Requisition ${pendingStripeReq.requisition_code} paid successfully via Stripe Card! Status updated to PAID.`);
            setSubmittedRequisition((prev) => prev ? { ...prev, payment_status: 'PAID', paid_amount: grandTotal, balance_due: 0 } : null);
            setIsInvoiceOpen(true);
          }}
        />
      )}
    </div>
  );
};

export default SupplierRequestStock;
