import fs from 'fs';

const filePath = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/Superadmin/SuperadminCommercialLogs.tsx';
let content = fs.readFileSync(filePath, 'utf8');
const nl = content.includes('\r\n') ? '\r\n' : '\n';
const norm = (s) => s.replace(/\r?\n/g, nl);

const replaceExact = (target, replacement, label) => {
  const t = norm(target);
  const r = norm(replacement);
  if (!content.includes(t)) {
    throw new Error(`Target not found for: ${label}`);
  }
  content = content.replace(t, r);
};

// 1. Add SupplierPurchaseLedgerRow interface after CommercialSummary
replaceExact(
`interface CommercialSummary {`,
`interface SupplierPurchaseLedgerRow {
  requisition_id: number;
  requisition_code: string;
  supplier_id: number;
  supplier_name: string;
  product_id: number;
  product_name: string;
  sku: string;
  brand: string;
  size_volume?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  status: string;
  purchase_date: string;
}

interface CommercialSummary {`,
'SupplierPurchaseLedgerRow interface'
);

// 2. Add state & default tab + YESTERDAY datePreset
replaceExact(
`  const [supplierPurchasedProducts, setSupplierPurchasedProducts] = useState<SupplierPurchasedProduct[]>([]);
  const [allSupplierInventory, setAllSupplierInventory] = useState<SupplierStockItem[]>([]);

  // Navigation Sub-tab
  const [activeSubTab, setActiveSubTab] = useState<
    'master_hierarchy' | 'psr_orders' | 'matrix' | 'supplier_stocks' | 'supplier_txns' | 'outlet_sales' | 'requisitions'
  >('master_hierarchy');`,
`  const [supplierPurchasedProducts, setSupplierPurchasedProducts] = useState<SupplierPurchasedProduct[]>([]);
  const [supplierPurchaseLedger, setSupplierPurchaseLedger] = useState<SupplierPurchaseLedgerRow[]>([]);
  const [allSupplierInventory, setAllSupplierInventory] = useState<SupplierStockItem[]>([]);

  // Navigation Sub-tab
  const [activeSubTab, setActiveSubTab] = useState<
    'purchase_ledger' | 'master_hierarchy' | 'psr_orders' | 'matrix' | 'supplier_stocks' | 'supplier_txns' | 'outlet_sales' | 'requisitions'
  >('purchase_ledger');`,
'state and activeSubTab'
);

replaceExact(
`  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');`,
`  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');`,
'datePreset state'
);

// 3. Populate supplierPurchaseLedger in fetchCommercialLogs
replaceExact(
`      setSupplierPurchasedProducts(data.supplier_purchased_products || []);
      setAllSupplierInventory(data.all_supplier_inventory || []);`,
`      setSupplierPurchasedProducts(data.supplier_purchased_products || []);
      setSupplierPurchaseLedger(data.supplier_purchase_ledger || []);
      setAllSupplierInventory(data.all_supplier_inventory || []);`,
'setSupplierPurchaseLedger'
);

// 4. Add YESTERDAY to handleDatePreset
replaceExact(
`  // Handle Date Preset Changes
  const handleDatePreset = (preset: 'ALL' | 'TODAY' | 'WEEK' | 'MONTH') => {
    setDatePreset(preset);
    const now = new Date();
    const pad = (n: number) => (n < 10 ? \`0\${n}\` : \`\${n}\`);
    const formatDate = (d: Date) => \`\${d.getFullYear()}-\${pad(d.getMonth() + 1)}-\${pad(d.getDate())}\`;

    if (preset === 'ALL') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'TODAY') {
      const today = formatDate(now);
      setStartDate(today);
      setEndDate(today);
    } else if (preset === 'WEEK') {`,
`  // Handle Date Preset Changes
  const handleDatePreset = (preset: 'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH') => {
    setDatePreset(preset);
    const now = new Date();
    const pad = (n: number) => (n < 10 ? \`0\${n}\` : \`\${n}\`);
    const formatDate = (d: Date) => \`\${d.getFullYear()}-\${pad(d.getMonth() + 1)}-\${pad(d.getDate())}\`;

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
    } else if (preset === 'WEEK') {`,
'handleDatePreset YESTERDAY'
);

