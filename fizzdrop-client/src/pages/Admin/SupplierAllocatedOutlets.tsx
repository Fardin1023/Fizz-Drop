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
  const [expandedNestedRouteKey, setExpandedNestedRouteKey] = useState<string | null>(null);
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
  const [viewMode, setViewMode] = useState<'OFFICERS' | 'TERRITORY_OUTLETS' | 'PSRS'>('OFFICERS');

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

  const filteredPsrList = useMemo(() => {
    const soMap = new Map<number, SalesOfficerData>();
    filteredOfficers.forEach((so) => soMap.set(Number(so.id), so));

    const q = search.trim().toLowerCase();
    const psrFilter = appliedPsrIdFilter.trim().toLowerCase();

    return allPsrs
      .filter((p) => {
        const soId = Number(p.sales_officer_id || 0);
        if (!soMap.has(soId)) return false;

        if (psrFilter) {
          const idStr = String(p.id || '');
          const codeStr = String(p.psr_code || '').toLowerCase();
          if (idStr !== psrFilter && !codeStr.includes(psrFilter)) return false;
        }

        if (selectedSubRouteFilter !== 'ALL') {
          const sr = String(p.sub_route || '').trim().toLowerCase();
          if (sr !== selectedSubRouteFilter.toLowerCase()) return false;
        }

        if (q) {
          const so = soMap.get(soId)!;
          const hay = `${p.id} ${p.psr_code || ''} ${p.name || ''} ${p.sub_route || ''} ${p.assigned_area || ''} ${so.name} ${so.officer_code}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }

        return true;
      })
      .map((p) => {
        const so = soMap.get(Number(p.sales_officer_id || 0))!;
        return {
          ...p,
          soName: so.name,
          soCode: so.officer_code,
          soArea: so.assigned_area,
        };
      });
  }, [allPsrs, filteredOfficers, appliedPsrIdFilter, selectedSubRouteFilter, search]);

  const psrWithSubRouteOutlets = useMemo(() => {
    return filteredPsrList.map((p) => {
      const psrRoutes = String(p.sub_route || '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s && s !== 'unassigned' && s !== 'general sub-route');
      const matchedOutlets = outlets.filter((o) => {
        const oSubRoute = String(o.sub_route || '').trim().toLowerCase();
        const matchesPsr = Number(o.assigned_psr_id) === Number(p.id);
        const matchesSubRoute = psrRoutes.length > 0 && psrRoutes.includes(oSubRoute);
        return matchesPsr || matchesSubRoute;
      });
      return {
        ...p,
        outlets: matchedOutlets,
      };
    });
  }, [filteredPsrList, outlets]);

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

              <button
                type="button"
                onClick={() => setViewMode('PSRS')}
                className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'PSRS'
                    ? 'bg-white text-amber-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>PSRs ({filteredPsrList.length})</span>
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
      ) : viewMode === 'PSRS' ? (
        <div className="bg-white rounded-2xl border border-slate-300 shadow-xs p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-zinc-900">
                Pre-Sales Representatives (PSRs) Under Assigned Sales Officers
              </h4>
              <p className="text-[11px] text-slate-500">
                Shows each PSR&apos;s ID, name, allocated sub-route, and the Sales Officer they report to.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-[#1B4332] bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              {filteredPsrList.length} PSRs
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-300">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#1B4332] text-white">
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">PSR ID &amp; Code</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">PSR Name &amp; Contact</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Allocated Sub-Route</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Subroute Count</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Outlet Count</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Assigned Area</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sales Officer (SO)</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredPsrList.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-300">
                      No PSR records match the active filters.
                    </td>
                  </tr>
                ) : (
                  filteredPsrList.map((p) => {
                    const psrRoutes = String(p.sub_route || '')
                      .split(',')
                      .map((s) => s.trim())
                      .filter(
                        (s) =>
                          s.length > 0 &&
                          s.toLowerCase() !== 'unassigned' &&
                          s.toLowerCase() !== 'general sub-route' &&
                          s.toLowerCase() !== 'general territory route'
                      );
                    const psrRouteSet = new Set(psrRoutes.map((r) => r.toLowerCase()));
                    const outletCount = outlets.filter((o) => {
                      const oSubRoute = String(o.sub_route || '').trim().toLowerCase();
                      return Number(o.assigned_psr_id) === Number(p.id) || (psrRouteSet.size > 0 && psrRouteSet.has(oSubRoute));
                    }).length;
                    return (
                    <tr key={p.id} className="hover:bg-emerald-50/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                        #{p.id} • {p.psr_code || `PSR-${p.id}`}
                      </td>
                      <td className="py-2.5 px-3 border border-slate-300">
                        <div className="font-semibold text-zinc-900">{p.name}</div>
                        {p.phone && <div className="text-[10px] font-mono text-slate-500">{p.phone}</div>}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#1B4332] border border-slate-300">
                        {p.sub_route || 'Unassigned'}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 border border-slate-300 whitespace-nowrap">
                        {psrRoutes.length}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                        {outletCount}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 border border-slate-300">
                        {p.assigned_area || p.soArea || '—'}
                      </td>
                      <td className="py-2.5 px-3 border border-slate-300">
                        <div className="font-semibold text-zinc-900">
                          SO #{p.sales_officer_id} — {p.soName}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">{p.soCode}</div>
                      </td>
                      <td className="py-2.5 px-3 text-center border border-slate-300 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            (p.status || 'ACTIVE').toUpperCase() === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {(p.status || 'ACTIVE').toUpperCase()}
                        </span>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : viewMode === 'OFFICERS' ? (
        /* ASSIGNED SALES OFFICERS PLAIN BORDERED TABLE */
        <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-xs p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-zinc-900">
                Assigned Sales Officers
              </h4>
              <p className="text-[11px] text-slate-500">
                List of Sales Officers assigned to your supplier account.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              {filteredOfficers.length} Sales {filteredOfficers.length === 1 ? 'Officer' : 'Officers'}
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-300">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#1B4332] text-white">
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">SO ID &amp; Code</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sales Officer Name</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Area &amp; City</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredOfficers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-300">
                      No matching Sales Officers found.
                    </td>
                  </tr>
                ) : (
                  filteredOfficers.map((so) => (
                    <tr key={so.id} className="hover:bg-emerald-50/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                        <div>SO #{so.id}</div>
                        <div className="text-[10px] text-slate-500">{so.officer_code}</div>
                      </td>
                      <td className="py-2.5 px-3 border border-slate-300">
                        <div className="font-semibold text-zinc-900">{so.name}</div>
                        {so.phone && <div className="text-[10px] font-mono text-slate-500">{so.phone}</div>}
                      </td>
                      <td className="py-2.5 px-3 border border-slate-300">
                        <div className="font-semibold text-zinc-900">{so.assigned_area}</div>
                        <div className="text-[10px] text-slate-500">{so.city}</div>
                      </td>
                      <td className="py-2.5 px-3 text-center border border-slate-300 whitespace-nowrap">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200">
                          {so.status || 'Active'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right border border-slate-300 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenSupplyModal(so.id)}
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
        /* TERRITORY OUTLETS IN TABLE BY PSR & CLICKABLE SUB-ROUTE DROPDOWN */
        <div className="bg-white rounded-2xl border border-slate-300 shadow-xs p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-zinc-900">
                Territory Outlets by PSR &amp; Sub-Route
              </h4>
              <p className="text-[11px] text-slate-500">
                Click any sub-route to open a dropdown list of all outlets under that PSR&apos;s sub-route.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-[#1B4332] bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              {psrWithSubRouteOutlets.length} PSRs
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-300">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#1B4332] text-white">
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] whitespace-nowrap">PSR ID &amp; Code</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">PSR Name</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sales Officer (SO)</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Assigned Area</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45]">Sub-Route (Click for Outlets)</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-center whitespace-nowrap">Outlets Count</th>
                  <th className="py-2.5 px-3 font-bold border border-[#2D5A45] text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody>
                {psrWithSubRouteOutlets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-300">
                      No PSRs or sub-route outlets match the active filters.
                    </td>
                  </tr>
                ) : (
                  psrWithSubRouteOutlets.map((psr) => {
                    const rowKey = `psr-subroute-${psr.id}`;
                    const isExpanded = expandedSubRouteKey === rowKey;
                    return (
                      <React.Fragment key={psr.id}>
                        <tr className="hover:bg-emerald-50/40 transition-colors">
                          <td className="py-2.5 px-3 font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                            #{psr.id} • {psr.psr_code || `PSR-${psr.id}`}
                          </td>
                          <td className="py-2.5 px-3 border border-slate-300">
                            <div className="font-semibold text-zinc-900">{psr.name}</div>
                            {psr.phone && (
                              <div className="text-[10px] font-mono text-slate-500">{psr.phone}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 border border-slate-300">
                            <div className="font-semibold text-zinc-900">
                              SO #{psr.sales_officer_id} — {psr.soName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500">{psr.soCode}</div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 border border-slate-300">
                            {psr.assigned_area || psr.soArea || '—'}
                          </td>
                          <td className="py-2.5 px-3 border border-slate-300">
                            <button
                              type="button"
                              onClick={() => setExpandedSubRouteKey(isExpanded ? null : rowKey)}
                              className={`inline-flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer ${
                                isExpanded
                                  ? 'bg-[#1B4332] text-white border-[#1B4332]'
                                  : 'bg-emerald-50 text-[#1B4332] border-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              <span className="flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 shrink-0" />
                                <span>View</span>
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                              )}
                            </button>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-[#1B4332] border border-slate-300 whitespace-nowrap">
                            {psr.outlets.length} {psr.outlets.length === 1 ? 'Outlet' : 'Outlets'}
                          </td>
                          <td className="py-2.5 px-3 text-right border border-slate-300 whitespace-nowrap">
                            {psr.sales_officer_id ? (
                              <button
                                type="button"
                                onClick={() => handleOpenSupplyModal(Number(psr.sales_officer_id))}
                                className="px-2.5 py-1 rounded-lg bg-[#1B4332] hover:bg-emerald-900 text-white font-bold text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Truck className="w-3 h-3" />
                                <span>Supply via {psr.soName?.split(' ')[0] || 'SO'}</span>
                              </button>
                            ) : (
                              <span className="text-slate-400 text-[11px]">—</span>
                            )}
                          </td>
                        </tr>

                        {isExpanded && (() => {
                          const parsedRoutes = String(psr.sub_route || '')
                            .split(',')
                            .map((s) => s.trim())
                            .filter((s) => s.length > 0 && s.toLowerCase() !== 'unassigned' && s.toLowerCase() !== 'general sub-route');
                          psr.outlets.forEach((o) => {
                            const osr = String(o.sub_route || '').trim();
                            if (osr && !parsedRoutes.some((r) => r.toLowerCase() === osr.toLowerCase())) {
                              parsedRoutes.push(osr);
                            }
                          });
                          const subRouteList = parsedRoutes.length > 0 ? parsedRoutes : ['General Sub-Route'];

                          return (
                            <tr>
                              <td colSpan={7} className="p-3 bg-emerald-50/40 border border-slate-300">
                                <div className="rounded-xl bg-white border border-emerald-200 p-3 space-y-2.5">
                                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#1B4332]">
                                      Assigned Sub-Routes ({subRouteList.length})
                                    </span>
                                    <span className="text-[10px] font-mono text-slate-500">
                                      PSR: {psr.name} ({psr.psr_code || `PSR-${psr.id}`})
                                    </span>
                                  </div>

                                  <div className="space-y-2">
                                    {subRouteList.map((routeName) => {
                                      const nestedKey = `${rowKey}__${routeName}`;
                                      const isRouteExpanded = expandedNestedRouteKey === nestedKey;
                                      const routeOutlets = psr.outlets.filter(
                                        (o) => String(o.sub_route || '').trim().toLowerCase() === routeName.toLowerCase()
                                      );

                                      return (
                                        <div key={nestedKey} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50/50">
                                          <button
                                            type="button"
                                            onClick={() => setExpandedNestedRouteKey(isRouteExpanded ? null : nestedKey)}
                                            className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold transition cursor-pointer ${
                                              isRouteExpanded
                                                ? 'bg-[#1B4332] text-white'
                                                : 'bg-emerald-50/70 hover:bg-emerald-100/80 text-[#1B4332]'
                                            }`}
                                          >
                                            <span className="flex items-center gap-2">
                                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                                              <span>{routeName}</span>
                                              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                                                isRouteExpanded ? 'bg-white/20 text-white' : 'bg-white text-[#1B4332] border border-emerald-200'
                                              }`}>
                                                {routeOutlets.length} {routeOutlets.length === 1 ? 'Outlet' : 'Outlets'}
                                              </span>
                                            </span>
                                            {isRouteExpanded ? (
                                              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                                            ) : (
                                              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                                            )}
                                          </button>

                                          {isRouteExpanded && (
                                            <div className="p-3 bg-white border-t border-slate-200">
                                              {routeOutlets.length === 0 ? (
                                                <div className="py-2 text-center text-xs text-slate-400">
                                                  No outlets registered on this sub-route yet.
                                                </div>
                                              ) : (
                                                <ul className="divide-y divide-slate-100">
                                                  {routeOutlets.map((outlet) => (
                                                    <li
                                                      key={outlet.outlet_id}
                                                      className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                                    >
                                                      <div className="flex items-center gap-2">
                                                        <Store className="w-3.5 h-3.5 text-[#1B4332] shrink-0" />
                                                        <span className="font-bold text-zinc-900">
                                                          {outlet.branch_name || outlet.outlet_name}
                                                        </span>
                                                        <span className="text-[10px] font-mono text-slate-500">
                                                          (#{outlet.outlet_id} • {outlet.franchise_name})
                                                        </span>
                                                      </div>
                                                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                                                        <span>{outlet.location_address}</span>
                                                        {outlet.contact_phone && (
                                                          <span className="font-mono text-slate-500">{outlet.contact_phone}</span>
                                                        )}
                                                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#1B4332] border border-emerald-200 font-mono text-[10px] font-bold uppercase">
                                                          {outlet.status}
                                                        </span>
                                                      </div>
                                                    </li>
                                                  ))}
                                                </ul>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          );
                        })()}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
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
