import fs from 'fs';

const fp = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages\\Admin\\SupplierOutletRequisitions.tsx';
let content = fs.readFileSync(fp, 'utf8');
const eol = content.includes('\r\n') ? '\r\n' : '\n';
const norm = content.replace(/\r\n/g, '\n');

// 1. Add batch_items to OutletRequisitionItem
const tType = `  sales_officer_area?: string;`;
const rType = `  sales_officer_area?: string;
  batch_items?: OutletRequisitionItem[];`;

// 2. Update openFulfillModal to check zero stock across batch_items
const tOpen = `  const openFulfillModal = (req: OutletRequisitionItem) => {
    // If it's an SO purchase demand and depot is completely empty, trigger ZeroStockAlertModal
    if (req.is_so_purchase && req.supplier_available_stock <= 0) {
      setZeroStockAlertData({
        productName: req.product_name,
        productId: req.product_id,
        outletName: req.outlet_name,
      });
      setIsZeroStockAlertOpen(true);
      return;
    }`;

const rOpen = `  const openFulfillModal = (req: OutletRequisitionItem) => {
    const batchItems = req.batch_items && req.batch_items.length > 0 ? req.batch_items : [req];
    // If it's an SO purchase demand and depot is completely empty for any item, trigger ZeroStockAlertModal
    if (req.is_so_purchase) {
      const zeroItem = batchItems.find((it) => it.supplier_available_stock <= 0);
      if (zeroItem) {
        setZeroStockAlertData({
          productName: zeroItem.product_name,
          productId: zeroItem.product_id,
          outletName: zeroItem.outlet_name,
        });
        setIsZeroStockAlertOpen(true);
        return;
      }
    }`;

// 3. Update handleFulfillSubmit for bulk SO dispatch
const tSubmitCheck = `    if (fulfillModalReq.is_so_purchase) {
      if (fulfillModalReq.supplier_available_stock <= 0) {
        setActionErrorMsg("Cannot dispatch: Depot stock is 0 cases. Please request stock from Superadmin first.");
        return;
      }
      if (effectiveDispatchQty > fulfillModalReq.supplier_available_stock) {
        setActionErrorMsg(\`Cannot dispatch beyond stock limit: You hold \${fulfillModalReq.supplier_available_stock} cases in depot, but requested to supply \${effectiveDispatchQty} cases.\`);
        return;
      }
    } else {`;

const rSubmitCheck = `    const soBatchItems =
      fulfillModalReq.is_so_purchase && fulfillModalReq.batch_items && fulfillModalReq.batch_items.length > 1
        ? fulfillModalReq.batch_items
        : null;

    if (fulfillModalReq.is_so_purchase) {
      if (soBatchItems) {
        for (const it of soBatchItems) {
          if (it.supplier_available_stock <= 0) {
            setActionErrorMsg(\`Cannot dispatch: Depot stock for \${it.product_name} is 0 cases. Please request stock from Superadmin first.\`);
            return;
          }
          if (it.quantity > it.supplier_available_stock) {
            setActionErrorMsg(\`Cannot dispatch \${it.product_name}: Depot holds \${it.supplier_available_stock} cases, but SO requested \${it.quantity} cases.\`);
            return;
          }
        }
      } else {
        if (fulfillModalReq.supplier_available_stock <= 0) {
          setActionErrorMsg("Cannot dispatch: Depot stock is 0 cases. Please request stock from Superadmin first.");
          return;
        }
        if (effectiveDispatchQty > fulfillModalReq.supplier_available_stock) {
          setActionErrorMsg(\`Cannot dispatch beyond stock limit: You hold \${fulfillModalReq.supplier_available_stock} cases in depot, but requested to supply \${effectiveDispatchQty} cases.\`);
          return;
        }
      }
    } else {`;

const tDispatch = `    try {
      const res = await fetch(\`http://localhost:8080/api/inventory/supplier/outlet-requisitions/\${fulfillModalReq.id}/dispatch\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quantity: effectiveDispatchQty,
          unit_price: fulfillModalReq.is_so_purchase ? Number(fulfillModalReq.unit_price || 35) : fulfillPrice,
          user_id: userId,
          sales_officer_id: fulfillModalReq.sales_officer_id,
          notes: fulfillNotes || \`Dispatched to SO \${fulfillModalReq.sales_officer_name || ''} buffer\`,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.message || 'Failed to dispatch stock');
      }`;

