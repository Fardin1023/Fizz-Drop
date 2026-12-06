import fs from 'fs';

const fp = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages\\Superadmin\\SuperadminRequisitionsHub.tsx';
let content = fs.readFileSync(fp, 'utf8');
const eol = content.includes('\r\n') ? '\r\n' : '\n';
const norm = content.replace(/\r\n/g, '\n');

const t1 = `  const filteredTickets = requisitions.filter((r) => {
    const term = search.toLowerCase();
    const matchesSearch =
      r.requisition_code.toLowerCase().includes(term) ||
      (r.supplier_name || '').toLowerCase().includes(term) ||
      (r.district_name || '').toLowerCase().includes(term) ||
      (r.supplier_remarks || '').toLowerCase().includes(term);

    const matchesDistrict = districtFilter === 'ALL' || String(r.district_id) === String(districtFilter);
    const matchesStatus = statusFilter === 'ALL' || r.status.toUpperCase() === statusFilter.toUpperCase();
    const matchesUrgency = urgencyFilter === 'ALL' || r.urgency.toUpperCase() === urgencyFilter.toUpperCase();

    return matchesSearch && matchesDistrict && matchesStatus && matchesUrgency;
  });`;

const r1 = `  // Strict LIFO: newest PENDING request is top of stack to process first (across all & same-supplier requests)
  const latestPendingId = (() => {
    const pending = requisitions
      .filter((r) => (r.status || '').toUpperCase() === 'PENDING')
      .sort((a, b) => {
        const diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        return diff !== 0 ? diff : b.id - a.id;
      });
    return pending.length > 0 ? pending[0].id : null;
  })();

  const filteredTickets = requisitions
    .filter((r) => {
      const term = search.toLowerCase();
      const matchesSearch =
        r.requisition_code.toLowerCase().includes(term) ||
        (r.supplier_name || '').toLowerCase().includes(term) ||
        (r.district_name || '').toLowerCase().includes(term) ||
        (r.supplier_remarks || '').toLowerCase().includes(term);

      const matchesDistrict = districtFilter === 'ALL' || String(r.district_id) === String(districtFilter);
      const matchesStatus = statusFilter === 'ALL' || r.status.toUpperCase() === statusFilter.toUpperCase();
      const matchesUrgency = urgencyFilter === 'ALL' || r.urgency.toUpperCase() === urgencyFilter.toUpperCase();

      return matchesSearch && matchesDistrict && matchesStatus && matchesUrgency;
    })
    .sort((a, b) => {
      const aPending = (a.status || '').toUpperCase() === 'PENDING';
      const bPending = (b.status || '').toUpperCase() === 'PENDING';
      if (aPending !== bPending) return aPending ? -1 : 1;
      const diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return diff !== 0 ? diff : b.id - a.id;
    });`;

const t2 = `                      <span className="text-[10px] font-mono text-slate-400">
                        Queue #{t.id}
                      </span>`;

const r2 = `                      <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1.5">
                        <span>Queue #{t.id}</span>
                        {t.status === 'PENDING' && t.id === latestPendingId && (
                          <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[9px] font-bold">
                            LIFO NEXT
                          </span>
                        )}
                      </span>`;

const t3 = `                        <button
                          onClick={() => handleOpenReconciliation(t)}
                          className={\`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs \${
                            t.status === 'PENDING'
                              ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20 active:scale-95'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                          }\`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{t.status === 'PENDING' ? 'Reconcile' : 'Audit'}</span>
                        </button>`;

const r3 = `                        <button
                          onClick={() => handleOpenReconciliation(t)}
                          disabled={t.status === 'PENDING' && latestPendingId !== null && t.id !== latestPendingId}
                          title={
                            t.status === 'PENDING' && latestPendingId !== null && t.id !== latestPendingId
                              ? 'LIFO Policy: Process the newest pending request first'
                              : undefined
                          }
                          className={\`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shadow-2xs \${
                            t.status === 'PENDING' && latestPendingId !== null && t.id !== latestPendingId
                              ? 'bg-slate-200 text-slate-500 cursor-not-allowed opacity-75'
                              : t.status === 'PENDING'
                              ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20 active:scale-95 cursor-pointer'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer'
                          }\`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>
                            {t.status === 'PENDING'
                              ? latestPendingId !== null && t.id !== latestPendingId
                                ? 'Queued (LIFO)'
                                : 'Reconcile'
                              : 'Audit'}
                          </span>
                        </button>`;

if (!norm.includes(t1) || !norm.includes(t2) || !norm.includes(t3)) {
  console.error('Target mismatch:', norm.includes(t1), norm.includes(t2), norm.includes(t3));
  process.exit(1);
}

const updated = norm.replace(t1, r1).replace(t2, r2).replace(t3, r3).replace(/\n/g, eol);
fs.writeFileSync(fp, updated, 'utf8');
console.log('Successfully patched SuperadminRequisitionsHub.tsx');
