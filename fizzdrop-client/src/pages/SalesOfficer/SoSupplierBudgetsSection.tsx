import React, { useEffect, useState } from 'react';
import { Wallet, Save, RefreshCw, CheckCircle2, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';

interface SpentDetailItem {
  type: string;
  reference_code: string;
  details: string;
  quantity: number;
  unit_rate?: number;
  amount: number;
  tx_date: string;
  status: string;
}

interface SupplierBudgetRow {
  supplier_id: number;
  supplier_name: string;
  supplier_code: string;
  allocated_budget: number;
  deducted_amount: number;
  remaining_budget: number;
  supplier_wallet_balance?: number;
  updated_at?: string | null;
  spent_details?: SpentDetailItem[];
}

interface SoSupplierBudgetsSectionProps {
  officer: any;
}

export const SoSupplierBudgetsSection: React.FC<SoSupplierBudgetsSectionProps> = ({ officer }) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [savingId, setSavingId] = useState<number | 'ALL' | null>(null);
  const [soBudget, setSoBudget] = useState<number>(0);
  const [totalDistributed, setTotalDistributed] = useState<number>(0);
  const [totalDeducted, setTotalDeducted] = useState<number>(0);
  const [remainingUnallocated, setRemainingUnallocated] = useState<number>(0);
  const [rows, setRows] = useState<SupplierBudgetRow[]>([]);
  const [draftBudgets, setDraftBudgets] = useState<Record<number, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedSupplierIds, setExpandedSupplierIds] = useState<Record<number, boolean>>({});

  const fetchBudgets = async (silent = false) => {
    if (!officer?.id) return;
    if (!silent) {
      setLoading(true);
      setErrorMsg(null);
    }
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-officer/${officer.id}/supplier-budgets`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to load supplier budgets.');
      }
      setSoBudget(Number(data.so_budget ?? 0));
      setTotalDistributed(Number(data.total_distributed ?? 0));
      setTotalDeducted(Number(data.total_deducted ?? 0));
      setRemainingUnallocated(Number(data.remaining_unallocated ?? 0));
      const list: SupplierBudgetRow[] = Array.isArray(data.budgets) ? data.budgets : [];
      setRows(list);
      if (!silent) {
        const nextDrafts: Record<number, string> = {};
        list.forEach((r) => {
          nextDrafts[r.supplier_id] = String(Number(r.allocated_budget ?? 0));
        });
        setDraftBudgets(nextDrafts);
      }
    } catch (err: any) {
      if (!silent) {
        setErrorMsg(err.message || 'Unable to load supplier budgets.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchBudgets(false);
    const interval = setInterval(() => {
      fetchBudgets(true);
    }, 5000);
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel('fizzdrop_realtime_events');
      ch.onmessage = (e) => {
        const t = e.data?.type;
        if (
          t === 'FLEET_DELIVERY_DISPATCHED' ||
          t === 'SUPPLIER_DISPATCHED_TO_OUTLET' ||
          t === 'STOCK_DISPATCHED' ||
          t === 'STOCK_REQUISITION_SUBMITTED' ||
          t === 'REQUISITION_ACTION' ||
          t === 'SUPPLIER_WALLET_UPDATED' ||
          t === 'OUTLET_DELIVERY_CONFIRMED' ||
          t === 'WALLET_UPDATED'
        ) {
          fetchBudgets(true);
        }
      };
    } catch {}
    return () => {
      clearInterval(interval);
      if (ch) ch.close();
    };
  }, [officer?.id]);

  const applyBudgetResponse = (data: any) => {
    setSoBudget(Number(data.so_budget ?? 0));
    setTotalDistributed(Number(data.total_distributed ?? 0));
    setTotalDeducted(Number(data.total_deducted ?? 0));
    setRemainingUnallocated(Number(data.remaining_unallocated ?? 0));
    const list: SupplierBudgetRow[] = Array.isArray(data.budgets) ? data.budgets : [];
    setRows(list);
    const nextDrafts: Record<number, string> = {};
    list.forEach((r) => {
      nextDrafts[r.supplier_id] = String(Number(r.allocated_budget ?? 0));
    });
    setDraftBudgets(nextDrafts);
  };

  const handleSaveSingle = async (supplierId: number) => {
    if (!officer?.id) return;
    const val = parseFloat(draftBudgets[supplierId] ?? '0');
    if (isNaN(val) || val < 0) {
      setErrorMsg('Please enter a valid non-negative budget amount.');
      return;
    }
    setSavingId(supplierId);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-officer/${officer.id}/supplier-budgets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supplier_id: supplierId, allocated_budget: val }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to save supplier budget.');
      }
      applyBudgetResponse(data);
      setSuccessMsg('Supplier budget updated successfully.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Error saving supplier budget.');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveAll = async () => {
    if (!officer?.id || rows.length === 0) return;
    const budgetsPayload = rows.map((r) => ({
      supplier_id: r.supplier_id,
      allocated_budget: Math.max(0, parseFloat(draftBudgets[r.supplier_id] ?? '0') || 0),
    }));
    setSavingId('ALL');
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sales-officer/${officer.id}/supplier-budgets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ budgets: budgetsPayload }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to save supplier budgets.');
      }
      applyBudgetResponse(data);
      setSuccessMsg('All supplier budgets saved successfully.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Error saving supplier budgets.');
    } finally {
      setSavingId(null);
    }
  };

  const formatMoney = (n: number) =>
    Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header & Summary */}
      <div className="rounded-2xl bg-white border border-slate-300 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#1B4332] text-[10px] font-extrabold uppercase tracking-wider">
                <Wallet className="w-3 h-3" />
                SO Budget Distribution
              </span>
              {officer && (
                <span className="text-[11px] font-mono text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                  SO: {officer.officer_code || `#${officer.id}`} • {officer.name}
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              Supplier Budgets
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Distribute your allocated SO budget across your assigned suppliers. Dispatches sent to outlets automatically deduct from that supplier&apos;s budget.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fetchBudgets(false)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={savingId !== null || rows.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1B4332] hover:bg-emerald-900 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingId === 'ALL' ? 'Saving...' : 'Save All Budgets'}</span>
            </button>
          </div>
        </div>

        {/* Budget Summary Strip */}
        <div className="p-4 border-b border-slate-200 bg-white grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">SO Total Budget</p>
            <p className="text-lg font-black font-mono text-slate-900 mt-0.5">৳{formatMoney(soBudget)}</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1B4332]">Distributed to Suppliers</p>
            <p className="text-lg font-black font-mono text-[#1B4332] mt-0.5">৳{formatMoney(totalDistributed)}</p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">Deducted (Dispatched)</p>
            <p className="text-lg font-black font-mono text-amber-800 mt-0.5">৳{formatMoney(totalDeducted)}</p>
          </div>
          <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200">
            <p className="text-[10px] font-bold uppercase tracking-wider text-blue-800">Unallocated SO Budget</p>
            <p className="text-lg font-black font-mono text-blue-900 mt-0.5">৳{formatMoney(remainingUnallocated)}</p>
          </div>
        </div>

        {successMsg && (
          <div className="mx-4 mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mx-4 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Plain Bordered Table */}
        <div className="p-4">
          <div className="overflow-x-auto border border-slate-300">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr style={{ backgroundColor: '#1B4332', color: '#FFFFFF' }}>
                  <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] whitespace-nowrap">Supplier ID &amp; Code</th>
                  <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45]">Supplier Name</th>
                  <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Allocated Budget (৳)</th>
                  <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Deducted (Dispatched)</th>
                  <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Remaining Budget</th>
                  <th className="px-3.5 py-2.5 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500 border border-slate-300">
                      Loading supplier budgets...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500 border border-slate-300">
                      No suppliers allocated to this Sales Officer yet.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => {
                    const remaining = Number(r.remaining_budget ?? r.allocated_budget - r.deducted_amount);
                    const hasDeducted = Number(r.deducted_amount || 0) > 0;
                    const isExpanded = !!expandedSupplierIds[r.supplier_id];
                    const details = Array.isArray(r.spent_details) ? r.spent_details : [];
                    return (
                      <React.Fragment key={r.supplier_id}>
                      <tr className="hover:bg-emerald-50/40 transition-colors">
                        <td className="px-3.5 py-2.5 border border-slate-300 font-mono font-bold text-[#1B4332] whitespace-nowrap">
                          #{r.supplier_id} • {r.supplier_code}
                        </td>
                        <td className="px-3.5 py-2.5 border border-slate-300 font-semibold text-slate-900">
                          {r.supplier_name}
                        </td>
                        <td className="px-3.5 py-2.5 border border-slate-300 text-right">
                          <div className="inline-flex items-center gap-1">
                            <span className="font-mono text-slate-500">৳</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={draftBudgets[r.supplier_id] ?? '0'}
                              onChange={(e) =>
                                setDraftBudgets((prev) => ({
                                  ...prev,
                                  [r.supplier_id]: e.target.value,
                                }))
                              }
                              className="w-32 px-2.5 py-1.5 text-right font-mono font-bold text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-[#1B4332]"
                            />
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 border border-slate-300 text-right font-mono font-semibold text-amber-800 whitespace-nowrap">
                          {hasDeducted ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSupplierIds((prev) => ({
                                  ...prev,
                                  [r.supplier_id]: !prev[r.supplier_id],
                                }))
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 transition cursor-pointer"
                              title="Click to view deducted amount details"
                            >
                              <span>৳{formatMoney(r.deducted_amount)}</span>
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>
                          ) : (
                            <span>৳{formatMoney(r.deducted_amount)}</span>
                          )}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 border border-slate-300 text-right font-mono font-bold whitespace-nowrap ${
                            remaining < 0 ? 'text-rose-700' : 'text-[#1B4332]'
                          }`}
                        >
                          <div>৳{formatMoney(remaining)}</div>
                          {r.supplier_wallet_balance !== undefined && (
                            <div className="text-[10px] font-normal text-slate-500">
                              Wallet: ৳{formatMoney(r.supplier_wallet_balance)}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 border border-slate-300 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleSaveSingle(r.supplier_id)}
                            disabled={savingId !== null}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1B4332] hover:bg-emerald-900 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>{savingId === r.supplier_id ? 'Saving...' : 'Save'}</span>
                          </button>
                        </td>
                      </tr>
                      {hasDeducted && isExpanded && (
                        <tr className="bg-amber-50/30">
                          <td colSpan={6} className="p-3 border border-slate-300">
                            <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
                              <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between text-[11px] font-bold text-amber-900">
                                <span>Deducted Amount Details — {r.supplier_name}</span>
                                <span className="font-mono">Total Deducted: ৳{formatMoney(r.deducted_amount)}</span>
                              </div>
                              {details.length === 0 ? (
                                <div className="p-3 text-center text-[11px] text-slate-500">
                                  No itemized ledger details found for this deduction.
                                </div>
                              ) : (
                                <table className="w-full text-left text-[11px] border-collapse">
                                  <thead className="bg-slate-50 text-[10px] uppercase text-slate-600 border-b border-slate-200">
                                    <tr>
                                      <th className="py-1.5 px-2.5">Type</th>
                                      <th className="py-1.5 px-2.5">Reference</th>
                                      <th className="py-1.5 px-2.5">Product / Outlet Details</th>
                                      <th className="py-1.5 px-2.5 text-right">Qty</th>
                                      <th className="py-1.5 px-2.5 text-right">Rate</th>
                                      <th className="py-1.5 px-2.5">Date</th>
                                      <th className="py-1.5 px-2.5 text-center">Status</th>
                                      <th className="py-1.5 px-2.5 text-right">Amount</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {details.map((d, idx) => (
                                      <tr key={`${r.supplier_id}-det-${idx}`} className="hover:bg-slate-50">
                                        <td className="py-1.5 px-2.5 font-mono font-bold whitespace-nowrap">
                                          <span className={`px-1.5 py-0.5 rounded text-[9px] border ${
                                            d.type === 'SUPERADMIN_PURCHASE'
                                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          }`}>
                                            {d.type === 'SUPERADMIN_PURCHASE' ? 'Superadmin Purchase' : 'Outlet Dispatch'}
                                          </span>
                                        </td>
                                        <td className="py-1.5 px-2.5 font-mono font-semibold text-slate-800 whitespace-nowrap">
                                          {d.reference_code || '—'}
                                        </td>
                                        <td className="py-1.5 px-2.5 text-slate-700">{d.details}</td>
                                        <td className="py-1.5 px-2.5 text-right font-mono whitespace-nowrap">
                                          {Number(d.quantity || 0)} cs
                                        </td>
                                        <td className="py-1.5 px-2.5 text-right font-mono text-slate-600 whitespace-nowrap">
                                          ৳{formatMoney(d.unit_rate ?? (d.quantity ? Number(d.amount || 0) / Number(d.quantity) : 0))}
                                        </td>
                                        <td className="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">
                                          {d.tx_date ? new Date(d.tx_date).toLocaleDateString('en-GB') : '—'}
                                        </td>
                                        <td className="py-1.5 px-2.5 text-center font-mono text-[10px] whitespace-nowrap">
                                          {d.status}
                                        </td>
                                        <td className="py-1.5 px-2.5 text-right font-mono font-bold text-amber-800 whitespace-nowrap">
                                          ৳{formatMoney(d.amount)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
