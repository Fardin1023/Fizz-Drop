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

// 1. Add ChevronLeft icon
replaceExact(
`  ChevronRight,
  ChevronDown,`,
`  ChevronLeft,
  ChevronRight,
  ChevronDown,`,
'ChevronLeft import'
);

// 2. Add calendar popover state right after datePreset
replaceExact(
`  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');`,
`  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [openCalendar, setOpenCalendar] = useState<'start' | 'end' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());`,
'calendar popover state'
);

// 3. Replace manual <input type="date" /> block with clickable Calendar Picker buttons + interactive month grid popover
replaceExact(
`          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Calendar className="w-3 h-3" /> Dates:
            </span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setDatePreset('CUSTOM');
              }}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <span className="text-slate-300 text-xs">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setDatePreset('CUSTOM');
              }}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>`,
`          <div className="relative flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
            <span className="text-[10px] font-bold text-[#535E56] uppercase tracking-wider flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#1B4332]" /> Dates:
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
              className={\`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors cursor-pointer \${
                openCalendar === 'start'
                  ? 'bg-[#E3EDE5] border-[#1B4332] text-[#101B14] font-bold'
                  : 'bg-white border-[#D9CBB8] text-[#101B14] hover:bg-[#F5FAF7]'
              }\`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#1B4332]" />
              <span>{startDate ? new Date(startDate + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Select Start Date'}</span>
            </button>

            <span className="text-[#535E56] text-xs font-semibold">to</span>

            <button
              type="button"
              onClick={() => {
                if (endDate) {
                  const [y, m] = endDate.split('-').map(Number);
                  if (y && m) setCalendarMonth(new Date(y, m - 1, 1));
                }
                setOpenCalendar(openCalendar === 'end' ? null : 'end');
              }}
              className={\`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors cursor-pointer \${
                openCalendar === 'end'
                  ? 'bg-[#E3EDE5] border-[#1B4332] text-[#101B14] font-bold'
                  : 'bg-white border-[#D9CBB8] text-[#101B14] hover:bg-[#F5FAF7]'
              }\`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#1B4332]" />
              <span>{endDate ? new Date(endDate + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Select End Date'}</span>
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
                className="p-1.5 rounded-lg bg-white border border-[#D9CBB8] text-[#535E56] hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {openCalendar && (
              <div className="absolute right-0 top-full mt-2 z-50 w-72 rounded-2xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-xl p-3.5">
                <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-[#D9CBB8]">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                    className="p-1 rounded-lg bg-white border border-[#D9CBB8] text-[#101B14] hover:bg-[#E3EDE5] cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <div className="text-xs font-black text-[#101B14]">
                      {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </div>
                    <div className="text-[10px] font-semibold text-[#1B4332]">
                      {openCalendar === 'start' ? 'Pick Start Date' : 'Pick End Date'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                    className="p-1 rounded-lg bg-white border border-[#D9CBB8] text-[#101B14] hover:bg-[#E3EDE5] cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#535E56] mb-1">
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                    <div key={d} className="py-1">{d}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {(() => {
                    const year = calendarMonth.getFullYear();
                    const month = calendarMonth.getMonth();
                    const firstDay = new Date(year, month, 1).getDay();
                    const daysInMonth = new Date(year, month + 1, 0).getDate();
                    const pad = (n: number) => (n < 10 ? \`0\${n}\` : \`\${n}\`);
                    const cells: React.ReactNode[] = [];
                    for (let i = 0; i < firstDay; i++) {
                      cells.push(<div key={\`empty-\${i}\`} />);
                    }
                    for (let day = 1; day <= daysInMonth; day++) {
                      const iso = \`\${year}-\${pad(month + 1)}-\${pad(day)}\`;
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
                          className={\`py-1.5 rounded-lg font-mono text-[11px] font-bold transition-colors cursor-pointer \${
                            isStart || isEnd
                              ? 'bg-[#1B4332] text-white'
                              : inRange
                              ? 'bg-[#CFE0D2] text-[#101B14]'
                              : 'bg-white text-[#101B14] hover:bg-[#E3EDE5] border border-transparent hover:border-[#B8CBBE]'
                          }\`}
                        >
                          {day}
                        </button>
                      );
                    }
                    return cells;
                  })()}
                </div>

                <div className="mt-2.5 pt-2 border-t border-[#D9CBB8] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const pad = (n: number) => (n < 10 ? \`0\${n}\` : \`\${n}\`);
                      const todayIso = \`\${now.getFullYear()}-\${pad(now.getMonth() + 1)}-\${pad(now.getDate())}\`;
                      if (openCalendar === 'start') setStartDate(todayIso);
                      else setEndDate(todayIso);
                      setDatePreset('CUSTOM');
                      setOpenCalendar(null);
                    }}
                    className="text-[11px] font-bold text-[#1B4332] hover:underline cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenCalendar(null)}
                    className="text-[11px] font-semibold text-[#535E56] hover:text-[#101B14] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>`,
'interactive calendar picker'
);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully added interactive calendar picker to SuperadminCommercialLogs.tsx');
