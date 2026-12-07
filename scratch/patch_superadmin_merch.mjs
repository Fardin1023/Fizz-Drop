import fs from 'fs';

const fp = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/Superadmin/SuperadminMerchandiseCatalog.tsx';
const raw = fs.readFileSync(fp, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const norm = raw.replace(/\r\n/g, '\n');

const replacements = [
  [
    `  DollarSign,
  ShieldCheck,
} from 'lucide-react';`,
    `  DollarSign,
  ShieldCheck,
  Gift,
  Truck,
  CheckCircle2,
  X,
} from 'lucide-react';`,
  ],
  [
    `  const [itemToDelete, setItemToDelete] = useState<MerchandiseItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);`,
    `  const [itemToDelete, setItemToDelete] = useState<MerchandiseItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Give Merchandise to Supplier (Free of Cost) Modal State
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [giveModalItem, setGiveModalItem] = useState<MerchandiseItem | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [giveQuantity, setGiveQuantity] = useState<string>('10');
  const [giveNotes, setGiveNotes] = useState<string>('');
  const [giveLoading, setGiveLoading] = useState<boolean>(false);
  const [giveError, setGiveError] = useState<string | null>(null);
  const [giveSuccessMsg, setGiveSuccessMsg] = useState<string | null>(null);`,
  ],
  [
    `  useEffect(() => {
    fetchMerchandise();
  }, []);`,
    `  const fetchSuppliers = async () => {
    try {
      const res = await fetch('http://localhost:8080/api/v1/suppliers');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data?.suppliers || []);
        setSuppliers(list);
        if (list.length > 0 && !selectedSupplierId) {
          setSelectedSupplierId(String(list[0].id));
        }
      }
    } catch (e) {}
  };

  useEffect(() => {
    fetchMerchandise();
    fetchSuppliers();
  }, []);

  const openGiveModal = (item: MerchandiseItem) => {
    setGiveModalItem(item);
    setGiveQuantity('10');
    setGiveNotes('');
    setGiveError(null);
    if (suppliers.length > 0 && !selectedSupplierId) {
      setSelectedSupplierId(String(suppliers[0].id));
    }
  };

  const handleGiveToSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!giveModalItem) return;
    const id = giveModalItem.merchandise_id || giveModalItem.merchandiseId || giveModalItem.id;
    if (!id) return;
    const qty = parseInt(giveQuantity, 10);
    if (!selectedSupplierId || isNaN(qty) || qty <= 0) {
      setGiveError('Please select a supplier and enter a valid quantity (> 0).');
      return;
    }

    setGiveLoading(true);
    setGiveError(null);
    try {
      const res = await fetch(\`http://localhost:8080/api/merchandise/\${id}/allocate-to-supplier\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplier_id: Number(selectedSupplierId),
          quantity: qty,
          notes: giveNotes.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || data.message || 'Failed to allocate merchandise to supplier.');
      }
      setGiveSuccessMsg(data.message || \`Allocated \${qty} units free of cost!\`);
      setGiveModalItem(null);
      fetchMerchandise();
      setTimeout(() => setGiveSuccessMsg(null), 5000);
    } catch (err: any) {
      setGiveError(err.message || 'Error allocating merchandise.');
    } finally {
      setGiveLoading(false);
    }
  };`,
  ],
  [
    `      {/* 1. Header Section */}`,
    `      {/* Success Alert for Free Merchandise Allocation */}
      {giveSuccessMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3 text-emerald-900 text-xs font-bold shadow-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{giveSuccessMsg}</span>
          </div>
          <button type="button" onClick={() => setGiveSuccessMsg(null)} className="text-emerald-700 hover:text-emerald-950 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 1. Header Section */}`,
  ],
  [
    `                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setEditingItem(item);
                          setIsModalOpen(true);
                        }}`,
    `                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openGiveModal(item)}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1"
                        title="Give Merchandise to Supplier (Free of Cost)"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>Give</span>
                      </button>
                      <button
                        onClick={() => {
                          setEditingItem(item);
                          setIsModalOpen(true);
                        }}`,
  ],
  [
    `                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              setEditingItem(item);
                              setIsModalOpen(true);
                            }}`,
    `                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openGiveModal(item)}
                            className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1"
                            title="Give to Supplier (Free of Cost)"
                          >
                            <Gift className="w-3 h-3" />
                            <span>Give</span>
                          </button>
                          <button
                            onClick={() => {
                              setEditingItem(item);
                              setIsModalOpen(true);
                            }}`,
  ],
  [
    `      {/* Add / Edit Merchandise Modal */}`,
    `      {/* Give Merchandise to Supplier (Free of Cost) Modal */}
      {giveModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <form
            onSubmit={handleGiveToSupplier}
            className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                  <Gift className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Give Merchandise to Supplier</h3>
                  <p className="text-[11px] text-slate-500">
                    {giveModalItem.name} • <span className="font-mono">{giveModalItem.sku}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGiveModalItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between">
              <span className="font-bold">Free of Cost Provision</span>
              <span className="font-mono font-black text-emerald-700">৳0.00 deducted from Supplier</span>
            </div>

            {giveError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {giveError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Target Supplier
                </label>
                <select
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-500"
                >
                  {suppliers.length === 0 ? (
                    <option value="">Loading suppliers...</option>
                  ) : (
                    suppliers.map((sup) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.business_name} (ID #{sup.id})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Quantity (Units)
                  </label>
                  <span className="text-[11px] font-mono text-slate-500">
                    Central Available: <strong>{giveModalItem.stock_quantity ?? giveModalItem.stockQuantity ?? 0}</strong>
                  </span>
                </div>
                <input
                  type="number"
                  min={1}
                  max={giveModalItem.stock_quantity ?? giveModalItem.stockQuantity ?? 999999}
                  value={giveQuantity}
                  onChange={(e) => setGiveQuantity(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Allocation Notes (Optional)
                </label>
                <input
                  type="text"
                  value={giveNotes}
                  onChange={(e) => setGiveNotes(e.target.value)}
                  placeholder="e.g. Promotional trade offer stock for district outlets"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setGiveModalItem(null)}
                disabled={giveLoading}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={giveLoading}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>{giveLoading ? 'Allocating...' : 'Confirm Free Allocation'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit Merchandise Modal */}`,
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
console.log('Successfully patched SuperadminMerchandiseCatalog.tsx');
