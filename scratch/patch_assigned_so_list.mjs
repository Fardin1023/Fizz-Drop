import fs from 'fs';

const fp = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/Admin/SupplierAllocatedOutlets.tsx';
const raw = fs.readFileSync(fp, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const norm = raw.replace(/\r\n/g, '\n');

const replacements = [
  [
    `  const [search, setSearch] = useState('');
  const [selectedCityFilter, setSelectedCityFilter] = useState('ALL');
  const [selectedAreaFilter, setSelectedAreaFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'OFFICERS' | 'TERRITORY_OUTLETS'>('OFFICERS');`,
    `  const [search, setSearch] = useState('');
  const [soIdInput, setSoIdInput] = useState('');
  const [appliedSoIdFilter, setAppliedSoIdFilter] = useState('');
  const [selectedCityFilter, setSelectedCityFilter] = useState('ALL');
  const [selectedAreaFilter, setSelectedAreaFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'OFFICERS' | 'TERRITORY_OUTLETS'>('OFFICERS');`,
  ],
  [
    `  // Filtered Sales Officers
  const filteredOfficers = useMemo(() => {
    return salesOfficers.filter((so) => {
      const term = search.toLowerCase();
      const matchesSearch =
        !term ||
        so.name.toLowerCase().includes(term) ||
        so.officer_code.toLowerCase().includes(term) ||
        so.assigned_area.toLowerCase().includes(term) ||
        so.city.toLowerCase().includes(term) ||
        (so.phone && so.phone.includes(term));

      const matchesCity =
        selectedCityFilter === 'ALL' || so.city.toLowerCase() === selectedCityFilter.toLowerCase();

      const matchesArea =
        selectedAreaFilter === 'ALL' || so.assigned_area.toLowerCase() === selectedAreaFilter.toLowerCase();

      return matchesSearch && matchesCity && matchesArea;
    });
  }, [salesOfficers, search, selectedCityFilter, selectedAreaFilter]);`,
    `  // Filtered Sales Officers
  const filteredOfficers = useMemo(() => {
    return salesOfficers.filter((so) => {
      if (appliedSoIdFilter.trim() !== '') {
        return String(so.id) === appliedSoIdFilter.trim();
      }

      const term = search.toLowerCase();
      const matchesSearch =
        !term ||
        so.name.toLowerCase().includes(term) ||
        so.officer_code.toLowerCase().includes(term) ||
        so.assigned_area.toLowerCase().includes(term) ||
        so.city.toLowerCase().includes(term) ||
        (so.phone && so.phone.includes(term));

      const matchesCity =
        selectedCityFilter === 'ALL' || so.city.toLowerCase() === selectedCityFilter.toLowerCase();

      const matchesArea =
        selectedAreaFilter === 'ALL' || so.assigned_area.toLowerCase() === selectedAreaFilter.toLowerCase();

      return matchesSearch && matchesCity && matchesArea;
    });
  }, [salesOfficers, search, appliedSoIdFilter, selectedCityFilter, selectedAreaFilter]);`,
  ],
  [
    `                <h3 className="font-oswald text-xl font-bold uppercase tracking-wide text-zinc-900">
                  Assigned Sales Officers & Territory Coverage
                </h3>`,
    `                <h3 className="font-oswald text-xl font-bold uppercase tracking-wide text-zinc-900">
                  Assigned SO List & Territory Coverage
                </h3>`,
  ],
  [
    `        {/* Filters Row */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">
            <Filter className="w-3 h-3 text-indigo-600" />
            <span>Filter Officers:</span>
          </div>`,
    `        {/* Filters Row */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">
            <Filter className="w-3 h-3 text-indigo-600" />
            <span>Filter Officers:</span>
          </div>

          {/* Incremental SO ID Filter */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedSoIdFilter(soIdInput.trim());
            }}
            className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-amber-50/70 border border-amber-200"
          >
            <span className="text-amber-800 font-bold text-[11px]">SO ID:</span>
            <input
              type="text"
              inputMode="numeric"
              value={soIdInput}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/[^0-9]/g, '');
                setSoIdInput(digitsOnly);
                if (digitsOnly === '') setAppliedSoIdFilter('');
              }}
              placeholder="e.g. 1"
              className="w-20 px-2 py-0.5 rounded-lg bg-white border border-amber-200 text-xs font-mono font-bold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] transition cursor-pointer flex items-center gap-1"
            >
              <Filter className="w-3 h-3" />
              <span>Filter</span>
            </button>
          </form>`,
  ],
  [
    `          {(selectedCityFilter !== 'ALL' || selectedAreaFilter !== 'ALL' || search) && (
            <button
              onClick={() => {
                setSelectedCityFilter('ALL');
                setSelectedAreaFilter('ALL');
                setSearch('');
              }}
              className="text-[11px] font-semibold text-rose-600 hover:text-rose-800 ml-auto cursor-pointer"
            >
              Reset Filters
            </button>
          )}`,
    `          {(selectedCityFilter !== 'ALL' || selectedAreaFilter !== 'ALL' || search || appliedSoIdFilter) && (
            <button
              onClick={() => {
                setSelectedCityFilter('ALL');
                setSelectedAreaFilter('ALL');
                setSearch('');
                setSoIdInput('');
                setAppliedSoIdFilter('');
              }}
              className="text-[11px] font-semibold text-rose-600 hover:text-rose-800 ml-auto cursor-pointer"
            >
              Reset Filters
            </button>
          )}`,
  ],
  [
    `          {(selectedCityFilter !== 'ALL' || selectedAreaFilter !== 'ALL' || search) && (
            <button
              onClick={() => {
                setSelectedCityFilter('ALL');
                setSelectedAreaFilter('ALL');
                setSearch('');
              }}
              className="px-4 py-2 rounded-xl bg-amber-600 text-white font-bold text-xs shadow-sm hover:shadow transition-all cursor-pointer"
            >
              Reset Filters
            </button>
          )}`,
    `          {(selectedCityFilter !== 'ALL' || selectedAreaFilter !== 'ALL' || search || appliedSoIdFilter) && (
            <button
              onClick={() => {
                setSelectedCityFilter('ALL');
                setSelectedAreaFilter('ALL');
                setSearch('');
                setSoIdInput('');
                setAppliedSoIdFilter('');
              }}
              className="px-4 py-2 rounded-xl bg-amber-600 text-white font-bold text-xs shadow-sm hover:shadow transition-all cursor-pointer"
            >
              Reset Filters
            </button>
          )}`,
  ],
  [
    `      ) : viewMode === 'OFFICERS' ? (
        /* SALES OFFICERS CARDS (DIRECT WHOLESALE CHANNELS) */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {officerWithOutlets.map((so) => (
            <div
              key={so.id}
              className="rounded-3xl bg-white border border-slate-200/90 hover:border-amber-400 p-5 flex flex-col justify-between shadow-xs hover:shadow-md transition-all group"
            >
              <div>
                {/* Header: Officer Code & Status */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-md shadow-orange-500/20 shrink-0 font-bold text-sm">
                      <UserCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                          {so.officer_code}
                        </span>
                        <span
                          className={\`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full \${
                            so.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500'
                          }\`}
                        >
                          {so.status}
                        </span>
                      </div>
                      <h4 className="font-bold text-base text-teal-700 group-hover:text-teal-800 font-extrabold transition-colors mt-0.5">
                        {so.name}
                      </h4>
                    </div>
                  </div>
                </div>

                {/* Assigned Jurisdiction Badges */}
                <div className="flex flex-wrap gap-1.5 mb-3.5">
                  <span className="inline-flex items-center gap-1 font-mono font-bold text-[10px] px-2.5 py-1 rounded-xl bg-blue-50 text-blue-800 border border-blue-200">
                    <MapPin className="w-3 h-3 text-blue-600" />
                    {so.city}
                  </span>

                  <span className="inline-flex items-center gap-1 font-mono font-bold text-[10px] px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200">
                    <Compass className="w-3 h-3 text-amber-600" />
                    Area: {so.assigned_area}
                  </span>

                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[10px] px-2 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <Store className="w-3 h-3 text-emerald-600" />
                    {so.activeOutletCount} {so.activeOutletCount === 1 ? 'Outlet' : 'Outlets'} in Area
                  </span>
                </div>

                {/* Contact Info */}
                <div className="space-y-1.5 text-xs text-slate-600 pt-3 border-t border-slate-100">
                  <p className="flex items-center gap-2 font-mono text-[11px] text-slate-700">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-bold">{so.phone}</span>
                  </p>
                  {so.email && (
                    <p className="flex items-center gap-2 text-[11px] text-slate-600 truncate">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{so.email}</span>
                    </p>
                  )}
                  {so.notes && (
                    <p className="text-[11px] text-slate-500 italic bg-slate-50 p-2 rounded-xl border border-slate-100 mt-2">
                      "{so.notes}"
                    </p>
                  )}
                </div>
              </div>

              {/* Action Button: Supply Stock Directly to Sales Officer */}
              <div className="pt-4 mt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleOpenSupplyModal(so.id)}
                  className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-amber-600 via-orange-600 to-red-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
                >
                  <Truck className="w-4 h-4 text-white" />
                  <span>Supply Stock to Sales Officer</span>
                </button>
              </div>
            </div>
          ))}
        </div>`,
    `      ) : viewMode === 'OFFICERS' ? (
        /* ASSIGNED SO LIST (TABLE VIEW) */
        <div className="rounded-3xl bg-white border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="py-3 px-4">ID & Code</th>
                  <th className="py-3 px-4">Sales Officer</th>
                  <th className="py-3 px-4">Territory & Area</th>
                  <th className="py-3 px-4 text-center">Outlets</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {officerWithOutlets.map((so) => (
                  <tr key={so.id} className="hover:bg-amber-50/30 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono font-black text-slate-900">ID #{so.id}</div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 inline-block mt-0.5">
                        {so.officer_code}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-xs shrink-0">
                          <UserCheck className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-extrabold text-sm text-teal-700">{so.name}</div>
                          {so.notes && (
                            <div className="text-[10px] text-slate-500 italic truncate max-w-[200px]" title={so.notes}>
                              "{so.notes}"
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-[10px] px-2 py-0.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-200">
                          <MapPin className="w-3 h-3 text-blue-600" />
                          {so.city}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-[10px] px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                          <Compass className="w-3 h-3 text-amber-600" />
                          {so.assigned_area}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-[11px] px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <Store className="w-3 h-3 text-emerald-600" />
                        {so.activeOutletCount} {so.activeOutletCount === 1 ? 'Outlet' : 'Outlets'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{so.phone}</span>
                      </div>
                      {so.email && (
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5 truncate max-w-[180px]">
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{so.email}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span
                        className={\`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full \${
                          so.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-500'
                        }\`}
                      >
                        {so.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenSupplyModal(so.id)}
                        className="py-2 px-3.5 rounded-xl bg-gradient-to-r from-amber-600 via-orange-600 to-red-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs shadow-xs inline-flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
                      >
                        <Truck className="w-3.5 h-3.5 text-white" />
                        <span>Supply Stock</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>`,
  ],
];

const missing = replacements.map(([t], i) => (norm.includes(t) ? -1 : i)).filter((i) => i !== -1);
if (missing.length > 0) {
  console.error('Missing targets:', missing);
  process.exit(1);
}

let updated = norm;
for (const [t, r] of replacements) {
  updated = updated.replace(t, r);
}
fs.writeFileSync(fp, updated.replace(/\n/g, eol), 'utf8');
console.log('Successfully patched SupplierAllocatedOutlets.tsx');
