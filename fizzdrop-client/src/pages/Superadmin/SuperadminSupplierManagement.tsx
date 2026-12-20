import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  Building,
  MapPin,
  Phone,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  ShieldCheck,
  Search,
  Filter,
  Check,
  X,
  Mail,
  KeyRound,
  RefreshCw,
  FileText,
  FileSpreadsheet,
  Eye,
  FileCheck2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SuperadminSalesOfficerModal } from './SuperadminSalesOfficerModal';
import {
  DocumentViewerModal,
  getDocCategory,
} from '../../components/Modals/DocumentViewerModal';
import {
  getAvailableAreasForCity,
  parseAllocatedAreas,
  serializeAllocatedAreas,
} from '../../constants/cityAreas';

export interface DistrictItem {
  id: number;
  name: string;
  division: string;
}

export interface SupplierRecord {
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

const PAYMENT_METHODS = [
  { id: 'CORPORATE_BANK_TRANSFER', label: 'Corporate Bank Transfer (BEFTN / RTGS)' },
  { id: 'COMPANY_CHEQUE', label: 'Account Payee Company Cheque' },
  { id: 'BKASH_MERCHANT', label: 'bKash Corporate Merchant Gateway' },
  { id: 'NAGAD_CORPORATE', label: 'Nagad Corporate Wallet Transfer' },
  { id: 'CASH_ON_DEPOT_DELIVERY', label: 'Cash on Depot Dispatch (Secured Delivery)' },
];

export const SuperadminSupplierManagement: React.FC = () => {
  const { token } = useAuth();
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [districts, setDistricts] = useState<DistrictItem[]>([]);
  const [rsmsList, setRsmsList] = useState<Array<{ id: number; code: string; name: string; division: string; phone?: string; email?: string }>>([]);
  const [asmsList, setAsmsList] = useState<Array<{ id: number; code: string; name: string; district_id: number; district_name: string; division: string; rsm_id: number; rsm_name: string; rsm_code: string }>>([]);
  const [asmByDistrictId, setAsmByDistrictId] = useState<Record<number, { name: string; code: string; rsm_name?: string; rsm_code?: string }>>({});
  const [rsmByDivision, setRsmByDivision] = useState<Record<string, { name: string; code: string }>>({});
  const [detailSupplier, setDetailSupplier] = useState<SupplierRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('ALL');
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);

  // Sales Officers Modal State
  const [salesOfficerSupplier, setSalesOfficerSupplier] = useState<SupplierRecord | null>(null);
  const [isSalesOfficerModalOpen, setIsSalesOfficerModalOpen] = useState(false);

  const handleOpenSalesOfficers = (s: SupplierRecord) => {
    setSalesOfficerSupplier(s);
    setIsSalesOfficerModalOpen(true);
  };

  // Form Fields
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('Supplier123!');
  const [tradeLicense, setTradeLicense] = useState('');
  const [depotAddress, setDepotAddress] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('Dhaka');
  const [selectedRsmId, setSelectedRsmId] = useState<number | ''>('');
  const [selectedAsmId, setSelectedAsmId] = useState<number | ''>('');
  const [coveredDistrictIds, setCoveredDistrictIds] = useState<number[]>([]);
  const [primaryDistrictId, setPrimaryDistrictId] = useState<number>(1);
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState('CORPORATE_BANK_TRANSFER');
  const [bankName, setBankName] = useState('Dutch-Bangla Bank PLC');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [mobileBankingNumber, setMobileBankingNumber] = useState('');
  const [isVerified, setIsVerified] = useState(true);

  // Compliance & Registration Documents State (VAT, Application, Trade License, TIN, BIN)
  const [vatRegistrationNo, setVatRegistrationNo] = useState('');
  const [applicationDoc, setApplicationDoc] = useState<string | null>(null);
  const [applicationDocName, setApplicationDocName] = useState<string | null>(null);
  const [applicationDocType, setApplicationDocType] = useState<string | null>(null);

  const [tradeLicenseDoc, setTradeLicenseDoc] = useState<string | null>(null);
  const [tradeLicenseDocName, setTradeLicenseDocName] = useState<string | null>(null);
  const [tradeLicenseDocType, setTradeLicenseDocType] = useState<string | null>(null);

  const [tinDoc, setTinDoc] = useState<string | null>(null);
  const [tinDocName, setTinDocName] = useState<string | null>(null);
  const [tinDocType, setTinDocType] = useState<string | null>(null);

  const [binDoc, setBinDoc] = useState<string | null>(null);
  const [binDocName, setBinDocName] = useState<string | null>(null);
  const [binDocType, setBinDocType] = useState<string | null>(null);

  const [tdsVdsDoc, setTdsVdsDoc] = useState<string | null>(null);
  const [tdsVdsDocName, setTdsVdsDocName] = useState<string | null>(null);
  const [tdsVdsDocType, setTdsVdsDocType] = useState<string | null>(null);
  const [tdsVdsNumber, setTdsVdsNumber] = useState('');

  // Document Viewer Preview Modal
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

