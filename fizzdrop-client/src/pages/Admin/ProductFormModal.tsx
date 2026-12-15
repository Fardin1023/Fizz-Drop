import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Sparkles,
  PlusCircle,
  Package,
  ImageIcon,
  Calendar,
  Layers,
  Edit3,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

// Built-in beverage cutouts
import pepsiImg from '../../assets/img/pepsi.PNG';
import sevenUpImg from '../../assets/img/7up.PNG';
import dewImg from '../../assets/img/mountain dew.PNG';
import mirindaImg from '../../assets/img/mirinda.PNG';
import sliceImg from '../../assets/img/slice.PNG';
import aquafinaImg from '../../assets/img/aquafina.PNG';

interface Branch {
  branch_id: number;
  branch_name: string;
}

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProductCreated: () => void;
  productToEdit?: any | null;
  branches?: Branch[];
}

const DRINK_CATEGORIES = [
  'Pepsi',
  'Mirinda',
  'Slice',
  '7up',
  'Mountain Dew',
  'Sting',
  'Aquafina',
];

const CATEGORIES = [
  ...DRINK_CATEGORIES,
  'Custom',
];

const DRINK_PACKAGINGS = ['Can', 'Bottle', 'Glass Bottle', 'PET Bottle'];
const DRINK_VOLUMES = ['250ml', '400ml', '500ml', '600ml', '1L', '1.5L', '1750ml', '2L'];

const computeDefaultBottlesPerCase = (size: string): number => {
  if (!size || !size.trim()) return 24;
  const s = size.trim().toLowerCase();
  const match = s.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (!match) return 24;
  const val = parseFloat(match[1]);
  if (isNaN(val) || val <= 0) return 24;
  const ml = s.includes('ml') ? val : s.includes('l') ? val * 1000 : val;
  if (ml <= 600) return 24;
  if (Math.abs(ml - 1000) < 1 || ml <= 1250) return 12;
  if (Math.abs(ml - 1500) < 1 || ml <= 1600) return 9;
  return 6; // 1750ml, 2000ml (2L), and larger
};

