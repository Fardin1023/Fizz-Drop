import React, { useState, useEffect, useMemo } from 'react';
import {
  RotateCcw,
  Search,
  DollarSign,
  Clock,
  CheckCircle2,
  XCircle,
  Calendar,
  Eye,
} from 'lucide-react';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';

interface OutletProductRefundItem {
  id: number;
  refund_code: string;
  outlet_id: number;
  outlet_name: string;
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
  supplier_remarks?: string;
  created_at: string;
  decided_at?: string;
}

export const OutletRefundsSection: React.FC<{ outletId: number }> = ({ outletId }) => {
  const [items, setItems] = useState<OutletProductRefundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [showTotalRefunded, setShowTotalRefunded] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/outlet/product-refunds?outletId=${outletId}`);
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Error loading outlet refunds:', e);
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
        if (t === 'OUTLET_PRODUCT_REFUND_CREATED' || t === 'OUTLET_PRODUCT_REFUND_DECIDED') {
          fetchData();
        }
      };
    } catch {}
    return () => {
      if (channel) channel.close();
    };
  }, [outletId]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (item.refund_code || '').toLowerCase().includes(q) ||
        (item.product_name || '').toLowerCase().includes(q) ||
        (item.reason || '').toLowerCase().includes(q);
      const st = (item.status || 'PENDING').toUpperCase();
      const matchesStatus = statusFilter === 'ALL' || st === statusFilter;
      const dateStr = item.created_at ? new Date(item.created_at).toISOString().slice(0, 10) : '';
      const matchesDate = !dateFilter || dateStr === dateFilter;
      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [items, searchQuery, statusFilter, dateFilter]);

  const stats = useMemo(() => {
    let approvedAmount = 0;
    let approvedUnits = 0;
    let approvedOz = 0;
    items.forEach((i) => {
      if ((i.status || '').toUpperCase() === 'APPROVED') {
        approvedAmount += Number(i.refund_amount || 0);
        approvedUnits += Number(i.refund_quantity || 0);
        approvedOz += Number(i.quantity_oz || 0);
      }
    });
    return { approvedAmount, approvedUnits, approvedOz };
  }, [items]);

  const getStatusBadge = (st: string) => {
    const u = st.toUpperCase();
    if (u === 'APPROVED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3" />
          Approved
        </span>
      );
    }
    if (u === 'REJECTED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3 h-3" />
          Rejected
        </span>
      );
    }
    if (u === 'PENDING_SUPPLIER') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
          <Clock className="w-3 h-3" />
          Forwarded to Supplier
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
        <Clock className="w-3 h-3" />
        {u === 'PENDING_PSR' ? 'Pending PSR Review' : 'Pending'}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Filters & Total Refunded View Button */}
      <div className="bg-white rounded-2xl border border-[#E2C799] p-3.5 shadow-2xs flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
        <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#6B5440] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search refund code, product, reason..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#E2C799] text-xs bg-[#FAF4EB]/60 text-[#2D2319] focus:outline-none focus:ring-2 focus:ring-[#DFBC87]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-[#E2C799] text-xs bg-[#FAF4EB]/60 font-medium text-[#2D2319]"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING_PSR">Pending PSR Review</option>
          <option value="PENDING_SUPPLIER">Forwarded to Supplier</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>

        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[#6B5440] shrink-0" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="flex-1 sm:flex-none px-2.5 py-1.5 rounded-xl border border-[#E2C799] text-xs bg-[#FAF4EB]/60 text-[#2D2319]"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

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
            <div className="absolute right-0 top-full mt-2 z-30 w-60 p-3 rounded-xl bg-[#2D2319] text-white shadow-xl border border-[#E2C799]/40 animate-in fade-in zoom-in-95 duration-150">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#FDECAD]">
                Total Refunded from Supplier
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
              <div className="text-[10px] font-mono text-[#F7E6C9] mt-1">
                {stats.approvedUnits} units • {stats.approvedOz.toFixed(1)} oz returned
              </div>
            </div>
          )}
        </div>

        <LoadingIndicator loading={loading} iconClassName="w-3.5 h-3.5" />
      </div>

      {/* Mobile Card View + Desktop Table */}
      <div className="bg-white rounded-2xl border border-[#E2C799] shadow-sm overflow-hidden">
        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-[#E2C799]/40">
          {loading && filteredItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#6B5440]">Loading refund requests...</div>
          ) : filteredItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#6B5440]">
              No product refund requests yet. Use the Refund button on any product in Live Shelf Inventory.
            </div>
          ) : (
            filteredItems.map((item) => (
              <div key={`m-out-${item.id}`} className="p-3.5 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-[#2D2319]">{item.refund_code}</div>
                    <div className="text-[11px] font-semibold text-[#78350F]">
                      {item.product_name} {item.size_volume ? `(${item.size_volume})` : ''}
                    </div>
                  </div>
                  {getStatusBadge(item.status || 'PENDING')}
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[#6B5440]">
                    {item.refund_quantity} units ({Number(item.quantity_oz || 0).toFixed(1)} oz) @ ৳
                    {Number(item.unit_rate || 0).toFixed(2)}
                  </span>
                  <span className="font-mono font-black text-emerald-700">
                    ৳{Number(item.refund_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="text-[11px] bg-[#FAF4EB] rounded-lg p-2 border border-[#E2C799]/50 text-[#433022] space-y-1">
                  <div>
                    <span className="font-semibold">Reason: </span>
                    {item.reason}
                  </div>
                  {item.supplier_remarks && (
                    <div>
                      <span className="font-semibold">Supplier Note: </span>
                      {item.supplier_remarks}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#2D2319] text-[#FDECAD]">
                <th className="py-2.5 px-3 font-bold border border-[#433022] whitespace-nowrap">Date &amp; Code</th>
                <th className="py-2.5 px-3 font-bold border border-[#433022]">Product</th>
                <th className="py-2.5 px-3 font-bold border border-[#433022] text-right whitespace-nowrap">Rate</th>
                <th className="py-2.5 px-3 font-bold border border-[#433022] text-center whitespace-nowrap">Qty &amp; Ounces</th>
                <th className="py-2.5 px-3 font-bold border border-[#433022] text-right whitespace-nowrap">Refund Amount</th>
                <th className="py-2.5 px-3 font-bold border border-[#433022]">Reason</th>
                <th className="py-2.5 px-3 font-bold border border-[#433022] text-center whitespace-nowrap">Status</th>
                <th className="py-2.5 px-3 font-bold border border-[#433022]">Supplier Remarks</th>
              </tr>
            </thead>
            <tbody>
              {loading && filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#6B5440]">
                    Loading refund requests...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#6B5440]">
                    No product refund requests yet. Use the Refund button on any product in Live Shelf Inventory.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const dateLabel = item.created_at ? new Date(item.created_at).toLocaleDateString('en-GB') : '—';
                  return (
                    <tr key={item.id} className="hover:bg-[#FAF4EB]/60 transition-colors">
                      <td className="py-2.5 px-3 border border-[#E2C799]/50 whitespace-nowrap">
                        <div className="font-mono font-bold text-[#2D2319]">{item.refund_code}</div>
                        <div className="text-[10px] font-mono text-[#6B5440]">{dateLabel}</div>
                      </td>
                      <td className="py-2.5 px-3 border border-[#E2C799]/50">
                        <div className="font-bold text-[#2D2319]">{item.product_name}</div>
                        <div className="text-[10px] text-[#6B5440]">{item.size_volume || 'Standard'}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#2D2319] border border-[#E2C799]/50 whitespace-nowrap">
                        ৳{Number(item.unit_rate || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono border border-[#E2C799]/50 whitespace-nowrap">
                        <div className="font-bold text-[#2D2319]">{item.refund_quantity} units</div>
                        <div className="text-[10px] text-[#78350F]">{Number(item.quantity_oz || 0).toFixed(1)} oz</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 border border-[#E2C799]/50 whitespace-nowrap">
                        ৳{Number(item.refund_amount || 0).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="py-2.5 px-3 text-[#433022] border border-[#E2C799]/50 max-w-xs">
                        <div className="truncate" title={item.reason}>
                          {item.reason}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center border border-[#E2C799]/50 whitespace-nowrap">
                        {getStatusBadge(item.status || 'PENDING')}
                      </td>
                      <td className="py-2.5 px-3 text-[#6B5440] border border-[#E2C799]/50 max-w-xs">
                        <div className="truncate" title={item.supplier_remarks || ''}>
                          {item.supplier_remarks || 'Awaiting supplier review'}
                        </div>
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
};

export default OutletRefundsSection;