  const handleDocFileSelection = (
    e: React.ChangeEvent<HTMLInputElement>,
    setDoc: (d: string | null) => void,
    setName: (n: string | null) => void,
    setType: (t: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      alert('File size exceeds 20MB limit. Please upload a smaller attachment.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setDoc(reader.result as string);
      setName(file.name);
      setType(file.type || 'application/octet-stream');
    };
    reader.readAsDataURL(file);
  };

  // Allocated municipal & neighborhood areas state
  const [allocatedAreasMap, setAllocatedAreasMap] = useState<Record<string, string[]>>({});
  const [newAreaInput, setNewAreaInput] = useState<Record<string, string>>({});

  const toggleAreaForCity = (cityName: string, area: string) => {
    setAllocatedAreasMap((prev) => {
      const current = prev[cityName] || [];
      const updated = current.includes(area)
        ? current.filter((a) => a !== area)
        : [...current, area];
      return { ...prev, [cityName]: updated };
    });
  };

  const toggleAllAreasForCity = (cityName: string, allAreas: string[]) => {
    setAllocatedAreasMap((prev) => {
      const current = prev[cityName] || [];
      const isAllSelected = allAreas.length > 0 && allAreas.every((a) => current.includes(a));
      return {
        ...prev,
        [cityName]: isAllSelected ? [] : [...allAreas],
      };
    });
  };

  const handleAddCustomArea = (cityName: string) => {
    const custom = (newAreaInput[cityName] || '').trim();
    if (!custom) return;
    setAllocatedAreasMap((prev) => {
      const current = prev[cityName] || [];
      if (current.includes(custom)) return prev;
      return { ...prev, [cityName]: [...current, custom] };
    });
    setNewAreaInput((prev) => ({ ...prev, [cityName]: '' }));
  };

  // Status feedback
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [distRes, suppRes, hierarchyRes] = await Promise.all([
        fetch('http://localhost:8080/api/v1/districts'),
        fetch('http://localhost:8080/api/v1/suppliers'),
        fetch('http://localhost:8080/api/v1/access-rights/overview').catch(() => null),
      ]);

      if (distRes.ok) {
        const distData = await distRes.json();
        setDistricts(Array.isArray(distData) ? distData : []);
      }
      if (suppRes.ok) {
        const suppData = await suppRes.json();
        setSuppliers(Array.isArray(suppData) ? suppData : []);
      }
      if (hierarchyRes && hierarchyRes.ok) {
        const hData = await hierarchyRes.json();
        const rList = Array.isArray(hData?.rsms) ? hData.rsms : [];
        const aList = Array.isArray(hData?.asms) ? hData.asms : [];
        setRsmsList(rList);
        setAsmsList(aList);
        const aMap: Record<number, { name: string; code: string; rsm_name?: string; rsm_code?: string }> = {};
        aList.forEach((a: any) => {
          if (a.district_id != null) {
            aMap[Number(a.district_id)] = {
              name: a.name || '',
              code: a.code || '',
              rsm_name: a.rsm_name || '',
              rsm_code: a.rsm_code || '',
            };
          }
        });
        setAsmByDistrictId(aMap);
        const rMap: Record<string, { name: string; code: string }> = {};
        rList.forEach((r: any) => {
          if (r.division) {
            rMap[String(r.division).toLowerCase().trim()] = {
              name: r.name || '',
              code: r.code || '',
            };
          }
        });
        setRsmByDivision(rMap);
      }
    } catch (e) {
      console.error('Error fetching suppliers data:', e);
      setErrorMsg('Failed to load supplier records from server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('fizzdrop_realtime_events');
      channel.onmessage = (event) => {
        const t = event.data?.type;
        if (
          t === 'SUPPLIER_CREATED' ||
          t === 'SUPPLIER_UPDATED' ||
          t === 'SUPPLIER_WALLET_UPDATED' ||
          t === 'REQUISITION_ACTION' ||
          t === 'PRICE_UPDATED'
        ) {
          fetchData();
        }
      };
    } catch (e) {}

    return () => {
      if (channel) channel.close();
    };
  }, []);

  // Group districts by division
  const groupedDistricts = districts.reduce<Record<string, DistrictItem[]>>((acc, d) => {
    const div = d.division || 'Other';
    if (!acc[div]) acc[div] = [];
    acc[div].push(d);
    return acc;
  }, {});

  const divisionsList = Object.keys(groupedDistricts).sort();
  const currentCitiesInDivision = groupedDistricts[selectedDivision] || [];

  const handleDivisionChange = (newDiv: string) => {
    setSelectedDivision(newDiv);
    const matchedRsm = rsmsList.find(
      (r) => (r.division || '').toLowerCase().trim() === newDiv.toLowerCase().trim()
    );
    if (matchedRsm) {
      setSelectedRsmId(matchedRsm.id);
    }
    const citiesInDiv = groupedDistricts[newDiv] || [];
    const firstCity = citiesInDiv.length > 0 ? citiesInDiv[0] : null;
    const firstCityId = firstCity ? firstCity.id : 1;
    setCoveredDistrictIds([firstCityId]);
    setPrimaryDistrictId(firstCityId);
    const matchingAsm = asmsList.find(
      (a) =>
        (matchedRsm ? a.rsm_id === matchedRsm.id : true) &&
        Number(a.district_id) === Number(firstCityId)
    ) || (matchedRsm ? asmsList.find((a) => a.rsm_id === matchedRsm.id) : undefined);
    setSelectedAsmId(matchingAsm ? matchingAsm.id : '');
    if (firstCity) {
      setAllocatedAreasMap({
        [firstCity.name]: getAvailableAreasForCity(firstCity.name).slice(0, 5),
      });
    }
  };

  const handleRsmChange = (rsmIdVal: number | '') => {
    setSelectedRsmId(rsmIdVal);
    if (rsmIdVal === '') {
      setSelectedAsmId('');
      return;
    }
    const rsm = rsmsList.find((r) => r.id === Number(rsmIdVal));
    if (!rsm) return;
    const matchedDiv =
      divisionsList.find(
        (d) => d.toLowerCase().trim() === (rsm.division || '').toLowerCase().trim()
      ) || rsm.division || 'Dhaka';
    setSelectedDivision(matchedDiv);

    const rsmAsms = asmsList.filter((a) => Number(a.rsm_id) === Number(rsm.id));
    const defaultAsm = rsmAsms[0];
    setSelectedAsmId(defaultAsm ? defaultAsm.id : '');

    if (defaultAsm && defaultAsm.district_id != null) {
      const distId = Number(defaultAsm.district_id);
      setCoveredDistrictIds([distId]);
      setPrimaryDistrictId(distId);
      const cityObj = districts.find((d) => Number(d.id) === distId);
      if (cityObj) {
        setAllocatedAreasMap({
          [cityObj.name]: getAvailableAreasForCity(cityObj.name).slice(0, 5),
        });
      }
    } else {
      const citiesInDiv = groupedDistricts[matchedDiv] || [];
      const firstCity = citiesInDiv[0];
      if (firstCity) {
        setCoveredDistrictIds([firstCity.id]);
        setPrimaryDistrictId(firstCity.id);
        setAllocatedAreasMap({
          [firstCity.name]: getAvailableAreasForCity(firstCity.name).slice(0, 5),
        });
      }
    }
  };

  const handleAsmChange = (asmIdVal: number | '') => {
    setSelectedAsmId(asmIdVal);
    if (asmIdVal === '') return;
    const asm = asmsList.find((a) => a.id === Number(asmIdVal));
    if (!asm || asm.district_id == null) return;
    const distId = Number(asm.district_id);
    setPrimaryDistrictId(distId);
    setCoveredDistrictIds((prev) => (prev.includes(distId) ? prev : [...prev, distId]));
    const cityObj = districts.find((d) => Number(d.id) === distId);
    if (cityObj) {
      setAllocatedAreasMap((prev) =>
        prev[cityObj.name] && prev[cityObj.name].length > 0
          ? prev
          : { ...prev, [cityObj.name]: getAvailableAreasForCity(cityObj.name).slice(0, 5) }
      );
    }
  };

  const toggleDistrict = (districtId: number, cityName?: string) => {
    setCoveredDistrictIds((prev) => {
      if (prev.includes(districtId)) {
        if (prev.length === 1) {
          setErrorMsg('A supplier must be allotted at least one city in the chosen division.');
          return prev;
        }
        const next = prev.filter((id) => id !== districtId);
        if (primaryDistrictId === districtId) {
          setPrimaryDistrictId(next[0]);
        }
        return next;
      } else {
        const next = [...prev, districtId];
        if (cityName) {
          setAllocatedAreasMap((amap) => {
            if (!amap[cityName] || amap[cityName].length === 0) {
              return {
                ...amap,
                [cityName]: getAvailableAreasForCity(cityName).slice(0, 5),
              };
            }
            return amap;
          });
        }
        return next;
      }
    });
  };

  const handleSelectAllInDivision = () => {
    const allIds = currentCitiesInDivision.map((d) => d.id);
    setCoveredDistrictIds(allIds);
    setAllocatedAreasMap((prev) => {
      const nextMap = { ...prev };
      for (const c of currentCitiesInDivision) {
        if (!nextMap[c.name] || nextMap[c.name].length === 0) {
          nextMap[c.name] = getAvailableAreasForCity(c.name).slice(0, 4);
        }
      }
      return nextMap;
    });
  };

  const handleOpenCreateModal = () => {
    setIsEditing(false);
    setEditingId(null);
    setEditingUserId(null);
    setBusinessName('');
    setEmail('');
    setPassword('Supplier123!');
    setTradeLicense(`TRD-${Date.now().toString().slice(-6)}`);
    setDepotAddress('');
    setPhoneNumber('+88017');
    setSelectedDivision('Dhaka');
    
    const dhakaCities = groupedDistricts['Dhaka'] || [];
    const firstDhaka = dhakaCities.length > 0 ? dhakaCities[0] : null;
    const firstDhakaId = firstDhaka ? firstDhaka.id : 1;
    setCoveredDistrictIds([firstDhakaId]);
    setPrimaryDistrictId(firstDhakaId);
    const defaultRsm = rsmsList.find((r) => (r.division || '').toLowerCase() === 'dhaka') || rsmsList[0];
    setSelectedRsmId(defaultRsm ? defaultRsm.id : '');
    const defaultAsm = defaultRsm
      ? asmsList.find((a) => Number(a.rsm_id) === Number(defaultRsm.id) && Number(a.district_id) === Number(firstDhakaId)) ||
        asmsList.find((a) => Number(a.rsm_id) === Number(defaultRsm.id))
      : undefined;
    setSelectedAsmId(defaultAsm ? defaultAsm.id : '');
    setAllocatedAreasMap({
      'Dhaka': ['Gulshan', 'Banani', 'Uttara', 'Dhanmondi', 'Mirpur'],
    });
    setNewAreaInput({});
    setDefaultPaymentMethod('CORPORATE_BANK_TRANSFER');
    setBankName('Dutch-Bangla Bank PLC');
    setBankAccountNumber('');
    setBankAccountName('');
    setMobileBankingNumber('');
    setIsVerified(true);
    setVatRegistrationNo('');
    setApplicationDoc(null);
    setApplicationDocName(null);
    setApplicationDocType(null);
    setTradeLicenseDoc(null);
    setTradeLicenseDocName(null);
    setTradeLicenseDocType(null);
    setTinDoc(null);
    setTinDocName(null);
    setTinDocType(null);
    setBinDoc(null);
    setBinDocName(null);
    setBinDocType(null);
    setTdsVdsDoc(null);
    setTdsVdsDocName(null);
    setTdsVdsDocType(null);
    setTdsVdsNumber('');
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (s: SupplierRecord) => {
    setIsEditing(true);
    setEditingId(s.id);
    setEditingUserId(s.user_id);
    setBusinessName(s.business_name || '');
    setEmail(s.user_email || '');
    setPassword('');
    setTradeLicense(s.trade_license_number || '');
    setDepotAddress(s.depot_address || '');
    setPhoneNumber(s.phone_number || '');
    
    const div = s.division_name || 'Dhaka';
    setSelectedDivision(div);

    const covered = s.covered_district_ids_list && s.covered_district_ids_list.length > 0
      ? s.covered_district_ids_list
      : (s.primary_district_id ? [s.primary_district_id] : [1]);
    const primId = s.primary_district_id || covered[0];
    setCoveredDistrictIds(covered);
    setPrimaryDistrictId(primId);

    const matchedRsm =
      rsmsList.find((r) => (r.division || '').toLowerCase().trim() === div.toLowerCase().trim()) ||
      rsmsList.find((r) => r.code === getSupplierRsmAsm(s).rsmCode);
    setSelectedRsmId(matchedRsm ? matchedRsm.id : '');
    const matchedAsm =
      asmsList.find((a) => Number(a.district_id) === Number(primId)) ||
      (matchedRsm ? asmsList.find((a) => Number(a.rsm_id) === Number(matchedRsm.id)) : undefined);
    setSelectedAsmId(matchedAsm ? matchedAsm.id : '');
    setAllocatedAreasMap(parseAllocatedAreas(s.allocated_areas));
    setNewAreaInput({});
    setDefaultPaymentMethod(s.default_payment_method || 'CORPORATE_BANK_TRANSFER');
    setBankName(s.bank_name || 'Dutch-Bangla Bank PLC');
    setBankAccountNumber(s.bank_account_number || '');
    setBankAccountName(s.bank_account_name || s.business_name || '');
    setMobileBankingNumber(s.mobile_banking_number || s.phone_number || '');
    setIsVerified(s.is_verified ?? true);
    setVatRegistrationNo(s.vat_registration_no || '');
    setApplicationDoc(s.application_document || null);
    setApplicationDocName(s.application_doc_name || null);
    setApplicationDocType(s.application_doc_type || null);
    setTradeLicenseDoc(s.trade_license_document || null);
    setTradeLicenseDocName(s.trade_license_doc_name || null);
    setTradeLicenseDocType(s.trade_license_doc_type || null);
    setTinDoc(s.tin_document || null);
    setTinDocName(s.tin_doc_name || null);
    setTinDocType(s.tin_doc_type || null);
    setBinDoc(s.bin_document || null);
    setBinDocName(s.bin_doc_name || null);
    setBinDocType(s.bin_doc_type || null);
    setTdsVdsDoc(s.tds_vds_document || null);
    setTdsVdsDocName(s.tds_vds_doc_name || null);
    setTdsVdsDocType(s.tds_vds_doc_type || null);
    setTdsVdsNumber(s.tds_vds_number || '');
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!businessName.trim()) {
      setErrorMsg('Supplier business or agency name is required.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('A valid supplier login email is required.');
      return;
    }
    if (!isEditing && !password.trim()) {
      setErrorMsg('Please specify an initial login password for the supplier.');
      return;
    }
    if (coveredDistrictIds.length === 0) {
      setErrorMsg('You must allot at least one city in the selected division to this supplier.');
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        business_name: businessName.trim(),
        email: email.trim().toLowerCase(),
        division_name: selectedDivision,
        covered_district_ids: coveredDistrictIds,
        allocated_areas: serializeAllocatedAreas(allocatedAreasMap),
        primary_district_id: primaryDistrictId,
        depot_address: depotAddress.trim(),
        phone_number: phoneNumber.trim(),
        trade_license_number: tradeLicense.trim(),
        default_payment_method: defaultPaymentMethod,
        bank_name: bankName.trim(),
        bank_account_number: bankAccountNumber.trim(),
        bank_account_name: bankAccountName.trim(),
        mobile_banking_number: mobileBankingNumber.trim(),
        is_verified: isVerified,
        vat_registration_no: vatRegistrationNo.trim(),
        application_document: applicationDoc,
        application_doc_name: applicationDocName,
        application_doc_type: applicationDocType,
        trade_license_document: tradeLicenseDoc,
        trade_license_doc_name: tradeLicenseDocName,
        trade_license_doc_type: tradeLicenseDocType,
        tin_document: tinDoc,
        tin_doc_name: tinDocName,
        tin_doc_type: tinDocType,
        bin_document: binDoc,
        bin_doc_name: binDocName,
        bin_doc_type: binDocType,
        tds_vds_document: tdsVdsDoc,
        tds_vds_doc_name: tdsVdsDocName,
        tds_vds_doc_type: tdsVdsDocType,
        tds_vds_number: tdsVdsNumber.trim(),
      };

      if (password.trim()) {
        payload.password = password.trim();
      }

      if (isEditing && editingUserId) {
        payload.user_id = editingUserId;
      }

      const url = isEditing && editingId
        ? `http://localhost:8080/api/v1/suppliers/${editingId}`
        : 'http://localhost:8080/api/v1/suppliers';

      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save supplier profile.');
      }

      setSuccessMsg(isEditing ? 'Supplier profile and city allotment updated successfully!' : 'Supplier account created and credentials provisioned!');
      setIsModalOpen(false);
      await fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred while saving the supplier account.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: SupplierRecord) => {
    if (!window.confirm(`Are you sure you want to deactivate and remove supplier "${s.business_name}" (${s.user_email || 'ID: ' + s.id})?`)) {
      return;
    }

    try {
      const res = await fetch(`http://localhost:8080/api/v1/suppliers/${s.id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        setSuccessMsg(`Supplier "${s.business_name}" successfully removed.`);
        await fetchData();
      } else {
        const d = await res.json();
        setErrorMsg(d.error || 'Failed to remove supplier.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error deleting supplier account.');
    }
  };

  const getSupplierRsmAsm = (sup: SupplierRecord) => {
    const primaryAsm = asmByDistrictId[Number(sup.primary_district_id)] ||
      (sup.covered_district_ids_list || []).map((id) => asmByDistrictId[Number(id)]).find(Boolean);
    const divKey = (sup.division_name || '').toLowerCase().trim();
    const divRsm = rsmByDivision[divKey];
    return {
      asmName: primaryAsm?.name || '—',
      asmCode: primaryAsm?.code || '',
      rsmName: primaryAsm?.rsm_name || divRsm?.name || '—',
      rsmCode: primaryAsm?.rsm_code || divRsm?.code || '',
    };
  };

  const filteredSuppliers = suppliers.filter((s) => {
    const { asmName, asmCode, rsmName, rsmCode } = getSupplierRsmAsm(s);
    const matchesSearch =
      (s.business_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.user_email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.depot_address || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.division_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      asmName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      asmCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rsmName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rsmCode.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesDivision =
      divisionFilter === 'ALL' || (s.division_name || '').toLowerCase() === divisionFilter.toLowerCase();

    return matchesSearch && matchesDivision;
  });

  return (
    <div className="space-y-6">
      {/* Compact Single-Line Supplier Control Bar (KPIs & title hidden on mobile) */}
      <div className="flex flex-wrap items-center justify-between gap-2 md:bg-white md:rounded-2xl md:px-4 md:py-2.5 md:border md:border-slate-200/90 md:shadow-xs">
        <div className="hidden md:flex flex-wrap items-center gap-2">
          <span className="font-oswald text-sm font-bold text-slate-900 uppercase tracking-wide mr-1">
            Supplier Accounts
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono inline-flex items-center gap-1.5">
            <span className="text-slate-500">Suppliers:</span>
            <strong className="text-slate-900 font-bold">{suppliers.length}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono inline-flex items-center gap-1.5">
            <span className="text-slate-500">Divisions:</span>
            <strong className="text-slate-900 font-bold">
              {new Set(suppliers.map(s => s.division_name).filter(Boolean)).size}
            </strong>
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono inline-flex items-center gap-1.5">
            <span className="text-slate-500">Cities:</span>
            <strong className="text-slate-900 font-bold">
              {suppliers.reduce((acc, s) => acc + (s.covered_district_ids_list?.length || 1), 0)}
            </strong>
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono inline-flex items-center gap-1.5">
            <span className="text-slate-500">Verified:</span>
            <strong className="text-emerald-700 font-bold">{suppliers.filter(s => s.is_verified).length}</strong>
          </span>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-semibold text-xs shadow-sm transition-all cursor-pointer shrink-0 ml-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Supplier Account</span>
        </button>
      </div>

      {/* Status Messages */}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-500 hover:text-emerald-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search supplier, email, division, city..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="text-xs text-slate-500 font-medium shrink-0">Division:</span>
          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="py-1.5 px-2.5 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Divisions</option>
            {divisionsList.map((div) => (
              <option key={div} value={div}>{div}</option>
            ))}
          </select>
          <LoadingIndicator loading={Boolean(loading)} iconClassName="w-3.5 h-3.5" />
        </div>
      </div>

      {/* Suppliers Grid / List */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
          <div className="w-8 h-8 border-3 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin mx-auto mb-3" />
          <span className="text-xs text-slate-500 font-medium">Loading registered suppliers...</span>
        </div>
      ) : filteredSuppliers.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
          <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-800">No Supplier Profiles Found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {searchQuery ? 'No suppliers match your search filters.' : 'Click "Create Supplier Account" to register a regional supplier and allot coverage cities.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="py-2.5 px-3 font-bold border border-slate-700 whitespace-nowrap">ID</th>
                  <th className="py-2.5 px-3 font-bold border border-slate-700">Supplier Name &amp; Email</th>
                  <th className="py-2.5 px-3 font-bold border border-slate-700">Division</th>
                  <th className="py-2.5 px-3 font-bold border border-slate-700">RSM</th>
                  <th className="py-2.5 px-3 font-bold border border-slate-700">ASM</th>
                  <th className="py-2.5 px-3 font-bold border border-slate-700 text-center">Status</th>
                  <th className="py-2.5 px-3 font-bold border border-slate-700 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSuppliers.map((s) => {
                  const assignedCities = s.assigned_districts || [];
                  const { asmName, asmCode, rsmName, rsmCode } = getSupplierRsmAsm(s);
                  const docsCount = [s.application_document, s.trade_license_document, s.tin_document, s.bin_document, s.tds_vds_document].filter(Boolean).length;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-700 border border-slate-200 whitespace-nowrap align-top">
                        <div>#{s.id}</div>
                        <div className="text-[10px] text-slate-400">UID:{s.user_id}</div>
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 align-top">
                        <button
                          type="button"
                          onClick={() => setDetailSupplier(s)}
                          className="font-bold text-indigo-700 hover:text-indigo-900 hover:underline text-left cursor-pointer transition-colors"
                          title="Click to view supplier details"
                        >
                          {s.business_name}
                        </button>
                        <div className="text-[11px] font-mono text-slate-500">{s.user_email || '—'}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-xs" title={s.depot_address}>
                          {s.depot_address || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 align-top whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold uppercase">
                          {s.division_name || 'Dhaka'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 align-top whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{rsmName}</div>
                        {rsmCode && <div className="text-[10px] font-mono text-indigo-600">{rsmCode}</div>}
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 align-top whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{asmName}</div>
                        {asmCode && <div className="text-[10px] font-mono text-emerald-700">{asmCode}</div>}
                      </td>
                      <td className="py-2.5 px-3 text-center border border-slate-200 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            s.is_verified
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {s.is_verified ? 'Verified' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right border border-slate-200 align-top whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => handleOpenSalesOfficers(s)}
                            className="px-2 py-1 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            title="Manage Assigned Sales Officers"
                          >
                            <Users className="w-3 h-3" />
                            <span>SOs</span>
                          </button>
                          <button
                            onClick={() => handleOpenEditModal(s)}
                            className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3 text-indigo-600" />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => handleDelete(s)}
                            className="p-1 rounded-lg border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Deactivate Supplier"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE / EDIT SUPPLIER ACCOUNT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-oswald uppercase tracking-wide">
                    {isEditing ? 'Modify Supplier Allotment & Profile' : 'Superadmin: Provision Regional Supplier Account'}
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Enter physical contract details, configure division & allotted cities, and grant credentials.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Section 1: Credentials & Access */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-3">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                  1. Login Credentials for Supplier
                </span>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Supplier Login Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. rajshahi.supplier@fizzdrop.com"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                    <span className="text-[10px] text-slate-500">Provided by Superadmin to supplier</span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isEditing ? 'Update Password (leave blank to keep)' : 'Initial Password *'}
                    </label>
                    <input
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isEditing ? '••••••••' : 'Default: Supplier123!'}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                    <span className="text-[10px] text-slate-500">Supplier logs in with this password</span>
                  </div>
                </div>
              </div>

              {/* Section 2: Business & Contact */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-3">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-indigo-600" />
                  2. Business & Physical Depot Info (Hard-Copy)
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Business / Agency Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Padma Regional Logistics Hub"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Trade License Number
                    </label>
                    <input
                      type="text"
                      value={tradeLicense}
                      onChange={(e) => setTradeLicense(e.target.value)}
                      placeholder="e.g. TRD-RSH-2026-9901"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Physical Depot Address
                    </label>
                    <input
                      type="text"
                      value={depotAddress}
                      onChange={(e) => setDepotAddress(e.target.value)}
                      placeholder="e.g. Plot 14, Station Road, Industrial Zone, Rajshahi"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Contact Phone Number
                    </label>
                    <input
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+8801700112233"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isVerified}
                        onChange={(e) => setIsVerified(e.target.checked)}
                        className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-xs font-semibold text-slate-700">
                        Mark Verified & Authorized for Stock Dispatches
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Section 3: Division & Multi-City Allotment */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" />
                    3. Regional Division & Allotted Cities (Strictly Allotted by Superadmin)
                  </span>
                  <button
                    type="button"
                    onClick={handleSelectAllInDivision}
                    className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    Select All Cities in Division
                  </button>
                </div>

                {/* RSM & Auto-Selected ASM Allotment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-white border border-indigo-200/80">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Allot RSM (Regional Sales Manager) *
                    </label>
                    <select
                      value={selectedRsmId}
                      onChange={(e) => handleRsmChange(e.target.value ? Number(e.target.value) : '')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    >
                      <option value="">-- Select RSM --</option>
                      {rsmsList.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.code}) — {r.division}
                        </option>
                      ))}
                    </select>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      Selecting an RSM automatically sets the division and its ASM.
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Assigned ASM (Auto-Selected from RSM)
                    </label>
                    <select
                      value={selectedAsmId}
                      onChange={(e) => handleAsmChange(e.target.value ? Number(e.target.value) : '')}
                      disabled={!selectedRsmId}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50 font-semibold text-emerald-800 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:opacity-60"
                    >
                      {selectedRsmId === '' ? (
                        <option value="">Select an RSM first</option>
                      ) : (
                        asmsList
                          .filter((a) => Number(a.rsm_id) === Number(selectedRsmId))
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} ({a.code}) — {a.district_name}
                            </option>
                          ))
                      )}
                    </select>
                    <span className="text-[10px] text-emerald-700 mt-1 block">
                      Automatically linked to the selected RSM&apos;s territory.
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Operating Division *
                  </label>
                  <select
                    value={selectedDivision}
                    onChange={(e) => handleDivisionChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    {divisionsList.map((div) => (
                      <option key={div} value={div}>
                        {div} Division
                      </option>
                    ))}
                  </select>
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    A supplier operates strictly within one division and covers cities inside that division.
                  </span>
                </div>

                {/* Cities checkboxes */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Allotted Cities / District Hubs in {selectedDivision} ({coveredDistrictIds.length} selected) *
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-2 bg-white rounded-xl border border-slate-200">
                    {currentCitiesInDivision.map((c) => {
                      const isChecked = coveredDistrictIds.includes(c.id);
                      return (
                        <button
                          type="button"
                          key={c.id}
                          onClick={() => toggleDistrict(c.id, c.name)}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer text-left ${
                            isChecked
                              ? 'bg-indigo-50 border-indigo-400 text-indigo-900 font-semibold'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <span className="truncate">{c.name}</span>
                          {isChecked && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Primary Hub City */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Primary Regional Hub City
                  </label>
                  <select
                    value={primaryDistrictId}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      setPrimaryDistrictId(nextId);
                      const matchingAsm = asmsList.find(
                        (a) =>
                          Number(a.district_id) === nextId &&
                          (selectedRsmId ? Number(a.rsm_id) === Number(selectedRsmId) : true)
                      );
                      if (matchingAsm) setSelectedAsmId(matchingAsm.id);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    {districts
                      .filter((d) => coveredDistrictIds.includes(d.id))
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} (Primary Hub)
                        </option>
                      ))}
                  </select>
                </div>

                {/* Specific Municipal / Neighborhood Area Allotment for Selected Cities */}
                <div className="pt-2 border-t border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-xs font-bold text-slate-800">
                        Specific Municipal & Neighborhood Area Allotment
                      </label>
                      <span className="text-[10px] text-slate-500">
                        Specify the exact operating zones and commercial hubs for each allotted city
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {districts
                      .filter((d) => coveredDistrictIds.includes(d.id))
                      .map((c) => {
                        const cityName = c.name;
                        const availableAreas = getAvailableAreasForCity(cityName);
                        const selectedForCity = allocatedAreasMap[cityName] || [];
                        const isAllSelected = availableAreas.length > 0 && availableAreas.every((a) => selectedForCity.includes(a));

                        return (
                          <div key={c.id} className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-indigo-600" />
                                <span className="text-xs font-bold text-slate-900">{cityName} City</span>
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
                                  {selectedForCity.length} areas allocated
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => toggleAllAreasForCity(cityName, availableAreas)}
                                  className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer underline"
                                >
                                  {isAllSelected ? 'Deselect All' : 'Select All Areas'}
                                </button>
                              </div>
                            </div>

                            {/* Predefined area chips */}
                            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1.5 bg-slate-50/80 rounded-lg border border-slate-100">
                              {availableAreas.map((area) => {
                                const isAreaSelected = selectedForCity.includes(area);
                                return (
                                  <button
                                    type="button"
                                    key={area}
                                    onClick={() => toggleAreaForCity(cityName, area)}
                                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer flex items-center gap-1 ${
                                      isAreaSelected
                                        ? 'bg-indigo-600 text-white shadow-2xs font-semibold'
                                        : 'bg-white text-slate-700 border border-slate-200 hover:border-indigo-300 hover:text-indigo-600'
                                    }`}
                                  >
                                    <span>{area}</span>
                                    {isAreaSelected && <Check className="w-3 h-3 text-white shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Custom Area entry for custom local zones */}
                            <div className="flex items-center gap-1.5 pt-1">
                              <input
                                type="text"
                                placeholder={`Add custom area/zone in ${cityName}...`}
                                value={newAreaInput[cityName] || ''}
                                onChange={(e) => setNewAreaInput({ ...newAreaInput, [cityName]: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddCustomArea(cityName);
                                  }
                                }}
                                className="flex-1 px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddCustomArea(cityName)}
                                className="px-3 py-1 text-xs font-semibold bg-slate-800 text-white hover:bg-slate-900 rounded-lg cursor-pointer shrink-0"
                              >
                                + Add Zone
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>

              {/* Section 4: Payment Method Details */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-3">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-indigo-600" />
                  4. Payment Method & Financial Account Details
                </span>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Default Payment Method *
                  </label>
                  <select
                    value={defaultPaymentMethod}
                    onChange={(e) => setDefaultPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Bank Fields */}
                {(defaultPaymentMethod === 'CORPORATE_BANK_TRANSFER' || defaultPaymentMethod === 'COMPANY_CHEQUE') && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Bank Name
                      </label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="e.g. Dutch-Bangla Bank PLC"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Account Number
                      </label>
                      <input
                        type="text"
                        value={bankAccountNumber}
                        onChange={(e) => setBankAccountNumber(e.target.value)}
                        placeholder="e.g. 102.120.99841"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Account Name
                      </label>
                      <input
                        type="text"
                        value={bankAccountName}
                        onChange={(e) => setBankAccountName(e.target.value)}
                        placeholder="e.g. Padma Logistics Depot Ltd"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                )}

                {/* Mobile Banking Fields */}
                {(defaultPaymentMethod === 'BKASH_MERCHANT' || defaultPaymentMethod === 'NAGAD_CORPORATE') && (
                  <div className="pt-1">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Corporate Mobile Banking Number (bKash / Nagad)
                    </label>
                    <input
                      type="text"
                      value={mobileBankingNumber}
                      onChange={(e) => setMobileBankingNumber(e.target.value)}
                      placeholder="e.g. +8801733445566"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                )}
              </div>

              {/* Section 5: Statutory Registration & Compliance Documents */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-red-600" />
                    5. Statutory Registration & Verification Documents
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">Image, PDF, Excel sheets</span>
                </div>

                {/* VAT Registration No */}
                <div>
                  <label className="block text-xs font-bold text-red-600 mb-1">
                    VAT Registration No
                  </label>
                  <input
                    type="text"
                    value={vatRegistrationNo}
                    onChange={(e) => setVatRegistrationNo(e.target.value)}
                    placeholder="e.g. 0031889xx-0xx9"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-mono focus:ring-2 focus:ring-red-500 focus:outline-none"
                  />
                </div>

                {/* Application Attachment */}
                <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-red-600">
                      Application
                    </label>
                    {applicationDoc && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <Check className="w-2.5 h-2.5" />
                        Attached ({getDocCategory(applicationDocType, applicationDocName, applicationDoc)})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                    <input
                      type="file"
                      accept="image/*,.pdf,application/pdf,.xlsx,.xls,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                      onChange={(e) =>
                        handleDocFileSelection(e, setApplicationDoc, setApplicationDocName, setApplicationDocType)
                      }
                      className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer w-full sm:w-auto"
                    />
                    {applicationDoc && (
                      <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
                        <span className="text-[11px] text-slate-600 truncate max-w-[150px] font-mono" title={applicationDocName || ''}>
                          {applicationDocName || 'Application Document'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setViewerModal({
                              isOpen: true,
                              title: 'Application Document',
                              fileName: applicationDocName,
                              fileType: applicationDocType,
                              fileData: applicationDoc,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setApplicationDoc(null);
                            setApplicationDocName(null);
                            setApplicationDocType(null);
                          }}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          title="Remove document"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Trade License Attachment */}
                <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-red-600">
                      Trade License
                    </label>
                    {tradeLicenseDoc && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <Check className="w-2.5 h-2.5" />
                        Attached ({getDocCategory(tradeLicenseDocType, tradeLicenseDocName, tradeLicenseDoc)})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                    <input
                      type="file"
                      accept="image/*,.pdf,application/pdf,.xlsx,.xls,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                      onChange={(e) =>
                        handleDocFileSelection(e, setTradeLicenseDoc, setTradeLicenseDocName, setTradeLicenseDocType)
                      }
                      className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer w-full sm:w-auto"
                    />
                    {tradeLicenseDoc && (
                      <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
                        <span className="text-[11px] text-slate-600 truncate max-w-[150px] font-mono" title={tradeLicenseDocName || ''}>
                          {tradeLicenseDocName || 'Trade License'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setViewerModal({
                              isOpen: true,
                              title: 'Trade License Document',
                              fileName: tradeLicenseDocName,
                              fileType: tradeLicenseDocType,
                              fileData: tradeLicenseDoc,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTradeLicenseDoc(null);
                            setTradeLicenseDocName(null);
                            setTradeLicenseDocType(null);
                          }}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          title="Remove document"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* TIN Attachment */}
                <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-red-600">
                      TIN
                    </label>
                    {tinDoc && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <Check className="w-2.5 h-2.5" />
                        Attached ({getDocCategory(tinDocType, tinDocName, tinDoc)})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                    <input
                      type="file"
                      accept="image/*,.pdf,application/pdf,.xlsx,.xls,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                      onChange={(e) =>
                        handleDocFileSelection(e, setTinDoc, setTinDocName, setTinDocType)
                      }
                      className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer w-full sm:w-auto"
                    />
                    {tinDoc && (
                      <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
                        <span className="text-[11px] text-slate-600 truncate max-w-[150px] font-mono" title={tinDocName || ''}>
                          {tinDocName || 'TIN Certificate'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setViewerModal({
                              isOpen: true,
                              title: 'TIN Certificate Document',
                              fileName: tinDocName,
                              fileType: tinDocType,
                              fileData: tinDoc,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTinDoc(null);
                            setTinDocName(null);
                            setTinDocType(null);
                          }}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          title="Remove document"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* BIN Attachment */}
                <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-red-600">
                      BIN
                    </label>
                    {binDoc && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <Check className="w-2.5 h-2.5" />
                        Attached ({getDocCategory(binDocType, binDocName, binDoc)})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                    <input
                      type="file"
                      accept="image/*,.pdf,application/pdf,.xlsx,.xls,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                      onChange={(e) =>
                        handleDocFileSelection(e, setBinDoc, setBinDocName, setBinDocType)
                      }
                      className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer w-full sm:w-auto"
                    />
                    {binDoc && (
                      <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
                        <span className="text-[11px] text-slate-600 truncate max-w-[150px] font-mono" title={binDocName || ''}>
                          {binDocName || 'BIN Certificate'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setViewerModal({
                              isOpen: true,
                              title: 'BIN Certificate Document',
                              fileName: binDocName,
                              fileType: binDocType,
                              fileData: binDoc,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBinDoc(null);
                            setBinDocName(null);
                            setBinDocType(null);
                          }}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          title="Remove document"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* TDS/VDS Attachment */}
                <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-red-600">
                      TDS/VDS
                    </label>
                    {tdsVdsDoc && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <Check className="w-2.5 h-2.5" />
                        Attached ({getDocCategory(tdsVdsDocType, tdsVdsDocName, tdsVdsDoc)})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                    <input
                      type="file"
                      accept="image/*,.pdf,application/pdf,.xlsx,.xls,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                      onChange={(e) =>
                        handleDocFileSelection(e, setTdsVdsDoc, setTdsVdsDocName, setTdsVdsDocType)
                      }
                      className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer w-full sm:w-auto"
                    />
                    {tdsVdsDoc && (
                      <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
                        <span className="text-[11px] text-slate-600 truncate max-w-[150px] font-mono" title={tdsVdsDocName || ''}>
                          {tdsVdsDocName || 'TDS/VDS Document'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setViewerModal({
                              isOpen: true,
                              title: 'TDS/VDS Compliance Document',
                              fileName: tdsVdsDocName,
                              fileType: tdsVdsDocType,
                              fileData: tdsVdsDoc,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTdsVdsDoc(null);
                            setTdsVdsDocName(null);
                            setTdsVdsDocType(null);
                          }}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          title="Remove document"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white text-xs font-bold shadow-md shadow-indigo-500/20 cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving to Database...' : isEditing ? 'Save Allotment Changes' : 'Create Supplier & Grant Access'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Small Animated Supplier Relevant Details Modal */}
      {detailSupplier && (() => {
        const { asmName, asmCode, rsmName, rsmCode } = getSupplierRsmAsm(detailSupplier);
        const cities = detailSupplier.assigned_districts || [];
        const docItems = [
          { label: 'Application', data: detailSupplier.application_document, name: detailSupplier.application_doc_name, type: detailSupplier.application_doc_type },
          { label: 'Trade License', data: detailSupplier.trade_license_document, name: detailSupplier.trade_license_doc_name, type: detailSupplier.trade_license_doc_type },
          { label: 'TIN Cert', data: detailSupplier.tin_document, name: detailSupplier.tin_doc_name, type: detailSupplier.tin_doc_type },
          { label: 'BIN Cert', data: detailSupplier.bin_document, name: detailSupplier.bin_doc_name, type: detailSupplier.bin_doc_type },
          { label: 'TDS / VDS', data: detailSupplier.tds_vds_document, name: detailSupplier.tds_vds_doc_name, type: detailSupplier.tds_vds_doc_type },
        ].filter((d) => Boolean(d.data));

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setDetailSupplier(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-mono text-indigo-300 uppercase">
                    Supplier #{detailSupplier.id} • UID:{detailSupplier.user_id}
                  </div>
                  <h3 className="text-sm font-bold">{detailSupplier.business_name}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      detailSupplier.is_verified
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                        : 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                    }`}
                  >
                    {detailSupplier.is_verified ? 'Verified' : 'Pending'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailSupplier(null)}
                    className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-3.5 text-xs max-h-[75vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Email</div>
                    <div className="font-mono text-slate-800 break-all">{detailSupplier.user_email || '—'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Phone</div>
                    <div className="font-mono text-slate-800">{detailSupplier.phone_number || 'N/A'}</div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Depot Address</div>
                    <div className="text-slate-800">{detailSupplier.depot_address || '—'}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 bg-indigo-50/50 p-3 rounded-xl border border-indigo-100">
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">RSM</div>
                    <div className="font-bold text-slate-900">{rsmName}</div>
                    {rsmCode && <div className="text-[10px] font-mono text-indigo-600">{rsmCode}</div>}
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">ASM</div>
                    <div className="font-bold text-slate-900">{asmName}</div>
                    {asmCode && <div className="text-[10px] font-mono text-emerald-700">{asmCode}</div>}
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Division</div>
                    <div className="font-bold text-indigo-700 uppercase">{detailSupplier.division_name || 'Dhaka'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Primary Hub</div>
                    <div className="font-semibold text-slate-800">{detailSupplier.district_name || '—'}</div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase mb-1">Allotted Cities</div>
                    <div className="flex flex-wrap gap-1">
                      {cities.length > 0 ? (
                        cities.map((c) => (
                          <span
                            key={c.id}
                            className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                              c.id === detailSupplier.primary_district_id
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-bold'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            {c.name}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500">{detailSupplier.district_name || '—'}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Trade License</div>
                    <div className="font-mono text-slate-800">{detailSupplier.trade_license_number || 'N/A'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">VAT Reg No</div>
                    <div className="font-mono text-red-600 font-semibold">{detailSupplier.vat_registration_no || '—'}</div>
                  </div>
                  {detailSupplier.tds_vds_number && (
                    <div className="col-span-2">
                      <div className="text-[10px] font-semibold text-slate-400 uppercase">TDS / VDS No</div>
                      <div className="font-mono text-slate-800">{detailSupplier.tds_vds_number}</div>
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-[10px] font-semibold text-slate-400 uppercase mb-1.5">
                    Compliance Documents ({docItems.length}/5)
                  </div>
                  {docItems.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {docItems.map((doc) => (
                        <button
                          key={doc.label}
                          type="button"
                          onClick={() =>
                            setViewerModal({
                              isOpen: true,
                              title: doc.label,
                              fileName: doc.name,
                              fileType: doc.type,
                              fileData: doc.data!,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
                        >
                          {doc.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400">No documents uploaded.</div>
                  )}
                </div>
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDetailSupplier(null)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailSupplier;
                    setDetailSupplier(null);
                    handleOpenEditModal(target);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Edit Supplier</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Superadmin Manage Sales Officers Modal */}
      <SuperadminSalesOfficerModal
        isOpen={isSalesOfficerModalOpen}
        onClose={() => {
          setIsSalesOfficerModalOpen(false);
          setSalesOfficerSupplier(null);
        }}
        supplier={salesOfficerSupplier}
      />

      {/* Document Preview & Download Modal */}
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
