import fs from 'fs';

function patchFile(filePath, replacements) {
  let content = fs.readFileSync(filePath, 'utf8');
  const nl = content.includes('\r\n') ? '\r\n' : '\n';
  const norm = (s) => s.replace(/\r?\n/g, nl);
  for (const { target, replacement, label } of replacements) {
    const t = norm(target);
    const r = norm(replacement);
    if (!content.includes(t)) {
      throw new Error(`[${filePath}] Target not found for: ${label}`);
    }
    content = content.replace(t, r);
  }
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`Patched ${filePath} successfully.`);
}

patchFile('d:/Projects/Fizz-Drop/fizzdrop-client/src/pages/SalesManagement/AsmDashboard.tsx', [
  {
    label: 'SalesManagerReport & SoSupplierSaleItem',
    target: `interface SalesManagerReport {
  id: number;
  report_type: string;
  asm_id: number;
  rsm_id: number;
  district_id: number;
  district_name: string;
  division: string;
  reporting_period: string;
  total_sales_cases: number;
  total_revenue: number;
  overall_profit: number;
  overall_loss: number;
  so_count: number;
  active_orders_count: number;
  product_demands_json?: string;
  so_activities_json?: string;
  notes: string;
  status: string;
  submitted_at: string;
}`,
    replacement: `interface SoSupplierSaleItem {
  so_id: number;
  so_name: string;
  officer_code: string;
  city: string;
  assigned_area: string;
  supplier_id?: number;
  supplier_name: string;
  cases_sold: number;
  worth_amount: number;
}

interface SalesManagerReport {
  id: number;
  report_type: string;
  asm_id: number;
  rsm_id: number;
  district_id: number;
  district_name: string;
  division: string;
  reporting_period: string;
  total_sales_cases: number;
  total_revenue: number;
  overall_profit: number;
  overall_loss: number;
  so_count: number;
  active_orders_count: number;
  product_demands_json?: string;
  so_activities_json?: string;
  so_supplier_sales_json?: string;
  notes: string;
  status: string;
  submitted_at: string;
}

const parseSoSupplierSales = (raw?: string): SoSupplierSaleItem[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};`,
  },
  {
    label: 'soSupplierSales state',
    target: `  const [productDemands, setProductDemands] = useState<ProductDemandItem[]>([]);
  const [reports, setReports] = useState<SalesManagerReport[]>([]);`,
    replacement: `  const [productDemands, setProductDemands] = useState<ProductDemandItem[]>([]);
  const [soSupplierSales, setSoSupplierSales] = useState<SoSupplierSaleItem[]>([]);
  const [reports, setReports] = useState<SalesManagerReport[]>([]);`,
  },
  {
    label: 'setSoSupplierSales in fetchAsmData',
    target: `        setProductDemands(data.product_demands || []);
        setReports(data.reports || []);`,
    replacement: `        setProductDemands(data.product_demands || []);
        setSoSupplierSales(data.so_supplier_sales || []);
        setReports(data.reports || []);`,
  },
  {
    label: 'Submit Report Modal preview',
    target: `                <div className="p-2 rounded-xl bg-white border border-[#C8DCD0]">
                  <span className="text-[9px] text-[#607C6B] block uppercase">Overall Loss</span>
                  <span className="font-black text-[#b91c1c]">৳{(summary.overall_loss ?? 0).toLocaleString()}</span>
                </div>
              </div>
            </div>`,
    replacement: `                <div className="p-2 rounded-xl bg-white border border-[#C8DCD0]">
                  <span className="text-[9px] text-[#607C6B] block uppercase">Overall Loss</span>
                  <span className="font-black text-[#b91c1c]">৳{(summary.overall_loss ?? 0).toLocaleString()}</span>
                </div>
              </div>

              {soSupplierSales.length > 0 && (
                <div className="mt-3 pt-3 border-t border-[#C8DCD0]">
                  <span className="text-[10px] font-bold text-[#193824] uppercase tracking-wider block mb-1.5">
                    Supplier &amp; Sales Officer Breakdown ({soSupplierSales.length} SOs)
                  </span>
                  <div className="max-h-40 overflow-y-auto rounded-xl border border-[#C8DCD0] bg-white">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-[#EEF6F0] text-[9px] font-mono uppercase text-[#607C6B] border-b border-[#C8DCD0]">
                        <tr>
                          <th className="py-1.5 px-2.5">Supplier</th>
                          <th className="py-1.5 px-2.5">Sales Officer</th>
                          <th className="py-1.5 px-2.5 text-right">Cases Sold</th>
                          <th className="py-1.5 px-2.5 text-right">Worth</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4EFE8]">
                        {soSupplierSales.map((item) => (
                          <tr key={item.so_id}>
                            <td className="py-1.5 px-2.5 font-semibold text-[#193824]">{item.supplier_name}</td>
                            <td className="py-1.5 px-2.5 text-[#365340]">
                              {item.so_name} <span className="text-[9px] font-mono text-[#607C6B]">({item.officer_code})</span>
                            </td>
                            <td className="py-1.5 px-2.5 text-right font-mono font-bold text-[#102618]">
                              {Number(item.cases_sold || 0).toLocaleString()} cs
                            </td>
                            <td className="py-1.5 px-2.5 text-right font-mono font-bold text-[#2E7D46]">
                              ৳{Number(item.worth_amount || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>`,
  },
  {
    label: 'selectedReportViewer container',
    target: `      {/* MODAL: View Specific Report */}
      {selectedReportViewer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#193824]/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-[#C8DCD0] rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 text-[#102618]">`,
    replacement: `      {/* MODAL: View Specific Report */}
      {selectedReportViewer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#193824]/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-[#C8DCD0] rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto text-[#102618]">`,
  },
  {
    label: 'selectedReportViewer breakdown table',
    target: `              <div>
                <span className="text-[9px] text-[#607C6B] uppercase block">Loss</span>
                <span className="font-black text-[#b91c1c]">৳{Number(selectedReportViewer.overall_loss).toLocaleString()}</span>
              </div>
            </div>`,
    replacement: `              <div>
                <span className="text-[9px] text-[#607C6B] uppercase block">Loss</span>
                <span className="font-black text-[#b91c1c]">৳{Number(selectedReportViewer.overall_loss).toLocaleString()}</span>
              </div>
            </div>

            {(() => {
              const breakdown = parseSoSupplierSales(selectedReportViewer.so_supplier_sales_json);
              if (breakdown.length === 0) return null;
              const totalCases = breakdown.reduce((sum, r) => sum + Number(r.cases_sold || 0), 0);
              const totalWorth = breakdown.reduce((sum, r) => sum + Number(r.worth_amount || 0), 0);
              return (
                <div className="space-y-1.5">
                  <span className="text-[10px] text-[#193824] uppercase font-bold block">
                    Supplier &amp; Sales Officer Breakdown
                  </span>
                  <div className="overflow-x-auto rounded-2xl border border-[#C8DCD0]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#EEF6F0] text-[10px] font-mono uppercase text-[#607C6B] border-b border-[#C8DCD0]">
                        <tr>
                          <th className="py-2 px-3">Supplier</th>
                          <th className="py-2 px-3">Sales Officer</th>
                          <th className="py-2 px-3">City / Area</th>
                          <th className="py-2 px-3 text-right">Cases Sold</th>
                          <th className="py-2 px-3 text-right">Worth (৳)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4EFE8] bg-white">
                        {breakdown.map((item) => (
                          <tr key={item.so_id} className="hover:bg-[#F5FAF7]">
                            <td className="py-2 px-3 font-bold text-[#193824]">{item.supplier_name}</td>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-[#102618]">{item.so_name}</div>
                              <div className="text-[10px] font-mono text-[#607C6B]">{item.officer_code}</div>
                            </td>
                            <td className="py-2 px-3 text-[11px] text-[#365340]">
                              {[item.city, item.assigned_area].filter(Boolean).join(' • ') || '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#102618]">
                              {Number(item.cases_sold || 0).toLocaleString()} cs
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#2E7D46]">
                              ৳{Number(item.worth_amount || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-[#F5FAF7] border-t border-[#C8DCD0] font-mono text-xs">
                        <tr>
                          <td colSpan={3} className="py-2 px-3 font-bold text-[#193824] uppercase text-[10px]">
                            Total ({breakdown.length} Sales Officers)
                          </td>
                          <td className="py-2 px-3 text-right font-black text-[#102618]">
                            {totalCases.toLocaleString()} cs
                          </td>
                          <td className="py-2 px-3 text-right font-black text-[#2E7D46]">
                            ৳{totalWorth.toLocaleString()}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              );
            })()}`,
  },
]);

