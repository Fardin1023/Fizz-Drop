import fs from 'fs';

const fp = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages\\Admin\\StockDistributionView.tsx';
let content = fs.readFileSync(fp, 'utf8');
const eol = content.includes('\r\n') ? '\r\n' : '\n';
const norm = content.replace(/\r\n/g, '\n');

const tImp = `  Calendar,
} from 'lucide-react';`;
const rImp = `  Calendar,
  ChevronDown,
  ChevronUp,
  ArrowRight,
} from 'lucide-react';`;

const tState = `  const [trackingTab, setTrackingTab] = useState<'matrix' | 'suppliers' | 'so' | 'psr' | 'outlets'>('matrix');
  const [stockTracking, setStockTracking] = useState<{
    suppliers: any[];
    sales_officers: any[];
    psrs: any[];
    outlets: any[];
  }>({ suppliers: [], sales_officers: [], psrs: [], outlets: [] });`;

const rState = `  const [trackingTab, setTrackingTab] = useState<'flow' | 'matrix'>('flow');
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
  };`;

const tFetch = `      if (trackRes.ok) {
        const trackData = await trackRes.json();
        setStockTracking({
          suppliers: Array.isArray(trackData?.suppliers) ? trackData.suppliers : [],
          sales_officers: Array.isArray(trackData?.sales_officers) ? trackData.sales_officers : [],
          psrs: Array.isArray(trackData?.psrs) ? trackData.psrs : [],
          outlets: Array.isArray(trackData?.outlets) ? trackData.outlets : [],
        });
      }`;

const rFetch = `      if (trackRes.ok) {
        const trackData = await trackRes.json();
        setStockTracking({
          suppliers: Array.isArray(trackData?.suppliers) ? trackData.suppliers : [],
          sales_officers: Array.isArray(trackData?.sales_officers) ? trackData.sales_officers : [],
          psrs: Array.isArray(trackData?.psrs) ? trackData.psrs : [],
          outlets: Array.isArray(trackData?.outlets) ? trackData.outlets : [],
          supplier_to_so: Array.isArray(trackData?.supplier_to_so) ? trackData.supplier_to_so : [],
          so_to_outlet: Array.isArray(trackData?.so_to_outlet) ? trackData.so_to_outlet : [],
        });
      }`;

const startBlock = `      {/* 4-Tier Stock Tracking Switcher: Product Matrix | Suppliers | SO | PSR | Outlets */}`;
const endBlock = `      {/* Active Branch Filter Banner */}`;
const sIdx = norm.indexOf(startBlock);
const eIdx = norm.indexOf(endBlock);

if (!norm.includes(tImp) || !norm.includes(tState) || !norm.includes(tFetch) || sIdx === -1 || eIdx === -1 || eIdx <= sIdx) {
  console.error('Mismatch:', norm.includes(tImp), norm.includes(tState), norm.includes(tFetch), sIdx, eIdx);
  process.exit(1);
}

const newBlock = `      {/* Plain View Switcher */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-2xs w-fit">
        <button
          type="button"
          onClick={() => setTrackingTab('flow')}
          className={\`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer \${
            trackingTab === 'flow' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }\`}
        >
          Stock Flow &amp; SKU Breakdown
        </button>
        <button
          type="button"
          onClick={() => setTrackingTab('matrix')}
          className={\`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer \${
            trackingTab === 'matrix' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }\`}
        >
          Product-Outlet Matrix ({distribution.length})
        </button>
      </div>

      {trackingTab === 'flow' && (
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
                  const key = \`sup_\${sup.id}\`;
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
                                    <td className="py-2 px-3 font-mono font-bold text-slate-700">{p.sku || \`#\${p.product_id}\`}</td>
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
                  const key = \`sup_so_\${row.key}\`;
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
                                  <td className="py-2 px-3 font-mono font-bold text-slate-700">{p.sku || \`#\${p.product_id}\`}</td>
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
                  const key = \`so_out_\${row.key}\`;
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
                                  <td className="py-2 px-3 font-mono font-bold text-slate-700">{p.sku || \`#\${p.product_id}\`}</td>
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
      )}

`;

let updated = norm.slice(0, sIdx) + newBlock + norm.slice(eIdx);
updated = updated.replace(tImp, rImp).replace(tState, rState).replace(tFetch, rFetch).replace(/\n/g, eol);
fs.writeFileSync(fp, updated, 'utf8');
console.log('Successfully updated StockDistributionView.tsx');
