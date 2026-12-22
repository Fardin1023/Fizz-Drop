import fs from 'fs';

const path = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/SalesManagement/RsmDashboard.tsx';
let text = fs.readFileSync(path, 'utf8');

text = text.replace(
  /counts=\{\{\s*asms: asms\.length,\s*demands: productDemands\.length,\s*reports: reports\.length,\s*\}\}/m,
  `counts={{
            asms: asms.length,
            reports: reports.length,
          }}`
);

const asmTable = `            {/* District ASMs Table (with SO Count & Cases Sold per SO) */}
            <div className="bg-white rounded-3xl border border-[#CDE2E3] shadow-xs overflow-hidden">
              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-[#CDE2E3]/70">
                {filteredAsms.map((asm: any) => {
                  const soList: any[] = Array.isArray(asm.sales_officers) ? asm.sales_officers : [];
                  return (
                    <div key={\`m-asm-\${asm.id}\`} className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-[10px] font-black text-[#2A969C]">{asm.code} • {asm.district_name}</div>
                          <div className="font-black text-sm text-[#112627]">{asm.name}</div>
                          <div className="text-[11px] text-[#48686A]">{asm.phone}</div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#DCF1F2] text-[#163A3C] border border-[#CDE2E3]">
                          {asm.so_count ?? soList.length} SOs
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-[#F4FDFE] border border-[#CDE2E3] space-y-1">
                        <div className="text-[10px] font-bold uppercase text-[#48686A]">Sales Officers &amp; Cases Sold</div>
                        {soList.length === 0 ? (
                          <div className="text-[11px] text-[#67888A] italic">No SOs assigned</div>
                        ) : (
                          soList.map((so: any) => (
                            <div key={\`m-so-\${so.id}\`} className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-[#163A3C]">{so.name} ({so.officer_code})</span>
                              <span className="font-mono font-bold text-[#2A969C]">{Number(so.cases_sold || 0)} cs</span>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div className="font-mono text-[11px]">
                          <strong className="text-[#112627]">{asm.total_sales_cases} cs</strong> •{' '}
                          <strong className="text-[#167a68]">৳{Number(asm.overall_profit || 0).toLocaleString()}</strong>
                        </div>
                        <Link
                          to={\`/asm?asmId=\${asm.id}\`}
                          className="px-2.5 py-1 rounded-xl bg-[#163A3C] text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <span>Open ASM</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#163A3C] text-[#E5FAFB]">
                      <th className="py-3 px-3.5 font-bold border border-[#235356] whitespace-nowrap">ASM Code &amp; Name</th>
                      <th className="py-3 px-3.5 font-bold border border-[#235356]">District</th>
                      <th className="py-3 px-3.5 font-bold border border-[#235356] text-center whitespace-nowrap">SO Count</th>
                      <th className="py-3 px-3.5 font-bold border border-[#235356]">Sales Officers &amp; Cases Sold</th>
                      <th className="py-3 px-3.5 font-bold border border-[#235356] text-right whitespace-nowrap">Total Sales</th>
                      <th className="py-3 px-3.5 font-bold border border-[#235356] text-right whitespace-nowrap">Profit / Loss</th>
                      <th className="py-3 px-3.5 font-bold border border-[#235356] text-center whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAsms.map((asm: any) => {
                      const soList: any[] = Array.isArray(asm.sales_officers) ? asm.sales_officers : [];
                      return (
                        <tr key={asm.id} className="hover:bg-[#F4FDFE] transition-colors">
                          <td className="py-3 px-3.5 border border-[#CDE2E3] whitespace-nowrap align-top">
                            <div className="font-mono text-[10px] font-black text-[#2A969C]">{asm.code}</div>
                            <div className="font-black text-[#112627]">{asm.name}</div>
                            <div className="text-[10px] text-[#48686A] font-mono">{asm.phone}</div>
                          </td>
                          <td className="py-3 px-3.5 border border-[#CDE2E3] whitespace-nowrap align-top">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#DCF1F2] text-[#163A3C] font-bold text-[11px]">
                              <MapPin className="w-3 h-3 text-[#2A969C]" />
                              {asm.district_name}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 border border-[#CDE2E3] text-center align-top whitespace-nowrap">
                            <span className="px-2.5 py-1 rounded-full bg-[#DCF1F2] text-[#163A3C] border border-[#CDE2E3] font-mono font-black text-xs">
                              {asm.so_count ?? soList.length} SO{(asm.so_count ?? soList.length) === 1 ? '' : 's'}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 border border-[#CDE2E3] align-top">
                            {soList.length === 0 ? (
                              <span className="text-[11px] text-[#67888A] italic">No SOs assigned</span>
                            ) : (
                              <div className="space-y-1">
                                {soList.map((so: any) => (
                                  <div
                                    key={\`so-\${asm.id}-\${so.id}\`}
                                    className="flex items-center justify-between gap-3 px-2.5 py-1 rounded-lg bg-[#F4FDFE] border border-[#CDE2E3]/80 text-[11px]"
                                  >
                                    <span className="font-semibold text-[#112627]">
                                      {so.name} <span className="font-mono text-[10px] text-[#48686A]">({so.officer_code})</span>
                                    </span>
                                    <span className="font-mono font-black text-[#2A969C] whitespace-nowrap">
                                      {Number(so.cases_sold || 0)} cs
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3.5 border border-[#CDE2E3] text-right font-mono align-top whitespace-nowrap">
                            <div className="font-black text-[#112627]">{asm.total_sales_cases} cs</div>
                            <div className="text-[10px] text-[#2A969C] font-bold">৳{Number(asm.total_revenue || 0).toLocaleString()}</div>
                          </td>
                          <td className="py-3 px-3.5 border border-[#CDE2E3] text-right font-mono align-top whitespace-nowrap">
                            <div className="font-black text-[#167a68]">৳{Number(asm.overall_profit || 0).toLocaleString()}</div>
                            <div className="text-[10px] text-[#b91c1c] font-bold">-৳{Number(asm.overall_loss || 0).toLocaleString()}</div>
                          </td>
                          <td className="py-3 px-3.5 border border-[#CDE2E3] text-center align-top whitespace-nowrap">
                            <Link
                              to={\`/asm?asmId=\${asm.id}\`}
                              className="px-2.5 py-1.5 rounded-xl bg-[#163A3C] hover:bg-[#235356] text-white text-[11px] font-bold transition inline-flex items-center gap-1 shadow-xs"
                            >
                              <span>Open ASM</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>`;