const rDispatch = `    try {
      let data: any = {};
      if (soBatchItems) {
        for (const it of soBatchItems) {
          const itemRes = await fetch(\`http://localhost:8080/api/inventory/supplier/outlet-requisitions/\${it.id}/dispatch\`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              quantity: it.quantity,
              unit_price: Number(it.unit_price || 35),
              user_id: userId,
              sales_officer_id: it.sales_officer_id || fulfillModalReq.sales_officer_id,
              notes: fulfillNotes || \`Bulk stock delivery to SO \${fulfillModalReq.sales_officer_name || ''} buffer\`,
            }),
          });
          const itemData = await itemRes.json();
          if (!itemRes.ok) {
            throw new Error(itemData.error || itemData.message || \`Failed to dispatch \${it.product_name}\`);
          }
          data = itemData;
        }
      } else {
        const res = await fetch(\`http://localhost:8080/api/inventory/supplier/outlet-requisitions/\${fulfillModalReq.id}/dispatch\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            quantity: effectiveDispatchQty,
            unit_price: fulfillModalReq.is_so_purchase ? Number(fulfillModalReq.unit_price || 35) : fulfillPrice,
            user_id: userId,
            sales_officer_id: fulfillModalReq.sales_officer_id,
            notes: fulfillNotes || \`Dispatched to SO \${fulfillModalReq.sales_officer_name || ''} buffer\`,
          }),
        });

        data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || data.message || 'Failed to dispatch stock');
        }
      }`;

const tSuccessMsg = `      setActionSuccessMsg(
        fulfillModalReq.is_so_purchase
          ? \`Successfully dispatched \${fulfillQty} cases of \${fulfillModalReq.product_name} to Sales Officer \${fulfillModalReq.sales_officer_name || ''}'s buffer stock!\`
          : \`Successfully dispatched \${fulfillQty} units of \${fulfillModalReq.product_name} to \${fulfillModalReq.outlet_name} from Sales Officer \${fulfillModalReq.sales_officer_name || ''}'s purchased stock!\`
      );`;

const rSuccessMsg = `      setActionSuccessMsg(
        soBatchItems
          ? \`Successfully dispatched bulk request \${fulfillModalReq.requisition_code} (\${soBatchItems.length} products, \${fulfillModalReq.quantity} cases) to Sales Officer \${fulfillModalReq.sales_officer_name || ''}'s buffer stock!\`
          : fulfillModalReq.is_so_purchase
          ? \`Successfully dispatched \${fulfillQty} cases of \${fulfillModalReq.product_name} to Sales Officer \${fulfillModalReq.sales_officer_name || ''}'s buffer stock!\`
          : \`Successfully dispatched \${fulfillQty} units of \${fulfillModalReq.product_name} to \${fulfillModalReq.outlet_name} from Sales Officer \${fulfillModalReq.sales_officer_name || ''}'s purchased stock!\`
      );`;

// 4. Add groupedRequisitions right after filteredRequisitions
const tGroupAnchor = `  // Unique categories`;
const rGroup = `  // Group multi-product SO bulk requests (SO-REQ-xxxxxx-1, -2, ...) into a single supplier request
  const groupedRequisitions = useMemo(() => {
    const groups = new Map<string, OutletRequisitionItem[]>();
    const order: string[] = [];
    for (const r of filteredRequisitions) {
      let groupKey = \`row_\${r.id}\`;
      if (r.is_so_purchase && r.requisition_code) {
        const m = r.requisition_code.match(/^(SO-REQ-\\d+)(?:-\\d+)?$/i);
        if (m) {
          groupKey = \`so_bulk_\${m[1]}_\${r.status}\`;
        }
      }
      if (!groups.has(groupKey)) {
        groups.set(groupKey, []);
        order.push(groupKey);
      }
      groups.get(groupKey)!.push(r);
    }

    return order.map((k) => {
      const items = groups.get(k)!;
      if (items.length === 1) {
        return { ...items[0], batch_items: items };
      }
      const first = items[0];
      const baseCodeMatch = first.requisition_code?.match(/^(SO-REQ-\\d+)(?:-\\d+)?$/i);
      const baseCode = baseCodeMatch ? baseCodeMatch[1] : first.requisition_code;
      const totalQty = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
      const totalAmt = items.reduce((s, it) => s + Number(it.total_amount || Number(it.unit_price || 0) * (it.quantity || 0)), 0);
      const minStock = Math.min(...items.map((it) => it.supplier_available_stock ?? 0));
      return {
        ...first,
        requisition_code: baseCode,
        quantity: totalQty,
        total_amount: totalAmt,
        supplier_available_stock: minStock,
        can_dispatch: items.every((it) => it.supplier_available_stock >= it.quantity),
        batch_items: items,
      };
    });
  }, [filteredRequisitions]);

  // Unique categories`;