// 5. Add filteredPurchaseLedger & filteredSoPsrRows memos right before handleExportCSV
replaceExact(
`  // Export current table view as CSV
  const handleExportCSV = () => {`,
`  const filteredPurchaseLedger = useMemo(() => {
    return supplierPurchaseLedger.filter((row) => {
      if (validSupplierIds && !validSupplierIds.has(Number(row.supplier_id))) {
        return false;
      }
      if (validProductIds && !validProductIds.has(Number(row.product_id))) {
        return false;
      }
      if (startDate || endDate) {
        const dStr = row.purchase_date ? String(row.purchase_date).slice(0, 10) : '';
        if (!dStr) return false;
        if (startDate && dStr < startDate) return false;
        if (endDate && dStr > endDate) return false;
      }
      if (normalizedQuery) {
        const hay = [
          row.supplier_name,
          row.requisition_code,
          row.product_name,
          row.sku,
          row.brand,
          row.status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [supplierPurchaseLedger, validSupplierIds, validProductIds, startDate, endDate, normalizedQuery]);

  const purchaseLedgerTotals = useMemo(() => {
    return filteredPurchaseLedger.reduce(
      (acc, r) => {
        acc.cases += Number(r.quantity || 0);
        acc.worth += Number(r.total_price || 0);
        acc.reqIds.add(r.requisition_id);
        return acc;
      },
      { cases: 0, worth: 0, reqIds: new Set<number>() }
    );
  }, [filteredPurchaseLedger]);

  const filteredSoPsrRows = useMemo(() => {
    return psrs.filter((p) => {
      if (validSupplierIds && !validSupplierIds.has(Number(p.supplier_id))) return false;
      if (validSalesOfficerIds && !validSalesOfficerIds.has(Number(p.sales_officer_id))) return false;
      if (validPsrIds && !validPsrIds.has(Number(p.id))) return false;
      if (normalizedQuery) {
        const hay = [
          p.supplier_name,
          p.sales_officer_name,
          p.sales_officer_code,
          p.name,
          p.psr_code,
          p.sub_route,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [psrs, validSupplierIds, validSalesOfficerIds, validPsrIds, normalizedQuery]);

  // Export current table view as CSV
  const handleExportCSV = () => {`,
'filteredPurchaseLedger memos'
);

// 6. Add purchase_ledger CSV export branch
replaceExact(
`    if (activeSubTab === 'psr_orders') {`,
`    if (activeSubTab === 'purchase_ledger') {
      const headers = ['Purchase Date', 'Requisition Code', 'Supplier Name', 'Product', 'SKU', 'Quantity (Cases)', 'Unit Price (BDT)', 'Total Price (BDT)', 'Status'];
      csvContent += headers.map((h) => \`"\${h}"\`).join(',') + '\\n';
      filteredPurchaseLedger.forEach((r) => {
        const row = [
          r.purchase_date ? new Date(r.purchase_date).toLocaleDateString() : '',
          r.requisition_code || '',
          r.supplier_name || '',
          r.product_name || '',
          r.sku || '',
          r.quantity ?? 0,
          formatMoney(r.unit_price),
          formatMoney(r.total_price),
          r.status || '',
        ];
        csvContent += row.map((c) => \`"\${c}"\`).join(',') + '\\n';
      });
      downloadFile(csvContent, \`fizzdrop-supplier-purchase-ledger-\${timestamp}.csv\`);
    } else if (activeSubTab === 'psr_orders') {`,
'CSV export purchase_ledger'
);

