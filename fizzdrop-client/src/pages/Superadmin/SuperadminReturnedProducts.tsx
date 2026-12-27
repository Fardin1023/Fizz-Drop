import React, { useState, useEffect, useMemo } from 'react';
import {
  RotateCcw,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  X,
  DollarSign,
  Package,
  PackageCheck,
  Eye,
} from 'lucide-react';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';

interface ProductRefundItem {
  id: number;
  refund_code: string;
  supplier_id: number;
  supplier_user_id?: number;
  supplier_name: string;
  district_id?: number;
  product_id: number;
  product_name: string;
  product_category?: string;
  size_volume?: string;
  current_stock_at_request: number;
  refund_quantity: number;
  quantity_oz: number;
  unit_rate: number;
  refund_amount: number;
  reason: string;
  status: string;
  superadmin_remarks?: string;
  created_at: string;
  decided_at?: string;
}

export const SuperadminReturnedProducts: React.FC = () => {
  const [items, setItems] = useState<ProductRefundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');

  // Decision Modal State
  const [decisionItem, setDecisionItem] = useState<ProductRefundItem | null>(null);
  const [decisionType, setDecisionType] = useState<'APPROVE' | 'REJECT'>('APPROVE');
  const [remarksInput, setRemarksInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [viewReasonItem, setViewReasonItem] = useState<ProductRefundItem | null>(null);
  const [showTotalRefunded, setShowTotalRefunded] = useState(false);
  const [showReturnedLedgerModal, setShowReturnedLedgerModal] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:8080/api/v1/admin/product-refunds');
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Error loading returned products:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('fizzdrop_realtime_events');
      channel.onmessage = (event) => {
        const t = event.data?.type;
        if (t === 'SUPPLIER_PRODUCT_REFUND_CREATED' || t === 'SUPPLIER_PRODUCT_REFUND_DECIDED') {
          fetchData();
        }
      };
    } catch {}
    return () => {
      if (channel) channel.close();
    };
  }, []);

  const supplierOptions = useMemo(() => {
    const names = Array.from(new Set(items.map((i) => i.supplier_name).filter(Boolean)));
    return names.sort();
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (item.refund_code || '').toLowerCase().includes(q) ||
        (item.supplier_name || '').toLowerCase().includes(q) ||
        (item.product_name || '').toLowerCase().includes(q) ||
        (item.reason || '').toLowerCase().includes(q);
      const st = (item.status || 'PENDING').toUpperCase();
      const matchesStatus = statusFilter === 'ALL' || st === statusFilter;
      const matchesSup = supplierFilter === 'ALL' || item.supplier_name === supplierFilter;
      return matchesSearch && matchesStatus && matchesSup;
    });
  }, [items, searchQuery, statusFilter, supplierFilter]);

  const stats = useMemo(() => {
    let pendingCount = 0;
    let pendingAmount = 0;
    let approvedCases = 0;
    let approvedOz = 0;
    let approvedAmount = 0;

    items.forEach((i) => {
      const st = (i.status || 'PENDING').toUpperCase();
      if (st === 'PENDING') {
        pendingCount += 1;
        pendingAmount += Number(i.refund_amount || 0);
      } else if (st === 'APPROVED') {
        approvedCases += Number(i.refund_quantity || 0);
        approvedOz += Number(i.quantity_oz || 0);
        approvedAmount += Number(i.refund_amount || 0);
      }
    });

    return { pendingCount, pendingAmount, approvedCases, approvedOz, approvedAmount };
  }, [items]);

  const openDecisionModal = (item: ProductRefundItem, type: 'APPROVE' | 'REJECT') => {
    setDecisionItem(item);
    setDecisionType(type);
    setRemarksInput('');
  };

  const handleConfirmDecision = async () => {
    if (!decisionItem) return;
    setSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch(
        `http://localhost:8080/api/v1/admin/product-refunds/${decisionItem.id}/decision`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision: decisionType,
            remarks: remarksInput.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to process refund decision.');
      }
      setFeedbackMsg({ type: 'ok', text: data.message || 'Refund decision saved.' });
      setDecisionItem(null);
      try {
        const ch = new BroadcastChannel('fizzdrop_realtime_events');
        ch.postMessage({ type: 'SUPPLIER_PRODUCT_REFUND_DECIDED' });
        ch.postMessage({ type: 'SUPPLIER_WALLET_UPDATED' });
        ch.close();
      } catch {}
      fetchData();
    } catch (err: any) {
      setFeedbackMsg({ type: 'err', text: err.message || 'Error processing refund decision.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">

      {feedbackMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-between ${
            feedbackMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedbackMsg.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters & Total Refunded View Button */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search supplier, product, refund code, reason..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <select
          value={supplierFilter}
          onChange={(e) => setSupplierFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50/50 font-medium text-slate-700"
        >
          <option value="ALL">All Suppliers</option>
          {supplierOptions.map((sup) => (
            <option key={sup} value={sup}>
              {sup}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50/50 font-medium text-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending Review</option>
          <option value="APPROVED">Approved (Returned)</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <div
          className="relative"
          onMouseEnter={() => setShowTotalRefunded(true)}
          onMouseLeave={() => setShowTotalRefunded(false)}
        >
          <button
            type="button"
            onClick={() => setShowTotalRefunded((prev) => !prev)}
            className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5 text-emerald-700" />
            <span>Total Refunded</span>
          </button>
          {showTotalRefunded && (
            <div className="absolute right-0 top-full mt-2 z-30 w-60 p-3 rounded-xl bg-slate-900 text-white shadow-xl border border-slate-700 animate-in fade-in zoom-in-95 duration-150">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                Total Refunded Amount
              </div>
              <div className="text-lg font-black font-mono text-white mt-0.5 flex items-center gap-1">
                <DollarSign className="w-4 h-4 text-emerald-400" />
                <span>
                  ৳{stats.approvedAmount.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="text-[10px] font-mono text-slate-300 mt-1">
                {stats.approvedCases} bottles • {stats.approvedOz.toFixed(1)} oz returned
              </div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowReturnedLedgerModal(true)}
          className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shadow-xs"
        >
          <PackageCheck className="w-3.5 h-3.5 text-emerald-300" />
          <span>Returned Stocks Ledger</span>
        </button>
        <LoadingIndicator loading={loading} iconClassName="w-4 h-4" />
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="py-2.5 px-3 font-bold border border-slate-700 whitespace-nowrap">Date &amp; Code</th>
                <th className="py-2.5 px-3 font-bold border border-slate-700">Supplier</th>
                <th className="py-2.5 px-3 font-bold border border-slate-700">Product</th>
                <th className="py-2.5 px-3 font-bold border border-slate-700 text-right whitespace-nowrap">Rate</th>
                <th className="py-2.5 px-3 font-bold border border-slate-700 text-center whitespace-nowrap">Qty &amp; Ounces</th>
                <th className="py-2.5 px-3 font-bold border border-slate-700 text-right whitespace-nowrap">Refund Amount</th>
                <th className="py-2.5 px-3 font-bold border border-slate-700 text-center">Reason</th>
                <th className="py-2.5 px-3 font-bold border border-slate-700 text-center whitespace-nowrap">Status</th>
                <th className="py-2.5 px-3 font-bold border border-slate-700 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Loading returned products...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    No returned product records or refund requests found.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const st = (item.status || 'PENDING').toUpperCase();
                  const dateLabel = item.created_at ? new Date(item.created_at).toLocaleDateString('en-GB') : '—';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 border border-slate-200 whitespace-nowrap align-top">
                        <div className="font-mono font-bold text-slate-800">{item.refund_code}</div>
                        <div className="text-[10px] font-mono text-slate-400">{dateLabel}</div>
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 align-top">
                        <div className="font-bold text-slate-900">{item.supplier_name}</div>
                        <div className="text-[10px] font-mono text-slate-400">Supplier #{item.supplier_id}</div>
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 align-top">
                        <div className="font-bold text-indigo-900">{item.product_name}</div>
                        <div className="text-[10px] text-slate-500">
                          {item.product_category ? `${item.product_category} • ` : ''}
                          {item.size_volume || 'Standard'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800 border border-slate-200 whitespace-nowrap align-top">
                        ৳{Number(item.unit_rate || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono border border-slate-200 whitespace-nowrap align-top">
                        <div className="font-bold text-slate-900">{item.refund_quantity} bottles</div>
                        <div className="text-[10px] font-semibold text-indigo-700">
                          {Number(item.quantity_oz || 0).toFixed(1)} oz
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700 border border-slate-200 whitespace-nowrap align-top">
                        ৳{Number(item.refund_amount || 0).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 align-top text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setViewReasonItem(item)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                          title="View refund reason"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-center border border-slate-200 whitespace-nowrap align-top">
                        {st === 'APPROVED' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            Approved
                          </span>
                        ) : st === 'REJECTED' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle className="w-3 h-3" />
                            Rejected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3" />
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right border border-slate-200 whitespace-nowrap align-top">
                        {st === 'PENDING' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openDecisionModal(item, 'APPROVE')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                            >
                              Refund
                            </button>
                            <button
                              type="button"
                              onClick={() => openDecisionModal(item, 'REJECT')}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-mono">Processed</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Animated Pop Modal: Returned Stocks Ledger (Approved Refunds) */}
      {showReturnedLedgerModal && (() => {
        const q = searchQuery.trim().toLowerCase();
        const approvedReturnedItems = items.filter((item) => {
          if ((item.status || '').toUpperCase() !== 'APPROVED') return false;
          if (supplierFilter !== 'ALL' && item.supplier_name !== supplierFilter) return false;
          if (!q) return true;
          return (
            (item.refund_code || '').toLowerCase().includes(q) ||
            (item.supplier_name || '').toLowerCase().includes(q) ||
            (item.product_name || '').toLowerCase().includes(q) ||
            (item.product_category || '').toLowerCase().includes(q)
          );
        });
        const totalReturnedBottles = approvedReturnedItems.reduce(
          (sum, it) => sum + Number(it.refund_quantity || 0),
          0
        );

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowReturnedLedgerModal(false)}
          >
            <div
              className="bg-white rounded-2xl max-w-5xl w-full border border-emerald-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black">
                    Returned Stocks Ledger (Refunded to Suppliers)
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Structured record of all supplier product refunds approved by Superadmin.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 font-mono font-bold text-xs">
                    {approvedReturnedItems.length} record{approvedReturnedItems.length === 1 ? '' : 's'} • {totalReturnedBottles.toLocaleString()} bottles returned
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowReturnedLedgerModal(false)}
                    className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                    title="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="max-h-[65vh] overflow-y-auto overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-emerald-900 text-white shadow-2xs">
                    <tr>
                      <th className="py-2.5 px-3 font-bold border border-emerald-800 whitespace-nowrap">Returned Date &amp; Code</th>
                      <th className="py-2.5 px-3 font-bold border border-emerald-800">Supplier Name</th>
                      <th className="py-2.5 px-3 font-bold border border-emerald-800">Product Details</th>
                      <th className="py-2.5 px-3 font-bold border border-emerald-800 text-center whitespace-nowrap">Returned Count</th>
                      <th className="py-2.5 px-3 font-bold border border-emerald-800 text-right whitespace-nowrap">Refunded Amount</th>
                      <th className="py-2.5 px-3 font-bold border border-emerald-800">Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {approvedReturnedItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
                          No approved returned products from suppliers yet.
                        </td>
                      </tr>
                    ) : (
                      approvedReturnedItems.map((item) => {
                        const retDate = item.decided_at || item.updated_at || item.created_at;
                        const dateLabel = retDate ? new Date(retDate).toLocaleDateString('en-GB') : '—';
                        return (
                          <tr key={`approved-${item.id}`} className="hover:bg-emerald-50/40 transition-colors">
                            <td className="py-2.5 px-3 border border-slate-200 whitespace-nowrap align-top">
                              <div className="font-mono font-bold text-emerald-900">{item.refund_code}</div>
                              <div className="text-[10px] font-mono text-slate-500">{dateLabel}</div>
                            </td>
                            <td className="py-2.5 px-3 border border-slate-200 align-top">
                              <div className="font-bold text-slate-900">{item.supplier_name}</div>
                              <div className="text-[10px] font-mono text-slate-400">Supplier #{item.supplier_id}</div>
                            </td>
                            <td className="py-2.5 px-3 border border-slate-200 align-top">
                              <div className="font-bold text-indigo-900">{item.product_name}</div>
                              <div className="text-[10px] text-slate-500">
                                {item.product_category ? `${item.product_category} • ` : ''}
                                {item.size_volume || 'Standard'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono border border-slate-200 whitespace-nowrap align-top">
                              <div className="font-black text-emerald-800">{Number(item.refund_quantity || 0).toLocaleString()} bottles</div>
                              <div className="text-[10px] text-slate-500">{Number(item.quantity_oz || 0).toFixed(1)} oz</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700 border border-slate-200 whitespace-nowrap align-top">
                              ৳{Number(item.refund_amount || 0).toLocaleString('en-US', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 border border-slate-200 align-top">
                              {item.superadmin_remarks || 'Approved & returned to Superadmin stock'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* View Reason Small Animated Modal */}
      {viewReasonItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewReasonItem(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono text-indigo-300 uppercase">
                  {viewReasonItem.refund_code} • {viewReasonItem.supplier_name}
                </div>
                <h3 className="text-sm font-bold">{viewReasonItem.product_name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewReasonItem(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-mono text-slate-700">
                  {viewReasonItem.refund_quantity} bottles ({Number(viewReasonItem.quantity_oz || 0).toFixed(1)} oz)
                </span>
                <span className="font-mono font-bold text-emerald-700">
                  ৳{Number(viewReasonItem.refund_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                  Supplier&apos;s Refund Reason
                </div>
                <div className="p-3 rounded-xl bg-indigo-50/50 border border-indigo-100 text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {viewReasonItem.reason || 'No reason provided.'}
                </div>
              </div>

              {viewReasonItem.superadmin_remarks && (
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Superadmin Remarks
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 italic">
                    {viewReasonItem.superadmin_remarks}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setViewReasonItem(null)}
                className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Decision Confirmation Modal */}
      {decisionItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !submitting && setDecisionItem(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`px-5 py-3.5 text-white flex items-center justify-between ${
                decisionType === 'APPROVE' ? 'bg-emerald-700' : 'bg-rose-600'
              }`}
            >
              <h3 className="text-sm font-bold">
                {decisionType === 'APPROVE' ? 'Approve & Refund Product' : 'Reject Refund Request'}
              </h3>
              <button
                type="button"
                onClick={() => !submitting && setDecisionItem(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="font-bold text-slate-900">
                  {decisionItem.supplier_name} • {decisionItem.product_name}
                </div>
                <div className="font-mono text-slate-600">
                  {decisionItem.refund_quantity} bottles ({Number(decisionItem.quantity_oz || 0).toFixed(1)} oz) @ ৳
                  {Number(decisionItem.unit_rate || 0).toFixed(2)} ={' '}
                  <strong className="text-emerald-700">
                    ৳{Number(decisionItem.refund_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </strong>
                </div>
                <div className="text-slate-700 pt-1">
                  <span className="font-semibold text-slate-500">Supplier Reason: </span>
                  {decisionItem.reason}
                </div>
              </div>

              {decisionType === 'APPROVE' && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px]">
                  Approving will deduct <strong>{decisionItem.refund_quantity} bottles</strong> from{' '}
                  {decisionItem.supplier_name}&apos;s depot stock and add them back to Superadmin&apos;s stock.
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Superadmin Remarks (optional)
                </label>
                <textarea
                  rows={2}
                  value={remarksInput}
                  onChange={(e) => setRemarksInput(e.target.value)}
                  placeholder={
                    decisionType === 'APPROVE'
                      ? 'e.g. Approved and stock received back at central depot'
                      : 'e.g. Reason for rejecting this refund request'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setDecisionItem(null)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDecision}
                className={`px-4 py-1.5 rounded-xl text-white font-bold text-xs cursor-pointer disabled:opacity-50 ${
                  decisionType === 'APPROVE'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {submitting
                  ? 'Processing...'
                  : decisionType === 'APPROVE'
                  ? 'Confirm Refund'
                  : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperadminReturnedProducts;
