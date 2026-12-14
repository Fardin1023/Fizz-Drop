import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Store,
  Users,
  UserCheck,
  MapPin,
  Phone,
  Mail,
  Search,
  Filter,
  Compass,
  RefreshCw,
  Truck,
  CheckCircle2,
  AlertCircle,
  Building,
  Layers,
  Globe,
  ExternalLink,
  ArrowRight,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { parseAllocatedAreas } from '../../constants/cityAreas';
import { getSubRoutesForArea } from '../../utils/subRouteUtils';
import { SupplyStockModal, type OutletOption, type SalesOfficerOption } from './SupplyStockModal';
import {
  extractFranchiseName,
  extractBranchName,
  groupOutletsByFranchise,
  type FranchiseGroup,
} from '../../utils/franchiseUtils';

export interface AllocatedOutlet {
  outlet_id: number;
  outlet_name: string;
  franchise_name?: string;
  branch_name?: string;
  location_address: string;
  city?: string;
  area?: string;
  sub_route?: string;
  assigned_psr_id?: number | null;
  contact_phone?: string;
  status: string;
  district_name?: string;
  division_name?: string;
}

export interface SalesOfficerData {
  id: number;
  officer_code: string;
  name: string;
  email?: string;
  phone: string;
  supplier_id: number;
  district_id?: number;
  city: string;
  assigned_area: string;
  status: string;
  notes?: string;
  supplier_name?: string;
  outlet_count?: number;
}

interface SupplierProfileData {
  business_name?: string;
  primary_district_id?: number;
  district_name?: string;
  division_name?: string;
  allocated_areas?: string;
  assigned_districts?: { id: number; name: string; division: string }[];
}

interface SupplierAllocatedOutletsProps {
  onNavigateToCatalog?: () => void;
  onRequestStock?: (productId?: number) => void;
}