const reportsTable = `            {/* Reports Table with View Button */}
            <div className="bg-white rounded-3xl border border-[#CDE2E3] shadow-xs overflow-hidden">
              {reports.length === 0 ? (
                <div className="p-12 text-center text-[#67888A] space-y-2">
                  <FileText className="w-8 h-8 text-[#48686A] mx-auto" />
                  <p className="font-bold text-sm text-[#112627]">No Combined Reports Received Yet</p>
                  <p className="text-xs text-[#48686A]">
                    Area Sales Managers can generate and submit consolidated reports from the ASM District Portal.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-[#CDE2E3]/70">
                    {reports.map((rep) => (
                      <div key={\`m-rep-\${rep.id}\`} className="p-4 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-black text-[#112627]">{rep.district_name} District</div>
                            <div className="text-[11px] text-[#48686A]">
                              Period: {rep.reporting_period} • {new Date(rep.submitted_at).toLocaleDateString()}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedReportModal(rep)}
                            className="px-3 py-1.5 rounded-xl bg-[#163A3C] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-[#F4FDFE] border border-[#CDE2E3] font-mono text-[11px]">
                          <div>Sales: <strong>{rep.total_sales_cases} cs</strong></div>
                          <div>Rev: <strong className="text-[#2A969C]">৳{Number(rep.total_revenue).toLocaleString()}</strong></div>
                          <div>Profit: <strong className="text-[#167a68]">৳{Number(rep.overall_profit).toLocaleString()}</strong></div>
                          <div>Loss: <strong className="text-[#b91c1c]">৳{Number(rep.overall_loss).toLocaleString()}</strong></div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#163A3C] text-[#E5FAFB]">
                          <th className="py-3 px-3.5 font-bold border border-[#235356] whitespace-nowrap">Submitted Date</th>
                          <th className="py-3 px-3.5 font-bold border border-[#235356]">ASM &amp; District</th>
                          <th className="py-3 px-3.5 font-bold border border-[#235356]">Reporting Period</th>
                          <th className="py-3 px-3.5 font-bold border border-[#235356] text-right whitespace-nowrap">Sales Volume</th>
                          <th className="py-3 px-3.5 font-bold border border-[#235356] text-right whitespace-nowrap">Revenue</th>
                          <th className="py-3 px-3.5 font-bold border border-[#235356] text-right whitespace-nowrap">Profit / Loss</th>
                          <th className="py-3 px-3.5 font-bold border border-[#235356] text-center whitespace-nowrap">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reports.map((rep) => (
                          <tr key={rep.id} className="hover:bg-[#F4FDFE] transition-colors">
                            <td className="py-3 px-3.5 border border-[#CDE2E3] font-mono text-[11px] text-[#48686A] whitespace-nowrap">
                              {new Date(rep.submitted_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                            </td>
                            <td className="py-3 px-3.5 border border-[#CDE2E3]">
                              <div className="font-black text-[#112627]">{rep.district_name} District</div>
                              {rep.asm_name && <div className="text-[11px] text-[#48686A]">{rep.asm_name}</div>}
                            </td>
                            <td className="py-3 px-3.5 border border-[#CDE2E3] font-semibold text-[#163A3C]">
                              {rep.reporting_period}
                            </td>
                            <td className="py-3 px-3.5 border border-[#CDE2E3] text-right font-mono font-bold text-[#112627] whitespace-nowrap">
                              {rep.total_sales_cases} Cases
                            </td>
                            <td className="py-3 px-3.5 border border-[#CDE2E3] text-right font-mono font-bold text-[#2A969C] whitespace-nowrap">
                              ৳{Number(rep.total_revenue).toLocaleString()}
                            </td>
                            <td className="py-3 px-3.5 border border-[#CDE2E3] text-right font-mono whitespace-nowrap">
                              <div className="font-bold text-[#167a68]">৳{Number(rep.overall_profit).toLocaleString()}</div>
                              <div className="text-[10px] font-bold text-[#b91c1c]">-৳{Number(rep.overall_loss).toLocaleString()}</div>
                            </td>
                            <td className="py-3 px-3.5 border border-[#CDE2E3] text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSelectedReportModal(rep)}
                                className="px-3 py-1.5 rounded-xl bg-[#163A3C] hover:bg-[#235356] text-white text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#E5FAFB]" />
                                <span>View</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>`;

text = text.replace(
  /\{\/\* Grid of ASM District Cards \*\/\}[\s\S]*?<\/div>\s*\r?\n\s*<\/div>\s*\r?\n\s*\)\}\s*\r?\n\s*\{\/\* =+ \*\/\}\s*\r?\n\s*\{\/\* TAB 2: PRODUCT DEMANDS BREAKDOWN \*\/\}/,
  asmTable + '\n          </div>\n        )}\n\n        {/* ========================================================================= */}\n        {/* TAB 2: PRODUCT DEMANDS BREAKDOWN */}'
);

text = text.replace(
  /<div className="space-y-3">\s*\r?\n\s*\{reports\.map\(\(rep\) => \([\s\S]*?<\/div>\s*\r?\n\s*<\/div>\s*\r?\n\s*\)\}\s*\r?\n\s*\{\/\* =+ \*\/\}\s*\r?\n\s*\{\/\* TAB 4: REGIONAL FLEET/,
  reportsTable + '\n          </div>\n        )}\n\n        {/* ========================================================================= */}\n        {/* TAB 4: REGIONAL FLEET'
);

fs.writeFileSync(path, text, 'utf8');
console.log('Replaced ASM and Reports sections cleanly');
