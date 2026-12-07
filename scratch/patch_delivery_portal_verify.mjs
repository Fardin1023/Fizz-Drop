import fs from 'fs';

const fp = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/Delivery/DeliveryTeamPortal.tsx';
const raw = fs.readFileSync(fp, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const norm = raw.replace(/\r\n/g, '\n');

const replacements = [
  [
    `  // Delivery quantity input per outlet
  const [deliveredQuantities, setDeliveredQuantities] = useState<Record<number, number>>({});
  const [deliveryNotes, setDeliveryNotes] = useState<Record<number, string>>({});`,
    `  // Delivery quantity input per outlet (single-product) and per-product (multi-product verification)
  const [deliveredQuantities, setDeliveredQuantities] = useState<Record<number, number>>({});
  const [productDeliveredQuantities, setProductDeliveredQuantities] = useState<Record<string, number>>({});
  const [deliveryNotes, setDeliveryNotes] = useState<Record<number, string>>({});`,
  ],
  [
    `  // Step 3: Driver Confirms Delivery & Ticks Outlet
  const handleConfirmOutletDelivery = async (tripId: number, outletId: number, specificDispatchId?: number) => {`,
    `  // Step 3a: Driver Confirms Individual Product Stock One by One (for multi-product outlet deliveries)
  const handleConfirmProductDelivery = async (
    tripId: number,
    outletId: number,
    item: any,
    itemKey: string,
    specificDispatchId?: number
  ) => {
    const targetDispatchId = specificDispatchId || tripId;
    const defaultQty = item.assigned_cases || item.demanded_cases || 0;
    const qty = productDeliveredQuantities[itemKey] ?? defaultQty;
    if (qty === undefined || qty <= 0) {
      alert('Please specify the quantity of cases supplied for this product.');
      return;
    }
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(\`http://localhost:8080/api/v1/delivery/dispatches/\${targetDispatchId}/confirm-outlet-delivery\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outlet_id: outletId,
          product_id: item.product_id,
          requisition_id: item.requisition_id,
          quantity_delivered: qty,
          notes: deliveryNotes[outletId] || '',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMsg(data.message || \`Confirmed \${qty} cases of \${item.product_name}!\`);
        fetchPortalData();
      } else {
        setErrorMsg(data.message || 'Failed to confirm product delivery.');
      }
    } catch {
      setErrorMsg('Network error confirming product delivery.');
    } finally {
      setActionLoading(false);
    }
  };

  // Step 3: Driver Confirms Delivery & Ticks Outlet
  const handleConfirmOutletDelivery = async (tripId: number, outletId: number, specificDispatchId?: number) => {`,
  ],
  [
    `                          ) : effectiveTrip.status === 'DELIVERING' ? (
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-[#d8edf1]/50 p-3 rounded-xl border border-[#A4CCD9] animate-in fade-in duration-150">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-[#0F172A] font-bold shrink-0">Cases Supplied:</span>
                                <input
                                  type="number"
                                  min={1}
                                  value={deliveredQuantities[outlet.outlet_id] ?? outlet.total_assigned_cases}
                                  onChange={(e) =>
                                    setDeliveredQuantities({
                                      ...deliveredQuantities,
                                      [outlet.outlet_id]: Math.max(1, parseInt(e.target.value) || 0),
                                    })
                                  }
                                  className="w-20 px-2 py-1 rounded-lg bg-white border border-[#A4CCD9] text-[#0F172A] font-mono font-bold text-xs focus:ring-1 focus:ring-[#8DBCC7]"
                                />
                              </div>

                              <button
                                type="button"
                                onClick={() => handleConfirmOutletDelivery(outlet.dispatch_id || effectiveTrip.id, outlet.outlet_id, outlet.dispatch_id)}
                                disabled={actionLoading}
                                className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#164E63] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs border border-[#8DBCC7] sm:ml-auto active:scale-95"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Confirm Delivery to this Outlet</span>
                              </button>
                            </div>`,
    `                          ) : effectiveTrip.status === 'DELIVERING' ? (
                            outlet.items && outlet.items.length > 1 ? (
                              <div className="bg-[#d8edf1]/50 p-3.5 rounded-xl border border-[#A4CCD9] space-y-2.5 animate-in fade-in duration-150">
                                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#164E63]">
                                  <span>Verify & Confirm Products One by One ({outlet.items.length} Products)</span>
                                  <span className="font-mono text-[#0F172A]">
                                    {outlet.items.filter((it: any) => it.stop_status === 'DELIVERED_BY_DRIVER' || it.stop_status === 'CONFIRMED_BY_OUTLET').length}/{outlet.items.length} Verified
                                  </span>
                                </div>
                                <div className="space-y-2">
                                  {outlet.items.map((it: any, idx: number) => {
                                    const itemKey = \`\${outlet.outlet_id}_\${it.requisition_id || it.product_id || idx}\`;
                                    const isItemConfirmed =
                                      it.stop_status === 'DELIVERED_BY_DRIVER' || it.stop_status === 'CONFIRMED_BY_OUTLET';
                                    const assignedCases = it.assigned_cases || it.demanded_cases || 0;
                                    return (
                                      <div
                                        key={itemKey}
                                        className={\`p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 \${
                                          isItemConfirmed
                                            ? 'bg-[#EBFFD8]/70 border-[#8DBCC7]'
                                            : 'bg-white border-[#A4CCD9]'
                                        }\`}
                                      >
                                        <div className="min-w-0">
                                          <div className="text-xs font-bold text-[#0F172A] truncate">{it.product_name}</div>
                                          <div className="text-[10px] font-mono text-[#475569]">
                                            Assigned: <strong>{assignedCases} cases</strong>
                                            {it.requisition_code ? \` • \${it.requisition_code}\` : ''}
                                          </div>
                                        </div>

                                        {isItemConfirmed ? (
                                          <span className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-[11px] inline-flex items-center gap-1 shrink-0">
                                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                            <span>Verified ({it.driver_delivered_cases ?? assignedCases} cs)</span>
                                          </span>
                                        ) : (
                                          <div className="flex items-center gap-2 shrink-0">
                                            <input
                                              type="number"
                                              min={1}
                                              value={productDeliveredQuantities[itemKey] ?? assignedCases}
                                              onChange={(e) =>
                                                setProductDeliveredQuantities((prev) => ({
                                                  ...prev,
                                                  [itemKey]: Math.max(1, parseInt(e.target.value, 10) || 0),
                                                }))
                                              }
                                              className="w-20 px-2 py-1 rounded-lg bg-slate-50 border border-[#A4CCD9] text-[#0F172A] font-mono font-bold text-xs focus:ring-1 focus:ring-[#8DBCC7]"
                                            />
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleConfirmProductDelivery(
                                                  outlet.dispatch_id || effectiveTrip.id,
                                                  outlet.outlet_id,
                                                  it,
                                                  itemKey,
                                                  outlet.dispatch_id
                                                )
                                              }
                                              disabled={actionLoading}
                                              className="px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-[#164E63] text-white font-bold text-[11px] inline-flex items-center gap-1 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                                            >
                                              <Check className="w-3.5 h-3.5" />
                                              <span>Confirm Stock</span>
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-[#d8edf1]/50 p-3 rounded-xl border border-[#A4CCD9] animate-in fade-in duration-150">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-[#0F172A] font-bold shrink-0">Cases Supplied:</span>
                                  <input
                                    type="number"
                                    min={1}
                                    value={deliveredQuantities[outlet.outlet_id] ?? outlet.total_assigned_cases}
                                    onChange={(e) =>
                                      setDeliveredQuantities({
                                        ...deliveredQuantities,
                                        [outlet.outlet_id]: Math.max(1, parseInt(e.target.value) || 0),
                                      })
                                    }
                                    className="w-20 px-2 py-1 rounded-lg bg-white border border-[#A4CCD9] text-[#0F172A] font-mono font-bold text-xs focus:ring-1 focus:ring-[#8DBCC7]"
                                  />
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleConfirmOutletDelivery(outlet.dispatch_id || effectiveTrip.id, outlet.outlet_id, outlet.dispatch_id)}
                                  disabled={actionLoading}
                                  className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#164E63] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs border border-[#8DBCC7] sm:ml-auto active:scale-95"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Confirm Delivery to this Outlet</span>
                                </button>
                              </div>
                            )`,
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
console.log('Successfully patched DeliveryTeamPortal.tsx');
