import React, { useState, useEffect } from 'react';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import {
  Building,
  MapPin,
  Phone,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Mail,
  Lock,
  RefreshCw,
  Info,
  FileText,
  Eye,
  Download,
  Warehouse,
  Tag,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { parseAllocatedAreas } from '../../constants/cityAreas';
import {
  DocumentViewerModal,
  getDocCategory,
} from '../../components/Modals/DocumentViewerModal';

export interface SupplierProfileData {
  id: number;
  user_id: number;
  user_email?: string;
  business_name: string;
  trade_license_number: string;
  primary_district_id: number;
  district_name?: string;
  division_name?: string;
  covered_district_ids?: string;
  covered_district_ids_list?: number[];
  assigned_districts?: Array<{ id: number; name: string; division: string }>;
  allocated_areas?: string;
  depot_address: string;
  phone_number: string;
  default_payment_method?: string;
  bank_name?: string;
  bank_account_number?: string;
  bank_account_name?: string;
  mobile_banking_number?: string;
  is_verified: boolean;
  vat_registration_no?: string;
  application_document?: string;
  application_doc_name?: string;
  application_doc_type?: string;
  trade_license_document?: string;
  trade_license_doc_name?: string;
  trade_license_doc_type?: string;
  tin_document?: string;
  tin_doc_name?: string;
  tin_doc_type?: string;
  bin_document?: string;
  bin_doc_name?: string;
  bin_doc_type?: string;
  tds_vds_document?: string;
  tds_vds_doc_name?: string;
  tds_vds_doc_type?: string;
  tds_vds_number?: string;
  created_at?: string;
  updated_at?: string;
}

interface SupplierProfileViewProps {
  onViewAllocatedOutlets?: () => void;
  onViewPriceBoard?: () => void;
}

export const SupplierProfileView: React.FC<SupplierProfileViewProps> = ({
  onViewAllocatedOutlets,
  onViewPriceBoard,
}) => {
  const { token, user } = useAuth();
  const [profile, setProfile] = useState<SupplierProfileData | null>(null);
  const [rsmInfo, setRsmInfo] = useState<{ name: string; code?: string; region: string } | null>(null);
  const [asmInfo, setAsmInfo] = useState<{ name: string; code?: string; region: string } | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Document viewer modal state
  const [viewerModal, setViewerModal] = useState<{
    isOpen: boolean;
    title: string;
    fileName?: string | null;
    fileType?: string | null;
    fileData?: string | null;
  }>({
    isOpen: false,
    title: '',
  });

  const fetchProfile = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [res, arRes] = await Promise.all([
        fetch(`http://localhost:8080/api/v1/supplier/profile?userId=${user?.user_id || 4}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }),
        fetch('http://localhost:8080/api/v1/access-rights/overview').catch(() => null),
      ]);
      if (res.ok) {
        const data: SupplierProfileData = await res.json();
        setProfile(data);

        if (arRes && arRes.ok) {
          try {
            const ar = await arRes.json();
            const asms: any[] = Array.isArray(ar.asms) ? ar.asms : [];
            const rsms: any[] = Array.isArray(ar.rsms) ? ar.rsms : [];

            const matchedAsm =
              asms.find((a) => Number(a.district_id) === Number(data.primary_district_id)) ||
              asms.find(
                (a) =>
                  a.district_name &&
                  data.district_name &&
                  String(a.district_name).toLowerCase() === String(data.district_name).toLowerCase()
              );

            if (matchedAsm) {
              setAsmInfo({
                name: matchedAsm.name || '—',
                code: matchedAsm.code || '',
                region: `${matchedAsm.district_name || data.district_name || 'District'} (${matchedAsm.division || data.division_name || 'Division'})`,
              });
            } else {
              setAsmInfo(null);
            }

            const matchedRsm =
              (matchedAsm?.rsm_id ? rsms.find((r) => Number(r.id) === Number(matchedAsm.rsm_id)) : null) ||
              rsms.find(
                (r) =>
                  r.division &&
                  data.division_name &&
                  String(r.division).toLowerCase() === String(data.division_name).toLowerCase()
              );

            if (matchedRsm) {
              setRsmInfo({
                name: matchedRsm.name || '—',
                code: matchedRsm.code || '',
                region: `${matchedRsm.division || data.division_name || 'Division'} Division`,
              });
            } else if (matchedAsm?.rsm_name) {
              setRsmInfo({
                name: matchedAsm.rsm_name,
                code: matchedAsm.rsm_code || '',
                region: `${matchedAsm.division || data.division_name || 'Division'} Division`,
              });
            } else {
              setRsmInfo(null);
            }
          } catch {}
        }
      } else {
        throw new Error('Failed to load profile details.');
      }
    } catch (err: any) {
      console.error('Error loading profile:', err);
      setErrorMsg('Failed to fetch assigned profile details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [user?.user_id]);

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin" />
        <span className="text-xs font-mono text-slate-500 font-semibold">Loading assigned profile dossier...</span>
      </div>
    );
  }

  if (errorMsg || !profile) {
    return (
      <div className="max-w-3xl mx-auto p-6 rounded-2xl bg-white border border-rose-200 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
        <h3 className="text-sm font-bold text-slate-800">Profile Information Unavailable</h3>
        <p className="text-xs text-slate-500">{errorMsg || 'Could not retrieve profile from database.'}</p>
        <button
          onClick={fetchProfile}
          className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
        >
          Try Again
        </button>
      </div>
    );
  }

  const assignedCities = profile.assigned_districts || [];
  const paymentMethodDisplay = profile.default_payment_method
    ? profile.default_payment_method.replace(/_/g, ' ')
    : 'Corporate Bank Transfer';

  return (
    <div className="max-w-4xl mx-auto space-y-5 animate-fade-in">
      {/* Main Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Geographic Territory Allotment */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold font-oswald text-slate-900 uppercase tracking-wider">
                Geographic Allotment & Coverage
              </h3>
              <span className="text-[10px] text-slate-500">Superadmin Allotted Franchise Territory</span>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Administrative Operating Division
              </span>
              <span className="text-sm font-bold text-slate-900">
                {profile.division_name || 'Dhaka'} Division
              </span>
            </div>

            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Primary Regional Hub
              </span>
              <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200 inline-block mt-0.5">
                {profile.district_name || 'Primary District'} ★
              </span>
            </div>

            {/* Assigned RSM & ASM Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                  Regional Sales Manager (RSM)
                </span>
                <div className="text-xs font-bold text-slate-900 mt-0.5">
                  {rsmInfo ? rsmInfo.name : 'Not Assigned'}
                </div>
                <div className="text-[11px] font-mono text-emerald-700 mt-0.5">
                  {rsmInfo ? `${rsmInfo.code ? `${rsmInfo.code} • ` : ''}${rsmInfo.region}` : `${profile.division_name || '—'} Division`}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80">
                <span className="text-[10px] font-bold text-indigo-800 uppercase tracking-wider block">
                  Area Sales Manager (ASM)
                </span>
                <div className="text-xs font-bold text-slate-900 mt-0.5">
                  {asmInfo ? asmInfo.name : 'Not Assigned'}
                </div>
                <div className="text-[11px] font-mono text-indigo-700 mt-0.5">
                  {asmInfo ? `${asmInfo.code ? `${asmInfo.code} • ` : ''}${asmInfo.region}` : `${profile.district_name || '—'} District`}
                </div>
              </div>
            </div>

            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                Allotted Franchise Outlet Cities & Authorized Municipal Areas ({assignedCities.length || 1})
              </span>
              <div className="space-y-2.5">
                {(assignedCities.length > 0 ? assignedCities : [{ id: profile.primary_district_id, name: profile.district_name || 'Dhaka', division: profile.division_name || 'Dhaka' }]).map((c) => {
                  const parsedAreas = parseAllocatedAreas(profile.allocated_areas);
                  const cityAreas = parsedAreas[c.name] || [];
                  return (
                    <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1.5 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-bold border ${
                            c.id === profile.primary_district_id
                              ? 'bg-indigo-600 text-white border-indigo-700 shadow-2xs'
                              : 'bg-white text-slate-800 border-slate-200'
                          }`}
                        >
                          {c.name} {c.id === profile.primary_district_id && '★ Primary Hub'}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">
                          {cityAreas.length > 0 ? `${cityAreas.length} authorized zones` : 'All municipal zones'}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {cityAreas.length > 0 ? (
                          cityAreas.map((area, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-800 text-[11px] font-medium shadow-2xs"
                            >
                              {area}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-500 italic">
                            Authorized for all municipal zones in {c.name}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 mt-2.5">
                • You are authorized to supply stock exclusively to franchise outlets situated within these allotted cities and municipal areas.
              {onViewAllocatedOutlets && (
                <span className="mt-3 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 block">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Explore active franchise outlets stationed in your territory:
                  </span>
                  <button
                    type="button"
                    onClick={onViewAllocatedOutlets}
                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    <Warehouse className="w-3.5 h-3.5" />
                    <span>View Allocated Outlets</span>
                  </button>
                </span>
              )}

              {onViewPriceBoard && (
                <span className="mt-2.5 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 block bg-[#DEFDEF]/60 p-3 rounded-xl border border-[#BFC8C5]">
                  <div className="space-y-0.5">
                    <span className="text-xs font-black text-[#15221C] flex items-center gap-1.5 uppercase tracking-wide">
                      <Tag className="w-3.5 h-3.5 text-[#15221C]" />
                      Territory Price Board ({profile.district_name || 'Dhaka'} District)
                    </span>
                    <span className="text-[11px] text-[#4A5852] block">
                      Approved wholesale buy costs from Superadmin & outbound supply rates strictly for your territory.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onViewPriceBoard}
                    className="px-3.5 py-1.5 rounded-xl bg-[#FFE8BD] hover:bg-[#FADECF] text-[#15221C] text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5 self-start sm:self-auto border border-[#BFC8C5] shrink-0"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span>Open Price Board</span>
                  </button>
                </span>
              )}
              </p>
            </div>
          </div>
        </div>

        {/* Card 2: Business & Contact Dossier */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Building className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold font-oswald text-slate-900 uppercase tracking-wider">
                Physical Depot & Business Dossier
              </h3>
              <span className="text-[10px] text-slate-500">Contract Registration Record</span>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Trade License Number
              </span>
              <span className="text-xs font-mono font-semibold text-slate-800">
                {profile.trade_license_number || 'N/A'}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Physical Depot Address
              </span>
              <span className="text-xs font-medium text-slate-800 block mt-0.5">
                {profile.depot_address || 'Regional Logistics Hub'}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Contact Phone
              </span>
              <span className="text-xs font-mono font-semibold text-slate-800 flex items-center gap-1.5 mt-0.5">
                <Phone className="w-3 h-3 text-slate-400" />
                {profile.phone_number || 'N/A'}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Portal Login Email
              </span>
              <span className="text-xs font-mono font-semibold text-slate-800 flex items-center gap-1.5 mt-0.5">
                <Mail className="w-3 h-3 text-slate-400" />
                {profile.user_email || user?.email}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Financial Settlement & Payment Method */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4 md:col-span-2">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold font-oswald text-slate-900 uppercase tracking-wider">
                Approved Payment & Settlement Method
              </h3>
              <span className="text-[10px] text-slate-500">Designated Settlement Channel on Invoices</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Designated Method
              </span>
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wide mt-0.5 block">
                {paymentMethodDisplay}
              </span>
            </div>

            {profile.bank_name && (
              <div>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Bank Name & Account
                </span>
                <span className="text-xs font-medium text-slate-800 block mt-0.5">
                  {profile.bank_name}
                </span>
                {profile.bank_account_number && (
                  <span className="text-[11px] font-mono text-slate-500 block">
                    A/C: {profile.bank_account_number}
                  </span>
                )}
                {profile.bank_account_name && (
                  <span className="text-[11px] text-slate-500 block truncate">
                    Title: {profile.bank_account_name}
                  </span>
                )}
              </div>
            )}

            {profile.mobile_banking_number && (
              <div>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Corporate Mobile Banking
                </span>
                <span className="text-xs font-mono font-semibold text-slate-800 block mt-0.5">
                  {profile.mobile_banking_number}
                </span>
              </div>
            )}

            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Invoice Settlement Policy
              </span>
              <span className="text-[11px] text-slate-600 block mt-0.5">
                Automatically pre-filled on printable PDF stock requisition invoices approved by Superadmin.
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Statutory Registration & Compliance Documents (VAT, Application, Trade License, TIN, BIN) */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4 md:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-rose-50 text-red-600 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold font-oswald text-slate-900 uppercase tracking-wider">
                  Statutory Registration & Verification Documents
                </h3>
                <span className="text-[10px] text-slate-500">Official business compliance, tax identification & verified filings</span>
              </div>
            </div>

            {/* VAT Registration Display */}
            <div className="flex items-center gap-2 bg-red-50/70 border border-red-100 px-3 py-1.5 rounded-xl">
              <span className="text-xs font-bold text-red-600 uppercase tracking-wide">VAT Registration No:</span>
              <span className="text-xs font-mono font-bold text-slate-900">
                {profile.vat_registration_no || 'e.g. 0031889xx-0xx9 (Pending)'}
              </span>
            </div>
          </div>

          {/* 4 Document Dossier Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
            {/* 1. Application */}
            {(() => {
              const doc = profile.application_document;
              const name = profile.application_doc_name || 'Supplier_Application_Filing';
              const type = profile.application_doc_type;
              const cat = getDocCategory(type, name, doc);
              return (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold text-red-600 uppercase tracking-wide">
                        Application
                      </span>
                      {doc ? (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-100 text-emerald-800">
                          {cat}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-200 text-slate-500">
                          Not Provided
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 font-mono truncate" title={name}>
                      {doc ? name : 'Application form not yet uploaded.'}
                    </p>
                  </div>

                  {doc ? (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setViewerModal({
                            isOpen: true,
                            title: 'Application Document',
                            fileName: name,
                            fileType: type,
                            fileData: doc,
                          })
                        }
                        className="flex-1 py-1 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const a = document.createElement('a');
                          a.href = doc;
                          a.download = name;
                          a.click();
                        }}
                        className="py-1 px-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center justify-center cursor-pointer transition-colors"
                        title="Download file"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 italic">Provisioned by Superadmin</div>
                  )}
                </div>
              );
            })()}

            {/* 2. Trade License */}
            {(() => {
              const doc = profile.trade_license_document;
              const name = profile.trade_license_doc_name || 'Trade_License_Document';
              const type = profile.trade_license_doc_type;
              const cat = getDocCategory(type, name, doc);
              return (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold text-red-600 uppercase tracking-wide">
                        Trade License
                      </span>
                      {doc ? (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-100 text-emerald-800">
                          {cat}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-200 text-slate-500">
                          Not Provided
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 font-mono truncate" title={name}>
                      {doc ? name : 'License attachment not yet uploaded.'}
                    </p>
                  </div>

                  {doc ? (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setViewerModal({
                            isOpen: true,
                            title: 'Trade License Document',
                            fileName: name,
                            fileType: type,
                            fileData: doc,
                          })
                        }
                        className="flex-1 py-1 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const a = document.createElement('a');
                          a.href = doc;
                          a.download = name;
                          a.click();
                        }}
                        className="py-1 px-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center justify-center cursor-pointer transition-colors"
                        title="Download file"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 italic">Provisioned by Superadmin</div>
                  )}
                </div>
              );
            })()}

            {/* 3. TIN */}
            {(() => {
              const doc = profile.tin_document;
              const name = profile.tin_doc_name || 'TIN_Certificate';
              const type = profile.tin_doc_type;
              const cat = getDocCategory(type, name, doc);
              return (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold text-red-600 uppercase tracking-wide">
                        TIN
                      </span>
                      {doc ? (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-100 text-emerald-800">
                          {cat}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-200 text-slate-500">
                          Not Provided
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 font-mono truncate" title={name}>
                      {doc ? name : 'Tax Identification not yet uploaded.'}
                    </p>
                  </div>

                  {doc ? (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setViewerModal({
                            isOpen: true,
                            title: 'TIN Certificate Document',
                            fileName: name,
                            fileType: type,
                            fileData: doc,
                          })
                        }
                        className="flex-1 py-1 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const a = document.createElement('a');
                          a.href = doc;
                          a.download = name;
                          a.click();
                        }}
                        className="py-1 px-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center justify-center cursor-pointer transition-colors"
                        title="Download file"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 italic">Provisioned by Superadmin</div>
                  )}
                </div>
              );
            })()}

            {/* 4. BIN */}
            {(() => {
              const doc = profile.bin_document;
              const name = profile.bin_doc_name || 'BIN_Certificate';
              const type = profile.bin_doc_type;
              const cat = getDocCategory(type, name, doc);
              return (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold text-red-600 uppercase tracking-wide">
                        BIN
                      </span>
                      {doc ? (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-100 text-emerald-800">
                          {cat}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-200 text-slate-500">
                          Not Provided
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 font-mono truncate" title={name}>
                      {doc ? name : 'Business Identification not yet uploaded.'}
                    </p>
                  </div>

                  {doc ? (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setViewerModal({
                            isOpen: true,
                            title: 'BIN Certificate Document',
                            fileName: name,
                            fileType: type,
                            fileData: doc,
                          })
                        }
                        className="flex-1 py-1 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const a = document.createElement('a');
                          a.href = doc;
                          a.download = name;
                          a.click();
                        }}
                        className="py-1 px-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center justify-center cursor-pointer transition-colors"
                        title="Download file"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 italic">Provisioned by Superadmin</div>
                  )}
                </div>
              );
            })()}

            {/* 5. TDS/VDS */}
            {(() => {
              const doc = profile.tds_vds_document;
              const name = profile.tds_vds_doc_name || 'TDS_VDS_Compliance_Filing';
              const type = profile.tds_vds_doc_type;
              const cat = getDocCategory(type, name, doc);
              return (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold text-red-600 uppercase tracking-wide">
                        TDS/VDS
                      </span>
                      {doc ? (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-100 text-emerald-800">
                          {cat}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-200 text-slate-500">
                          Not Provided
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 font-mono truncate" title={name}>
                      {doc ? name : 'TDS/VDS documents not yet uploaded.'}
                    </p>
                  </div>

                  {doc ? (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setViewerModal({
                            isOpen: true,
                            title: 'TDS/VDS Compliance Document',
                            fileName: name,
                            fileType: type,
                            fileData: doc,
                          })
                        }
                        className="flex-1 py-1 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const a = document.createElement('a');
                          a.href = doc;
                          a.download = name;
                          a.click();
                        }}
                        className="py-1 px-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center justify-center cursor-pointer transition-colors"
                        title="Download file"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 italic">Provisioned by Superadmin</div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Document Viewer Modal */}
      <DocumentViewerModal
        isOpen={viewerModal.isOpen}
        onClose={() => setViewerModal({ isOpen: false, title: '' })}
        title={viewerModal.title}
        fileName={viewerModal.fileName}
        fileType={viewerModal.fileType}
        fileData={viewerModal.fileData}
      />
    </div>
  );
};
