import fs from 'fs';

const fp = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/Admin/SupplierOutletRequisitions.tsx';
const raw = fs.readFileSync(fp, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const norm = raw.replace(/\r\n/g, '\n');

const replacements = [
  [
    `      // Outlet requisition: Dispatched via Delivery Team (from SO purchased buffer or Supplier depot stock)
      const hasEnoughStock = (fulfillModalReq.supplier_available_stock >= fulfillModalReq.quantity) || ((fulfillModalReq.so_purchased_stock ?? 0) >= fulfillModalReq.quantity);
      if (!hasEnoughStock) {
        setActionErrorMsg(\`Cannot dispatch: Insufficient stock. Depot available: \${fulfillModalReq.supplier_available_stock} cases, SO buffer: \${fulfillModalReq.so_purchased_stock ?? 0} cases, but outlet requested \${fulfillModalReq.quantity} cases.\`);
        return;
      }
      if (!selectedDeliveryTeamId) {
        setActionErrorMsg("Please select an assigned delivery team / fleet vehicle for this outlet dispatch.");
        return;
      }

      setFulfillSubmitting(true);
      setActionErrorMsg(null);
      setActionSuccessMsg(null);

      try {
        const assignedTeam = deliveryTeams.find((t) => t.id === Number(selectedDeliveryTeamId));
        const subRouteToUse = dispatchSubRoute.trim() || fulfillModalReq.sub_route || fulfillModalReq.area || 'Main Territory Sub-Route';

        const dispatchPayload = {
          user_id: userId,
          delivery_team_id: Number(selectedDeliveryTeamId),
          sub_route: subRouteToUse,
          notes: fulfillNotes || \`Dispatched to \${fulfillModalReq.outlet_name} from SO \${fulfillModalReq.sales_officer_name || ''} buffer\`,
          items: [
            {
              outlet_id: fulfillModalReq.outlet_id,
              outlet_name: fulfillModalReq.franchise_name ? \`\${fulfillModalReq.franchise_name} — \${fulfillModalReq.branch_name || fulfillModalReq.outlet_name}\` : fulfillModalReq.outlet_name,
              branch_name: fulfillModalReq.branch_name,
              location_address: fulfillModalReq.location_address,
              contact_phone: fulfillModalReq.contact_phone,
              product_id: fulfillModalReq.product_id,
              product_name: fulfillModalReq.product_name,
              category: fulfillModalReq.category,
              demanded_cases: fulfillModalReq.quantity,
              assigned_cases: fulfillModalReq.quantity,
              unit_price: fulfillPrice,
              requisition_id: fulfillModalReq.id,
              requisition_code: fulfillModalReq.requisition_code,
              sales_officer_id: fulfillModalReq.sales_officer_id,
              stop_status: 'ASSIGNED',
            },
          ],
        };`,
    `      // Outlet requisition: Dispatched via Delivery Team (supports single or multi-product bulk outlet request as ONE dispatch)
      const outletBatchItems =
        fulfillModalReq.batch_items && fulfillModalReq.batch_items.length > 0
          ? fulfillModalReq.batch_items
          : [fulfillModalReq];

      for (const it of outletBatchItems) {
        const itemHasEnoughStock = (it.supplier_available_stock >= it.quantity) || ((it.so_purchased_stock ?? 0) >= it.quantity);
        if (!itemHasEnoughStock) {
          setActionErrorMsg(\`Cannot dispatch \${it.product_name}: Insufficient stock. Depot available: \${it.supplier_available_stock} cases, SO buffer: \${it.so_purchased_stock ?? 0} cases, but outlet requested \${it.quantity} cases.\`);
          return;
        }
      }
      if (!selectedDeliveryTeamId) {
        setActionErrorMsg("Please select an assigned delivery team / fleet vehicle for this outlet dispatch.");
        return;
      }

      setFulfillSubmitting(true);
      setActionErrorMsg(null);
      setActionSuccessMsg(null);

      try {
        const assignedTeam = deliveryTeams.find((t) => t.id === Number(selectedDeliveryTeamId));
        const subRouteToUse = dispatchSubRoute.trim() || fulfillModalReq.sub_route || fulfillModalReq.area || 'Main Territory Sub-Route';

        const dispatchPayload = {
          user_id: userId,
          delivery_team_id: Number(selectedDeliveryTeamId),
          sub_route: subRouteToUse,
          notes: fulfillNotes || \`Dispatched to \${fulfillModalReq.outlet_name} from SO \${fulfillModalReq.sales_officer_name || ''} buffer\`,
          items: outletBatchItems.map((it) => ({
            outlet_id: it.outlet_id,
            outlet_name: it.franchise_name ? \`\${it.franchise_name} — \${it.branch_name || it.outlet_name}\` : it.outlet_name,
            branch_name: it.branch_name,
            location_address: it.location_address,
            contact_phone: it.contact_phone,
            product_id: it.product_id,
            product_name: it.product_name,
            category: it.category,
            demanded_cases: it.quantity,
            assigned_cases: it.quantity,
            unit_price: outletBatchItems.length > 1 ? Number(it.unit_price || fulfillPrice) : fulfillPrice,
            requisition_id: it.id,
            requisition_code: it.requisition_code,
            sales_officer_id: it.sales_officer_id,
            stop_status: 'ASSIGNED',
          })),
        };`,
  ],
  [
    `  // Group multi-product SO bulk requests (SO-REQ-xxxxxx-1, -2, ...) into a single supplier request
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
  }, [filteredRequisitions]);`,
    `  // Group multi-product SO & Outlet bulk requests (SO-REQ-xxxxxx-*, OUT-REQ-xxxxxx-*) into a single supplier request
  const groupedRequisitions = useMemo(() => {
    const groups = new Map<string, OutletRequisitionItem[]>();
    const order: string[] = [];
    for (const r of filteredRequisitions) {
      let groupKey = \`row_\${r.id}\`;
      if (r.requisition_code) {
        const m = r.requisition_code.match(/^((?:SO-REQ|OUT-REQ)-\\d+)(?:-\\d+)?$/i);
        if (m) {
          groupKey = \`\${r.is_so_purchase ? 'so' : 'out'}_bulk_\${m[1]}_\${r.status}\`;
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
      const baseCodeMatch = first.requisition_code?.match(/^((?:SO-REQ|OUT-REQ)-\\d+)(?:-\\d+)?$/i);
      const baseCode = baseCodeMatch ? baseCodeMatch[1] : first.requisition_code;
      const totalQty = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
      const totalAmt = items.reduce((s, it) => s + Number(it.total_amount || Number(it.unit_price || 0) * (it.quantity || 0)), 0);
      const minStock = Math.min(...items.map((it) => it.supplier_available_stock ?? 0));
      const minSoBuffer = Math.min(...items.map((it) => it.so_purchased_stock ?? 0));
      return {
        ...first,
        requisition_code: baseCode,
        quantity: totalQty,
        total_amount: totalAmt,
        supplier_available_stock: minStock,
        so_purchased_stock: minSoBuffer,
        can_dispatch: first.is_so_purchase
          ? items.every((it) => it.supplier_available_stock >= it.quantity)
          : items.every((it) => (it.supplier_available_stock >= it.quantity) || ((it.so_purchased_stock ?? 0) >= it.quantity)),
        batch_items: items,
      };
    });
  }, [filteredRequisitions]);`,
  ],
  [
    `                  {/* Dispatch Notes */}
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-zinc-300 block mb-1">`,
    `                  {fulfillModalReq.batch_items && fulfillModalReq.batch_items.length > 1 && (
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="text-xs font-black uppercase tracking-wider text-slate-700">
                        Combined Bulk Products ({fulfillModalReq.batch_items.length})
                      </div>
                      <div className="divide-y divide-slate-200/80 max-h-36 overflow-y-auto">
                        {fulfillModalReq.batch_items.map((it) => (
                          <div key={it.id} className="py-1.5 flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800">{it.product_name}</span>
                            <span className="font-mono font-bold text-emerald-700">{it.quantity} cases</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Dispatch Notes */}
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-zinc-300 block mb-1">`,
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
console.log('Successfully patched SupplierOutletRequisitions.tsx for outlet bulk dispatch');