const PRESET_IMAGES = [
  { name: 'Pepsi', src: pepsiImg, group: 'Drinks' },
  { name: '7UP', src: sevenUpImg, group: 'Drinks' },
  { name: 'Mountain Dew', src: dewImg, group: 'Drinks' },
  { name: 'Mirinda', src: mirindaImg, group: 'Drinks' },
  { name: 'Slice', src: sliceImg, group: 'Drinks' },
  { name: 'Aquafina', src: aquafinaImg, group: 'Drinks' },
];

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  onProductCreated,
  productToEdit,
}) => {
  const { token } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const datePickerRef = useRef<HTMLInputElement>(null);

  const isEditing = Boolean(productToEdit && (productToEdit.product_id || productToEdit.productId));

  const defaultExpiry = () => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().split('T')[0];
  };

  const [category, setCategory] = useState('Pepsi');
  const [brand, setBrand] = useState('Pepsi');
  const [customBrand, setCustomBrand] = useState('');
  const [flavorVariant, setFlavorVariant] = useState('');
  const [packaging, setPackaging] = useState('Can');
  const [sizeVolume, setSizeVolume] = useState('250ml');
  const [bottlesPerCase, setBottlesPerCase] = useState<string>('24');
  const [bottlesManuallyEdited, setBottlesManuallyEdited] = useState(false);
  const [basePrice, setBasePrice] = useState<string>('30');
  const [supplierPrice, setSupplierPrice] = useState<string>('30');
  const [outletPrice, setOutletPrice] = useState<string>('34.50');
  const [retailPrice, setRetailPrice] = useState<string>('39.68');
  const [sku, setSku] = useState('');
  const [skuManuallyEdited, setSkuManuallyEdited] = useState(false);
  const [centralStock, setCentralStock] = useState<string>('1500');
  const [expiryDate, setExpiryDate] = useState<string>(defaultExpiry());
  const [imageUrl, setImageUrl] = useState<string>('');
  const [imageMode, setImageMode] = useState<'presets' | 'upload' | 'url'>('presets');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Initialize form state when opening or when productToEdit changes
  useEffect(() => {
    if (!isOpen) return;

    if (productToEdit) {
      const b = productToEdit.brand || '';
      const cat = productToEdit.category || b || 'Pepsi';
      setCategory(cat);
      setBrand(b || cat);
      setCustomBrand(b || '');
      setFlavorVariant(productToEdit.flavor_variant || productToEdit.flavorVariant || productToEdit.product_name || productToEdit.name || '');
      setPackaging(productToEdit.packaging || 'Can');
      const initSize = productToEdit.size_volume || productToEdit.sizeVolume || '250ml';
      setSizeVolume(initSize);
      const existingBpc = productToEdit.bottles_per_case ?? productToEdit.bottlesPerCase;
      setBottlesPerCase(String(existingBpc && Number(existingBpc) > 0 ? existingBpc : computeDefaultBottlesPerCase(initSize)));
      setBottlesManuallyEdited(Boolean(existingBpc && Number(existingBpc) > 0));
      setSku(productToEdit.sku || '');
      setSkuManuallyEdited(true);

      const base = productToEdit.base_price ?? productToEdit.basePrice ?? 30;
      setBasePrice(String(base));

      const supp = productToEdit.supplier_price ?? productToEdit.supplierPrice ?? base;
      setSupplierPrice(String(supp));

      const out = productToEdit.outlet_price ?? productToEdit.outletPrice ?? (base ? (Number(base) * 1.15).toFixed(2) : '34.50');
      setOutletPrice(String(out));

      const ret = productToEdit.retail_price ?? productToEdit.retailPrice ?? (out ? (Number(out) * 1.15).toFixed(2) : '39.68');
      setRetailPrice(String(ret));

      setCentralStock(String(productToEdit.central_stock ?? productToEdit.centralStock ?? 1500));
      setExpiryDate(productToEdit.expiry_date ?? productToEdit.expiryDate ?? defaultExpiry());
      setImageUrl(productToEdit.image_url ?? productToEdit.imageUrl ?? '');
      setImageMode('presets');
      setError(null);
      setSuccessMsg(null);
    } else {
      // New product default state
      setCategory('Pepsi');
      setBrand('Pepsi');
      setCustomBrand('');
      setFlavorVariant('Regular');
      setPackaging('Can');
      setSizeVolume('250ml');
      setBottlesPerCase('24');
      setBottlesManuallyEdited(false);
      setBasePrice('30');
      setSupplierPrice('30');
      setOutletPrice('34.50');
      setRetailPrice('39.68');
      setSkuManuallyEdited(false);
      setCentralStock('1500');
      setExpiryDate(defaultExpiry());
      setImageUrl(pepsiImg);
      setImageMode('presets');
      setError(null);
      setSuccessMsg(null);
    }
  }, [isOpen, productToEdit]);

  const effectiveBrand = (brand.trim() || customBrand.trim() || 'Beverage');

  // When base price changes, auto-calculate initial rates if not in edit mode
  const handleBasePriceChange = (val: string) => {
    setBasePrice(val);
    setSupplierPrice(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      if (!isEditing || !outletPrice) {
        const outP = (num * 1.15).toFixed(2);
        setOutletPrice(outP);
        setRetailPrice((parseFloat(outP) * 1.15).toFixed(2));
      }
    }
  };

  // Auto-derives outlet and retail rates based on custom percentage margins
  const handleRecalculateMargins = () => {
    const num = parseFloat(basePrice);
    if (!isNaN(num) && num > 0) {
      setSupplierPrice(basePrice);
      const outP = (num * 1.15).toFixed(2);
      setOutletPrice(outP);
      setRetailPrice((parseFloat(outP) * 1.15).toFixed(2));
    }
  };

  // When category changes in Create mode, adjust presets cleanly
  const handleCategoryChange = (newCat: string) => {
    setCategory(newCat);
    if (newCat !== 'Custom') {
      setBrand(newCat);
      setCustomBrand(newCat);
      if (!isEditing) {
        setPackaging('Can');
        setSizeVolume('250ml');
        setBottlesPerCase('24');
        setBottlesManuallyEdited(false);
        setCentralStock('1500');
        setFlavorVariant('Regular');
        const match = PRESET_IMAGES.find((p) => p.name.toLowerCase() === newCat.toLowerCase());
        if (match) setImageUrl(match.src);
        setExpiryDate(defaultExpiry());
      }
    } else {
      setBrand('');
      setCustomBrand('');
    }
  };

  // Helper to re-generate standard SKU token
  const handleGenerateSku = () => {
    const bRaw = (effectiveBrand || 'BEV').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const fRaw = (flavorVariant || 'VAR').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const brandCode = bRaw.substring(0, Math.min(3, bRaw.length)) || 'BEV';
    const flavorCode = fRaw.substring(0, Math.min(3, fRaw.length)) || 'VAR';
    const pkgCode = packaging.substring(0, 3).toUpperCase();
    const volCode = sizeVolume.replace(/[^0-9]/g, '') || '500';
    setSku(`${brandCode}-${flavorCode}-${pkgCode}-${volCode}`);
  };

  // Auto-generate SKU only for new products unless manually edited
  useEffect(() => {
    if (isEditing || skuManuallyEdited) return;
    if (!effectiveBrand || !flavorVariant) return;
    handleGenerateSku();
  }, [category, effectiveBrand, flavorVariant, packaging, sizeVolume, isEditing, skuManuallyEdited]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Image file size must be less than 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setImageUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!effectiveBrand.trim()) {
      setError('Please provide a valid brand name.');
      return;
    }
    if (!flavorVariant.trim()) {
      setError('Please provide a product name / flavor variant.');
      return;
    }
    if (!sku.trim()) {
      setError('SKU is required.');
      return;
    }
    const priceNum = parseFloat(basePrice) || (productToEdit?.base_price ?? productToEdit?.basePrice ?? 30);
    if (isNaN(priceNum) || priceNum <= 0) {
      setError('Product price must be a valid positive number.');
      return;
    }

    const trimmedExpiry = (expiryDate || '').trim();
    let normalizedExpiry: string | null = null;
    if (trimmedExpiry) {
      let y = 0, m = 0, d = 0;
      const isoMatch = trimmedExpiry.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
      const dmyMatch = trimmedExpiry.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (isoMatch) {
        y = parseInt(isoMatch[1], 10);
        m = parseInt(isoMatch[2], 10);
        d = parseInt(isoMatch[3], 10);
      } else if (dmyMatch) {
        d = parseInt(dmyMatch[1], 10);
        m = parseInt(dmyMatch[2], 10);
        y = parseInt(dmyMatch[3], 10);
      }
      const dt = new Date(Date.UTC(y, m - 1, d));
      const isValidCalendarDate =
        y >= 2020 &&
        y <= 2099 &&
        m >= 1 &&
        m <= 12 &&
        d >= 1 &&
        d <= 31 &&
        dt.getUTCFullYear() === y &&
        dt.getUTCMonth() === m - 1 &&
        dt.getUTCDate() === d;

      if (!isValidCalendarDate) {
        setError('Best Before / Expiry Date must be a valid date (YYYY-MM-DD or DD/MM/YYYY) with year 2020–2099.');
        return;
      }
      normalizedExpiry = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }

    setSubmitting(true);

    try {
      const prodId = productToEdit?.product_id ?? productToEdit?.productId;
      const endpoint = isEditing
        ? `http://localhost:8080/api/products/${prodId}`
        : 'http://localhost:8080/api/products';
      const method = isEditing ? 'PUT' : 'POST';

      const catToSave = effectiveBrand || 'Beverage';
      const fullName = `${effectiveBrand} ${flavorVariant.trim()}`.trim();

      const parsedBpc = parseInt(bottlesPerCase, 10);
      const finalBottlesPerCase =
        !isNaN(parsedBpc) && parsedBpc > 0 ? parsedBpc : computeDefaultBottlesPerCase(sizeVolume);

      const payload = {
        name: fullName,
        product_name: fullName,
        productName: fullName,
        brand: effectiveBrand,
        flavor_variant: flavorVariant.trim(),
        flavorVariant: flavorVariant.trim(),
        packaging,
        size_volume: sizeVolume.trim(),
        sizeVolume: sizeVolume.trim(),
        bottles_per_case: finalBottlesPerCase,
        bottlesPerCase: finalBottlesPerCase,
        sku: sku.trim(),
        base_price: priceNum,
        basePrice: priceNum,
        supplier_price: parseFloat(supplierPrice) || priceNum,
        supplierPrice: parseFloat(supplierPrice) || priceNum,
        outlet_price: parseFloat(outletPrice) || Number((priceNum * 1.15).toFixed(2)),
        outletPrice: parseFloat(outletPrice) || Number((priceNum * 1.15).toFixed(2)),
        retail_price: parseFloat(retailPrice) || Number((priceNum * 1.32).toFixed(2)),
        retailPrice: parseFloat(retailPrice) || Number((priceNum * 1.32).toFixed(2)),
        category: catToSave,
        expiry_date: normalizedExpiry,
        expiryDate: normalizedExpiry,
        image_url: imageUrl || null,
        imageUrl: imageUrl || null,
        central_stock: parseInt(centralStock, 10) || 1500,
        centralStock: parseInt(centralStock, 10) || 1500,
      };

      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.message || `Failed to ${isEditing ? 'update' : 'create'} product.`);
      }

      setSuccessMsg(
        isEditing
          ? 'Product specifications & pricing updated successfully in database!'
          : 'Product registered successfully in database!'
      );

      setTimeout(() => {
        onProductCreated();
        onClose();
      }, 1000);
    } catch (err: any) {
      setError(err.message || 'Error connecting to database API');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-black/60 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-4xl bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isEditing
                  ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-400'
              }`}
            >
              {isEditing ? <Edit3 className="w-5 h-5" /> : <PlusCircle className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-oswald text-xl font-bold uppercase tracking-wide text-slate-900 dark:text-white">
                  {isEditing ? 'Edit Product Specifications & Pricing' : 'Input Product Details'}
                </h3>
                {isEditing && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 uppercase">
                    ID #{productToEdit?.product_id || productToEdit?.productId}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-slate-700 dark:text-zinc-200 mt-0.5">
                {isEditing
                  ? `Modify commercial pricing, central depot stock, SKU & specs for "${effectiveBrand} ${flavorVariant}"`
                  : 'Register beverage item under brand categories with multi-tier pricing and central stock'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{ backgroundColor: '#FFFFFF', color: '#334155', borderColor: '#CBD5E1' }}
            className="p-2 rounded-xl border hover:opacity-85 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6">
          {error && (
            <div
              className="p-4 rounded-xl border text-xs flex items-center gap-2 font-medium"
              style={{ backgroundColor: '#FFF1F2', borderColor: '#FECDD3', color: '#9F1239' }}
            >
              <span className="font-bold">Error:</span> {error}
            </div>
          )}

          {successMsg && (
            <div
              className="p-4 rounded-xl border text-xs flex items-center gap-2 font-medium"
              style={{ backgroundColor: '#ECFDF5', borderColor: '#A7F3D0', color: '#065F46' }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: '#059669' }} />
              <span>{successMsg}</span>
            </div>
          )}

          {/* 1. Category & Brand Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-indigo-600" />
                Brand & Category *
              </label>
              <span className="text-[10px] text-zinc-400">Select standard brand or define custom</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CATEGORIES.map((cat) => {
                const isSelected = category === cat || (cat !== 'Custom' && brand.toLowerCase() === cat.toLowerCase());
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryChange(cat)}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 shadow-xs ring-1 ring-indigo-500/30'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    {cat === 'Custom' ? '➕ Other / Custom Brand' : cat}
                  </button>
                );
              })}
            </div>

            {/* Direct Brand Name Input - Always editable so user can freely enter or fine-tune any brand */}
            <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  Brand Name *
                </label>
                {category === 'Custom' && (
                  <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">Custom Brand Active</span>
                )}
              </div>
              <input
                type="text"
                placeholder="Enter brand name (e.g. Pepsi, Coca-Cola, Mojo, Speed, Pran, Red Bull)..."
                value={brand}
                onChange={(e) => {
                  const val = e.target.value;
                  setBrand(val);
                  setCustomBrand(val);
                  const matched = DRINK_CATEGORIES.find((c) => c.toLowerCase() === val.trim().toLowerCase());
                  if (matched) {
                    setCategory(matched);
                  } else {
                    setCategory('Custom');
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                required
              />
            </div>
          </div>

          {/* 2. Product Name / Flavor Variant, Packaging, Size & Bottles per Case */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                Product Name / Variant *
              </label>
              <input
                type="text"
                value={flavorVariant}
                onChange={(e) => setFlavorVariant(e.target.value)}
                placeholder="e.g. Regular, Zero Sugar, Classic, Orange, Mango..."
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
              <span className="text-[10px] text-zinc-400 mt-1 block">
                Catalog Display: <strong className="text-indigo-600 dark:text-indigo-400 font-bold">{effectiveBrand} {flavorVariant || '(Product Name)'}</strong>
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                Packaging Format
              </label>
              <select
                value={packaging}
                onChange={(e) => setPackaging(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                {DRINK_PACKAGINGS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                Product Size / Volume *
              </label>
              <input
                type="text"
                list="drink-volume-presets"
                value={sizeVolume}
                onChange={(e) => {
                  const nextSize = e.target.value;
                  setSizeVolume(nextSize);
                  if (!bottlesManuallyEdited) {
                    setBottlesPerCase(String(computeDefaultBottlesPerCase(nextSize)));
                  }
                }}
                placeholder="e.g. 250ml, 600ml, 1L, 1500ml, 1750ml, 2L"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
              <datalist id="drink-volume-presets">
                {DRINK_VOLUMES.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {DRINK_VOLUMES.map((v) => {
                  const isSelected = sizeVolume.trim().toLowerCase() === v.toLowerCase();
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        setSizeVolume(v);
                        setBottlesPerCase(String(computeDefaultBottlesPerCase(v)));
                        setBottlesManuallyEdited(false);
                      }}
                      style={
                        isSelected
                          ? { backgroundColor: '#1B4332', color: '#FFFFFF', borderColor: '#1B4332' }
                          : { backgroundColor: '#FFFFFF', color: '#1E293B', borderColor: '#CBD5E1' }
                      }
                      className="px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer hover:opacity-90"
                    >
                      {v}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  Bottles / Units Per Case *
                </label>
                {bottlesManuallyEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      setBottlesManuallyEdited(false);
                      setBottlesPerCase(String(computeDefaultBottlesPerCase(sizeVolume)));
                    }}
                    className="text-[10px] font-bold text-indigo-600 hover:underline cursor-pointer"
                  >
                    Auto ({computeDefaultBottlesPerCase(sizeVolume)}/case)
                  </button>
                )}
              </div>
              <input
                type="number"
                min="1"
                value={bottlesPerCase}
                onChange={(e) => {
                  setBottlesPerCase(e.target.value);
                  setBottlesManuallyEdited(true);
                }}
                placeholder="e.g. 24, 12, 9, 6"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-mono font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
              <span className="text-[10px] text-zinc-400 mt-1 block">
                Rule: ≤600ml → 24 • 1L → 12 • 1500ml → 9 • 1750ml/2L → 6 (editable)
              </span>
            </div>
          </div>

          {/* 3. SKU & Central Stock Pool */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  SKU Code *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setSkuManuallyEdited(false);
                    handleGenerateSku();
                  }}
                  className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer flex items-center gap-1"
                >
                  <RefreshCw className="w-2.5 h-2.5" />
                  <span>Regenerate SKU</span>
                </button>
              </div>
              <input
                type="text"
                value={sku}
                onChange={(e) => {
                  setSku(e.target.value);
                  setSkuManuallyEdited(true);
                }}
                placeholder="e.g. PEP-REG-CAN-250"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-mono font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                Superadmin Central Stock (Cases)
              </label>
              <input
                type="number"
                min="0"
                value={centralStock}
                onChange={(e) => setCentralStock(e.target.value)}
                placeholder="1500"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-mono font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
              <span className="text-[10px] text-zinc-400 mt-1 block">
                Total cases available in central depot for regional suppliers
              </span>
            </div>
          </div>

          {/* 5. Expiry Date (Manual typing + Calendar Picker) */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
              Best Before / Expiry Date
            </label>
            <div className="relative flex items-center">
              <button
                type="button"
                onClick={() => {
                  const picker = datePickerRef.current;
                  if (!picker) return;
                  if (typeof (picker as any).showPicker === 'function') {
                    (picker as any).showPicker();
                  } else {
                    picker.focus();
                    picker.click();
                  }
                }}
                className="absolute left-2.5 p-1 rounded-lg text-zinc-500 hover:text-indigo-600 hover:bg-zinc-200/60 dark:hover:bg-zinc-700/60 transition-colors cursor-pointer z-10"
                title="Open calendar picker"
                aria-label="Open calendar picker"
              >
                <Calendar className="w-4 h-4" />
              </button>
              <input
                type="text"
                inputMode="numeric"
                placeholder="YYYY-MM-DD or DD/MM/YYYY"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 font-mono"
              />
              <input
                ref={datePickerRef}
                type="date"
                min="2020-01-01"
                max="2099-12-31"
                value={/^\d{4}-\d{2}-\d{2}$/.test(expiryDate.trim()) ? expiryDate.trim() : ''}
                onChange={(e) => {
                  if (e.target.value) setExpiryDate(e.target.value);
                }}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
              />
            </div>
            <span className="text-[11px] text-zinc-400 mt-1 block">
              Type date directly (e.g. 2027-12-06 or 06/12/2027) or click the calendar icon
            </span>
          </div>

          {/* 6. Image Selection (Presets, Upload, or URL) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-indigo-600" />
                Product Visual / Bottle Image
              </label>
              <div className="flex items-center gap-1">
                {(['presets', 'upload', 'url'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setImageMode(mode)}
                    style={
                      imageMode === mode
                        ? { backgroundColor: '#1B4332', color: '#FFFFFF', borderColor: '#1B4332' }
                        : { backgroundColor: '#FFFFFF', color: '#1E293B', borderColor: '#CBD5E1' }
                    }
                    className="px-2.5 py-1 rounded text-[10px] font-bold uppercase border transition-colors cursor-pointer hover:opacity-90"
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {imageMode === 'presets' && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {PRESET_IMAGES.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => setImageUrl(preset.src)}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      imageUrl === preset.src
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 shadow-xs'
                        : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300'
                    }`}
                  >
                    <img src={preset.src} alt={preset.name} className="h-12 object-contain" />
                    <span className="text-[10px] font-semibold text-zinc-700 dark:text-zinc-300">
                      {preset.name}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {imageMode === 'upload' && (
              <div>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={{ backgroundColor: '#F8FAFC', color: '#1E293B', borderColor: '#94A3B8' }}
                  className="w-full py-4 border-2 border-dashed rounded-xl text-center hover:opacity-90 transition-colors cursor-pointer"
                >
                  <span className="text-xs font-semibold text-slate-800">
                    Click to select image file from computer
                  </span>
                </button>
              </div>
            )}

            {imageMode === 'url' && (
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://example.com/item.png"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            )}
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              style={{ backgroundColor: '#FFFFFF', color: '#334155', borderColor: '#CBD5E1' }}
              className="px-5 py-2.5 rounded-xl border text-xs font-bold hover:opacity-85 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-6 py-2.5 rounded-xl text-white text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer ${
                isEditing
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-500/25'
                  : 'bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 shadow-indigo-500/25'
              }`}
            >
              {submitting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>{isEditing ? 'Saving Changes...' : 'Registering...'}</span>
                </>
              ) : (
                <>
                  {isEditing ? <Edit3 className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{isEditing ? 'Save Product Changes' : 'Register Product in Database'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProductFormModal;
