import fs from 'fs';

const fp = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/Superadmin/SuperadminProductCatalog.tsx';
const raw = fs.readFileSync(fp, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const norm = raw.replace(/\r\n/g, '\n');

const replacements = [
  [
    `  TableProperties,
  Gift,
} from 'lucide-react';`,
    `  TableProperties,
  Gift,
  Power,
  X,
} from 'lucide-react';`,
  ],
  [
    `  total_stock?: number;
  central_stock?: number;
}`,
    `  total_stock?: number;
  central_stock?: number;
  is_active?: boolean;
}`,
  ],
  [
    `  const [viewMode, setViewMode] = useState<'catalog' | 'district-pricing' | 'price-board' | 'free-products'>('catalog');
  const [studioDistrictId, setStudioDistrictId] = useState<number>(1);

  const fetchCatalogAndBranches = async () => {
    setLoading(true);
    try {
      const prodRes = await fetch('http://localhost:8080/api/products');`,
    `  const [viewMode, setViewMode] = useState<'catalog' | 'district-pricing' | 'price-board' | 'free-products'>('catalog');
  const [studioDistrictId, setStudioDistrictId] = useState<number>(1);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [statusPopup, setStatusPopup] = useState<{
    productName: string;
    sku: string;
    isActive: boolean;
  } | null>(null);

  useEffect(() => {
    if (!statusPopup) return;
    const timer = setTimeout(() => setStatusPopup(null), 3200);
    return () => clearTimeout(timer);
  }, [statusPopup]);

  const fetchCatalogAndBranches = async () => {
    setLoading(true);
    try {
      const prodRes = await fetch('http://localhost:8080/api/products?includeInactive=true');`,
  ],
  [
    `  const handleOpenEditModal = (p: ProductRecord) => {
    setEditingProduct(p);
    setIsModalOpen(true);
  };`,
    `  const handleOpenEditModal = (p: ProductRecord) => {
    setEditingProduct(p);
    setIsModalOpen(true);
  };

  const handleToggleStatus = async (p: ProductRecord) => {
    setTogglingId(p.product_id);
    try {
      const res = await fetch(\`http://localhost:8080/api/products/\${p.product_id}/toggle-status\`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? \`Bearer \${token}\` : '',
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
        productName: \`\${p.brand} \${p.flavor_variant}\`,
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
  };`,
  ],
  [
    `  return (
    <div className="space-y-2.5">
      {/* Action Notification Alert */}`,
    `  return (
    <div className="space-y-2.5">
      {/* Small Animated Top-Center Status Window */}
      {statusPopup && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] w-[92vw] max-w-md animate-in fade-in slide-in-from-top-6 duration-300 pointer-events-auto">
          <div
            className={\`rounded-2xl border-2 shadow-2xl px-4 py-3.5 flex items-center gap-3 backdrop-blur-md \${
              statusPopup.isActive
                ? 'bg-emerald-50/95 border-emerald-400 text-emerald-950'
                : 'bg-amber-50/95 border-amber-400 text-amber-950'
            }\`}
          >
            <div
              className={\`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs \${
                statusPopup.isActive ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
              }\`}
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

      {/* Action Notification Alert */}`,
  ],
  [
    `                  const centralStock = p.central_stock || p.total_stock || 0;
                  const buyRate = Number(p.supplier_price ?? p.base_price ?? 0);
                  const outletRate = Number(p.outlet_price ?? (buyRate * 1.15));
                  const retailMRP = Number(p.retail_price ?? (outletRate * 1.15));

                  return (
                    <tr key={p.product_id} className="hover:bg-[#F2E6D5]/30 transition-colors">`,
    `                  const centralStock = p.central_stock || p.total_stock || 0;
                  const isActive = p.is_active !== false;
                  const buyRate = Number(p.supplier_price ?? p.base_price ?? 0);
                  const outletRate = Number(p.outlet_price ?? (buyRate * 1.15));
                  const retailMRP = Number(p.retail_price ?? (outletRate * 1.15));

                  return (
                    <tr key={p.product_id} className={\`hover:bg-[#F2E6D5]/30 transition-colors \${!isActive ? 'opacity-65 bg-slate-50/60' : ''}\`}>`,
  ],
  [
    `                          <div>
                            <span className="font-bold text-zinc-900 block text-xs">
                              {p.brand} {p.flavor_variant}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              Product ID #{p.product_id}
                            </span>
                          </div>`,
    `                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-zinc-900 text-xs">
                                {p.brand} {p.flavor_variant}
                              </span>
                              <span
                                className={\`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full border \${
                                  isActive
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-100 text-amber-800 border-amber-300'
                                }\`}
                              >
                                {isActive ? 'Active' : 'Deactivated'}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono">
                              Product ID #{p.product_id}
                            </span>
                          </div>`,
  ],
  [
    `                      {/* Actions: Edit, District Pricing & Delete */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* ALLOT DISTRICT PRICING BUTTON */}`,
    `                      {/* Actions: Activate/Deactivate, Edit, District Pricing & Delete */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* ACTIVATE / DEACTIVATE BUTTON */}
                          <button
                            type="button"
                            disabled={togglingId === p.product_id}
                            onClick={() => handleToggleStatus(p)}
                            aria-label={\`\${isActive ? 'Deactivate' : 'Activate'} \${p.brand} \${p.flavor_variant}\`}
                            className={\`p-1.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-1 font-bold text-xs disabled:opacity-50 \${
                              isActive
                                ? 'text-amber-700 hover:bg-amber-50 border-transparent hover:border-amber-200'
                                : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                            }\`}
                            title={isActive ? 'Deactivate this product' : 'Activate this product'}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">{isActive ? 'Deactivate' : 'Activate'}</span>
                          </button>

                          {/* ALLOT DISTRICT PRICING BUTTON */}`,
  ],
];

const missing = replacements.map(([t], i) => (norm.includes(t) ? -1 : i)).filter((i) => i !== -1);
if (missing.length > 0) {
  console.error('Missing targets:', missing);
  process.exit(1);
}

let updated = norm;
for (const [t, r] of replacements) {
  updated = updated.replace(t, r);
}
fs.writeFileSync(fp, updated.replace(/\n/g, eol), 'utf8');
console.log('Successfully patched SuperadminProductCatalog.tsx');
