import fs from 'fs';

const filePath = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/Superadmin/SuperadminProductCatalog.tsx';
let content = fs.readFileSync(filePath, 'utf8');
const nl = content.includes('\r\n') ? '\r\n' : '\n';
const norm = (s) => s.replace(/\r?\n/g, nl);

const replaceExact = (target, replacement, label) => {
  const t = norm(target);
  const r = norm(replacement);
  if (!content.includes(t)) {
    throw new Error(`Target not found for: ${label}`);
  }
  content = content.replace(t, r);
};

// 1. Add History & ArrowRight icons
replaceExact(
`  Power,
  X,
} from 'lucide-react';`,
`  Power,
  X,
  History,
  ArrowRight,
} from 'lucide-react';`,
'lucide-react imports'
);

// 2. Add RestockLogRecord interface
replaceExact(
`  central_stock?: number;
  is_active?: boolean;
}`,
`  central_stock?: number;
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
}`,
'RestockLogRecord interface'
);

// 3. Add state hooks
replaceExact(
`  const [statusPopup, setStatusPopup] = useState<{
    productName: string;
    sku: string;
    isActive: boolean;
  } | null>(null);`,
`  const [statusPopup, setStatusPopup] = useState<{
    productName: string;
    sku: string;
    isActive: boolean;
  } | null>(null);
  const [restockLogs, setRestockLogs] = useState<RestockLogRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [addStockTarget, setAddStockTarget] = useState<ProductRecord | null>(null);
  const [addStockQty, setAddStockQty] = useState<string>('');
  const [addStockNotes, setAddStockNotes] = useState<string>('');
  const [addingStock, setAddingStock] = useState<boolean>(false);`,
'state hooks'
);

// 4. Add fetchStockHistory and call it in useEffect
replaceExact(
`  useEffect(() => {
    fetchCatalogAndBranches();
  }, []);`,
`  const fetchStockHistory = async () => {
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
  }, []);`,
'fetchStockHistory'
);

// 5. Add handleOpenAddStockModal & handleAddStockSubmit
replaceExact(
`  const handleOpenEditModal = (p: ProductRecord) => {
    setEditingProduct(p);
    setIsModalOpen(true);
  };`,
`  const handleOpenEditModal = (p: ProductRecord) => {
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
      const res = await fetch(\`http://localhost:8080/api/products/\${addStockTarget.product_id}/add-stock\`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? \`Bearer \${token}\` : '',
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
        text: data.message || \`Added \${qty} cases successfully.\`,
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
  };`,
'add stock handlers'
);

// 6. Add + Add Stock button in Actions cell
replaceExact(
`                          {/* EDIT PRODUCT BUTTON */}`,
`                          {/* ADD STOCK BUTTON */}
                          <button
                            type="button"
                            onClick={() => handleOpenAddStockModal(p)}
                            aria-label={\`Add stock for \${p.brand} \${p.flavor_variant}\`}
                            className="px-2 py-1 rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer flex items-center gap-1 font-bold text-xs"
                            title="Add cases to central warehouse stock"
                          >
                            <Plus className="w-3.5 h-3.5 text-emerald-700" />
                            <span className="hidden sm:inline">Add Stock</span>
                          </button>

                          {/* EDIT PRODUCT BUTTON */}`,
'Add Stock button'
);

// 7. Add Stock Restock History section & Add Stock Modal
replaceExact(
`        )}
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
    </div>`,
`        )}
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
                <RefreshCw className={\`w-3.5 h-3.5 \${loadingHistory ? 'animate-spin' : ''}\`} />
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
    </div>`,
'restock history and modal'
);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully patched SuperadminProductCatalog.tsx');