// 7. Redesign Header Banner + 4 Reference-Style KPI Cards + Segmented Filter Bar + Superadmin-themed Sub-tabs
replaceExact(
`  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-56 h-56 bg-gradient-to-br from-indigo-500/10 to-teal-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 via-emerald-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                Master Commercial & Supply Chain Telemetry Logs
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
                Superadmin Master Data
              </span>
            </div>
            <p className="text-xs text-slate-500 max-w-2xl">
              End-to-end commercial audit trail: Master supply chain hierarchy (Supplier → Sales Officer → PSR Field Agent → Outlets), real-time product sales tracking, wholesale margins, and physical inventory.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start lg:self-center">
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs border border-slate-200 shadow-2xs hover:border-slate-300 transition-all cursor-pointer"
              title="Export Current Table Records to CSV"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Export CSV</span>
            </button>
            <LoadingIndicator loading={loading} label="Syncing..." iconClassName="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Real-time Summary Telemetry KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* Total Retail Revenue */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs relative overflow-hidden group hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Retail Revenue</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
              <DollarSign className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tracking-tight font-oswald">
            ৳{computedSummary ? computedSummary.total_retail_revenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
          </div>
          <div className="flex items-center gap-1 mt-1 text-[10px] text-emerald-600 font-medium">
            <ArrowUpRight className="w-3 h-3 shrink-0" />
            <span>{computedSummary?.total_units_sold ?? 0} counter units sold</span>
          </div>
        </div>

        {/* Outlet Gross Margin Earned */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs relative overflow-hidden group hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Outlet Gross Profit</span>
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center border border-teal-100">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tracking-tight font-oswald">
            ৳{computedSummary ? computedSummary.total_outlet_gross_profit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
          </div>
          <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-500">
            <Building2 className="w-3 h-3 text-teal-500 shrink-0" />
            <span>Across {computedSummary?.active_outlets_count ?? 0} franchise stores</span>
          </div>
        </div>

        {/* Supplier Wholesale & Profit */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs relative overflow-hidden group hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Supplier Profit</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
              <Truck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tracking-tight font-oswald">
            ৳{computedSummary ? computedSummary.total_supplier_gross_profit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
          </div>
          <div className="flex items-center justify-between mt-1 text-[10px] text-slate-500 font-medium">
            <span className="text-indigo-600 font-bold">৳{formatMoney(computedSummary?.total_wholesale_revenue ?? 0)} rev</span>
            <span>Across {computedSummary?.active_suppliers_count ?? suppliers.length} suppliers</span>
          </div>
        </div>

        {/* PSR Field Sales & Total Cases Sold */}
        <div className="bg-white rounded-2xl border border-indigo-200 p-4 shadow-xs relative overflow-hidden group hover:border-indigo-400 bg-gradient-to-br from-indigo-50/40 via-white to-blue-50/30 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">PSR Products Sold</span>
            <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center border border-blue-200">
              <Package className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-black text-blue-900 tracking-tight font-oswald flex items-baseline gap-1">
            <span>{computedSummary?.total_psr_cases_sold ?? 0}</span>
            <span className="text-xs font-sans font-bold text-blue-700">cases</span>
          </div>
          <div className="flex items-center justify-between mt-1 text-[10px] text-blue-700 font-semibold">
            <span>৳{formatMoney(computedSummary?.total_psr_revenue ?? 0)} order val</span>
            <span>{computedSummary?.total_psrs_count ?? psrs.length} PSRs</span>
          </div>
        </div>

        {/* Shelf Stock vs Central Depot */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs relative overflow-hidden group hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Shelf Stock Units</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
              <Boxes className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tracking-tight font-oswald">
            {computedSummary ? computedSummary.total_shelf_stock_units.toLocaleString() : '0'}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">units</span>
          </div>
          <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-500 truncate">
            <Layers className="w-3 h-3 text-amber-500 shrink-0" />
            <span>Depot reserve: {computedSummary?.total_central_depot_stock.toLocaleString() ?? 0} cases</span>
          </div>
        </div>
      </div>

      {/* POLISHED UNCONGESTED FILTER DASHBOARD */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Specific Commercial Telemetry Filtering
            </h3>
            {hasActiveFilters && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" /> Exact Match Only
              </span>
            )}
          </div>

          {/* Quick Date Range Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold text-slate-400 mr-1 flex items-center gap-1">
              <Clock className="w-3 h-3" /> Quick Period:
            </span>
            {(['ALL', 'TODAY', 'WEEK', 'MONTH'] as const).map((preset) => (
              <button
                key={preset}
                onClick={() => handleDatePreset(preset)}
                className={\`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer \${
                  datePreset === preset
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }\`}
              >
                {preset === 'ALL'
                  ? 'All Time'
                  : preset === 'TODAY'
                  ? 'Today'
                  : preset === 'WEEK'
                  ? 'Past 7 Days'
                  : 'Past 30 Days'}
              </button>
            ))}
          </div>
        </div>`,
`  return (
    <div className="space-y-5">
      {/* Header Banner (Superadmin Theme) */}
      <div className="bg-[#FFF9F0] rounded-2xl border border-[#D9CBB8] shadow-xs p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#CFE0D2] border border-[#B8CBBE] text-[#101B14] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-[#101B14] tracking-tight">
              Commercial Logs &amp; Ledger
            </h1>
            <p className="text-xs text-[#535E56]">
              Track supplier goods purchased from Superadmin (quantity, price, date) and filter by Supplier, Sales Officer (SO), and PSRs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start lg:self-center">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#E3EDE5] text-[#101B14] font-semibold text-xs border border-[#D9CBB8] shadow-2xs transition-all cursor-pointer"
            title="Export Current Table Records to CSV"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>Export CSV</span>
          </button>
          <LoadingIndicator loading={loading} label="Syncing..." iconClassName="w-4 h-4" />
        </div>
      </div>

      {/* 4 Reference-Style Summary KPI Cards (Superadmin Theme, No Graph) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#FFF9F0] rounded-xl border border-[#D9CBB8] p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#535E56] mb-2">
            <div className="w-7 h-7 rounded-lg bg-[#E3EDE5] border border-[#B8CBBE] text-[#101B14] flex items-center justify-center">
              <Calendar className="w-3.5 h-3.5" />
            </div>
            <span>Date period:</span>
          </div>
          <div className="text-sm font-black text-[#101B14] font-mono">
            {startDate || endDate
              ? \`\${startDate || '...'} - \${endDate || '...'}\`
              : 'All Time'}
          </div>
          <div className="text-[10px] text-[#717E75] mt-1">
            {datePreset === 'ALL' ? 'Full ledger history' : \`Preset: \${datePreset}\`}
          </div>
        </div>

        <div className="bg-[#FFF9F0] rounded-xl border border-[#D9CBB8] p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#535E56] mb-2">
            <div className="w-7 h-7 rounded-lg bg-[#E3EDE5] border border-[#B8CBBE] text-[#101B14] flex items-center justify-center">
              <Package className="w-3.5 h-3.5" />
            </div>
            <span>Cases Purchased</span>
          </div>
          <div className="text-xl font-black text-[#101B14] font-mono">
            {purchaseLedgerTotals.cases.toLocaleString()}
          </div>
          <div className="text-[10px] text-emerald-700 font-bold mt-0.5">
            {purchaseLedgerTotals.reqIds.size} supplier orders ({filteredPurchaseLedger.length} lines)
          </div>
        </div>

        <div className="bg-[#FFF9F0] rounded-xl border border-[#D9CBB8] p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#535E56] mb-2">
            <div className="w-7 h-7 rounded-lg bg-[#E3EDE5] border border-[#B8CBBE] text-[#101B14] flex items-center justify-center">
              <DollarSign className="w-3.5 h-3.5" />
            </div>
            <span>Purchase Worth</span>
          </div>
          <div className="text-xl font-black text-[#101B14] font-mono">
            ৳{purchaseLedgerTotals.worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-emerald-700 font-bold mt-0.5">
            Retail rev: ৳{formatMoney(computedSummary?.total_retail_revenue ?? 0)}
          </div>
        </div>

        <div className="bg-[#FFF9F0] rounded-xl border border-[#D9CBB8] p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#535E56] mb-2">
            <div className="w-7 h-7 rounded-lg bg-[#E3EDE5] border border-[#B8CBBE] text-[#101B14] flex items-center justify-center">
              <Users className="w-3.5 h-3.5" />
            </div>
            <span>Network Scope</span>
          </div>
          <div className="text-xl font-black text-[#101B14] font-mono">
            {availableSalesOfficers.length} SOs • {filteredSoPsrRows.length} PSRs
          </div>
          <div className="text-[10px] text-[#535E56] font-semibold mt-0.5">
            {suppliers.length} suppliers • {computedSummary?.total_psr_cases_sold ?? 0} PSR cases sold
          </div>
        </div>
      </div>

      {/* Segmented Date Buttons (Reference Style) + Cascading Filters */}
      <div className="bg-[#FFF9F0] rounded-2xl border border-[#D9CBB8] shadow-xs p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#D9CBB8]">
          {/* Segmented Bar matching Reference Image: View All | Today | Yesterday | Week | Month */}
          <div className="inline-flex rounded-lg border border-[#D9CBB8] bg-white overflow-hidden self-start">
            {([
              { key: 'ALL', label: 'View All' },
              { key: 'TODAY', label: 'Today' },
              { key: 'YESTERDAY', label: 'Yesterday' },
              { key: 'WEEK', label: 'Week' },
              { key: 'MONTH', label: 'Month' },
            ] as const).map((item, idx) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleDatePreset(item.key)}
                className={\`px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer \${
                  idx > 0 ? 'border-l border-[#D9CBB8]' : ''
                } \${
                  datePreset === item.key
                    ? 'bg-[#1B4332] text-white'
                    : 'bg-white text-[#101B14] hover:bg-[#E3EDE5]'
                }\`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E3EDE5] text-[#101B14] border border-[#B8CBBE] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-700" /> Filtered View
              </span>
            )}
            <span className="text-[11px] font-semibold text-[#535E56]">
              Supplier → Sales Officer → PSR
            </span>
          </div>
        </div>`,
'Header, KPI cards and segmented bar'
);

