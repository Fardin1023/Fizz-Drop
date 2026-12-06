import fs from 'fs';

const fp = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages\\Admin\\StockDistributionView.tsx';
let content = fs.readFileSync(fp, 'utf8');
const eol = content.includes('\r\n') ? '\r\n' : '\n';
const norm = content.replace(/\r\n/g, '\n');

const t1 = `  const [selectedOutletFilter, setSelectedOutletFilter] = useState<string>('ALL');`;
const r1 = `  const [selectedOutletFilter, setSelectedOutletFilter] = useState<string>('ALL');
  const [trackingTab, setTrackingTab] = useState<'matrix' | 'suppliers' | 'so' | 'psr' | 'outlets'>('matrix');
  const [stockTracking, setStockTracking] = useState<{
    suppliers: any[];
    sales_officers: any[];
    psrs: any[];
    outlets: any[];
  }>({ suppliers: [], sales_officers: [], psrs: [], outlets: [] });`;

const t2 = `      const [distRes, outRes] = await Promise.all([
        fetch('http://localhost:8080/api/inventory/distribution'),
        fetch('http://localhost:8080/api/outlets'),
      ]);

      if (distRes.ok) {
        const distData = await distRes.json();
        setDistribution(Array.isArray(distData) ? distData : []);
      }`;

const r2 = `      const [distRes, outRes, trackRes] = await Promise.all([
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
        });
      }`;

const t3 = `          <button
            onClick={() => handleOpenSupply(undefined, selectedOutletFilter !== 'ALL' ? Number(selectedOutletFilter) : undefined)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-xs shadow-md shadow-blue-500/20 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Supply Stock to Outlet</span>
          </button>
        </div>
      </div>`;

const r3 = `          <button
            onClick={() => handleOpenSupply(undefined, selectedOutletFilter !== 'ALL' ? Number(selectedOutletFilter) : undefined)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-xs shadow-md shadow-blue-500/20 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Supply Stock to Outlet</span>
          </button>
        </div>
      </div>

      {/* 4-Tier Stock Tracking Switcher: Product Matrix | Suppliers | SO | PSR | Outlets */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
        {[
          { id: 'matrix', label: \`Product-Outlet Matrix (\${distribution.length})\` },
          { id: 'suppliers', label: \`By Supplier (\${stockTracking.suppliers.length})\` },
          { id: 'so', label: \`By Sales Officer / SO (\${stockTracking.sales_officers.length})\` },
          { id: 'psr', label: \`By PSR (\${stockTracking.psrs.length})\` },
          { id: 'outlets', label: \`By Outlet (\${stockTracking.outlets.length})\` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setTrackingTab(tab.id as any)}
            className={\`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer \${
              trackingTab === tab.id
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }\`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {trackingTab !== 'matrix' && (
        <div className="rounded-3xl bg-white border border-slate-200 shadow-2xs overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-mono">
              <tr>
                <th className="py-3 px-4">
                  {trackingTab === 'suppliers'
                    ? 'Supplier'
                    : trackingTab === 'so'
                    ? 'Sales Officer (SO)'
                    : trackingTab === 'psr'
                    ? 'Pre-Sales Rep (PSR)'
                    : 'Retail Outlet'}
                </th>
                <th className="py-3 px-4">Territory / Zone</th>
                <th className="py-3 px-4 text-center">Total Stock Given</th>
                <th className="py-3 px-4">Product-wise Breakdown</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(trackingTab === 'suppliers'
                ? stockTracking.suppliers
                : trackingTab === 'so'
                ? stockTracking.sales_officers
                : trackingTab === 'psr'
                ? stockTracking.psrs
                : stockTracking.outlets
              )
                .filter((row: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (row.name || '').toLowerCase().includes(q) ||
                    (row.code || '').toLowerCase().includes(q) ||
                    (row.area || row.division || '').toLowerCase().includes(q) ||
                    (row.products || []).some((p: any) => (p.product_name || '').toLowerCase().includes(q))
                  );
                })
                .map((row: any) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors align-top">
                    <td className="py-3 px-4">
                      <span className="font-bold text-slate-900 block">{row.name}</span>
                      {row.code && (
                        <span className="text-[10px] font-mono text-slate-400">{row.code}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 text-[11px]">
                      {row.division || [row.area, row.city].filter(Boolean).join(' • ') || row.sub_route || '—'}
                    </td>
                    <td className="py-3 px-4 text-center font-mono">
                      {trackingTab === 'suppliers' && (
                        <div>
                          <span className="font-black text-emerald-700 text-sm">{row.total_cases_given ?? 0} cases</span>
                          <span className="block text-[10px] text-slate-400">Depot: {row.current_depot_cases ?? 0}</span>
                        </div>
                      )}
                      {trackingTab === 'so' && (
                        <div>
                          <span className="font-black text-blue-700 text-sm">{row.total_purchased ?? 0} cases</span>
                          <span className="block text-[10px] text-slate-400">
                            Curr: {row.current_stock ?? 0} • Dist: {row.total_distributed ?? 0}
                          </span>
                        </div>
                      )}
                      {trackingTab === 'psr' && (
                        <div>
                          <span className="font-black text-amber-700 text-sm">{row.total_cases ?? 0} cases</span>
                          <span className="block text-[10px] text-slate-400">{row.orders_count ?? 0} orders</span>
                        </div>
                      )}
                      {trackingTab === 'outlets' && (
                        <span className="font-black text-indigo-700 text-sm">{row.total_stock ?? 0} units</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {(row.products || []).length === 0 ? (
                        <span className="text-[11px] text-slate-400 italic">No stock recorded yet</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {(row.products || []).map((p: any, idx: number) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-800"
                            >
                              <span>{p.product_name || p.sku || \`Product #\${p.product_id}\`}</span>
                              <strong className="font-mono text-slate-900">
                                :{' '}
                                {trackingTab === 'suppliers'
                                  ? \`\${p.cases_given ?? 0}c\`
                                  : trackingTab === 'so'
                                  ? \`\${p.total_purchased ?? 0}c (curr \${p.current_stock ?? 0})\`
                                  : trackingTab === 'psr'
                                  ? \`\${p.cases ?? 0}c\`
                                  : \`\${p.stock_quantity ?? 0}u\`}
                              </strong>
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}`;

if (!norm.includes(t1) || !norm.includes(t2) || !norm.includes(t3)) {
  console.error('Target mismatch:', norm.includes(t1), norm.includes(t2), norm.includes(t3));
  process.exit(1);
}

const updated = norm.replace(t1, r1).replace(t2, r2).replace(t3, r3).replace(/\n/g, eol);
fs.writeFileSync(fp, updated, 'utf8');
console.log('Successfully patched StockDistributionView.tsx');