export const SupplierAllocatedOutlets: React.FC<SupplierAllocatedOutletsProps> = ({
  onNavigateToCatalog,
  onRequestStock,
}) => {
  const { user, token } = useAuth();
  const userId = user?.user_id || 4;

  const [salesOfficers, setSalesOfficers] = useState<SalesOfficerData[]>([]);
  const [allPsrs, setAllPsrs] = useState<any[]>([]);
  const [expandedSoId, setExpandedSoId] = useState<number | null>(null);
  const [expandedSubRouteKey, setExpandedSubRouteKey] = useState<string | null>(null);
  const [outlets, setOutlets] = useState<AllocatedOutlet[]>([]);
  const [profile, setProfile] = useState<SupplierProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [soIdInput, setSoIdInput] = useState('');
  const [appliedSoIdFilter, setAppliedSoIdFilter] = useState('');
  const [psrIdInput, setPsrIdInput] = useState('');
  const [appliedPsrIdFilter, setAppliedPsrIdFilter] = useState('');
  const [selectedSubRouteFilter, setSelectedSubRouteFilter] = useState('ALL');
  const [selectedCityFilter, setSelectedCityFilter] = useState('ALL');
  const [selectedAreaFilter, setSelectedAreaFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'OFFICERS' | 'TERRITORY_OUTLETS'>('OFFICERS');

  // Supply Stock Modal state
  const [isSupplyModalOpen, setIsSupplyModalOpen] = useState(false);
  const [selectedOfficerForSupply, setSelectedOfficerForSupply] = useState<number | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [outletsRes, profileRes, officersRes, psrsRes] = await Promise.all([
        fetch(`http://localhost:8080/api/outlets?userId=${userId}`),
        fetch(`http://localhost:8080/api/v1/supplier/profile?userId=${userId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }),
        fetch(`http://localhost:8080/api/v1/supplier/sales-officers?userId=${userId}`),
        fetch('http://localhost:8080/api/v1/psr/all').catch(() => null),
      ]);

      if (psrsRes && psrsRes.ok) {
        const pData = await psrsRes.json();
        setAllPsrs(Array.isArray(pData) ? pData : []);
      }

      if (outletsRes.ok) {
        const data = await outletsRes.json();
        const normalized: AllocatedOutlet[] = (Array.isArray(data) ? data : []).map((o: any) => {
          const rawName = o.outlet_name ?? o.outletName ?? '';
          const rawFranchise = o.franchise_name ?? o.franchiseName;
          const rawBranch = o.branch_name ?? o.branchName;
          const oCity = o.city ?? o.district_name ?? o.districtName ?? '';
          const oArea = o.area ?? '';

          const fName = extractFranchiseName(rawName, rawFranchise);
          const bName = extractBranchName(rawName, rawBranch, oArea, oCity);

          return {
            outlet_id: o.outlet_id ?? o.outletId,
            outlet_name: rawName || `${fName} — ${bName}`,
            franchise_name: fName,
            branch_name: bName,
            location_address: o.location_address ?? o.locationAddress ?? '',
            city: oCity,
            area: oArea,
            sub_route: o.sub_route ?? o.subRoute ?? '',
            assigned_psr_id: o.assigned_psr_id ?? o.assignedPsrId ?? null,
            contact_phone: o.contact_phone ?? o.contactPhone ?? '',
            status: o.status ?? 'Active',
            district_name: o.district_name ?? o.districtName,
            division_name: o.division_name ?? o.divisionName,
          };
        });
        setOutlets(normalized);
      }

      if (profileRes.ok) {
        const profData = await profileRes.json();
        setProfile(profData);
      }

      if (officersRes.ok) {
        const officersData = await officersRes.json();
        const list: SalesOfficerData[] = officersData?.sales_officers || officersData || [];
        setSalesOfficers(Array.isArray(list) ? list : []);
      }
    } catch (err) {
      console.error('Error fetching supplier data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [userId]);

  const allocatedMap = parseAllocatedAreas(profile?.allocated_areas);
  const allocatedCities = Object.keys(allocatedMap);

  // Filter options
  const filterableCities = Array.from(
    new Set([
      ...salesOfficers.map((so) => so.city).filter(Boolean),
      ...outlets.map((o) => o.city || o.district_name).filter(Boolean),
    ] as string[])
  );

  const filterableAreas = Array.from(
    new Set([
      ...salesOfficers.map((so) => so.assigned_area).filter(Boolean),
      ...outlets.map((o) => o.area).filter(Boolean),
    ] as string[])
  );

  // Filtered Sales Officers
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
  }, [salesOfficers, search, appliedSoIdFilter, selectedCityFilter, selectedAreaFilter]);

  // Map each Sales Officer to their covered outlets
  const officerWithOutlets = useMemo(() => {
    return filteredOfficers.map((so) => {
      const matchedOutlets = outlets.filter((o) => {
        const oArea = (o.area || '').toLowerCase();
        const soArea = so.assigned_area.toLowerCase();
        return oArea.includes(soArea) || soArea.includes(oArea);
      });
      return {
        ...so,
        outlets: matchedOutlets,
        activeOutletCount: matchedOutlets.length,
      };
    });
  }, [filteredOfficers, outlets]);

  // Flat tabular rows for Assigned SO -> Sub-Route -> PSR -> Outlet view
  const flatAllocationRows = useMemo(() => {
    const rows: Array<{
      key: string;
      so: typeof officerWithOutlets[number];
      subRoute: string;
      psr: any | null;
      outlet: AllocatedOutlet | null;
    }> = [];

    officerWithOutlets.forEach((so) => {
      const soPsrs = allPsrs.filter(
        (p) => Number(p.sales_officer_id ?? p.salesOfficerId) === Number(so.id)
      );

      if (so.outlets.length === 0) {
        if (soPsrs.length === 0) {
          rows.push({
            key: `so-${so.id}-empty`,
            so,
            subRoute: '—',
            psr: null,
            outlet: null,
          });
        } else {
          soPsrs.forEach((p) => {
            rows.push({
              key: `so-${so.id}-psr-${p.id}`,
              so,
              subRoute: String(p.sub_route || 'General Sub-Route'),
              psr: p,
              outlet: null,
            });
          });
        }
        return;
      }

      so.outlets.forEach((o) => {
        const sr = String(o.sub_route || '').trim();
        const matchedPsr =
          soPsrs.find((p) => Number(p.id) === Number(o.assigned_psr_id)) ||
          soPsrs.find((p) => sr && String(p.sub_route || '').trim().toLowerCase() === sr.toLowerCase()) ||
          null;
        rows.push({
          key: `so-${so.id}-out-${o.outlet_id}`,
          so,
          subRoute: sr || matchedPsr?.sub_route || '—',
          psr: matchedPsr,
          outlet: o,
        });
      });
    });

    return rows.filter((row) => {
      if (appliedPsrIdFilter) {
        const q = appliedPsrIdFilter.toLowerCase();
        const pidStr = row.psr ? String(row.psr.id) : '';
        const pcodeStr = row.psr ? String(row.psr.psr_code || '').toLowerCase() : '';
        if (pidStr !== q && !pcodeStr.includes(q)) return false;
      }
      if (selectedSubRouteFilter !== 'ALL') {
        if (row.subRoute.toLowerCase() !== selectedSubRouteFilter.toLowerCase()) return false;
      }
      return true;
    });
  }, [officerWithOutlets, allPsrs, appliedPsrIdFilter, selectedSubRouteFilter]);

  const filterableSubRoutes = useMemo(() => {
    const set = new Set<string>();
    outlets.forEach((o) => {
      const sr = String(o.sub_route || '').trim();
      if (sr) set.add(sr);
    });
    allPsrs.forEach((p) => {
      const sr = String(p.sub_route || '').trim();
      if (sr && sr.toLowerCase() !== 'general sub-route') set.add(sr);
    });
    return Array.from(set).sort();
  }, [outlets, allPsrs]);

  const handleOpenSupplyModal = (officerId: number) => {
    setSelectedOfficerForSupply(officerId);
    setIsSupplyModalOpen(true);
  };

  const modalSalesOfficers: SalesOfficerOption[] = salesOfficers.map((so) => ({
    id: so.id,
    officer_code: so.officer_code,
    name: so.name,
    email: so.email,
    phone: so.phone,
    supplier_id: so.supplier_id,
    city: so.city,
    assigned_area: so.assigned_area,
    status: so.status,
    outlet_count: so.outlet_count,
  }));

  const modalOutlets: OutletOption[] = outlets.map((o) => ({
    outlet_id: o.outlet_id,
    outlet_name: o.outlet_name,
    franchise_name: o.franchise_name,
    branch_name: o.branch_name,
    location_address: o.location_address,
    city: o.city,
    area: o.area,
    division_name: o.division_name,
    status: o.status,
  }));

  return (
    <div className="w-full min-w-0 space-y-4">
      {/* 2. Filter & Search Controls */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-3 flex flex-col gap-3 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle */}
            <div className="flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('OFFICERS')}
                className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'OFFICERS'
                    ? 'bg-white text-amber-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Sales Officers ({filteredOfficers.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('TERRITORY_OUTLETS')}
                className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'TERRITORY_OUTLETS'
                    ? 'bg-white text-amber-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span>Territory Outlets by Area</span>
              </button>
            </div>
          </div>
        </div>

        {/* Filters Row */}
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
          </form>

          {/* Incremental PSR ID Filter */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedPsrIdFilter(psrIdInput.trim());
            }}
            className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-emerald-50/70 border border-emerald-200"
          >
            <span className="text-emerald-900 font-bold text-[11px]">PSR ID:</span>
            <input
              type="text"
              value={psrIdInput}
              onChange={(e) => {
                const val = e.target.value;
                setPsrIdInput(val);
                if (val.trim() === '') setAppliedPsrIdFilter('');
              }}
              placeholder="e.g. 1 or PSR-4001"
              className="w-28 px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-xs font-mono font-bold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-lg bg-[#1B4332] hover:bg-emerald-900 text-white font-bold text-[11px] transition cursor-pointer flex items-center gap-1"
            >
              <Filter className="w-3 h-3" />
              <span>Filter</span>
            </button>
          </form>

          {/* Sub-Route Filter */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200">
            <Compass className="w-3 h-3 text-emerald-700 shrink-0" />
            <span className="text-slate-400 font-medium">Sub-Route:</span>
            <select
              value={selectedSubRouteFilter}
              onChange={(e) => setSelectedSubRouteFilter(e.target.value)}
              className="bg-transparent text-slate-800 font-semibold focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Sub-Routes ({filterableSubRoutes.length})</option>
              {filterableSubRoutes.map((sr) => (
                <option key={sr} value={sr}>{sr}</option>
              ))}
            </select>
          </div>

          {/* City Filter */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-slate-400 font-medium">City:</span>
            <select
              value={selectedCityFilter}
              onChange={(e) => {
                setSelectedCityFilter(e.target.value);
                setSelectedAreaFilter('ALL');
              }}
              className="bg-transparent text-slate-800 font-semibold focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Cities ({filterableCities.length})</option>
              {filterableCities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Area Filter */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200">
            <Compass className="w-3 h-3 text-cyan-600 shrink-0" />
            <span className="text-slate-400 font-medium">Assigned Area:</span>
            <select
              value={selectedAreaFilter}
              onChange={(e) => setSelectedAreaFilter(e.target.value)}
              className="bg-transparent text-slate-800 font-semibold focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Areas ({filterableAreas.length})</option>
              {filterableAreas.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          {(selectedCityFilter !== 'ALL' || selectedAreaFilter !== 'ALL' || selectedSubRouteFilter !== 'ALL' || search || appliedSoIdFilter || appliedPsrIdFilter) && (
            <button
              onClick={() => {
                setSelectedCityFilter('ALL');
                setSelectedAreaFilter('ALL');
                setSelectedSubRouteFilter('ALL');
                setSearch('');
                setSoIdInput('');
                setAppliedSoIdFilter('');
                setPsrIdInput('');
                setAppliedPsrIdFilter('');
              }}
              className="text-[11px] font-semibold text-rose-600 hover:text-rose-800 ml-auto cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* 3. Main Content: Sales Officers or Territory Outlets */}
      {loading ? (
        <div className="py-20 text-center text-xs text-slate-500 space-y-2">
          <div className="w-6 h-6 border-2 border-amber-600/30 border-t-amber-600 rounded-full animate-spin mx-auto" />
          <span className="font-mono">Loading assigned Sales Officers and territory coverage...</span>
        </div>
      ) : filteredOfficers.length === 0 ? (
        <div className="py-16 text-center rounded-3xl bg-white border border-slate-200/90 p-8 space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto shadow-2xs">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-bold text-base text-zinc-900">No Sales Officers Assigned Yet</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
              Superadmin assigns dedicated Sales Officers to your supplier account for each allocated municipal area. Once assigned, you can dispatch wholesale inventory directly to them.
            </p>
          </div>
          {(selectedCityFilter !== 'ALL' || selectedAreaFilter !== 'ALL' || selectedSubRouteFilter !== 'ALL' || search || appliedSoIdFilter || appliedPsrIdFilter) && (
            <button
              onClick={() => {
                setSelectedCityFilter('ALL');
                setSelectedAreaFilter('ALL');
                setSelectedSubRouteFilter('ALL');
                setSearch('');
                setSoIdInput('');
                setAppliedSoIdFilter('');
                setPsrIdInput('');
                setAppliedPsrIdFilter('');
              }}
              className="px-4 py-2 rounded-xl bg-amber-600 text-white font-bold text-xs shadow-sm hover:shadow transition-all cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : viewMode === 'OFFICERS' ? (
        /* ASSIGNED SO, SUB-ROUTE, PSR & OUTLET PLAIN BORDERED TABLE */
        <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-xs p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-zinc-900">
                Assigned Sales Officers, Sub-Routes, PSRs &amp; Outlets
              </h4>
              <p className="text-[11px] text-slate-500">
                Filter by SO ID, PSR ID, Sub-Route, City, or Area to inspect each sub-route&apos;s outlets and allocated PSR.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              {flatAllocationRows.length} records
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-300">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#1B4332] text-white">
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">SO ID &amp; Code</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sales Officer</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Area &amp; City</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sub-Route</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">PSR ID &amp; Name</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Outlet ID &amp; Name</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody>
                {flatAllocationRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-300">
                      No matching Sales Officer, PSR, Sub-Route, or Outlet records found.
                    </td>
                  </tr>
                ) : (
                  flatAllocationRows.map((row) => (
                    <tr key={row.key} className="hover:bg-emerald-50/40 transition-colors">
                      <td className="py-2 px-3 font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                        <div>SO #{row.so.id}</div>
                        <div className="text-[10px] text-slate-500">{row.so.officer_code}</div>
                      </td>
                      <td className="py-2 px-3 border border-slate-300">
                        <div className="font-semibold text-zinc-900">{row.so.name}</div>
                        <div className="text-[10px] font-mono text-slate-500">{row.so.phone}</div>
                      </td>
                      <td className="py-2 px-3 border border-slate-300">
                        <div className="font-semibold text-zinc-900">{row.so.assigned_area}</div>
                        <div className="text-[10px] text-slate-500">{row.so.city}</div>
                      </td>
                      <td className="py-2 px-3 font-mono font-semibold text-[#1B4332] border border-slate-300">
                        {row.subRoute}
                      </td>
                      <td className="py-2 px-3 border border-slate-300">
                        {row.psr ? (
                          <>
                            <div className="font-semibold text-zinc-900">{row.psr.name}</div>
                            <div className="text-[10px] font-mono text-amber-800">
                              PSR #{row.psr.id} ({row.psr.psr_code})
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Unassigned</span>
                        )}
                      </td>
                      <td className="py-2 px-3 border border-slate-300">
                        {row.outlet ? (
                          <>
                            <div className="font-semibold text-zinc-900">
                              #{row.outlet.outlet_id} — {row.outlet.branch_name || row.outlet.outlet_name}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {row.outlet.franchise_name} • {row.outlet.location_address}
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-400 text-[11px]">No outlets on sub-route yet</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center border border-slate-300 whitespace-nowrap">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200">
                          {row.outlet?.status || row.so.status || 'Active'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right border border-slate-300 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenSupplyModal(row.so.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#1B4332] hover:bg-emerald-900 text-white font-bold text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Truck className="w-3 h-3" />
                          <span>Supply Stock</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* TERRITORY OUTLETS GROUPED BY SALES OFFICER */        <div className="space-y-4">
          {officerWithOutlets.map((so) => (
            <div
              key={so.id}
              className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden"
            >
              {/* Officer Group Header */}
              <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50 via-amber-50/20 to-orange-50/20 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-600 text-white flex items-center justify-center shadow-md shadow-orange-500/20 shrink-0 font-bold">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-oswald text-lg font-bold uppercase tracking-wide text-zinc-900">
                        Sales Officer: <span className="text-teal-700 font-extrabold">{so.name}</span>
                      </h4>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 text-amber-800 border border-amber-200">
                        {so.officer_code}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-semibold text-blue-800">
                        <MapPin className="w-3 h-3 text-blue-600" />
                        {so.city} ({so.assigned_area})
                      </span>
                      <span>•</span>
                      <span className="font-mono text-slate-600 flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {so.phone}
                      </span>
                      <span>•</span>
                      <span className="font-bold text-amber-800">
                        {so.outlets.length} Outlets Covered
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenSupplyModal(so.id)}
                  className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>Supply to {so.name.split(' ')[0]}</span>
                </button>
              </div>

              {/* Covered Outlets in this Sales Officer's Area */}
              <div className="p-4 sm:p-5 bg-white">
                {so.outlets.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                    No registered franchise outlets in {so.assigned_area} yet. New branches registered in this area will automatically map to this Sales Officer.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {so.outlets.map((outlet) => (
                      <div
                        key={outlet.outlet_id}
                        className="rounded-2xl border border-slate-200/90 p-4 bg-slate-50/40 hover:bg-white flex flex-col justify-between shadow-2xs hover:shadow-xs transition-all"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                                <Store className="w-4 h-4" />
                              </div>
                              <div>
                                <h5 className="font-bold text-sm text-zinc-900">
                                  {outlet.branch_name || outlet.outlet_name}
                                </h5>
                                <span className="text-[10px] font-mono text-slate-400">
                                  ID #{outlet.outlet_id} • {outlet.franchise_name}
                                </span>
                              </div>
                            </div>

                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider shrink-0 font-mono ${
                                outlet.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {outlet.status}
                            </span>
                          </div>

                          <div className="space-y-1 text-xs text-slate-600 pt-2 border-t border-slate-100">
                            <p className="flex items-start gap-1.5 leading-snug">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                              <span className="truncate">{outlet.location_address}</span>
                            </p>
                            {outlet.contact_phone && (
                              <p className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
                                <Phone className="w-3 h-3 text-slate-400" />
                                <span>{outlet.contact_phone}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                          <span className="text-[10px] font-semibold text-indigo-700">
                            Supplied via {so.officer_code}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {outlet.area}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Supply Stock Modal with Sales Officer Preselected */}
      <SupplyStockModal
        isOpen={isSupplyModalOpen}
        onClose={() => {
          setIsSupplyModalOpen(false);
          setSelectedOfficerForSupply(null);
        }}
        onSuccess={() => {
          setIsSupplyModalOpen(false);
          fetchData();
        }}
        onRequestStock={onRequestStock}
        initialOfficerId={selectedOfficerForSupply || undefined}
        salesOfficers={modalSalesOfficers}
        outlets={modalOutlets}
        userId={userId}
      />
    </div>
  );
};

export default SupplierAllocatedOutlets;