// 8. Update Navigation Sub-Tabs to include Supplier Purchase Ledger first & Superadmin theme
replaceExact(
`      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 pb-0 overflow-x-auto scrollbar-none">
        {/* Tab 1: Master Hierarchy & PSR Sales */}`,
`      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-1.5 border-b border-[#D9CBB8] pb-0 overflow-x-auto scrollbar-none">
        {/* Tab 0: Supplier Purchase Ledger (Plain Reference Table) */}
        <button
          onClick={() => setActiveSubTab('purchase_ledger')}
          className={\`flex items-center gap-2 px-3.5 py-2.5 font-bold text-xs rounded-t-xl transition-all cursor-pointer whitespace-nowrap border-b-2 \${
            activeSubTab === 'purchase_ledger'
              ? 'border-[#1B4332] text-[#101B14] bg-[#FFF9F0] shadow-2xs font-black'
              : 'border-transparent text-[#535E56] hover:text-[#101B14] hover:bg-[#E3EDE5]/60'
          }\`}
        >
          <Receipt className="w-4 h-4 text-[#1B4332]" />
          <span>Supplier Purchase Ledger</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#E3EDE5] text-[#101B14] font-bold">
            {filteredPurchaseLedger.length}
          </span>
        </button>

        {/* Tab 1: Master Hierarchy & PSR Sales */}`,
'Sub-tab button purchase_ledger'
);

