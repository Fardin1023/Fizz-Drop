import fs from 'fs';

function patchFile(fp, replacements) {
  const raw = fs.readFileSync(fp, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const norm = raw.replace(/\r\n/g, '\n');

  const missing = replacements
    .map(([t], i) => (norm.includes(t) ? -1 : i))
    .filter((i) => i !== -1);

  if (missing.length > 0) {
    console.error(`Missing targets in ${fp}:`, missing);
    process.exit(1);
  }

  let updated = norm;
  for (const [t, r] of replacements) {
    updated = updated.replace(t, r);
  }

  fs.writeFileSync(fp, updated.replace(/\n/g, eol), 'utf8');
  console.log(`Successfully patched ${fp}`);
}

// 1. Patch PsrDashboard.tsx
patchFile('d:/Projects/Fizz-Drop/fizzdrop-client/src/pages/PSR/PsrDashboard.tsx', [
  [
    `import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AdminLogin from '../Admin/AdminLogin';
import { getNotificationDestination } from '../../utils/notificationRouter';`,
    `import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AdminLogin from '../Admin/AdminLogin';
import { getNotificationDestination } from '../../utils/notificationRouter';
import { groupBulkOrders } from '../../utils/groupBulkOrders';`,
  ],
  [
    `  const [data, setData] = useState<PsrData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);`,
    `  const [data, setData] = useState<PsrData | null>(null);
  const groupedOrders = useMemo(() => groupBulkOrders(data?.orders || []), [data?.orders]);
  const [loading, setLoading] = useState<boolean>(true);`,
  ],
  [
    `  // PSR submits / requests an order to the Sales Officer
  const handleSubmitOrderToSo = async (order: any) => {
    if (!order || !order.id) return;
    setSubmittingToSoId(order.id);
    try {
      const res = await fetch(\`http://localhost:8080/api/v1/psr/orders/\${order.id}/submit-to-so\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to submit order to Sales Officer');

      // Realtime broadcast to Sales Officer portal
      try {
        const bc = new BroadcastChannel('fizzdrop_realtime_events');
        bc.postMessage({
          type: 'NEW_PSR_ORDER',
          recipientRole: 'SALES_OFFICER',
          recipientUserId: data?.sales_officer?.user_id || (data?.sales_officer?.id ? 100 + data.sales_officer.id : undefined),
          referenceId: data?.sales_officer?.id || order.sales_officer_id,
          title: \`Stock Permission Requested by PSR \${data?.psr?.name || 'Field Agent'}\`,
          message: \`PSR \${data?.psr?.name || 'Field Agent'} requested SO permission & stock approval for \${order.quantity} cases of \${order.product_name} for \${order.outlet_name}.\`,
          referenceCode: order.order_code,
          order_code: order.order_code,
          psr_id: order.psr_id,
          outlet_name: order.outlet_name,
          quantity: order.quantity,
          product_name: order.product_name,
        });
        bc.close();
      } catch (ignored) {}`,
    `  // PSR submits / requests an order (single or bulk batch) to the Sales Officer
  const handleSubmitOrderToSo = async (order: any) => {
    if (!order || !order.id) return;
    setSubmittingToSoId(order.id);
    try {
      const itemsToSubmit =
        Array.isArray(order.batch_items) && order.batch_items.length > 0
          ? order.batch_items
          : [order];

      let lastData: any = null;
      for (const item of itemsToSubmit) {
        const res = await fetch(\`http://localhost:8080/api/v1/psr/orders/\${item.id}/submit-to-so\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        const resData = await res.json();
        if (!res.ok) throw new Error(resData.error || resData.message || 'Failed to submit order to Sales Officer');
        lastData = resData;
      }

      // Realtime broadcast to Sales Officer portal (single event for the whole request)
      try {
        const bc = new BroadcastChannel('fizzdrop_realtime_events');
        bc.postMessage({
          type: 'NEW_PSR_ORDER',
          recipientRole: 'SALES_OFFICER',
          recipientUserId: lastData?.sales_officer?.user_id || (lastData?.sales_officer?.id ? 100 + lastData.sales_officer.id : undefined),
          referenceId: lastData?.sales_officer?.id || order.sales_officer_id,
          title: \`Stock Permission Requested by PSR \${lastData?.psr?.name || 'Field Agent'}\`,
          message: \`PSR \${lastData?.psr?.name || 'Field Agent'} requested SO permission & stock approval for \${order.quantity} cases of \${order.product_name} for \${order.outlet_name}.\`,
          referenceCode: order.order_code,
          order_code: order.order_code,
          psr_id: order.psr_id,
          outlet_name: order.outlet_name,
          quantity: order.quantity,
          product_name: order.product_name,
        });
        bc.close();
      } catch (ignored) {}`,
  ],
  [
    `              <h3 className="text-2xl font-bold text-[#0F172A] mt-1">
                {data?.orders?.length || 0}
              </h3>`,
    `              <h3 className="text-2xl font-bold text-[#0F172A] mt-1">
                {groupedOrders.length}
              </h3>`,
  ],
  [
    `              <ClipboardList className="h-4 w-4" />
              Field Orders ({data?.orders?.length || 0})`,
    `              <ClipboardList className="h-4 w-4" />
              Field Orders ({groupedOrders.length})`,
  ],
  [
    `              <span className="text-xs font-bold bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] px-3 py-1 rounded-full">
                {data?.orders?.length || 0} Total Orders
              </span>
            </div>

            {(!data?.orders || data.orders.length === 0) ? (`,
    `              <span className="text-xs font-bold bg-[#d6ecff] text-[#0F172A] border border-[#c4dde9] px-3 py-1 rounded-full">
                {groupedOrders.length} Total Orders
              </span>
            </div>

            {groupedOrders.length === 0 ? (`,
  ],
  [
    `                  <tbody className="divide-y divide-[#c4dde9]/60">
                    {data.orders.map((ord: any, idx: number) => {
                      const ordId = ord.id ?? ord.ID ?? ord.order_code ?? ord.ORDER_CODE ?? idx;
                      const isSubmitted = ord.status === 'SUBMITTED_TO_SO' || ord.status === 'SUBMITTED_TO_PSR';
                      const isApproved = ord.status === 'APPROVED_BY_SO' || ord.status === 'REQUISITIONED_FROM_SUPPLIER';
                      const isDispatched = ord.status === 'DISPATCHED' || ord.status === 'DELIVERED';
                      return (
                        <tr key={ordId} className="hover:bg-[#d6ecff]/30 transition">
                          <td className="p-3 font-mono font-bold text-[#0F172A]">
                            {ord.order_code}
                          </td>
                          <td className="p-3 font-semibold text-[#0F172A]">
                            {ord.outlet_name}
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-[#0F172A]">{ord.product_name}</span>
                              {Boolean(ord.is_trade_package || (ord.product_name && ord.product_name.includes('Package'))) && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-black bg-gradient-to-r from-amber-100 to-amber-200 text-amber-900 border border-amber-300 shadow-2xs">
                                  🎁 Unified Scheme Package
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-[#475569] font-mono flex items-center gap-1 mt-0.5" title={\`Fulfillment Supplier: \${ord.supplier_name || data?.psr?.supplier_name || 'Regional Logistics Hub'}\`}>
                              <Truck className="w-2.5 h-2.5 text-[#334155]" />
                              <span className="truncate max-w-[150px]">{ord.supplier_name || data?.psr?.supplier_name || 'Regional Logistics Hub'}</span>
                            </div>
                          </td>
                          <td className="p-3 text-right font-bold text-[#0F172A]">{ord.quantity}</td>
                          <td className="p-3 text-right text-[#475569] font-medium">৳{Number(ord.unit_price).toFixed(2)}</td>`,
    `                  <tbody className="divide-y divide-[#c4dde9]/60">
                    {groupedOrders.map((ord: any, idx: number) => {
                      const ordId = ord.id ?? ord.ID ?? ord.order_code ?? ord.ORDER_CODE ?? idx;
                      const isSubmitted = ord.status === 'SUBMITTED_TO_SO' || ord.status === 'SUBMITTED_TO_PSR';
                      const isApproved = ord.status === 'APPROVED_BY_SO' || ord.status === 'REQUISITIONED_FROM_SUPPLIER';
                      const isDispatched = ord.status === 'DISPATCHED' || ord.status === 'DELIVERED';
                      return (
                        <tr key={ordId} className="hover:bg-[#d6ecff]/30 transition">
                          <td className="p-3 font-mono font-bold text-[#0F172A]">
                            <div>{ord.order_code}</div>
                            {ord.batch_items && ord.batch_items.length > 1 && (
                              <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-sans font-bold">
                                Bulk ({ord.batch_items.length} items)
                              </span>
                            )}
                          </td>
                          <td className="p-3 font-semibold text-[#0F172A]">
                            {ord.outlet_name}
                          </td>
                          <td className="p-3">
                            {ord.batch_items && ord.batch_items.length > 1 ? (
                              <div className="space-y-1">
                                {ord.batch_items.map((it: any) => (
                                  <div key={it.id} className="flex items-center justify-between gap-2 text-xs bg-white/80 px-2 py-1 rounded border border-[#c4dde9]/70">
                                    <span className="font-semibold text-[#0F172A]">{it.product_name}</span>
                                    <span className="font-mono font-bold text-[#0284c7] shrink-0">
                                      {it.quantity} cs · ৳{Number(it.total_amount ?? Number(it.unit_price || 0) * Number(it.quantity || 0)).toLocaleString()}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-[#0F172A]">{ord.product_name}</span>
                                {Boolean(ord.is_trade_package || (ord.product_name && ord.product_name.includes('Package'))) && (
                                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-black bg-gradient-to-r from-amber-100 to-amber-200 text-amber-900 border border-amber-300 shadow-2xs">
                                    🎁 Unified Scheme Package
                                  </span>
                                )}
                              </div>
                            )}
                            <div className="text-[10px] text-[#475569] font-mono flex items-center gap-1 mt-0.5" title={\`Fulfillment Supplier: \${ord.supplier_name || data?.psr?.supplier_name || 'Regional Logistics Hub'}\`}>
                              <Truck className="w-2.5 h-2.5 text-[#334155]" />
                              <span className="truncate max-w-[150px]">{ord.supplier_name || data?.psr?.supplier_name || 'Regional Logistics Hub'}</span>
                            </div>
                          </td>
                          <td className="p-3 text-right font-bold text-[#0F172A]">{ord.quantity}</td>
                          <td className="p-3 text-right text-[#475569] font-medium">
                            {ord.unit_price != null ? \`৳\${Number(ord.unit_price).toFixed(2)}\` : '—'}
                          </td>`,
  ],
]);

// 2. Patch SalesOfficerDashboard.tsx
patchFile('d:/Projects/Fizz-Drop/fizzdrop-client/src/pages/SalesOfficer/SalesOfficerDashboard.tsx', [
  [
    `import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getNotificationDestination } from '../../utils/notificationRouter';`,
    `import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getNotificationDestination } from '../../utils/notificationRouter';
import { groupBulkOrders } from '../../utils/groupBulkOrders';`,
  ],
  [
    `  // Pre-Sales Officers (PSR) & Sub-Routes Data
  const [psrs, setPsrs] = useState<any[]>([]);
  const [psrOrders, setPsrOrders] = useState<any[]>([]);`,
    `  // Pre-Sales Officers (PSR) & Sub-Routes Data
  const [psrs, setPsrs] = useState<any[]>([]);
  const [psrOrders, setPsrOrders] = useState<any[]>([]);
  const groupedPsrOrders = useMemo(() => groupBulkOrders(psrOrders), [psrOrders]);`,
  ],
  [
    `  const handleTellSupplier = async (ord: any) => {
    if (!ord || !ord.id) return;
    setLoadingActionId(ord.id);
    setActionErrorMsg(null);
    setActionSuccessMsg(null);
    try {
      // Find the PSR who collected/received this order (one PSR has only 1 supplier, so request stock from that PSR's supplier only)
      const psrObj = psrs.find((p: any) => p.id === ord.psr_id || p.name === ord.psr_name || p.psr_code === ord.psr_code);
      const targetSupplierId = psrObj?.supplier_id || ord.supplier_id || officer?.supplier_id || 1;

      const res = await fetch(\`http://localhost:8080/api/v1/psr/orders/\${ord.id}/so-request-supplier\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sales_officer_id: officer?.id,
          supplier_id: targetSupplierId,
          order_code: ord.requisition_code || ord.order_code,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to notify supplier');

      const targetSupplierName = data.supplier_name || psrObj?.supplier_name || 'Regional Supplier';`,
    `  const handleTellSupplier = async (ord: any) => {
    if (!ord || !ord.id) return;
    setLoadingActionId(ord.id);
    setActionErrorMsg(null);
    setActionSuccessMsg(null);
    try {
      // Find the PSR who collected/received this order (one PSR has only 1 supplier, so request stock from that PSR's supplier only)
      const psrObj = psrs.find((p: any) => p.id === ord.psr_id || p.name === ord.psr_name || p.psr_code === ord.psr_code);
      const targetSupplierId = psrObj?.supplier_id || ord.supplier_id || officer?.supplier_id || 1;

      const itemsToForward =
        Array.isArray(ord.batch_items) && ord.batch_items.length > 0
          ? ord.batch_items
          : [ord];

      let lastData: any = null;
      for (const item of itemsToForward) {
        const res = await fetch(\`http://localhost:8080/api/v1/psr/orders/\${item.id}/so-request-supplier\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sales_officer_id: officer?.id,
            supplier_id: targetSupplierId,
            order_code: item.requisition_code || item.order_code,
          }),
        });
        const resData = await res.json();
        if (!res.ok) throw new Error(resData.error || resData.message || 'Failed to notify supplier');
        lastData = resData;
      }

      const data = lastData || {};
      const targetSupplierName = data.supplier_name || psrObj?.supplier_name || 'Regional Supplier';`,
  ],
  [
    `  // Filtered orders for clean and organized order tracking
  const filteredTrackedOrders = useMemo(() => {
    return psrOrders.filter((ord) => {`,
    `  // Filtered orders for clean and organized order tracking
  const filteredTrackedOrders = useMemo(() => {
    return groupedPsrOrders.filter((ord) => {`,
  ],
  [
    `      return true;
    });
  }, [psrOrders, orderSupplierFilter, selectedSupplierId, orderTrackingFilter, orderSearchQuery]);`,
    `      return true;
    });
  }, [groupedPsrOrders, psrs, orderSupplierFilter, selectedSupplierId, orderTrackingFilter, orderSearchQuery]);`,
  ],
  [
    `          pendingRequestsCount={psrOrders.filter((ord) => ord.status === 'SUBMITTED_TO_SO' || ord.status === 'PENDING' || ord.status === 'PENDING_SO_APPROVAL').length}
          ordersCount={psrOrders.length}`,
    `          pendingRequestsCount={groupedPsrOrders.filter((ord) => ord.status === 'SUBMITTED_TO_SO' || ord.status === 'PENDING' || ord.status === 'PENDING_SO_APPROVAL').length}
          ordersCount={groupedPsrOrders.length}`,
  ],
  [
    `        {/* TAB: PSR REQUESTS TO TELL SUPPLIER */}
        {activeTab === 'requests' && (() => {
          const isOrderPendingSo = (ord: any) =>
            ord.status === 'SUBMITTED_TO_SO' || ord.status === 'PENDING' || ord.status === 'PENDING_SO_APPROVAL';
          const pendingRequests = psrOrders.filter(isOrderPendingSo);
          const displayedRequests = requestsFilter === 'pending' ? pendingRequests : psrOrders;`,
    `        {/* TAB: PSR REQUESTS TO TELL SUPPLIER */}
        {activeTab === 'requests' && (() => {
          const isOrderPendingSo = (ord: any) =>
            ord.status === 'SUBMITTED_TO_SO' || ord.status === 'PENDING' || ord.status === 'PENDING_SO_APPROVAL';
          const pendingRequests = groupedPsrOrders.filter(isOrderPendingSo);
          const displayedRequests = requestsFilter === 'pending' ? pendingRequests : groupedPsrOrders;`,
  ],
  [
    `                      All Requests ({psrOrders.length})`,
    `                      All Requests ({groupedPsrOrders.length})`,
  ],
  [
    `                              <td className="px-2.5 py-2.5 whitespace-nowrap">
                                <div className="font-mono font-bold text-slate-900">{ord.order_code || \`ORD-\${ord.id}\`}</div>
                                <div className="text-[10px] text-slate-400">{ord.created_at ? new Date(ord.created_at).toLocaleDateString() : 'Today'}</div>
                              </td>`,
    `                              <td className="px-2.5 py-2.5 whitespace-nowrap">
                                <div className="font-mono font-bold text-slate-900">{ord.order_code || \`ORD-\${ord.id}\`}</div>
                                {ord.batch_items && ord.batch_items.length > 1 && (
                                  <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold">
                                    Bulk ({ord.batch_items.length} items)
                                  </span>
                                )}
                                <div className="text-[10px] text-slate-400">{ord.created_at ? new Date(ord.created_at).toLocaleDateString() : 'Today'}</div>
                              </td>`,
  ],
  [
    `                              <td className="px-2.5 py-2.5">
                                <div className="font-semibold text-slate-800 truncate max-w-[110px]" title={ord.product_name}>{ord.product_name}</div>
                                <div className="text-[10px] text-slate-400 font-mono">{ord.sku || ord.urgency}</div>
                              </td>`,
    `                              <td className="px-2.5 py-2.5">
                                {ord.batch_items && ord.batch_items.length > 1 ? (
                                  <div className="space-y-0.5 max-w-[220px]">
                                    {ord.batch_items.map((it: any) => (
                                      <div key={it.id} className="text-[10px] font-semibold text-slate-800 flex items-center justify-between gap-2">
                                        <span className="truncate">{it.product_name}</span>
                                        <span className="font-mono text-indigo-700 shrink-0">{it.quantity} cs</span>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <>
                                    <div className="font-semibold text-slate-800 truncate max-w-[110px]" title={ord.product_name}>{ord.product_name}</div>
                                    <div className="text-[10px] text-slate-400 font-mono">{ord.sku || ord.urgency}</div>
                                  </>
                                )}
                              </td>`,
  ],
  [
    `                  <span className="text-2xl font-black text-slate-900 font-mono">{psrOrders.length}</span>
                  <span className="text-xs text-slate-500 font-medium">orders</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Across assigned sub-routes</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] uppercase font-bold tracking-wider text-orange-600">Awaiting SO Approval</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-black text-orange-600 font-mono">
                    {psrOrders.filter((o) => o.status === 'SUBMITTED_TO_SO' || o.status === 'PENDING').length}
                  </span>
                  <span className="text-xs text-orange-500 font-medium">pending</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Booked by field PSRs</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] uppercase font-bold tracking-wider text-amber-600">Sent to Supplier</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-black text-amber-600 font-mono">
                    {psrOrders.filter((o) => o.status === 'REQUESTED_FROM_SUPPLIER' || o.status === 'APPROVED_BY_SO').length}
                  </span>
                  <span className="text-xs text-amber-500 font-medium">in queue</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Awaiting supplier fleet dispatch</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] uppercase font-bold tracking-wider text-emerald-600">Dispatched & Delivered</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-black text-emerald-600 font-mono">
                    {psrOrders.filter((o) => o.status === 'DISPATCHED' || o.status === 'DELIVERED').length}
                  </span>`,
    `                  <span className="text-2xl font-black text-slate-900 font-mono">{groupedPsrOrders.length}</span>
                  <span className="text-xs text-slate-500 font-medium">orders</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Across assigned sub-routes</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] uppercase font-bold tracking-wider text-orange-600">Awaiting SO Approval</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-black text-orange-600 font-mono">
                    {groupedPsrOrders.filter((o) => o.status === 'SUBMITTED_TO_SO' || o.status === 'PENDING').length}
                  </span>
                  <span className="text-xs text-orange-500 font-medium">pending</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Booked by field PSRs</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] uppercase font-bold tracking-wider text-amber-600">Sent to Supplier</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-black text-amber-600 font-mono">
                    {groupedPsrOrders.filter((o) => o.status === 'REQUESTED_FROM_SUPPLIER' || o.status === 'APPROVED_BY_SO').length}
                  </span>
                  <span className="text-xs text-amber-500 font-medium">in queue</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Awaiting supplier fleet dispatch</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] uppercase font-bold tracking-wider text-emerald-600">Dispatched & Delivered</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-black text-emerald-600 font-mono">
                    {groupedPsrOrders.filter((o) => o.status === 'DISPATCHED' || o.status === 'DELIVERED').length}
                  </span>`,
  ],
  [
    `                          <span className="font-mono text-xs font-black text-indigo-700 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200">
                            {ord.order_code}
                          </span>`,
    `                          <span className="font-mono text-xs font-black text-indigo-700 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200">
                            {ord.order_code}
                          </span>
                          {ord.batch_items && ord.batch_items.length > 1 && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                              Bulk ({ord.batch_items.length} products)
                            </span>
                          )}`,
  ],
  [
    `                            <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-600 block flex items-center gap-1">
                              <Package className="w-3.5 h-3.5 text-indigo-600" />
                              Beverage Order Details
                            </span>
                            <h5 className="font-bold text-slate-900 text-sm mt-0.5">{ord.product_name}</h5>`,
    `                            <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-600 block flex items-center gap-1">
                              <Package className="w-3.5 h-3.5 text-indigo-600" />
                              Beverage Order Details
                            </span>
                            {ord.batch_items && ord.batch_items.length > 1 ? (
                              <div className="mt-1 space-y-1 max-h-28 overflow-y-auto pr-1">
                                {ord.batch_items.map((it: any) => (
                                  <div key={it.id} className="flex items-center justify-between text-[11px] bg-white/80 px-2 py-1 rounded border border-indigo-100">
                                    <span className="font-bold text-slate-800 truncate">{it.product_name}</span>
                                    <span className="font-mono font-bold text-indigo-700 shrink-0 ml-2">
                                      {it.quantity} cs · ৳{Number(it.total_amount ?? Number(it.unit_price || 0) * Number(it.quantity || 0)).toLocaleString()}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <h5 className="font-bold text-slate-900 text-sm mt-0.5">{ord.product_name}</h5>
                            )}`,
  ],
  [
    `                    <span className="text-2xl font-black font-mono text-slate-900">
                      {(psrOrders.length > 0 ? psrOrders : requisitions).length}
                    </span>
                    <span className="text-xs text-emerald-700 font-bold font-mono">
                      ৳{(psrOrders.length > 0 ? psrOrders : requisitions).reduce((sum, d) => sum + (Number(d.total_amount || d.total_price) || 0), 0).toLocaleString()}
                    </span>`,
    `                    <span className="text-2xl font-black font-mono text-slate-900">
                      {(groupedPsrOrders.length > 0 ? groupedPsrOrders : requisitions).length}
                    </span>
                    <span className="text-xs text-emerald-700 font-bold font-mono">
                      ৳{(groupedPsrOrders.length > 0 ? groupedPsrOrders : requisitions).reduce((sum, d) => sum + (Number(d.total_amount || d.total_price) || 0), 0).toLocaleString()}
                    </span>`,
  ],
  [
    `                // Field demand orders for this supplier's PSRs
                const activeOrdersList = psrOrders.length > 0 ? psrOrders : requisitions;`,
    `                // Field demand orders for this supplier's PSRs
                const activeOrdersList = groupedPsrOrders.length > 0 ? groupedPsrOrders : requisitions;`,
  ],
  [
    `                                      <td className="p-3">
                                        <div className="font-semibold text-slate-800">{ord.product_name}</div>
                                        <div className="text-[10px] text-slate-400 font-mono">{ord.sku || ord.urgency}</div>
                                      </td>`,
    `                                      <td className="p-3">
                                        {ord.batch_items && ord.batch_items.length > 1 ? (
                                          <div className="space-y-0.5 max-w-[220px]">
                                            {ord.batch_items.map((it: any) => (
                                              <div key={it.id} className="text-[11px] font-semibold text-slate-800 flex items-center justify-between gap-2">
                                                <span className="truncate">{it.product_name}</span>
                                                <span className="font-mono text-indigo-700 shrink-0">{it.quantity} cs</span>
                                              </div>
                                            ))}
                                          </div>
                                        ) : (
                                          <>
                                            <div className="font-semibold text-slate-800">{ord.product_name}</div>
                                            <div className="text-[10px] text-slate-400 font-mono">{ord.sku || ord.urgency}</div>
                                          </>
                                        )}
                                      </td>`,
  ],
]);
