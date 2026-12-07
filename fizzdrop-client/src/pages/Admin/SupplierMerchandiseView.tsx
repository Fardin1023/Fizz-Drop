import React, { useState, useEffect, useMemo } from 'react';
import {
  Gift,
  Package,
  RefreshCw,
  Search,
  Sparkles,
  CheckCircle2,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';

interface SupplierMerchItem {
  id: number;
  merchandise_id: number;
  brand: string;
  item_type: string;
  name: string;
  sku: string;
  size_spec?: string;
  packaging?: string;
  image_url?: string;
  warranty_period?: string;
  allocated_quantity: number;
  current_stock: number;
  dispatched_quantity: number;
  updated_at?: string;
}

interface MerchAllocationLog {
  id: number;
  merchandise_id: number;
  merchandise_name: string;
  sku: string;
  quantity: number;
  amount_deducted: number;
  allocation_type: string;
  reference_code: string;
  notes?: string;
  created_at?: string;
}

export const SupplierMerchandiseView: React.FC = () => {
  const { user } = useAuth();
  const userId = user?.user_id || 4;

  const [inventory, setInventory] = useState<SupplierMerchItem[]>([]);
  const [allocations, setAllocations] = useState<MerchAllocationLog[]>([]);
  const [supplierName, setSupplierName] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');

  const fetchMerchandiseData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`http://localhost:8080/api/merchandise/supplier?userId=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setSupplierName(data.supplier_name || '');
        setInventory(Array.isArray(data.inventory) ? data.inventory : []);
        setAllocations(Array.isArray(data.allocations) ? data.allocations : []);
      }
    } catch (e) {
      console.error('Error fetching supplier merchandise inventory:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMerchandiseData();
  }, [userId]);

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inventory;
    return inventory.filter(
      (item) =>
        (item.name || '').toLowerCase().includes(q) ||
        (item.brand || '').toLowerCase().includes(q) ||
        (item.item_type || '').toLowerCase().includes(q) ||
        (item.sku || '').toLowerCase().includes(q)
    );
  }, [inventory, search]);

  const totalReceived = inventory.reduce((s, i) => s + (Number(i.allocated_quantity) || 0), 0);
  const totalAvailable = inventory.reduce((s, i) => s + (Number(i.current_stock) || 0), 0);
  const totalDispatched = inventory.reduce((s, i) => s + (Number(i.dispatched_quantity) || 0), 0);

  return (
    <div className="w-full min-w-0 space-y-5">
      {/* Header */}
      <div className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-md shrink-0">
            <Gift className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-oswald text-xl font-bold uppercase tracking-wide text-slate-900">
                Merchandise Products Inventory
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                Free of Cost (৳0.00 Wallet Deduction)
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Promotional merchandise items provided free of cost by Superadmin{supplierName ? ` to ${supplierName}` : ''}. When district trade offers include merchandise rewards, units are automatically deducted from your stock and delivered to outlets via your PSRs.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchMerchandiseData}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Merchandise SKUs</p>
          <p className="text-2xl font-black font-mono text-slate-900 mt-1">{inventory.length}</p>
          <p className="text-[10px] text-slate-500 mt-0.5">Active promotional items</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-emerald-200/90 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Free Units Received</p>
          <p className="text-2xl font-black font-mono text-emerald-700 mt-1">{totalReceived.toLocaleString()}</p>
          <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">৳0.00 deducted from wallet</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-indigo-200/90 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">Available in Depot</p>
          <p className="text-2xl font-black font-mono text-indigo-700 mt-1">{totalAvailable.toLocaleString()}</p>
          <p className="text-[10px] text-slate-500 mt-0.5">Ready for trade offer dispatch</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-amber-200/90 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Trade Offer Dispatched</p>
          <p className="text-2xl font-black font-mono text-amber-700 mt-1">{totalDispatched.toLocaleString()}</p>
          <p className="text-[10px] text-slate-500 mt-0.5">Delivered to outlets via PSR</p>
        </div>
      </div>

      {/* Search */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-3 flex items-center justify-between gap-3 shadow-2xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search merchandise by name, brand, type or SKU..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <LoadingIndicator loading={loading} iconClassName="w-4 h-4" />
      </div>

      {/* Merchandise Inventory Table */}
      <div className="rounded-3xl bg-white border border-slate-200/90 shadow-xs overflow-hidden">
        {loading && inventory.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500">Loading merchandise inventory...</div>
        ) : filteredInventory.length === 0 ? (
          <div className="py-16 text-center space-y-2 px-4">
            <Sparkles className="w-8 h-8 text-slate-300 mx-auto" />
            <h4 className="font-bold text-sm text-slate-800">No Merchandise Stock Allocated Yet</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              When the Superadmin allocates promotional merchandise products to your depot free of cost, they will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="py-3 px-4">Merchandise Item</th>
                  <th className="py-3 px-4">Brand / Type</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Spec & Packaging</th>
                  <th className="py-3 px-4 text-center">Free Received</th>
                  <th className="py-3 px-4 text-center">Trade Dispatched</th>
                  <th className="py-3 px-4 text-center">Available Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInventory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-900 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                          {item.image_url ? (
                            <img src={item.image_url} alt={item.name} className="w-full h-full object-contain" />
                          ) : (
                            <Package className="w-4 h-4 text-white" />
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{item.name}</div>
                          {item.warranty_period && (
                            <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <ShieldCheck className="w-3 h-3 text-emerald-600" />
                              <span>{item.warranty_period}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{item.brand}</div>
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-bold">
                        {item.item_type}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-600">{item.sku}</td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <div className="font-semibold text-slate-800">{item.size_spec || 'Universal'}</div>
                      <div className="text-[10px] text-slate-400">{item.packaging || 'Standard'}</div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                        {item.allocated_quantity} units
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="font-mono font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                        {item.dispatched_quantity} units
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`font-mono font-black px-3 py-1 rounded-xl border ${
                          item.current_stock > 0
                            ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {item.current_stock} units
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Merchandise Movement Log */}
      {allocations.length > 0 && (
        <div className="rounded-3xl bg-white border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700">
              Merchandise Provision & Trade Offer Deduction Ledger
            </h4>
            <span className="text-[11px] font-mono text-slate-500">{allocations.length} entries</span>
          </div>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {allocations.map((log) => {
              const isGrant = log.allocation_type === 'SUPERADMIN_FREE_GRANT';
              return (
                <div key={log.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isGrant ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                      }`}
                    >
                      {isGrant ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {log.merchandise_name}{' '}
                        <span className="font-mono text-[10px] text-slate-400">({log.sku})</span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{log.notes}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`font-mono font-black ${isGrant ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {isGrant ? `+${log.quantity}` : `-${log.quantity}`} units
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 flex items-center justify-end gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                      <span>৳{Number(log.amount_deducted || 0).toFixed(2)} deducted</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default SupplierMerchandiseView;
