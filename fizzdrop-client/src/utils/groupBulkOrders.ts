/**
 * Groups multi-product bulk orders sharing a base code (e.g. OUT-REQ-123456-1, OUT-REQ-123456-2)
 * into a single consolidated order record with a `batch_items` array.
 */
export function groupBulkOrders<T extends Record<string, any>>(orders: T[]): (T & { batch_items?: T[] })[] {
  if (!Array.isArray(orders) || orders.length === 0) return [];

  const groups = new Map<string, T[]>();
  const orderedKeys: string[] = [];

  for (const ord of orders) {
    const code = String(ord?.order_code || ord?.requisition_code || '');
    const match = code.match(/^((?:OUT-REQ|PSR-ORD|SO-REQ)-\d+)-\d+$/);
    const key = match ? `BATCH:${match[1]}` : `SINGLE:${ord?.id ?? code ?? orderedKeys.length}`;

    if (!groups.has(key)) {
      groups.set(key, []);
      orderedKeys.push(key);
    }
    groups.get(key)!.push(ord);
  }

  return orderedKeys.map((key) => {
    const items = groups.get(key)!;
    if (items.length === 1 && !key.startsWith('BATCH:')) {
      return items[0];
    }

    const first = items[0];
    const baseCode = key.startsWith('BATCH:')
      ? key.slice(6)
      : String(first?.order_code || first?.requisition_code || '');

    const totalQty = items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
    const totalAmt = items.reduce(
      (sum, it) => sum + (Number(it.total_amount ?? it.total_price) || 0),
      0
    );

    const statusPriority = [
      'SUBMITTED_TO_PSR',
      'PENDING_PSR',
      'SUBMITTED_TO_SO',
      'PENDING',
      'PENDING_SO_APPROVAL',
      'APPROVED_BY_SO',
      'REQUESTED_FROM_SUPPLIER',
      'DISPATCHED',
      'DELIVERED',
    ];
    let resolvedStatus = first.status;
    for (const st of statusPriority) {
      if (items.some((it) => it.status === st)) {
        resolvedStatus = st;
        break;
      }
    }

    return {
      ...first,
      order_code: baseCode,
      requisition_code: first.requisition_code ? baseCode : first.requisition_code,
      quantity: totalQty,
      total_amount: totalAmt,
      total_price: first.total_price !== undefined ? totalAmt : first.total_price,
      unit_price: items.length > 1 ? null : first.unit_price,
      status: resolvedStatus,
      product_name:
        items.length > 1
          ? `${items.length} Products (${items.map((it) => `${it.product_name} ×${it.quantity}`).join(', ')})`
          : first.product_name,
      batch_items: items,
    };
  });
}
