import fs from 'fs';

const filePath = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/Admin/SupplierWalletModal.tsx';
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

// 1. Add Calendar, ChevronLeft, ChevronRight imports
replaceExact(
`  Boxes,
  Layers,
} from 'lucide-react';`,
`  Boxes,
  Layers,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';`,
'lucide imports'
);

// 2. Add state & preset handler
replaceExact(
`  const [activeTab, setActiveTab] = useState<'topup' | 'pnl' | 'settings' | 'history'>('topup');`,
`  const [activeTab, setActiveTab] = useState<'topup' | 'pnl' | 'settings' | 'history'>('topup');
  const [txDatePreset, setTxDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [txStartDate, setTxStartDate] = useState<string>('');
  const [txEndDate, setTxEndDate] = useState<string>('');
  const [openTxCalendar, setOpenTxCalendar] = useState<'start' | 'end' | null>(null);
  const [txCalendarMonth, setTxCalendarMonth] = useState<Date>(() => new Date());

  const handleTxDatePreset = (preset: 'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH') => {
    setTxDatePreset(preset);
    setOpenTxCalendar(null);
    const now = new Date();
    const pad = (n: number) => (n < 10 ? \`0\${n}\` : \`\${n}\`);
    const fmt = (d: Date) => \`\${d.getFullYear()}-\${pad(d.getMonth() + 1)}-\${pad(d.getDate())}\`;

    if (preset === 'ALL') {
      setTxStartDate('');
      setTxEndDate('');
    } else if (preset === 'TODAY') {
      const t = fmt(now);
      setTxStartDate(t);
      setTxEndDate(t);
    } else if (preset === 'YESTERDAY') {
      const y = new Date();
      y.setDate(now.getDate() - 1);
      const yStr = fmt(y);
      setTxStartDate(yStr);
      setTxEndDate(yStr);
    } else if (preset === 'WEEK') {
      const w = new Date();
      w.setDate(now.getDate() - 7);
      setTxStartDate(fmt(w));
      setTxEndDate(fmt(now));
    } else if (preset === 'MONTH') {
      const m = new Date();
      m.setDate(now.getDate() - 30);
      setTxStartDate(fmt(m));
      setTxEndDate(fmt(now));
    }
  };`,
'state & preset handler'
);

