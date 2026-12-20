import React, { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  Users,
  Search,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Filter,
  TrendingDown,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SpentDetailItem {
  type?: string;
  reference_code?: string;
  details?: string;
  quantity?: number;
  unit_rate?: number;
  amount?: number;
  tx_date?: string;
  status?: string;
}

interface SoBudgetRow {
  sales_officer_id: number;
  so_name: string;
  so_code: string;
  assigned_area: string;
  allocated_budget: number;
  deducted_amount: number;
  remaining_budget: number;
  updated_at?: string;
  spent_details?: SpentDetailItem[];
}

export const SupplierSoBudgetsSection: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [businessName, setBusinessName] = useState<string>('Supplier Depot');
  const [soBudgets, setSoBudgets] = useState<SoBudgetRow[]>([]);
  const [walletTotal, setWalletTotal] = useState<number>(0);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSoId, setSelectedSoId] = useState<string>('ALL');
  const [selectedArea, setSelectedArea] = useState<string>('ALL');
  const [budgetFilter, setBudgetFilter] = useState<'ALL' | 'HAS_REMAINING' | 'EXHAUSTED' | 'HAS_SPENT' | 'ZERO_ALLOCATED'>('ALL');
  const [minBudgetTier, setMinBudgetTier] = useState<string>('ALL');
  const [expandedSoIds, setExpandedSoIds] = useState<Record<number, boolean>>({});

  const fetchSoBudgets = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError(null);
    try {
      const uid = user?.user_id || 4;
      const token = localStorage.getItem('fizzdrop_token');
      const res = await fetch(`http://localhost:8080/api/v1/supplier/wallet?userId=${uid}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Failed to fetch SO budgets (${res.status})`);
      const data = await res.json();
      setBusinessName(data.business_name || 'Supplier Depot');
      setWalletTotal(Number(data.wallet_balance || 0));
      const rows: SoBudgetRow[] = Array.isArray(data.so_budgets)
        ? data.so_budgets.map((r: any) => ({
            sales_officer_id: Number(r.sales_officer_id || 0),
            so_name: String(r.so_name || `Sales Officer #${r.sales_officer_id}`),
            so_code: String(r.so_code || `SO-${r.sales_officer_id}`),
            assigned_area: String(r.assigned_area || '—'),
            allocated_budget: Number(r.allocated_budget || 0),
            deducted_amount: Number(r.deducted_amount || 0),
            remaining_budget: Number(r.remaining_budget || 0),
            updated_at: r.updated_at || undefined,
            spent_details: Array.isArray(r.spent_details) ? r.spent_details : [],
          }))
        : [];
      setSoBudgets(rows);
    } catch (err: any) {
      if (!silent) setError(err.message || 'Unable to load SO budgets.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSoBudgets(false);
    const interval = setInterval(() => fetchSoBudgets(true), 10000);
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel('fizzdrop_realtime_events');
      ch.onmessage = (e) => {
        const t = e?.data?.type;
        if (
          t === 'SUPPLIER_WALLET_UPDATED' ||
          t === 'WALLET_UPDATED' ||
          t === 'FLEET_DELIVERY_DISPATCHED' ||
          t === 'REQUISITION_ACTION' ||
          t === 'STOCK_REQUISITION_SUBMITTED' ||
          t === 'OUTLET_DELIVERY_CONFIRMED'
        ) {
          fetchSoBudgets(true);
        }
      };
    } catch {}
    return () => {
      clearInterval(interval);
      ch?.close();
    };
  }, [user?.user_id]);

  const distinctAreas = useMemo(() => {
    const set = new Set<string>();
    soBudgets.forEach((r) => {
      if (r.assigned_area && r.assigned_area !== '—') set.add(r.assigned_area);
    });
    return Array.from(set).sort();
  }, [soBudgets]);

  const filteredRows = useMemo(() => {
    return soBudgets.filter((r) => {
      if (selectedSoId !== 'ALL' && String(r.sales_officer_id) !== selectedSoId) return false;
      if (selectedArea !== 'ALL' && r.assigned_area !== selectedArea) return false;
      if (budgetFilter === 'HAS_REMAINING' && r.remaining_budget <= 0) return false;
      if (budgetFilter === 'EXHAUSTED' && !(r.allocated_budget > 0 && r.remaining_budget <= 0)) return false;
      if (budgetFilter === 'HAS_SPENT' && r.deducted_amount <= 0) return false;
      if (budgetFilter === 'ZERO_ALLOCATED' && r.allocated_budget > 0) return false;
      if (minBudgetTier !== 'ALL') {
        const minVal = Number(minBudgetTier);
        if (!isNaN(minVal) && r.allocated_budget < minVal) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${r.sales_officer_id} ${r.so_code} ${r.so_name} ${r.assigned_area}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [soBudgets, selectedSoId, selectedArea, budgetFilter, minBudgetTier, searchQuery]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => {
        acc.allocated += r.allocated_budget;
        acc.spent += r.deducted_amount;
        acc.remaining += r.remaining_budget;
        return acc;
      },
      { allocated: 0, spent: 0, remaining: 0 }
    );
  }, [filteredRows]);

  const formatMoney = (n: number) =>
    `৳${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedSoId !== 'ALL' ||
    selectedArea !== 'ALL' ||
    budgetFilter !== 'ALL' ||
    minBudgetTier !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedSoId('ALL');
    setSelectedArea('ALL');
    setBudgetFilter('ALL');
    setMinBudgetTier('ALL');
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-mono font-bold uppercase">
              SO Budgets
            </span>
            <span className="text-xs font-mono text-slate-500">{businessName}</span>
          </div>
          <h2 className="text-lg font-black text-slate-900 mt-1">
            Sales Officer Budgets &amp; Wallet Breakdown
          </h2>
          <p className="text-xs text-slate-500">
            Combined remaining balance across all assigned Sales Officers equals your total Supplier Wallet.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-right">
            <span className="block text-[10px] font-mono uppercase text-emerald-700 font-bold">
              Combined Wallet Balance
            </span>
            <span className="font-mono font-black text-base text-[#1B4332]">
              {formatMoney(walletTotal)}
            </span>
          </div>
          {(loading || refreshing) && (
            <span className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 border border-slate-200">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Refreshing...</span>
            </span>
          )}
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-[10px] font-mono font-bold uppercase">
            <span>Assigned SOs</span>
            <Users className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 mt-1">{filteredRows.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Of {soBudgets.length} total SO(s)</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-[10px] font-mono font-bold uppercase">
            <span>Total Budget Assigned</span>
            <Wallet className="w-4 h-4 text-blue-700" />
          </div>
          <div className="text-xl font-black font-mono text-slate-900 mt-1">{formatMoney(totals.allocated)}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Allocated by SO(s)</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-[10px] font-mono font-bold uppercase">
            <span>Total Spent</span>
            <TrendingDown className="w-4 h-4 text-amber-700" />
          </div>
          <div className="text-xl font-black font-mono text-amber-700 mt-1">{formatMoney(totals.spent)}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Deducted from budgets</div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-700 text-[10px] font-mono font-bold uppercase">
            <span>Total Remaining</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-black font-mono text-[#1B4332] mt-1">{formatMoney(totals.remaining)}</div>
          <div className="text-[11px] text-emerald-700 mt-0.5">Available in Wallet</div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mr-1">
          <Filter className="w-3.5 h-3.5 text-[#1B4332]" />
          <span>Filters:</span>
        </div>

        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search SO name, code, area..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#1B4332]"
          />
        </div>

        <select
          value={selectedSoId}
          onChange={(e) => setSelectedSoId(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 cursor-pointer"
        >
          <option value="ALL">All Sales Officers ({soBudgets.length})</option>
          {soBudgets.map((r) => (
            <option key={r.sales_officer_id} value={String(r.sales_officer_id)}>
              {r.so_name} ({r.so_code})
            </option>
          ))}
        </select>

        <select
          value={selectedArea}
          onChange={(e) => setSelectedArea(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 cursor-pointer"
        >
          <option value="ALL">All Areas ({distinctAreas.length})</option>
          {distinctAreas.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>

        <select
          value={budgetFilter}
          onChange={(e) => setBudgetFilter(e.target.value as any)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 cursor-pointer"
        >
          <option value="ALL">All Budget Statuses</option>
          <option value="HAS_REMAINING">Has Remaining Balance</option>
          <option value="HAS_SPENT">Has Spending (&gt; ৳0)</option>
          <option value="EXHAUSTED">Exhausted (৳0 Remaining)</option>
          <option value="ZERO_ALLOCATED">No Budget Assigned</option>
        </select>

        <select
          value={minBudgetTier}
          onChange={(e) => setMinBudgetTier(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 cursor-pointer"
        >
          <option value="ALL">Any Budget Amount</option>
          <option value="1">Budget &gt; ৳0</option>
          <option value="50000">Budget ≥ ৳50,000</option>
          <option value="100000">Budget ≥ ৳100,000</option>
          <option value="250000">Budget ≥ ৳250,000</option>
          <option value="500000">Budget ≥ ৳500,000</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-bold text-rose-600 hover:underline px-2 py-1 cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* SO Budgets Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#1B4332] text-white">
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">SO ID &amp; Code</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sales Officer Name</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Assigned Area</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Budget Amount</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Amount Spent</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Remaining Budget</th>
                <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500 border border-slate-200">
                    Loading Sales Officer budgets...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500 border border-slate-200">
                    No Sales Officer budgets match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isExpanded = !!expandedSoIds[row.sales_officer_id];
                  const hasDetails = (row.spent_details?.length || 0) > 0;
                  const statusLabel =
                    row.allocated_budget <= 0
                      ? 'NO BUDGET'
                      : row.remaining_budget <= 0
                      ? 'EXHAUSTED'
                      : 'ACTIVE';
                  return (
                    <React.Fragment key={row.sales_officer_id}>
                      <tr className="hover:bg-emerald-50/40 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-[#1B4332] border border-slate-200 whitespace-nowrap">
                          #{row.sales_officer_id} • {row.so_code}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 border border-slate-200">
                          {row.so_name}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 border border-slate-200">
                          {row.assigned_area}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 border border-slate-200 whitespace-nowrap">
                          {formatMoney(row.allocated_budget)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold border border-slate-200 whitespace-nowrap">
                          {hasDetails ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSoIds((prev) => ({
                                  ...prev,
                                  [row.sales_officer_id]: !prev[row.sales_officer_id],
                                }))
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-mono font-bold text-xs cursor-pointer transition"
                              title="Click to view spending breakdown"
                            >
                              <span>{formatMoney(row.deducted_amount)}</span>
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>
                          ) : (
                            <span className="text-amber-700">{formatMoney(row.deducted_amount)}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-[#1B4332] border border-slate-200 whitespace-nowrap">
                          {formatMoney(row.remaining_budget)}
                        </td>
                        <td className="py-2.5 px-3 text-center border border-slate-200 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                              statusLabel === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : statusLabel === 'EXHAUSTED'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                      </tr>
                      {isExpanded && hasDetails && (
                        <tr className="bg-amber-50/30">
                          <td colSpan={7} className="p-3 border border-slate-200">
                            <div className="rounded-xl bg-white border border-amber-200 overflow-hidden">
                              <div className="px-3 py-1.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between text-[11px] font-bold text-amber-950">
                                <span>Spending Details — {row.so_name} ({row.so_code})</span>
                                <span className="font-mono">Total Spent: {formatMoney(row.deducted_amount)}</span>
                              </div>
                              <table className="w-full text-left text-[11px] border-collapse">
                                <thead className="bg-slate-50 text-[10px] uppercase text-slate-600 border-b border-slate-200">
                                  <tr>
                                    <th className="py-1.5 px-3">Type</th>
                                    <th className="py-1.5 px-3">Reference</th>
                                    <th className="py-1.5 px-3">Product / Outlet</th>
                                    <th className="py-1.5 px-3 text-right">Qty</th>
                                    <th className="py-1.5 px-3 text-right">Rate</th>
                                    <th className="py-1.5 px-3">Status</th>
                                    <th className="py-1.5 px-3 text-right">Amount</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {row.spent_details!.map((d, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50">
                                      <td className="py-1.5 px-3 font-semibold text-slate-700">
                                        {d.type === 'SUPERADMIN_PURCHASE' ? 'Superadmin Purchase' : 'Outlet Dispatch'}
                                      </td>
                                      <td className="py-1.5 px-3 font-mono font-bold text-[#1B4332]">
                                        {d.reference_code || '—'}
                                      </td>
                                      <td className="py-1.5 px-3 text-slate-800">{d.details || '—'}</td>
                                      <td className="py-1.5 px-3 text-right font-mono">{d.quantity ?? 0} cs</td>
                                      <td className="py-1.5 px-3 text-right font-mono">{formatMoney(Number(d.unit_rate || 0))}</td>
                                      <td className="py-1.5 px-3 font-mono text-[10px]">{d.status || '—'}</td>
                                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">
                                        {formatMoney(Number(d.amount || 0))}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-50 font-bold text-xs">
                  <td colSpan={3} className="py-2.5 px-3 border border-slate-200 text-slate-700">
                    Total ({filteredRows.length} SO{filteredRows.length === 1 ? '' : 's'})
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200 text-right font-mono text-slate-900">
                    {formatMoney(totals.allocated)}
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200 text-right font-mono text-amber-800">
                    {formatMoney(totals.spent)}
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200 text-right font-mono font-black text-[#1B4332]">
                    {formatMoney(totals.remaining)}
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
