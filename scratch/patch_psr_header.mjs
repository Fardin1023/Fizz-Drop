import fs from 'fs';

const fp = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages\\Superadmin\\SuperadminPsrManagement.tsx';
let content = fs.readFileSync(fp, 'utf8');
const eol = content.includes('\r\n') ? '\r\n' : '\n';
const norm = content.replace(/\r\n/g, '\n');

const t1 = `        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <LoadingIndicator loading={Boolean(loading)} iconClassName="w-4 h-4" />`;

const r1 = `        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <LoadingIndicator loading={Boolean(loading)} iconClassName="w-4 h-4" />

          {/* Top-Right Total PSR Count with Active / Inactive Hover Popover */}
          <div className="relative group">
            <div
              className="px-3.5 py-2 rounded-2xl bg-white/95 border border-[#c4dde9] shadow-2xs flex items-center gap-2 text-xs font-bold text-[#0F172A] cursor-default"
              title={\`Active: \${psrs.filter((p) => p.status === 'ACTIVE').length} | Inactive: \${psrs.filter((p) => p.status !== 'ACTIVE').length}\`}
            >
              <Store className="w-4 h-4 text-[#0284c7]" />
              <span>Total PSRs:</span>
              <span className="font-mono font-black text-sm text-[#0284c7]">{psrs.length}</span>
            </div>

            <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute right-0 top-full mt-2 z-30 bg-[#0F172A] text-white rounded-xl px-3 py-2 shadow-xl border border-slate-700 whitespace-nowrap text-[11px] flex items-center gap-3">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Active: <strong className="font-mono">{psrs.filter((p) => p.status === 'ACTIVE').length}</strong>
              </span>
              <span className="text-slate-500">|</span>
              <span className="flex items-center gap-1.5 font-semibold text-rose-300">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                Inactive: <strong className="font-mono">{psrs.filter((p) => p.status !== 'ACTIVE').length}</strong>
              </span>
            </div>
          </div>`;

const startMarker = `      {/* 2. Key Metrics Row */}`;
const endMarker = `      {/* 3. Dedicated Subsection: PSR Status, Incremental ID Filter & Live Activation Console */}`;

const sIdx = norm.indexOf(startMarker);
const eIdx = norm.indexOf(endMarker);

if (!norm.includes(t1) || sIdx === -1 || eIdx === -1 || eIdx <= sIdx) {
  console.error('Mismatch:', norm.includes(t1), sIdx, eIdx);
  process.exit(1);
}

const withoutMetrics = norm.slice(0, sIdx) + norm.slice(eIdx);
const updated = withoutMetrics.replace(t1, r1).replace(/\n/g, eol);
fs.writeFileSync(fp, updated, 'utf8');
console.log('Successfully updated SuperadminPsrManagement.tsx');