// 9. Add purchase_ledger plain bordered table content right before master_hierarchy
replaceExact(
`        ) : activeSubTab === 'master_hierarchy' ? (`,
`        ) : activeSubTab === 'purchase_ledger' ? (
          <div className="p-5 space-y-6 bg-[#FFF9F0]">
            {/* Plain Table 1: Supplier Purchases from Superadmin (Quantity, Price, Date) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-[#101B14]">
                    Supplier Goods Purchased from Superadmin
                  </h2>
                  <p className="text-[11px] text-[#535E56]">
                    Plain ledger showing which supplier bought goods, product, quantity (cases), unit &amp; total price, and purchase date.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#101B14] bg-[#E3EDE5] px-2.5 py-1 rounded-lg border border-[#B8CBBE]">
                  {filteredPurchaseLedger.length} records • {purchaseLedgerTotals.cases.toLocaleString()} cases • ৳{purchaseLedgerTotals.worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>

              <div className="overflow-x-auto bg-white border border-[#D9CBB8]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#1B4332] text-white">
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Purchase Date</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">Requisition</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Supplier</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Product &amp; SKU</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Quantity</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Unit Price</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Total Worth</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPurchaseLedger.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 px-4 text-center text-xs text-[#535E56] border border-[#D9CBB8]">
                          No supplier purchase records match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      filteredPurchaseLedger.map((row, idx) => (
                        <tr key={\`\${row.requisition_id}-\${row.product_id}-\${idx}\`} className="hover:bg-[#F5FAF7] transition-colors">
                          <td className="py-2 px-3 font-mono text-[#101B14] border border-[#D9CBB8] whitespace-nowrap">
                            {row.purchase_date ? new Date(row.purchase_date).toLocaleDateString('en-GB') : '—'}
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-[#1B4332] border border-[#D9CBB8] whitespace-nowrap">
                            {row.requisition_code}
                          </td>
                          <td className="py-2 px-3 font-semibold text-[#101B14] border border-[#D9CBB8]">
                            {row.supplier_name}
                          </td>
                          <td className="py-2 px-3 border border-[#D9CBB8]">
                            <div className="font-semibold text-[#101B14]">{row.product_name}</div>
                            <div className="text-[10px] font-mono text-[#535E56]">{row.sku}</div>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-[#101B14] border border-[#D9CBB8] whitespace-nowrap">
                            {Number(row.quantity || 0).toLocaleString()} cases
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-[#535E56] border border-[#D9CBB8] whitespace-nowrap">
                            ৳{formatMoney(row.unit_price)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-[#1B4332] border border-[#D9CBB8] whitespace-nowrap">
                            ৳{formatMoney(row.total_price)}
                          </td>
                          <td className="py-2 px-3 text-center border border-[#D9CBB8] whitespace-nowrap">
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#E3EDE5] text-[#101B14] border border-[#B8CBBE]">
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {filteredPurchaseLedger.length > 0 && (
                    <tfoot>
                      <tr className="bg-[#E3EDE5] font-mono text-xs font-black text-[#101B14]">
                        <td colSpan={4} className="py-2 px-3 border border-[#D9CBB8] uppercase text-[10px]">
                          Total ({filteredPurchaseLedger.length} items)
                        </td>
                        <td className="py-2 px-3 text-right border border-[#D9CBB8] whitespace-nowrap">
                          {purchaseLedgerTotals.cases.toLocaleString()} cases
                        </td>
                        <td className="py-2 px-3 border border-[#D9CBB8]" />
                        <td className="py-2 px-3 text-right border border-[#D9CBB8] whitespace-nowrap">
                          ৳{purchaseLedgerTotals.worth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2 px-3 border border-[#D9CBB8]" />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* Plain Table 2: Filtered Sales Officers & PSRs Under Them */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-[#101B14]">
                    Sales Officers (SO) &amp; PSRs Under Filtered Scope
                  </h2>
                  <p className="text-[11px] text-[#535E56]">
                    Filter by Supplier, Sales Officer, or PSR above to inspect the SO and all PSRs reporting under that SO.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#101B14] bg-[#E3EDE5] px-2.5 py-1 rounded-lg border border-[#B8CBBE]">
                  {filteredSoPsrRows.length} PSRs
                </span>
              </div>

              <div className="overflow-x-auto bg-white border border-[#D9CBB8]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#1B4332] text-white">
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Supplier</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sales Officer (SO)</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">PSR Agent</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sub-Route</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Cases Sold</th>
                      <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Sales Worth</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSoPsrRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 px-4 text-center text-xs text-[#535E56] border border-[#D9CBB8]">
                          No Sales Officers or PSRs match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      filteredSoPsrRows.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F5FAF7] transition-colors">
                          <td className="py-2 px-3 font-semibold text-[#101B14] border border-[#D9CBB8]">
                            {p.supplier_name || \`Supplier #\${p.supplier_id}\`}
                          </td>
                          <td className="py-2 px-3 border border-[#D9CBB8]">
                            <div className="font-semibold text-[#101B14]">{p.sales_officer_name || '—'}</div>
                            <div className="text-[10px] font-mono text-[#535E56]">{p.sales_officer_code || ''}</div>
                          </td>
                          <td className="py-2 px-3 border border-[#D9CBB8]">
                            <div className="font-semibold text-[#1B4332]">{p.name}</div>
                            <div className="text-[10px] font-mono text-[#535E56]">{p.psr_code}</div>
                          </td>
                          <td className="py-2 px-3 text-[#535E56] border border-[#D9CBB8]">
                            {p.sub_route || p.assigned_area || '—'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-[#101B14] border border-[#D9CBB8] whitespace-nowrap">
                            {Number(p.total_cases_sold || 0).toLocaleString()} cases
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-[#1B4332] border border-[#D9CBB8] whitespace-nowrap">
                            ৳{formatMoney(p.total_revenue)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : activeSubTab === 'master_hierarchy' ? (`,
'purchase_ledger tab content'
);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully patched SuperadminCommercialLogs.tsx');
