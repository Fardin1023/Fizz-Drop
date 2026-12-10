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

// 1. Remove Header Banner (Image 2) and move Export CSV + LoadingIndicator cleanly into the segmented filter bar
replaceExact(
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
      </div>`,
`  return (
    <div className="space-y-5">`,
'Remove Header Banner'
);

replaceExact(
`          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E3EDE5] text-[#101B14] border border-[#B8CBBE] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-700" /> Filtered View
              </span>
            )}
            <span className="text-[11px] font-semibold text-[#535E56]">
              Supplier → Sales Officer → PSR
            </span>
          </div>`,
`          <div className="flex items-center gap-2.5 flex-wrap">
            {hasActiveFilters && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E3EDE5] text-[#101B14] border border-[#B8CBBE] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-700" /> Filtered View
              </span>
            )}
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#E3EDE5] text-[#101B14] font-semibold text-xs border border-[#D9CBB8] transition-all cursor-pointer"
              title="Export Current Table Records to CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>Export CSV</span>
            </button>
            <LoadingIndicator loading={loading} label="Syncing..." iconClassName="w-3.5 h-3.5" />
          </div>`,
'Keep Export CSV and LoadingIndicator in filter bar'
);

// 2. Remove Navigation Sub-Tabs bar (Image 1)
const navStartMarker = norm('      {/* Navigation Sub-Tabs */}');
const contentMarker = norm('      {/* Main Tab Content Display */}');
const startIdx = content.indexOf(navStartMarker);
const endIdx = content.indexOf(contentMarker);
if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
  throw new Error('Could not locate Navigation Sub-Tabs block');
}
content = content.slice(0, startIdx) + content.slice(endIdx);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Removed Header Banner and Navigation Sub-Tabs from SuperadminCommercialLogs.tsx');