// 5. Render groupedRequisitions & remove Your Available Depot Stock card
const tMap = `      ) : filteredRequisitions.length === 0 ? (`;
const rMap = `      ) : groupedRequisitions.length === 0 ? (`;

const tMapLoop = `          {filteredRequisitions.map((req) => {`;
const rMapLoop = `          {groupedRequisitions.map((req) => {`;

const tCodeBadge = `                    <span className="text-xs font-black font-mono text-slate-900">
                      {req.requisition_code}
                    </span>`;
const rCodeBadge = `                    <span className="text-xs font-black font-mono text-slate-900">
                      {req.requisition_code}
                    </span>
                    {req.batch_items && req.batch_items.length > 1 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-black uppercase bg-indigo-100 text-indigo-800 border border-indigo-200">
                        Bulk Request ({req.batch_items.length} Products)
                      </span>
                    )}`;

const tProdDetails = `                  {/* Beverage & Quantity Details */}
                  <div>

                    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-800 font-bold mt-1">
                      <Package className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>{req.product_name}</span>
                      {req.category && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {req.category}
                        </span>
                      )}
                      <span className="text-slate-400 font-normal">•</span>
                      <span className="font-mono text-blue-700 font-black text-base">
                        {req.quantity} units requested
                      </span>
                    </div>

                    {/* Financial details & wholesale billing */}
                    {req.unit_price && (
                      <div className="flex flex-wrap items-center gap-2 text-xs mt-1 text-slate-500 font-mono">
                        <span>Wholesale: <strong className="text-slate-800">৳{Number(req.unit_price).toFixed(2)}</strong></span>
                        <span>•</span>
                        <span>Total: <strong className="text-indigo-700">৳{Number(req.total_amount || (Number(req.unit_price) * req.quantity)).toFixed(2)}</strong></span>
                      </div>
                    )}`;

const rProdDetails = `                  {/* Beverage & Quantity Details */}
                  <div>
                    {req.batch_items && req.batch_items.length > 1 ? (
                      <div className="mt-1.5 space-y-1.5">
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 divide-y divide-slate-200/70">
                          {req.batch_items.map((item) => (
                            <div key={item.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 font-bold text-slate-800">
                                <Package className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                <span>{item.product_name}</span>
                                {item.category && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    {item.category}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 font-mono">
                                <span className="font-black text-blue-700">{item.quantity} cases</span>
                                <span className="text-slate-500">৳{Number(item.total_amount || Number(item.unit_price || 0) * item.quantity).toFixed(2)}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-mono px-1">
                          <span>Combined Total: <strong className="text-blue-700">{req.quantity} cases</strong></span>
                          <span>•</span>
                          <span>Amount: <strong className="text-indigo-700">৳{Number(req.total_amount || 0).toFixed(2)}</strong></span>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-800 font-bold mt-1">
                          <Package className="w-4 h-4 text-blue-600 shrink-0" />
                          <span>{req.product_name}</span>
                          {req.category && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {req.category}
                            </span>
                          )}
                          <span className="text-slate-400 font-normal">•</span>
                          <span className="font-mono text-blue-700 font-black text-base">
                            {req.quantity} units requested
                          </span>
                        </div>

                        {/* Financial details & wholesale billing */}
                        {req.unit_price && (
                          <div className="flex flex-wrap items-center gap-2 text-xs mt-1 text-slate-500 font-mono">
                            <span>Wholesale: <strong className="text-slate-800">৳{Number(req.unit_price).toFixed(2)}</strong></span>
                            <span>•</span>
                            <span>Total: <strong className="text-indigo-700">৳{Number(req.total_amount || (Number(req.unit_price) * req.quantity)).toFixed(2)}</strong></span>
                          </div>
                        )}
                      </>
                    )}`;