patchFile('d:/Projects/Fizz-Drop/fizzdrop-client/src/pages/SalesManagement/RsmDashboard.tsx', [
  {
    label: 'SalesManagerReport & SoSupplierSaleItem in RSM',
    target: `interface SalesManagerReport {
  id: number;
  report_type: string;
  asm_id: number;
  rsm_id: number;
  district_id: number;
  district_name: string;
  division: string;
  reporting_period: string;
  total_sales_cases: number;
  total_revenue: number;
  overall_profit: number;
  overall_loss: number;
  so_count: number;
  active_orders_count: number;
  product_demands_json?: string;
  so_activities_json?: string;
  notes: string;
  status: string;
  submitted_at: string;
}`,
    replacement: `interface SoSupplierSaleItem {
  so_id: number;
  so_name: string;
  officer_code: string;
  city: string;
  assigned_area: string;
  supplier_id?: number;
  supplier_name: string;
  cases_sold: number;
  worth_amount: number;
}

interface SalesManagerReport {
  id: number;
  report_type: string;
  asm_id: number;
  rsm_id: number;
  district_id: number;
  district_name: string;
  division: string;
  reporting_period: string;
  total_sales_cases: number;
  total_revenue: number;
  overall_profit: number;
  overall_loss: number;
  so_count: number;
  active_orders_count: number;
  product_demands_json?: string;
  so_activities_json?: string;
  so_supplier_sales_json?: string;
  notes: string;
  status: string;
  submitted_at: string;
}

const parseSoSupplierSales = (raw?: string): SoSupplierSaleItem[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};`,
  },
  {
    label: 'RSM selectedReportModal breakdown table',
    target: `              <div>
                <span className="text-[10px] text-[#67888A] uppercase block font-bold">Loss</span>
                <span className="text-base font-black text-[#b91c1c]">৳{Number(selectedReportModal.overall_loss).toLocaleString()}</span>
              </div>
            </div>`,
    replacement: `              <div>
                <span className="text-[10px] text-[#67888A] uppercase block font-bold">Loss</span>
                <span className="text-base font-black text-[#b91c1c]">৳{Number(selectedReportModal.overall_loss).toLocaleString()}</span>
              </div>
            </div>

            {(() => {
              const breakdown = parseSoSupplierSales(selectedReportModal.so_supplier_sales_json);
              if (breakdown.length === 0) return null;
              const totalCases = breakdown.reduce((sum, r) => sum + Number(r.cases_sold || 0), 0);
              const totalWorth = breakdown.reduce((sum, r) => sum + Number(r.worth_amount || 0), 0);
              return (
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-[#48686A] uppercase block">
                    Supplier &amp; Sales Officer Breakdown
                  </span>
                  <div className="overflow-x-auto rounded-2xl border border-[#CDE2E3]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#EAF6F7] text-[10px] font-mono uppercase text-[#48686A] border-b border-[#CDE2E3]">
                        <tr>
                          <th className="py-2 px-3">Supplier</th>
                          <th className="py-2 px-3">Sales Officer</th>
                          <th className="py-2 px-3">City / Area</th>
                          <th className="py-2 px-3 text-right">Cases Sold</th>
                          <th className="py-2 px-3 text-right">Worth (৳)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E1F0F1] bg-white">
                        {breakdown.map((item) => (
                          <tr key={item.so_id} className="hover:bg-[#F4FDFE]">
                            <td className="py-2 px-3 font-bold text-[#163A3C]">{item.supplier_name}</td>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-[#112627]">{item.so_name}</div>
                              <div className="text-[10px] font-mono text-[#67888A]">{item.officer_code}</div>
                            </td>
                            <td className="py-2 px-3 text-[11px] text-[#48686A]">
                              {[item.city, item.assigned_area].filter(Boolean).join(' • ') || '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#112627]">
                              {Number(item.cases_sold || 0).toLocaleString()} cs
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#167a68]">
                              ৳{Number(item.worth_amount || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-[#F4FDFE] border-t border-[#CDE2E3] font-mono text-xs">
                        <tr>
                          <td colSpan={3} className="py-2 px-3 font-bold text-[#163A3C] uppercase text-[10px]">
                            Total ({breakdown.length} Sales Officers)
                          </td>
                          <td className="py-2 px-3 text-right font-black text-[#112627]">
                            {totalCases.toLocaleString()} cs
                          </td>
                          <td className="py-2 px-3 text-right font-black text-[#167a68]">
                            ৳{totalWorth.toLocaleString()}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              );
            })()}`,
  },
]);
