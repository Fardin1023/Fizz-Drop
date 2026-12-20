import React, { useState, useEffect, useMemo } from 'react';
import {
  RotateCcw,
  Search,
  DollarSign,
  Clock,
  CheckCircle2,
  XCircle,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import type { RequisitionRecord } from './SupplierRequisitionHistory';

interface ProductRefundRecord {
  id: number;
  refund_code: string;
  supplier_id: number;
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

interface ReturnRequestRecord {
  id: number;
  return_code: string;
  requisition_id: number;
  requisition_code: string;
  return_type: string;
  status: string;
  reason_category: string;
  reason_details: string;
  admin_remarks?: string;
  returned_quantity: number;
  refund_amount: number;
  created_at: string;
}

interface UnifiedRefundRow {
  rowKey: string;
  dateStr: string;
  timestamp: number;
  referenceCode: string;
  itemLabel: string;
  type: 'PRODUCT_REFUND' | 'REFUND_CASH' | 'EXCHANGE_PRODUCT' | 'SHORTFALL_REFUND';
  returnedQty: number;
  quantityOz: number;
  unitRate: number;
  reason: string;
  amount: number;
  status: string;
  remarks: string;
}

export const SupplierRefundsSection: React.FC = () => {
  const { user, token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [productRefunds, setProductRefunds] = useState<ProductRefundRecord[]>([]);
  const [returnsList, setReturnsList] = useState<ReturnRequestRecord[]>([]);
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');

  const fetchData = async () => {
    setLoading(true);
    const uid = user?.user_id || 4;
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
    try {
      const [prodRefRes, retRes, reqRes] = await Promise.all([
        fetch(`http://localhost:8080/api/v1/supplier/product-refunds?userId=${uid}`, { headers }),
        fetch(`http://localhost:8080/api/v1/supplier/returns?userId=${uid}`, { headers }),
        fetch(`http://localhost:8080/api/v1/supplier/requisitions?userId=${uid}`, { headers }),
      ]);
      if (prodRefRes.ok) {
        const prData = await prodRefRes.json();
        setProductRefunds(Array.isArray(prData) ? prData : []);
      }
      if (retRes.ok) {
        const retData = await retRes.json();
        setReturnsList(Array.isArray(retData) ? retData : []);
      }
      if (reqRes.ok) {
        const reqData = await reqRes.json();
        setRequisitions(Array.isArray(reqData) ? reqData : []);
      }
    } catch (e) {
      console.error('Error loading supplier refunds:', e);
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
        if (
          t === 'REQUISITION_ACTION' ||
          t === 'SUPPLIER_WALLET_UPDATED' ||
          t === 'RETURN_DECISION' ||
          t === 'SUPPLIER_PRODUCT_REFUND_CREATED' ||
          t === 'SUPPLIER_PRODUCT_REFUND_DECIDED'
        ) {
          fetchData();
        }
      };
    } catch {}
    return () => {
      if (channel) channel.close();
    };
  }, [user?.user_id]);

  const unifiedRows = useMemo<UnifiedRefundRow[]>(() => {
    const rows: UnifiedRefundRow[] = [];

    productRefunds.forEach((pr) => {
      const d = pr.created_at ? new Date(pr.created_at) : new Date();
      rows.push({
        rowKey: `prf-${pr.id}`,
        dateStr: isNaN(d.getTime()) ? '—' : d.toISOString().slice(0, 10),
        timestamp: isNaN(d.getTime()) ? 0 : d.getTime(),
        referenceCode: pr.refund_code || `PRF-${pr.id}`,
        itemLabel: `${pr.product_name}${pr.size_volume ? ` (${pr.size_volume})` : ''}`,
        type: 'PRODUCT_REFUND',
        returnedQty: Number(pr.refund_quantity || 0),
        quantityOz: Number(pr.quantity_oz || 0),
        unitRate: Number(pr.unit_rate || 0),
        reason: pr.reason || 'Product refund request',
        amount: Number(pr.refund_amount || 0),
        status: (pr.status || 'PENDING').toUpperCase(),
        remarks:
          pr.superadmin_remarks ||
          (pr.status === 'APPROVED'
            ? 'Approved & deducted from depot stock'
            : pr.status === 'REJECTED'
            ? 'Rejected by Superadmin'
            : 'Awaiting Superadmin decision'),
      });
    });

    returnsList.forEach((ret) => {
      const d = ret.created_at ? new Date(ret.created_at) : new Date();
      rows.push({
        rowKey: `ret-${ret.id}`,
        dateStr: isNaN(d.getTime()) ? '—' : d.toISOString().slice(0, 10),
        timestamp: isNaN(d.getTime()) ? 0 : d.getTime(),
        referenceCode: ret.return_code || `RET-${ret.id}`,
        itemLabel: ret.requisition_code || `REQ-${ret.requisition_id}`,
        type: ret.return_type === 'EXCHANGE_PRODUCT' ? 'EXCHANGE_PRODUCT' : 'REFUND_CASH',
        returnedQty: Number(ret.returned_quantity || 0),
        quantityOz: 0,
        unitRate: 0,
        reason: ret.reason_details || ret.reason_category || 'Stock return request',
        amount: Number(ret.refund_amount || 0),
        status: (ret.status || 'PENDING_REVIEW').toUpperCase(),
        remarks:
          ret.admin_remarks ||
          (ret.status === 'APPROVED'
            ? 'Approved & credited by Superadmin'
            : ret.status === 'REJECTED'
            ? 'Declined by Superadmin'
            : 'Awaiting Superadmin review'),
      });
    });

    requisitions.forEach((req) => {
      const refAmt = Number((req as any).refund_amount || 0);
      if (refAmt > 0) {
        const dtRaw = (req as any).updated_date || req.created_date || '';
        const d = dtRaw ? new Date(dtRaw) : new Date();
        rows.push({
          rowKey: `shortfall-${req.id}`,
          dateStr: isNaN(d.getTime()) ? '—' : d.toISOString().slice(0, 10),
          timestamp: isNaN(d.getTime()) ? 0 : d.getTime(),
          referenceCode: req.requisition_code || `REQ-${req.id}`,
          itemLabel: req.requisition_code || `REQ-${req.id}`,
          type: 'SHORTFALL_REFUND',
          returnedQty: 0,
          quantityOz: 0,
          unitRate: 0,
          reason:
            (req.status || '').toUpperCase() === 'REJECTED'
              ? 'Order rejected — full refund from Superadmin'
              : 'Partial dispatch shortfall — leftover refund from Superadmin',
          amount: refAmt,
          status: 'SETTLED',
          remarks: (req as any).admin_notes || 'Automatically settled to supplier',
        });
      }
    });

    return rows.sort((a, b) => b.timestamp - a.timestamp);
  }, [productRefunds, returnsList, requisitions]);

  const filteredRows = useMemo(() => {
    return unifiedRows.filter((r) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        r.referenceCode.toLowerCase().includes(q) ||
        r.itemLabel.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.remarks.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'PENDING'
          ? r.status === 'PENDING' || r.status === 'PENDING_REVIEW'
          : r.status === statusFilter);
      const matchesType = typeFilter === 'ALL' || r.type === typeFilter;
      const matchesDate = !dateFilter || r.dateStr === dateFilter;
      return matchesSearch && matchesStatus && matchesType && matchesDate;
    });
  }, [unifiedRows, searchQuery, statusFilter, typeFilter, dateFilter]);

  const stats = useMemo(() => {
    let totalSettled = 0;
    let pendingCount = 0;
    let pendingAmount = 0;
    let approvedCount = 0;
    unifiedRows.forEach((r) => {
      if (r.status === 'APPROVED' || r.status === 'SETTLED') {
        totalSettled += r.amount;
        approvedCount += 1;
      } else if (r.status === 'PENDING' || r.status === 'PENDING_REVIEW') {
        pendingCount += 1;
        pendingAmount += r.amount;
      }
    });
    return { totalSettled, pendingCount, pendingAmount, approvedCount };
  }, [unifiedRows]);

  const getStatusBadge = (st: string) => {
    if (st === 'APPROVED' || st === 'SETTLED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3" />
          {st === 'SETTLED' ? 'Settled' : 'Approved'}
        </span>
      );
    }
    if (st === 'REJECTED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3 h-3" />
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
        <Clock className="w-3 h-3" />
        Pending Review
      </span>
    );
  };

  const getTypeBadge = (t: UnifiedRefundRow['type']) => {
    if (t === 'PRODUCT_REFUND') {
      return (
        <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 text-[10px] font-bold">
          Product Refund
        </span>
      );
    }
    if (t === 'REFUND_CASH') {
      return (
        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
          Cash Refund
        </span>
      );
    }
    if (t === 'EXCHANGE_PRODUCT') {
      return (
        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-bold">
          Product Exchange
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">
        Shortfall / Order Refund
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-emerald-700" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900 font-oswald tracking-tight uppercase">
              Refunds from Superadmin
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Track product refund requests submitted from Sales Insights and settled Superadmin refunds.
          </p>
        </div>

        <LoadingIndicator loading={loading} iconClassName="w-3.5 h-3.5" />
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Total Refunds Received
          </div>
          <div className="text-xl font-black font-mono text-emerald-700 mt-1 flex items-center gap-1">
            <DollarSign className="w-4 h-4" />
            <span>৳{stats.totalSettled.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Approved &amp; settled refunds</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Pending Refund Requests
          </div>
          <div className="text-xl font-black font-mono text-amber-700 mt-1">
            {stats.pendingCount} <span className="text-xs font-semibold">requests</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            ৳{stats.pendingAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} awaiting review
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Approved / Settled Refunds
          </div>
          <div className="text-xl font-black font-mono text-slate-900 mt-1">
            {stats.approvedCount} <span className="text-xs font-semibold">records</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Processed by Superadmin</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
        <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search refund code, product, reason..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full sm:w-auto px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50/50 font-medium text-slate-700"
          >
            <option value="ALL">All Types</option>
            <option value="PRODUCT_REFUND">Product Refund</option>
            <option value="REFUND_CASH">Cash Refund</option>
            <option value="EXCHANGE_PRODUCT">Product Exchange</option>
            <option value="SHORTFALL_REFUND">Shortfall / Order Refund</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50/50 font-medium text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending Review</option>
            <option value="APPROVED">Approved</option>
            <option value="SETTLED">Settled</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="flex-1 sm:flex-none px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50/50 text-slate-700"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer shrink-0"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Refunds List (Mobile Cards + Desktop Table) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        {/* Mobile Card View */}
        <div className="md:hidden divide-y divide-slate-200">
          {loading && filteredRows.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Loading refund records...
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No refund requests or settled refunds found.
            </div>
          ) : (
            filteredRows.map((row) => (
              <div key={`m-${row.rowKey}`} className="p-3.5 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-slate-900 truncate">{row.referenceCode}</div>
                    <div className="text-[11px] font-semibold text-indigo-700 truncate">
                      {row.itemLabel} • {row.dateStr}
                    </div>
                  </div>
                  <div className="shrink-0">{getStatusBadge(row.status)}</div>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {getTypeBadge(row.type)}
                    {row.returnedQty > 0 && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-bold text-[10px]">
                        {row.returnedQty} cs{row.quantityOz > 0 ? ` (${row.quantityOz.toFixed(1)} oz)` : ''}
                      </span>
                    )}
                  </div>
                  <div className="font-mono font-black text-sm text-emerald-700">
                    ৳{row.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>

                <div className="text-[11px] text-slate-700 bg-slate-50 rounded-lg p-2 border border-slate-100 space-y-1">
                  <div>
                    <span className="font-semibold text-slate-500">Reason: </span>
                    {row.reason}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">Remarks: </span>
                    {row.remarks}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-emerald-950 text-white">
                <th className="py-2.5 px-3 font-bold border border-emerald-900 whitespace-nowrap">Date</th>
                <th className="py-2.5 px-3 font-bold border border-emerald-900 whitespace-nowrap">Reference</th>
                <th className="py-2.5 px-3 font-bold border border-emerald-900">Product / Order</th>
                <th className="py-2.5 px-3 font-bold border border-emerald-900 whitespace-nowrap">Type</th>
                <th className="py-2.5 px-3 font-bold border border-emerald-900 text-center whitespace-nowrap">Qty / Oz</th>
                <th className="py-2.5 px-3 font-bold border border-emerald-900 text-right whitespace-nowrap">Rate</th>
                <th className="py-2.5 px-3 font-bold border border-emerald-900">Reason</th>
                <th className="py-2.5 px-3 font-bold border border-emerald-900 text-right whitespace-nowrap">Refund Amount</th>
                <th className="py-2.5 px-3 font-bold border border-emerald-900 text-center whitespace-nowrap">Status</th>
                <th className="py-2.5 px-3 font-bold border border-emerald-900">Superadmin Remarks</th>
              </tr>
            </thead>
            <tbody>
              {loading && filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    Loading refund records...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    No refund requests or settled refunds found.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.rowKey} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-slate-600 border border-slate-200 whitespace-nowrap">
                      {row.dateStr}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-800 border border-slate-200 whitespace-nowrap">
                      {row.referenceCode}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-indigo-700 border border-slate-200 whitespace-nowrap">
                      {row.itemLabel}
                    </td>
                    <td className="py-2.5 px-3 border border-slate-200 whitespace-nowrap">
                      {getTypeBadge(row.type)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-700 border border-slate-200 whitespace-nowrap">
                      {row.returnedQty > 0 ? (
                        <div>
                          <span>{row.returnedQty} cs</span>
                          {row.quantityOz > 0 && (
                            <div className="text-[10px] text-slate-500 font-normal">
                              {row.quantityOz.toFixed(1)} oz
                            </div>
                          )}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 border border-slate-200 whitespace-nowrap">
                      {row.unitRate > 0 ? `৳${row.unitRate.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 border border-slate-200 max-w-xs">
                      <div className="truncate" title={row.reason}>
                        {row.reason}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 border border-slate-200 whitespace-nowrap">
                      ৳{row.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-center border border-slate-200 whitespace-nowrap">
                      {getStatusBadge(row.status)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 border border-slate-200 max-w-xs">
                      <div className="truncate" title={row.remarks}>
                        {row.remarks}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default SupplierRefundsSection;
