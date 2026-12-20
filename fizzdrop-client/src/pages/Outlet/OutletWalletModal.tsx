import React, { useState, useEffect } from 'react';
import { X, Wallet, Plus, ArrowDownRight, ArrowUpRight, RefreshCw } from 'lucide-react';

interface WalletTransaction {
  id: number;
  tx_type: string;
  amount: number;
  reference_code?: string;
  description?: string;
  created_at?: string;
}

interface OutletWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  outletId: number;
  outletName?: string;
  onWalletUpdated?: (newBalance: number) => void;
}

export const OutletWalletModal: React.FC<OutletWalletModalProps> = ({
  isOpen,
  onClose,
  outletId,
  outletName,
  onWalletUpdated,
}) => {
  const [loading, setLoading] = useState(false);
  const [balance, setBalance] = useState<number>(0);
  const [totalSpent, setTotalSpent] = useState<number>(0);
  const [totalDeposited, setTotalDeposited] = useState<number>(0);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);

  const [depositAmount, setDepositAmount] = useState<string>('');
  const [depositNote, setDepositNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchWallet = async () => {
    if (!outletId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/outlet/wallet?outletId=${outletId}`);
      if (res.ok) {
        const data = await res.json();
        const bal = Number(data.wallet_balance || 0);
        setBalance(bal);
        setTotalSpent(Number(data.total_spent || 0));
        setTotalDeposited(Number(data.total_deposited || 0));
        setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
        if (onWalletUpdated) onWalletUpdated(bal);
      }
    } catch {
      setErrorMsg('Failed to load outlet wallet.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchWallet();
    }
  }, [isOpen, outletId]);

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(depositAmount);
    if (isNaN(amt) || amt <= 0) {
      setErrorMsg('Please enter a valid positive deposit amount.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('http://localhost:8080/api/v1/outlet/wallet/deposit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outlet_id: outletId,
          amount: amt,
          note: depositNote.trim() || 'Outlet Wallet Top-Up',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Deposit failed');
      const bal = Number(data.wallet_balance || 0);
      setBalance(bal);
      setTotalSpent(Number(data.total_spent || 0));
      setTotalDeposited(Number(data.total_deposited || 0));
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      setDepositAmount('');
      setDepositNote('');
      if (onWalletUpdated) onWalletUpdated(bal);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error topping up wallet.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-lg w-full border border-[#E2C799] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#2D2319] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFD18D]/20 border border-[#FFD18D]/40 flex items-center justify-center text-[#FDECAD]">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black tracking-tight">Outlet Wallet</h3>
              <p className="text-[11px] text-[#F7E6C9]">{outletName || `Outlet #${outletId}`}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={fetchWallet}
              className="p-1.5 rounded-lg hover:bg-white/10 text-[#FDECAD] cursor-pointer"
              title="Refresh Wallet"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-[#F7E6C9] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto text-xs">
          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Wallet Balance Summary */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-[#FDECAD] via-[#F7E6C9] to-[#FAF4EB] border border-[#E2C799] space-y-3">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-[#78350F]">
                Available Wallet Balance
              </div>
              <div className="text-2xl font-black font-mono text-[#2D2319] mt-0.5">
                ৳{balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E2C799]/70">
              <div>
                <div className="text-[10px] text-[#6B5440] font-semibold">Total Deposited</div>
                <div className="font-mono font-bold text-emerald-800">
                  ৳{totalDeposited.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#6B5440] font-semibold">Deducted on Deliveries</div>
                <div className="font-mono font-bold text-rose-700">
                  ৳{totalSpent.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>
          </div>

          {/* Add Funds Form */}
          <form onSubmit={handleDeposit} className="p-3.5 rounded-2xl bg-[#FAF4EB] border border-[#E2C799]/70 space-y-2.5">
            <div className="text-[11px] font-black uppercase tracking-wider text-[#433022]">
              Top Up Outlet Wallet
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                min={1}
                step="0.01"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                placeholder="Amount (৳)"
                className="flex-1 px-3 py-2 rounded-xl border border-[#E2C799] bg-white font-mono font-bold text-[#2D2319] focus:outline-none focus:ring-2 focus:ring-[#DFBC87]"
              />
              <input
                type="text"
                value={depositNote}
                onChange={(e) => setDepositNote(e.target.value)}
                placeholder="Note (optional)"
                className="flex-1 px-3 py-2 rounded-xl border border-[#E2C799] bg-white text-[#2D2319] focus:outline-none focus:ring-2 focus:ring-[#DFBC87]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#2D2319] hover:bg-[#433022] text-[#FDECAD] font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{submitting ? 'Adding...' : 'Add Funds'}</span>
              </button>
            </div>
          </form>

          {/* Wallet Transactions */}
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-[#6B5440] mb-2">
              Wallet Activity ({transactions.length})
            </div>
            {transactions.length === 0 ? (
              <div className="p-6 text-center text-[#6B5440] bg-slate-50 rounded-xl border border-slate-200">
                No wallet transactions yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {transactions.map((tx) => {
                  const isDebit = tx.tx_type === 'DELIVERY_DEDUCTION';
                  return (
                    <div
                      key={tx.id}
                      className="p-2.5 rounded-xl border border-[#E2C799]/60 bg-white flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            isDebit ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {isDebit ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-[#2D2319] truncate">
                            {tx.description || tx.tx_type}
                          </div>
                          <div className="text-[10px] font-mono text-[#6B5440]">
                            {tx.reference_code ? `${tx.reference_code} • ` : ''}
                            {tx.created_at ? new Date(tx.created_at).toLocaleString('en-GB') : ''}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`font-mono font-black shrink-0 ${
                          isDebit ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {isDebit ? '-' : '+'}৳{Number(tx.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OutletWalletModal;