// 6. Remove Your Available Depot Stock box for SO purchases
const tDepotBox = `                  {req.is_so_purchase ? (
                    /* For SO Stock Purchases: Dispatched from Supplier Depot Stock */
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-right min-w-[190px]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Your Available Depot Stock
                      </p>
                      <div className="flex items-baseline justify-end gap-1.5 mt-0.5">
                        <span
                          className={\`text-xl font-black font-mono \${
                            req.supplier_available_stock <= 0
                              ? 'text-rose-600'
                              : hasSufficientStock
                              ? 'text-emerald-700'
                              : 'text-amber-600'
                          }\`}
                        >
                          {req.supplier_available_stock}
                        </span>
                        <span className="text-xs text-slate-500 font-medium">cases</span>
                      </div>
                      <p
                        className={\`text-[10px] font-bold \${
                          req.supplier_available_stock <= 0
                            ? 'text-rose-600'
                            : hasSufficientStock
                            ? 'text-emerald-700'
                            : 'text-amber-600'
                        }\`}
                      >
                        {req.supplier_available_stock <= 0
                          ? '0 Stock in Depot'
                          : hasSufficientStock
                          ? 'Depot stock sufficient'
                          : \`Partial: \${req.supplier_available_stock} available\`}
                      </p>
                    </div>
                  ) : (`;

const rDepotBox = `                  {req.is_so_purchase ? null : (`;

// 7. In fulfillModalReq modal: show bulk items summary when batch_items.length > 1
const tModalSoQty = `                /* SO BUFFER PURCHASE FORM (Dispatched from Depot to SO Buffer) */
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-zinc-300">
                        Dispatch Quantity (Cases)
                      </label>`;

const rModalSoQty = `                /* SO BUFFER PURCHASE FORM (Dispatched from Depot to SO Buffer) */
                <div className="space-y-4">
                  {fulfillModalReq.batch_items && fulfillModalReq.batch_items.length > 1 ? (
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="text-xs font-black uppercase tracking-wider text-slate-700">
                        Bulk Products Included ({fulfillModalReq.batch_items.length})
                      </div>
                      <div className="divide-y divide-slate-200/80 max-h-48 overflow-y-auto">
                        {fulfillModalReq.batch_items.map((it) => (
                          <div key={it.id} className="py-2 flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800">{it.product_name}</span>
                            <span className="font-mono font-bold text-blue-700">
                              {it.quantity} cases • ৳{Number(it.total_amount || Number(it.unit_price || 0) * it.quantity).toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                  <>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-zinc-300">
                        Dispatch Quantity (Cases)
                      </label>`;

const tModalSoEnd = `                    {fulfillModalReq.is_so_purchase && (
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 flex items-center gap-1 font-medium">
                        <span>🔒 Wholesale rate is centrally assigned by Superadmin for this district and cannot be modified.</span>
                      </p>
                    )}
                  </div>`;

const rModalSoEnd = `                    {fulfillModalReq.is_so_purchase && (
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 flex items-center gap-1 font-medium">
                        <span>🔒 Wholesale rate is centrally assigned by Superadmin for this district and cannot be modified.</span>
                      </p>
                    )}
                  </div>
                  </>
                  )}`;

const checks = [tType, tOpen, tSubmitCheck, tDispatch, tSuccessMsg, tGroupAnchor, tMap, tMapLoop, tCodeBadge, tProdDetails, tDepotBox, tModalSoQty, tModalSoEnd];
const missing = checks.map((t, i) => (norm.includes(t) ? -1 : i)).filter((i) => i !== -1);
if (missing.length > 0) {
  console.error('Missing target indices:', missing);
  process.exit(1);
}

let updated = norm
  .replace(tType, rType)
  .replace(tOpen, rOpen)
  .replace(tSubmitCheck, rSubmitCheck)
  .replace(tDispatch, rDispatch)
  .replace(tSuccessMsg, rSuccessMsg)
  .replace(tGroupAnchor, rGroup)
  .replace(tMap, rMap)
  .replace(tMapLoop, rMapLoop)
  .replace(tCodeBadge, rCodeBadge)
  .replace(tProdDetails, rProdDetails)
  .replace(tDepotBox, rDepotBox)
  .replace(tModalSoQty, rModalSoQty)
  .replace(tModalSoEnd, rModalSoEnd);

fs.writeFileSync(fp, updated.replace(/\n/g, eol), 'utf8');
console.log('Successfully patched SupplierOutletRequisitions.tsx');
