import fs from 'fs';

const fp = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/SalesOfficer/SalesOfficerDashboard.tsx';
const raw = fs.readFileSync(fp, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const norm = raw.replace(/\r\n/g, '\n');

const replacements = [
  [
    `  const [demandStatusFilter, setDemandStatusFilter] = useState<'ALL' | 'PENDING' | 'DISPATCHED'>('ALL');`,
    `  const [demandStatusFilter, setDemandStatusFilter] = useState<'ALL' | 'PENDING' | 'DISPATCHED'>('ALL');
  const [expandedDemandIds, setExpandedDemandIds] = useState<Record<string, boolean>>({});`,
  ],
  [
    `  // Filtered Requisitions
  const filteredDemands = useMemo(() => {
    return requisitions.filter((r) => {
      if (demandStatusFilter === 'ALL') return true;
      if (demandStatusFilter === 'PENDING') return r.status === 'PENDING';
      return r.status === 'DISPATCHED' || r.status === 'COMPLETED';
    });
  }, [requisitions, demandStatusFilter]);`,
    `  // Filtered & Grouped Requisitions (Store Demands)
  const filteredDemands = useMemo(() => {
    const grouped = groupBulkOrders(requisitions);
    return grouped.filter((r) => {
      if (demandStatusFilter === 'ALL') return true;
      if (demandStatusFilter === 'PENDING') return r.status === 'PENDING' || r.status === 'PENDING_PSR';
      return (
        r.status === 'DISPATCHED' ||
        r.status === 'COMPLETED' ||
        r.status === 'DELIVERED' ||
        r.status === 'FULFILLED'
      );
    });
  }, [requisitions, demandStatusFilter]);`,
  ],
  [
    `                <div className="space-y-3">
                  {filteredDemands.map((req) => (
                    <div
                      key={req.id}
                      className="p-4 rounded-2xl border border-slate-200/90 bg-white hover:border-blue-400 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs transition-all"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-xs text-slate-900">
                            {req.requisition_code}
                          </span>
                          <span
                            className={\`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full \${
                              req.status === 'PENDING'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }\`}
                          >
                            {req.status}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {new Date(req.created_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                          <Store className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>{req.franchise_name || req.outlet_name}</span>
                          <span className="text-slate-400 font-normal">—</span>
                          <span className="text-blue-700">{req.product_name}</span>
                          <span className="font-mono text-slate-900 font-black">
                            ({req.quantity} units requested)
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {req.status === 'PENDING' ? (
                          <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
                            Awaiting Supplier Dispatch
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                            Dispatched by Supplier to Outlet
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>`,
    `                <div className="space-y-3">
                  {filteredDemands.map((req) => {
                    const rowKey = String(req.requisition_code || req.id);
                    const isExpanded = Boolean(expandedDemandIds[rowKey]);
                    const detailItems =
                      Array.isArray(req.batch_items) && req.batch_items.length > 0
                        ? req.batch_items
                        : [req];
                    const outletDisplay =
                      req.franchise_name && req.branch_name
                        ? \`\${req.franchise_name} — \${req.branch_name}\`
                        : req.franchise_name || req.outlet_name || \`Outlet #\${req.outlet_id}\`;
                    const isDeliveredOrDispatched =
                      req.status === 'DISPATCHED' ||
                      req.status === 'COMPLETED' ||
                      req.status === 'DELIVERED' ||
                      req.status === 'FULFILLED';

                    return (
                      <div
                        key={rowKey}
                        className="rounded-2xl border border-slate-200/90 bg-white hover:border-blue-400 shadow-2xs transition-all overflow-hidden"
                      >
                        <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-xs text-slate-900">
                                {req.requisition_code}
                              </span>
                              <span
                                className={\`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full \${
                                  isDeliveredOrDispatched
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }\`}
                              >
                                {req.status}
                              </span>
                              {detailItems.length > 1 && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                  {detailItems.length} Products
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400 font-mono">
                                {new Date(req.created_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900">
                              <Store className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>{outletDisplay}</span>
                              <span className="text-slate-400 font-normal">—</span>
                              <span className="text-blue-700 truncate max-w-md">{req.product_name}</span>
                              <span className="font-mono text-slate-900 font-black">
                                ({req.quantity} cases)
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {isDeliveredOrDispatched ? (
                              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                                {req.status === 'DELIVERED' || req.status === 'COMPLETED'
                                  ? 'Delivered to Outlet'
                                  : 'Dispatched by Supplier to Outlet'}
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
                                Awaiting Supplier Dispatch
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedDemandIds((prev) => ({
                                  ...prev,
                                  [rowKey]: !prev[rowKey],
                                }))
                              }
                              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                            >
                              <span>Stock Details</span>
                              <ChevronDown
                                className={\`w-3.5 h-3.5 transition-transform duration-200 \${
                                  isExpanded ? 'rotate-180' : ''
                                }\`}
                              />
                            </button>
                          </div>
                        </div>

                        {/* Expandable Dropdown with Delivered Outlet, Quantity & Size (oz) */}
                        {isExpanded && (
                          <div className="border-t border-slate-200/80 bg-slate-50/80 p-4 space-y-3 animate-in fade-in duration-150">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 text-slate-700">
                                <Store className="w-3.5 h-3.5 text-emerald-600" />
                                <span>
                                  Outlet: <strong className="text-slate-900">{outletDisplay}</strong>
                                  {req.area ? <span className="text-slate-500"> ({req.area})</span> : null}
                                </span>
                              </div>
                              <div className="font-mono font-bold text-slate-700">
                                Total: <span className="text-indigo-700">{req.quantity} cases</span>
                              </div>
                            </div>

                            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-100/80 text-[10px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                                  <tr>
                                    <th className="py-2 px-3">Delivered / Requested Stock</th>
                                    <th className="py-2 px-3">Size (oz)</th>
                                    <th className="py-2 px-3 text-right">Quantity</th>
                                    <th className="py-2 px-3 text-right">Amount</th>
                                    <th className="py-2 px-3 text-center">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {detailItems.map((it: any, idx: number) => {
                                    const matchedProd = products.find(
                                      (p) => Number(p.product_id) === Number(it.product_id)
                                    );
                                    const rawSize = it.size_volume || matchedProd?.size_volume;
                                    const ozLabel = rawSize ? formatOunces(rawSize) : '—';
                                    const skuLabel = it.sku || matchedProd?.sku;
                                    return (
                                      <tr key={it.id || idx} className="hover:bg-slate-50/70">
                                        <td className="py-2 px-3">
                                          <div className="font-bold text-slate-900">{it.product_name}</div>
                                          {skuLabel && (
                                            <div className="text-[10px] font-mono text-slate-400">{skuLabel}</div>
                                          )}
                                        </td>
                                        <td className="py-2 px-3 font-mono font-bold text-indigo-700">
                                          {ozLabel}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono font-black text-slate-900">
                                          {it.quantity} cases
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono font-semibold text-slate-700">
                                          ৳{Number(it.total_amount || Number(it.unit_price || 0) * Number(it.quantity || 0)).toLocaleString()}
                                        </td>
                                        <td className="py-2 px-3 text-center">
                                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                            {it.status || req.status}
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>`,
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
console.log('Successfully patched SalesOfficerDashboard.tsx Store Demands dropdown');
