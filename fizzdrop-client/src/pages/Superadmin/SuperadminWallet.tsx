import React, { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  Calendar,
  Search,
  X,
  FileSpreadsheet,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Landmark,
  CreditCard,
  Smartphone,
  FileText,
  Clock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface WalletDepositRow {
  requisition_id: number;
  requisition_code: string;
  invoice_number?: string;
  supplier_id: number;
  supplier_name: string;
  payment_method: string;
  payment_status: string;
  payment_reference?: string;
  status: string;
  total_amount: number;
  fulfilled_amount?: number;
  refund_amount: number;
  due_amount: number;
  deposited_amount: number;
  deposit_date: string;
  total_cases: number;
  refund_quantity?: number;
  entry_type?: string;
  items_count: number;
}

interface SupplierOption {
  id: number;
  name: string;
}

const PAYMENT_METHOD_LABELS: Record<string, { label: string; badgeClass: string }> = {
  CORPORATE_BANK_TRANSFER: {
    label: 'Bank Wire / EFT',
    badgeClass: 'bg-[#EBF3ED] text-[#1E3A2F] border-[#B8CBBE]',
  },
  STRIPE_CARD: {
    label: 'Stripe Card',
    badgeClass: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  },
  BKASH_MERCHANT: {
    label: 'bKash B2B',
    badgeClass: 'bg-pink-50 text-pink-900 border-pink-200',
  },
  NET_30_CREDIT: {
    label: 'Net-30 Credit',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  COMPANY_CHEQUE: {
    label: 'Company Cheque',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
  },
  WALLET: {
    label: 'Commercial Wallet',
    badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  },
  SUPERADMIN_REFUND: {
    label: 'Product Refund',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

const formatPaymentMethodLabel = (pm: string): string => {
  const key = (pm || '').toUpperCase();
  if (PAYMENT_METHOD_LABELS[key]) return PAYMENT_METHOD_LABELS[key].label;
  return key ? key.replace(/_/g, ' ') : 'Bank Transfer';
};

const getPaymentMethodIcon = (pm: string) => {
  const key = (pm || '').toUpperCase();
  if (key.includes('STRIPE') || key.includes('CARD')) return CreditCard;
  if (key.includes('BKASH') || key.includes('NAGAD')) return Smartphone;
  if (key.includes('CHEQUE')) return FileText;
  if (key.includes('NET_30') || key.includes('CREDIT')) return Clock;
  return Landmark;
};

const formatMoney = (val: number | string | undefined | null): string => {
  const num = Number(val ?? 0);
  return isNaN(num) ? '0.00' : num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const SuperadminWallet: React.FC = () => {
  const { token } = useAuth();
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [grossDeposited, setGrossDeposited] = useState<number>(0);
  const [totalRefunded, setTotalRefunded] = useState<number>(0);
  const [totalPendingDue, setTotalPendingDue] = useState<number>(0);
  const [deposits, setDeposits] = useState<WalletDepositRow[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('ALL');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Calendar popover state
  const [openCalendar, setOpenCalendar] = useState<'start' | 'end' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  const fetchWalletData = async () => {
    setLoading(true);
    setError(null);
    try {
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch('http://localhost:8080/api/admin/wallet', { headers });
      if (!res.ok) {
        throw new Error(`Failed to fetch Superadmin wallet (HTTP ${res.status})`);
      }
      const data = await res.json();
      setWalletBalance(Number(data.wallet_balance || 0));
      setGrossDeposited(Number(data.gross_deposited || 0));
      setTotalRefunded(Number(data.total_refunded || 0));
      setTotalPendingDue(Number(data.total_pending_due || 0));

      const rawDeposits = Array.isArray(data.deposits) ? data.deposits : [];
      const normalized: WalletDepositRow[] = rawDeposits.map((d: any) => ({
        requisition_id: Number(d.requisition_id ?? d.REQUISITION_ID ?? 0),
        requisition_code: String(d.requisition_code ?? d.REQUISITION_CODE ?? ''),
        invoice_number: d.invoice_number ?? d.INVOICE_NUMBER ?? '',
        supplier_id: Number(d.supplier_id ?? d.SUPPLIER_ID ?? 0),
        supplier_name: String(d.supplier_name ?? d.SUPPLIER_NAME ?? 'Supplier'),
        payment_method: String(d.payment_method ?? d.PAYMENT_METHOD ?? 'CORPORATE_BANK_TRANSFER'),
        payment_status: String(d.payment_status ?? d.PAYMENT_STATUS ?? 'AUTHORIZED'),
        payment_reference: d.payment_reference ?? d.PAYMENT_REFERENCE ?? '',
        status: String(d.status ?? d.STATUS ?? 'PENDING'),
        total_amount: Number(d.total_amount ?? d.TOTAL_AMOUNT ?? 0),
        fulfilled_amount: d.fulfilled_amount != null ? Number(d.fulfilled_amount) : undefined,
        refund_amount: Number(d.refund_amount ?? d.REFUND_AMOUNT ?? 0),
        due_amount: Number(d.due_amount ?? d.DUE_AMOUNT ?? 0),
        deposited_amount: Number(d.deposited_amount ?? 0),
        deposit_date: String(d.deposit_date ?? d.DEPOSIT_DATE ?? ''),
        total_cases: Number(d.total_cases ?? d.TOTAL_CASES ?? 0),
        refund_quantity: Number(d.refund_quantity ?? d.REFUND_QUANTITY ?? 0),
        entry_type: String(d.entry_type ?? d.ENTRY_TYPE ?? ''),
        items_count: Number(d.items_count ?? d.ITEMS_COUNT ?? 0),
      }));
      setDeposits(normalized);

      const supList: SupplierOption[] = Array.isArray(data.suppliers)
        ? data.suppliers.map((s: any) => ({ id: Number(s.id), name: String(s.name) }))
        : [];
      setSuppliers(supList);

      const pmList: string[] = Array.isArray(data.payment_methods)
        ? data.payment_methods.map((pm: any) => String(pm))
        : [];
      setPaymentMethods(pmList);
    } catch (err: any) {
      console.error('Error loading Superadmin wallet:', err);
      setError(err.message || 'Unable to load Superadmin wallet deposits.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWalletData();

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('fizzdrop_realtime_events');
      bc.onmessage = (event) => {
        if (
          event.data?.type === 'NEW_REQUISITION' ||
          event.data?.type === 'REQUISITION_STATUS_UPDATED' ||
          event.data?.type === 'STRIPE_PAYMENT_COMPLETED' ||
          event.data?.type === 'SUPPLIER_PRODUCT_REFUND_DECIDED' ||
          event.data?.type === 'SUPPLIER_PRODUCT_REFUND_APPROVED' ||
          event.data?.type === 'SUPPLIER_WALLET_UPDATED'
        ) {
          fetchWalletData();
        }
      };
    } catch {}

    return () => {
      if (bc) bc.close();
    };
  }, []);

  const handleDatePreset = (preset: 'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH') => {
    setDatePreset(preset);
    setOpenCalendar(null);
    const now = new Date();
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    const formatDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (preset === 'ALL') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'TODAY') {
      const today = formatDate(now);
      setStartDate(today);
      setEndDate(today);
    } else if (preset === 'YESTERDAY') {
      const yest = new Date();
      yest.setDate(now.getDate() - 1);
      const yStr = formatDate(yest);
      setStartDate(yStr);
      setEndDate(yStr);
    } else if (preset === 'WEEK') {
      const pastWeek = new Date();
      pastWeek.setDate(now.getDate() - 7);
      setStartDate(formatDate(pastWeek));
      setEndDate(formatDate(now));
    } else if (preset === 'MONTH') {
      const pastMonth = new Date();
      pastMonth.setDate(now.getDate() - 30);
      setStartDate(formatDate(pastMonth));
      setEndDate(formatDate(now));
    }
  };

  const statusOptions = useMemo(() => {
    return Array.from(new Set(deposits.map((d) => d.status).filter(Boolean))).sort();
  }, [deposits]);

  const filteredDeposits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deposits.filter((d) => {
      if (selectedSupplierId !== 'ALL' && String(d.supplier_id) !== selectedSupplierId) return false;
      if (selectedPaymentMethod !== 'ALL' && d.payment_method !== selectedPaymentMethod) return false;
      if (selectedStatus !== 'ALL' && d.status !== selectedStatus) return false;

      if (startDate || endDate) {
        const dStr = d.deposit_date ? d.deposit_date.slice(0, 10) : '';
        if (!dStr) return false;
        if (startDate && dStr < startDate) return false;
        if (endDate && dStr > endDate) return false;
      }

      if (q) {
        const hay = [
          d.requisition_code,
          d.invoice_number,
          d.supplier_name,
          d.payment_method,
          formatPaymentMethodLabel(d.payment_method),
          d.payment_reference,
          d.status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deposits, selectedSupplierId, selectedPaymentMethod, selectedStatus, startDate, endDate, searchQuery]);

  const filteredTotals = useMemo(() => {
    return filteredDeposits.reduce(
      (acc, d) => {
        acc.cases += Number(d.total_cases || 0);
        acc.deposited += Number(d.deposited_amount || 0);
        acc.refunded += Number(d.refund_amount || 0);
        return acc;
      },
      { cases: 0, deposited: 0, refunded: 0 }
    );
  }, [filteredDeposits]);

  const hasActiveFilters =
    selectedSupplierId !== 'ALL' ||
    selectedPaymentMethod !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedSupplierId('ALL');
    setSelectedPaymentMethod('ALL');
    setSelectedStatus('ALL');
    setStartDate('');
    setEndDate('');
    setDatePreset('ALL');
    setSearchQuery('');
    setOpenCalendar(null);
  };

  const handleExportCSV = () => {
    const headers = [
      'Deposit Date',
      'Requisition Code',
      'Invoice Number',
      'Supplier',
      'Payment Method',
      'Reference / TrxID',
      'Cases',
      'Deposited Amount (BDT)',
      'Refunded (BDT)',
      'Status',
    ];
    let csv = 'data:text/csv;charset=utf-8,' + headers.map((h) => `"${h}"`).join(',') + '\n';
    filteredDeposits.forEach((d) => {
      const row = [
        d.deposit_date ? new Date(d.deposit_date).toLocaleDateString('en-GB') : '',
        d.requisition_code,
        d.invoice_number || '',
        d.supplier_name,
        formatPaymentMethodLabel(d.payment_method),
        d.payment_reference || '',
        d.total_cases,
        Number(d.deposited_amount || 0).toFixed(2),
        Number(d.refund_amount || 0).toFixed(2),
        d.status,
      ];
      csv += row.map((c) => `"${c}"`).join(',') + '\n';
    });
    csv +=
      [
        `"SUM TOTAL"`,
        `""`,
        `""`,
        `""`,
        `""`,
        `""`,
        `"${filteredTotals.cases}"`,
        `"${Number(filteredTotals.deposited).toFixed(2)}"`,
        `"${Number(filteredTotals.refunded).toFixed(2)}"`,
        `""`,
      ].join(',') + '\n';

    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute('download', `superadmin-wallet-deposits-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-3">
      {/* Superadmin Testing Treasury Wallet Banner & KPI Strip */}
      <div className="rounded-xl bg-[#FFF9F0] border border-[#1E3A2F]/25 shadow-2xs px-4 py-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EBF3ED] text-[#1E3A2F] border border-[#B8CBBE] text-[10px] font-mono font-bold uppercase tracking-wider">
              <Landmark className="w-3 h-3 text-[#1E3A2F]" />
              <span>Superadmin Wallet</span>
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A5850]">
              Total Deposited:
            </span>
            <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-[#1E3A2F]">
              ৳{formatMoney(walletBalance)}
              <span className="text-[10px] font-sans font-semibold text-[#4A5850] ml-1.5">BDT</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-lg bg-[#EBF3ED] border border-[#B8CBBE] px-2.5 py-1 flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-bold text-[#4A5850]">Gross:</span>
              <span className="font-mono text-xs font-black text-[#1E3A2F]">৳{formatMoney(grossDeposited)}</span>
            </div>
            <div className="rounded-lg bg-[#FEF3C7]/60 border border-[#F59E0B]/40 px-2.5 py-1 flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-bold text-[#78350F]">Refunded:</span>
              <span className="font-mono text-xs font-black text-[#92400E]">৳{formatMoney(totalRefunded)}</span>
            </div>
            <div className="rounded-lg bg-white border border-[#D9CBB8] px-2.5 py-1 flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-bold text-[#4A5850]">Due:</span>
              <span className="font-mono text-xs font-black text-[#19241D]">৳{formatMoney(totalPendingDue)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#FFF9F0] rounded-2xl border border-[#D9CBB8] shadow-xs p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8DCCB]">
          {/* Date Presets */}
          <div className="inline-flex rounded-lg border border-[#D9CBB8] bg-white overflow-hidden self-start">
            {(
              [
                { key: 'ALL', label: 'View All' },
                { key: 'TODAY', label: 'Today' },
                { key: 'YESTERDAY', label: 'Yesterday' },
                { key: 'WEEK', label: 'Week' },
                { key: 'MONTH', label: 'Month' },
              ] as const
            ).map((item, idx) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleDatePreset(item.key)}
                className={`px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  idx > 0 ? 'border-l border-[#D9CBB8]' : ''
                } ${
                  datePreset === item.key
                    ? 'bg-[#1E3A2F] text-white'
                    : 'bg-white text-[#19241D] hover:bg-[#F2E6D5]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {hasActiveFilters && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EBF3ED] text-[#1E3A2F] border border-[#B8CBBE] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#1E3A2F]" /> Filtered View
              </span>
            )}
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F2E6D5] text-[#19241D] font-semibold text-xs border border-[#D9CBB8] transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#1E3A2F]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={fetchWalletData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F2E6D5] text-[#19241D] font-semibold text-xs border border-[#D9CBB8] transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Controls: Supplier, Payment Method, Status, Search */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold text-[#4A5850] uppercase tracking-wider mb-1">
              Supplier
            </label>
            <select
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              className="w-full bg-white border border-[#D9CBB8] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#19241D] focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]/20 cursor-pointer"
            >
              <option value="ALL">All Suppliers ({suppliers.length})</option>
              {suppliers.map((sup) => (
                <option key={sup.id} value={String(sup.id)}>
                  {sup.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#4A5850] uppercase tracking-wider mb-1">
              Payment Method
            </label>
            <select
              value={selectedPaymentMethod}
              onChange={(e) => setSelectedPaymentMethod(e.target.value)}
              className="w-full bg-white border border-[#D9CBB8] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#19241D] focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]/20 cursor-pointer"
            >
              <option value="ALL">All Payment Methods ({paymentMethods.length})</option>
              {paymentMethods.map((pm) => (
                <option key={pm} value={pm}>
                  {formatPaymentMethodLabel(pm)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#4A5850] uppercase tracking-wider mb-1">
              Order Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full bg-white border border-[#D9CBB8] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#19241D] focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]/20 cursor-pointer"
            >
              <option value="ALL">All Statuses ({statusOptions.length})</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#4A5850] uppercase tracking-wider mb-1">
              Search Keyword
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Supplier, requisition, invoice, TrxID..."
                className="w-full pl-8 pr-7 py-1.5 bg-white border border-[#D9CBB8] rounded-xl text-xs text-[#19241D] placeholder-[#8A948D] focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#19241D] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Visual Calendar Picker Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="relative flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold text-[#4A5850] uppercase tracking-wider flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#1E3A2F]" /> Dates:
            </span>

            <button
              type="button"
              onClick={() => {
                if (startDate) {
                  const [y, m] = startDate.split('-').map(Number);
                  if (y && m) setCalendarMonth(new Date(y, m - 1, 1));
                }
                setOpenCalendar(openCalendar === 'start' ? null : 'start');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                openCalendar === 'start'
                  ? 'bg-[#EBF3ED] border-[#1E3A2F] text-[#19241D] font-bold'
                  : 'bg-white border-[#D9CBB8] text-[#19241D] hover:bg-[#F2E6D5]/60'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#1E3A2F]" />
              <span>
                {startDate
                  ? new Date(startDate + 'T00:00:00').toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Select Start Date'}
              </span>
            </button>

            <span className="text-[#64748B] text-xs font-semibold">to</span>

            <button
              type="button"
              onClick={() => {
                if (endDate) {
                  const [y, m] = endDate.split('-').map(Number);
                  if (y && m) setCalendarMonth(new Date(y, m - 1, 1));
                }
                setOpenCalendar(openCalendar === 'end' ? null : 'end');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                openCalendar === 'end'
                  ? 'bg-[#EBF3ED] border-[#1E3A2F] text-[#19241D] font-bold'
                  : 'bg-white border-[#D9CBB8] text-[#19241D] hover:bg-[#F2E6D5]/60'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#1E3A2F]" />
              <span>
                {endDate
                  ? new Date(endDate + 'T00:00:00').toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Select End Date'}
              </span>
            </button>

            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                  setDatePreset('ALL');
                  setOpenCalendar(null);
                }}
                title="Clear date selection"
                className="p-1.5 rounded-lg bg-white border border-[#D9CBB8] text-[#64748B] hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {openCalendar && (
              <div className="absolute left-0 top-full mt-2 z-50 w-72 rounded-2xl bg-white border border-[#D9CBB8] shadow-xl p-3.5">
                <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))
                    }
                    className="p-1 rounded-lg bg-[#FFF9F0] border border-[#D9CBB8] text-[#19241D] hover:bg-[#EBF3ED] cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <div className="text-xs font-black text-[#19241D]">
                      {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </div>
                    <div className="text-[10px] font-semibold text-[#1E3A2F]">
                      {openCalendar === 'start' ? 'Pick Start Date' : 'Pick End Date'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))
                    }
                    className="p-1 rounded-lg bg-[#FFF9F0] border border-[#D9CBB8] text-[#19241D] hover:bg-[#EBF3ED] cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500 mb-1">
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                    <div key={d} className="py-1">
                      {d}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {(() => {
                    const year = calendarMonth.getFullYear();
                    const month = calendarMonth.getMonth();
                    const firstDay = new Date(year, month, 1).getDay();
                    const daysInMonth = new Date(year, month + 1, 0).getDate();
                    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
                    const cells: React.ReactNode[] = [];
                    for (let i = 0; i < firstDay; i++) {
                      cells.push(<div key={`empty-${i}`} />);
                    }
                    for (let day = 1; day <= daysInMonth; day++) {
                      const iso = `${year}-${pad(month + 1)}-${pad(day)}`;
                      const isStart = startDate === iso;
                      const isEnd = endDate === iso;
                      const inRange = Boolean(startDate && endDate && iso > startDate && iso < endDate);
                      cells.push(
                        <button
                          key={iso}
                          type="button"
                          onClick={() => {
                            if (openCalendar === 'start') {
                              setStartDate(iso);
                              if (endDate && iso > endDate) setEndDate(iso);
                            } else {
                              setEndDate(iso);
                              if (startDate && iso < startDate) setStartDate(iso);
                            }
                            setDatePreset('CUSTOM');
                            setOpenCalendar(null);
                          }}
                          className={`py-1.5 rounded-lg font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                            isStart || isEnd
                              ? 'bg-[#1E3A2F] text-white'
                              : inRange
                              ? 'bg-[#CFE0D2] text-[#19241D]'
                              : 'bg-[#FFF9F0] text-[#19241D] hover:bg-[#EBF3ED]'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    }
                    return cells;
                  })()}
                </div>

                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
                      const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
                      if (openCalendar === 'start') setStartDate(todayIso);
                      else setEndDate(todayIso);
                      setDatePreset('CUSTOM');
                      setOpenCalendar(null);
                    }}
                    className="text-[11px] font-bold text-[#1E3A2F] hover:underline cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenCalendar(null)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-[#19241D] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-bold text-rose-700 hover:underline cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>

        {/* Supplier Deposits Table */}
        <div className="border-t border-[#D9CBB8] pt-3 space-y-3">
          <div>
            <h3 className="text-sm font-black text-[#19241D] flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#1E3A2F]" />
              <span>Supplier Deposit Ledger</span>
            </h3>
            <p className="text-[11px] text-[#4A5850]">
              All amounts deposited by suppliers when purchasing stock from Superadmin, with payment method &amp; reference.
            </p>
          </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-[#4A5850]">Loading Superadmin wallet deposits...</div>
        ) : error ? (
          <div className="py-8 text-center text-xs text-rose-700">{error}</div>
        ) : (
          <div className="max-h-[480px] overflow-y-auto overflow-x-auto border border-[#D9CBB8] bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 shadow-2xs">
                <tr className="bg-[#1E3A2F] text-[#FFF9F0]">
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Deposit Date</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">
                    Requisition &amp; Invoice
                  </th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Supplier</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Payment Method</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">
                    Reference / TrxID
                  </th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Cases</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">
                    Deposited Amount
                  </th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredDeposits.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 px-4 text-center text-xs text-[#4A5850] border border-[#D9CBB8]">
                      No supplier deposit records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredDeposits.map((dep) => {
                    const pmKey = (dep.payment_method || '').toUpperCase();
                    const pmBadge =
                      PAYMENT_METHOD_LABELS[pmKey]?.badgeClass || 'bg-slate-100 text-slate-800 border-slate-300';
                    const PmIcon = getPaymentMethodIcon(dep.payment_method);
                    return (
                      <tr key={dep.requisition_id} className="hover:bg-[#FAF5EE] transition-colors">
                        <td className="py-2 px-3 font-mono text-[#19241D] border border-[#D9CBB8] whitespace-nowrap">
                          {dep.deposit_date
                            ? new Date(dep.deposit_date).toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </td>
                        <td className="py-2 px-3 border border-[#D9CBB8] whitespace-nowrap">
                          <div className="font-mono font-bold text-[#1E3A2F]">{dep.requisition_code}</div>
                          {dep.invoice_number && (
                            <div className="text-[10px] font-mono text-[#64748B]">{dep.invoice_number}</div>
                          )}
                        </td>
                        <td className="py-2 px-3 border border-[#D9CBB8] font-semibold text-[#19241D]">
                          {dep.supplier_name}
                        </td>
                        <td className="py-2 px-3 border border-[#D9CBB8] whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${pmBadge}`}
                          >
                            <PmIcon className="w-3 h-3 shrink-0" />
                            <span>{formatPaymentMethodLabel(dep.payment_method)}</span>
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-[#4A5850] border border-[#D9CBB8] whitespace-nowrap">
                          {dep.payment_reference || '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#19241D] border border-[#D9CBB8] whitespace-nowrap">
                          {dep.entry_type === 'REFUND'
                            ? `-${Number(dep.refund_quantity || 0).toLocaleString()} btl`
                            : `${dep.total_cases.toLocaleString()} cases`}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-mono font-black border border-[#D9CBB8] whitespace-nowrap ${
                            dep.entry_type === 'REFUND' || dep.deposited_amount < 0 ? 'text-rose-700' : 'text-[#1E3A2F]'
                          }`}
                        >
                          {dep.entry_type === 'REFUND' || dep.deposited_amount < 0
                            ? `-৳${formatMoney(Math.abs(dep.deposited_amount))}`
                            : `+৳${formatMoney(dep.deposited_amount)}`}
                        </td>
                        <td className="py-2 px-3 text-center border border-[#D9CBB8] whitespace-nowrap">
                          <span
                            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                              dep.status === 'REJECTED' || dep.status === 'REFUNDED'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-[#EBF3ED] text-[#1E3A2F] border-[#B8CBBE]'
                            }`}
                          >
                            {dep.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {filteredDeposits.length > 0 && (
                <tfoot className="sticky bottom-0 z-10 shadow-[0_-1px_0_#D9CBB8]">
                  <tr className="bg-[#EBF3ED] font-mono text-xs font-black text-[#19241D]">
                    <td colSpan={5} className="py-2.5 px-3 border border-[#D9CBB8] uppercase text-[11px] text-[#1E3A2F]">
                      SUM TOTAL ({filteredDeposits.length} Deposits)
                    </td>
                    <td className="py-2.5 px-3 text-right border border-[#D9CBB8] whitespace-nowrap">
                      {filteredTotals.cases.toLocaleString()} cases
                    </td>
                    <td className="py-2.5 px-3 text-right border border-[#D9CBB8] whitespace-nowrap text-[#1E3A2F] text-sm">
                      ৳{formatMoney(filteredTotals.deposited)}
                    </td>
                    <td className="py-2.5 px-3 border border-[#D9CBB8]" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};

export default SuperadminWallet;