// 3. Wrap history tab with date filter bar & filteredTx
replaceExact(
`          {/* 3. TRANSACTION HISTORY TAB */}
          {activeTab === 'history' && (
            <div className="space-y-3">
              {(!walletData?.transactions || walletData.transactions.length === 0) ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <Receipt className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  No commercial transactions recorded yet.
                </div>
              ) : (
                walletData.transactions.map((tx: any) => {`,
`          {/* 3. TRANSACTION HISTORY TAB */}
          {activeTab === 'history' && (() => {
            const allTx = walletData?.transactions || [];
            const filteredTx = allTx.filter((tx: any) => {
              if (!txStartDate && !txEndDate) return true;
              const raw = tx.created_at ? new Date(tx.created_at) : null;
              if (!raw || isNaN(raw.getTime())) return false;
              const pad = (n: number) => (n < 10 ? \`0\${n}\` : \`\${n}\`);
              const localIso = \`\${raw.getFullYear()}-\${pad(raw.getMonth() + 1)}-\${pad(raw.getDate())}\`;
              if (txStartDate && localIso < txStartDate) return false;
              if (txEndDate && localIso > txEndDate) return false;
              return true;
            });

            return (
            <div className="space-y-3">
              {/* Date Filter Bar */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-white overflow-hidden">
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
                        onClick={() => handleTxDatePreset(item.key)}
                        className={\`px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer \${
                          idx > 0 ? 'border-l border-slate-200' : ''
                        } \${
                          txDatePreset === item.key
                            ? 'bg-[#1B4332] text-white'
                            : 'bg-white text-slate-700 hover:bg-emerald-50'
                        }\`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <span className="text-[11px] font-mono font-bold text-slate-600">
                    {filteredTx.length} of {allTx.length} transactions
                  </span>
                </div>

                {/* Visual Calendar Picker */}
                <div className="relative flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#1B4332]" /> Dates:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (txStartDate) {
                        const [y, m] = txStartDate.split('-').map(Number);
                        if (y && m) setTxCalendarMonth(new Date(y, m - 1, 1));
                      }
                      setOpenTxCalendar(openTxCalendar === 'start' ? null : 'start');
                    }}
                    className={\`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer \${
                      openTxCalendar === 'start'
                        ? 'bg-emerald-50 border-[#1B4332] text-slate-900 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50/50'
                    }\`}
                  >
                    <Calendar className="w-3 h-3 text-[#1B4332]" />
                    <span>
                      {txStartDate
                        ? new Date(txStartDate + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                        : 'Start Date'}
                    </span>
                  </button>
                  <span className="text-slate-400 text-[11px]">to</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (txEndDate) {
                        const [y, m] = txEndDate.split('-').map(Number);
                        if (y && m) setTxCalendarMonth(new Date(y, m - 1, 1));
                      }
                      setOpenTxCalendar(openTxCalendar === 'end' ? null : 'end');
                    }}
                    className={\`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer \${
                      openTxCalendar === 'end'
                        ? 'bg-emerald-50 border-[#1B4332] text-slate-900 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50/50'
                    }\`}
                  >
                    <Calendar className="w-3 h-3 text-[#1B4332]" />
                    <span>
                      {txEndDate
                        ? new Date(txEndDate + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                        : 'End Date'}
                    </span>
                  </button>

                  {(txStartDate || txEndDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setTxStartDate('');
                        setTxEndDate('');
                        setTxDatePreset('ALL');
                        setOpenTxCalendar(null);
                      }}
                      className="p-1 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                      title="Clear date filter"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}

                  {openTxCalendar && (
                    <div className="absolute left-0 top-full mt-2 z-50 w-72 rounded-2xl bg-white border border-slate-200 shadow-xl p-3.5">
                      <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-100">
                        <button
                          type="button"
                          onClick={() => setTxCalendarMonth(new Date(txCalendarMonth.getFullYear(), txCalendarMonth.getMonth() - 1, 1))}
                          className="p-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 hover:bg-emerald-50 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <div className="text-center">
                          <div className="text-xs font-black text-slate-900">
                            {txCalendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                          </div>
                          <div className="text-[10px] font-semibold text-[#1B4332]">
                            {openTxCalendar === 'start' ? 'Pick Start Date' : 'Pick End Date'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTxCalendarMonth(new Date(txCalendarMonth.getFullYear(), txCalendarMonth.getMonth() + 1, 1))}
                          className="p-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 hover:bg-emerald-50 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500 mb-1">
                        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                          <div key={d} className="py-1">{d}</div>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-1 text-center text-xs">
                        {(() => {
                          const year = txCalendarMonth.getFullYear();
                          const month = txCalendarMonth.getMonth();
                          const firstDay = new Date(year, month, 1).getDay();
                          const daysInMonth = new Date(year, month + 1, 0).getDate();
                          const pad = (n: number) => (n < 10 ? \`0\${n}\` : \`\${n}\`);
                          const cells: React.ReactNode[] = [];
                          for (let i = 0; i < firstDay; i++) cells.push(<div key={\`e-\${i}\`} />);
                          for (let day = 1; day <= daysInMonth; day++) {
                            const iso = \`\${year}-\${pad(month + 1)}-\${pad(day)}\`;
                            const isStart = txStartDate === iso;
                            const isEnd = txEndDate === iso;
                            const inRange = Boolean(txStartDate && txEndDate && iso > txStartDate && iso < txEndDate);
                            cells.push(
                              <button
                                key={iso}
                                type="button"
                                onClick={() => {
                                  if (openTxCalendar === 'start') {
                                    setTxStartDate(iso);
                                    if (txEndDate && iso > txEndDate) setTxEndDate(iso);
                                  } else {
                                    setTxEndDate(iso);
                                    if (txStartDate && iso < txStartDate) setTxStartDate(iso);
                                  }
                                  setTxDatePreset('CUSTOM');
                                  setOpenTxCalendar(null);
                                }}
                                className={\`py-1.5 rounded-lg font-mono text-[11px] font-bold transition-colors cursor-pointer \${
                                  isStart || isEnd
                                    ? 'bg-[#1B4332] text-white'
                                    : inRange
                                    ? 'bg-emerald-100 text-emerald-950'
                                    : 'bg-slate-50 text-slate-800 hover:bg-emerald-50'
                                }\`}
                              >
                                {day}
                              </button>
                            );
                          }
                          return cells;
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {filteredTx.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <Receipt className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  {allTx.length === 0 ? 'No commercial transactions recorded yet.' : 'No transactions match the selected date range.'}
                </div>
              ) : (
                filteredTx.map((tx: any) => {`,
'history tab date filter'
);

replaceExact(
`                  );
                })
              )}
            </div>
          )}`,
`                  );
                })
              )}
            </div>
            );
          })()}`,
'close IIFE'
);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully patched SupplierWalletModal.tsx');
