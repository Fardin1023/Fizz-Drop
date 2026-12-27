import React, { createContext, useContext, useState, useEffect } from 'react';

export interface User {
  user_id: number;
  email: string;
  role_id: number;
  role_name: string;
  branch_id: number | null;
  outlet?: {
    outlet_id: number;
    outlet_name: string;
    franchise_name?: string;
    branch_name?: string;
    location_address?: string;
    city?: string;
    area?: string;
    contact_phone?: string;
    status?: string;
    division_name?: string;
  };
  sales_officer?: {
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
    supplier_name?: string;
    notes?: string;
  };
  pre_sales_officer?: {
    id: number;
    psr_code: string;
    name: string;
    phone: string;
    email: string;
    sales_officer_id: number;
    sub_route: string;
    assigned_area: string;
    status: string;
    notes?: string;
    sales_officer_name?: string;
    sales_officer_code?: string;
    outlet_count?: number;
    active_orders_count?: number;
    pending_refunds_count?: number;
  };
  rsm?: {
    id: number;
    code: string;
    name: string;
    email?: string;
    phone?: string;
    division?: string;
  };
  asm?: {
    id: number;
    code: string;
    name: string;
    email?: string;
    phone?: string;
    district_id?: number;
    district_name?: string;
    division?: string;
    rsm_id?: number;
  };
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isSupplier: boolean;
  isSuperadmin: boolean;
  isOutlet: boolean;
  isSalesOfficer: boolean;
  isPsr: boolean;
  isRsm: boolean;
  isAsm: boolean;
  isDelivery: boolean;
  outlet: User['outlet'] | null;
  salesOfficer: User['sales_officer'] | null;
  psr: User['pre_sales_officer'] | null;
  isLoading: boolean;
  login: (email: string, password?: string) => Promise<{ success: boolean; error?: string; user?: User }>;
  loginAsSupplier: (email?: string) => Promise<{ success: boolean; error?: string }>;
  loginAsSuperadmin: () => Promise<{ success: boolean; error?: string }>;
  loginAsOutlet: (outletId?: number, email?: string, password?: string) => Promise<{ success: boolean; error?: string }>;
  loginAsSalesOfficer: (officerId?: number, email?: string, password?: string) => Promise<{ success: boolean; error?: string }>;
  loginAsPsr: (psrId?: number, email?: string, password?: string) => Promise<{ success: boolean; error?: string }>;
  loginAsRsm: (rsmId?: number, email?: string) => Promise<{ success: boolean; error?: string }>;
  loginAsAsm: (asmId?: number, email?: string) => Promise<{ success: boolean; error?: string }>;
  loginAsDelivery: (email?: string) => Promise<{ success: boolean; error?: string }>;
  registerOutlet: (outletData: any) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const getStoredToken = (): string | null => {
  try {
    const t = localStorage.getItem('fizzdrop_token');
    if (!t || t === 'undefined' || t === 'null') return null;
    return t;
  } catch {
    return null;
  }
};

const getStoredUser = (): User | null => {
  try {
    const raw = localStorage.getItem('fizzdrop_user');
    if (!raw || raw === 'undefined' || raw === 'null') return null;
    return JSON.parse(raw) as User;
  } catch {
    try {
      localStorage.removeItem('fizzdrop_user');
      localStorage.removeItem('fizzdrop_token');
    } catch {}
    return null;
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => getStoredUser());
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    const savedUser = getStoredUser();
    if (savedUser) {
      setUser((prev) => prev ?? savedUser);
    }
    setIsLoading(false);
  }, [token]);

  const login = async (email: string, password = 'Password123!') => {
    try {
      const res = await fetch('http://localhost:8080/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Authentication failed' };
      }

      const u = data.user;
      const isSuper = (
        u.role_id === 4 ||
        u.role_id === 1 ||
        u.roleId === 4 ||
        u.roleId === 1 ||
        (u.role_name || u.role || '').toLowerCase().includes('super') ||
        (u.email || '').toLowerCase().includes('superadmin')
      );

      const isPsr = (
        u.role_id === 7 ||
        u.roleId === 7 ||
        (u.role_name || u.role || '').toLowerCase().includes('psr') ||
        (u.role_name || u.role || '').toLowerCase().includes('presales') ||
        (u.email || '').toLowerCase().includes('.psr@') ||
        Boolean(data.pre_sales_officer || data.psr || u.pre_sales_officer)
      );

      const isSalesOfficer = (
        !isPsr && (
          u.role_id === 6 ||
          u.roleId === 6 ||
          ((u.role_name || u.role || '').toLowerCase().includes('officer') &&
            !(u.role_name || u.role || '').toLowerCase().includes('presales')) ||
          (u.email || '').toLowerCase().includes('.so@') ||
          Boolean(data.sales_officer || u.sales_officer)
        )
      );

      const isCustomer = (
        !isPsr && !isSalesOfficer && (
          u.role_id === 5 ||
          u.roleId === 5 ||
          (u.role_name || u.role || '').toLowerCase().includes('customer')
        )
      );

      const isRsmRole = (
        u.role_id === 8 ||
        u.roleId === 8 ||
        (u.role_name || u.role || '').toLowerCase() === 'rsm' ||
        Boolean(data.rsm || u.rsm)
      );

      const isAsmRole = (
        u.role_id === 9 ||
        u.roleId === 9 ||
        (u.role_name || u.role || '').toLowerCase() === 'asm' ||
        Boolean(data.asm || u.asm)
      );

      const isDeliveryRole = (
        u.role_id === 10 ||
        u.roleId === 10 ||
        (u.role_name || u.role || '').toLowerCase().includes('delivery')
      );

      const isSupplier = (
        !isRsmRole && !isAsmRole && !isDeliveryRole && (
          u.role_id === 3 ||
          u.roleId === 3 ||
          (u.role_name || u.role || '').toLowerCase().includes('supplier') ||
          (u.email || '').toLowerCase().includes('supplier')
        )
      );

      const isOutlet = (
        !isSupplier && !isSuper && !isSalesOfficer && !isPsr && !isRsmRole && !isAsmRole && !isDeliveryRole && (
          u.role_id === 2 ||
          u.roleId === 2 ||
          (u.role_name || u.role || '').toLowerCase().includes('outlet') ||
          Boolean(data.outlet || u.outlet)
        )
      );

      const normalizedUser: User = {
        user_id: u.user_id ?? u.userId ?? (isSuper ? 99 : (isPsr ? 7 : (isSalesOfficer ? 6 : (isRsmRole ? 8 : (isAsmRole ? 9 : (isDeliveryRole ? 10 : (isOutlet ? 2 : (isCustomer ? 5 : 21)))))))),
        email: u.email,
        role_id: isSuper ? 4 : (isPsr ? 7 : (isSalesOfficer ? 6 : (isRsmRole ? 8 : (isAsmRole ? 9 : (isDeliveryRole ? 10 : (isOutlet ? 2 : (isCustomer ? 5 : 3))))))),
        role_name: isSuper ? 'Superadmin' : (isPsr ? 'PreSalesOfficer' : (isSalesOfficer ? 'SalesOfficer' : (isRsmRole ? 'RSM' : (isAsmRole ? 'ASM' : (isDeliveryRole ? 'DeliveryTeam' : (isOutlet ? 'Outlet' : (isCustomer ? 'Customer' : 'Supplier'))))))),
        branch_id: isOutlet ? (u.branch_id ?? u.branchId ?? 2) : null,
        outlet: isOutlet ? (data.outlet || u.outlet) : undefined,
        sales_officer: data.sales_officer || u.sales_officer,
        pre_sales_officer: data.pre_sales_officer || data.psr || u.pre_sales_officer,
        rsm: data.rsm || u.rsm,
        asm: data.asm || u.asm,
      };

      setToken(data.token);
      setUser(normalizedUser);
      localStorage.setItem('fizzdrop_token', data.token);
      localStorage.setItem('fizzdrop_user', JSON.stringify(normalizedUser));

      return { success: true, user: normalizedUser };
    } catch (err: any) {
      return { success: false, error: err.message || 'Server connection error' };
    }
  };

  const loginAsOutlet = async (outletId?: number, email?: string, password = 'Password123!') => {
    try {
      const res = await fetch('http://localhost:8080/api/auth/outlet/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outlet_id: outletId, email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Outlet login failed' };
      }

      const u = data.user;
      const o = data.outlet || u.outlet;
      const normalizedUser: User = {
        user_id: u.user_id ?? u.userId ?? 1000,
        email: u.email,
        role_id: 2,
        role_name: 'Outlet',
        branch_id: o?.outlet_id ?? u.branch_id ?? 2,
        outlet: o,
      };

      setToken(data.token);
      setUser(normalizedUser);
      localStorage.setItem('fizzdrop_token', data.token);
      localStorage.setItem('fizzdrop_user', JSON.stringify(normalizedUser));

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Server connection error' };
    }
  };

  const loginAsSalesOfficer = async (officerId?: number, email?: string, password = 'Officer123!') => {
    try {
      const res = await fetch('http://localhost:8080/api/auth/sales-officer/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ officer_id: officerId, email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Sales Officer login failed' };
      }

      const u = data.user;
      const so = data.sales_officer || u.sales_officer;
      const normalizedUser: User = {
        user_id: u.user_id ?? u.userId ?? so?.id ?? 6,
        email: u.email || so?.email,
        role_id: 6,
        role_name: 'SalesOfficer',
        branch_id: null,
        sales_officer: so,
      };

      setToken(data.token);
      setUser(normalizedUser);
      localStorage.setItem('fizzdrop_token', data.token);
      localStorage.setItem('fizzdrop_user', JSON.stringify(normalizedUser));

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Server connection error' };
    }
  };

  const registerOutlet = async (outletData: any) => {
    try {
      const res = await fetch('http://localhost:8080/api/auth/outlet/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(outletData),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to register outlet' };
      }

      const u = data.user;
      const o = data.outlet || u.outlet;
      const normalizedUser: User = {
        user_id: u.user_id ?? u.userId ?? 1000,
        email: u.email,
        role_id: 2,
        role_name: 'Outlet',
        branch_id: o?.outlet_id ?? u.branch_id ?? 2,
        outlet: o,
      };

      setToken(data.token);
      setUser(normalizedUser);
      localStorage.setItem('fizzdrop_token', data.token);
      localStorage.setItem('fizzdrop_user', JSON.stringify(normalizedUser));

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Server connection error' };
    }
  };

  const loginAsPsr = async (psrId?: number, email?: string, password = 'Psr123!') => {
    try {
      const res = await fetch('http://localhost:8080/api/auth/psr/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ psr_id: psrId, email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Pre-Sales Officer login failed' };
      }

      const u = data.user;
      const psr = data.pre_sales_officer || data.psr || u.pre_sales_officer;
      const normalizedUser: User = {
        user_id: u.user_id ?? u.userId ?? (psr?.id ? 200 + psr.id : 201),
        email: u.email || psr?.email,
        role_id: 7,
        role_name: 'PreSalesOfficer',
        branch_id: null,
        pre_sales_officer: psr,
      };

      setToken(data.token);
      setUser(normalizedUser);
      localStorage.setItem('fizzdrop_token', data.token);
      localStorage.setItem('fizzdrop_user', JSON.stringify(normalizedUser));

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Server connection error' };
    }
  };

  const loginAsSupplier = async (email = 'central.supplier@fizzdrop.com') => {
    return login(email, 'Password123!');
  };

  const loginAsSuperadmin = async () => {
    return login('superadmin@fizzdrop.com', 'Password123!');
  };

  const loginAsRsm = async (rsmId?: number, email?: string) => {
    try {
      const res = await fetch('http://localhost:8080/api/auth/rsm/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rsm_id: rsmId, email }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error || 'RSM login failed' };
      const u = data.user;
      const normalizedUser: User = {
        user_id: u.user_id ?? 300,
        email: u.email,
        role_id: 8,
        role_name: 'RSM',
        branch_id: null,
        rsm: data.rsm,
      };
      setToken(data.token);
      setUser(normalizedUser);
      localStorage.setItem('fizzdrop_token', data.token);
      localStorage.setItem('fizzdrop_user', JSON.stringify(normalizedUser));
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Server connection error' };
    }
  };

  const loginAsAsm = async (asmId?: number, email?: string) => {
    try {
      const res = await fetch('http://localhost:8080/api/auth/asm/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ asm_id: asmId, email }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error || 'ASM login failed' };
      const u = data.user;
      const normalizedUser: User = {
        user_id: u.user_id ?? 400,
        email: u.email,
        role_id: 9,
        role_name: 'ASM',
        branch_id: null,
        asm: data.asm,
      };
      setToken(data.token);
      setUser(normalizedUser);
      localStorage.setItem('fizzdrop_token', data.token);
      localStorage.setItem('fizzdrop_user', JSON.stringify(normalizedUser));
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Server connection error' };
    }
  };

  const loginAsDelivery = async (email?: string) => {
    try {
      const res = await fetch('http://localhost:8080/api/auth/delivery/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error || 'Delivery Team login failed' };
      const u = data.user;
      const normalizedUser: User = {
        user_id: u.user_id ?? 500,
        email: u.email,
        role_id: 10,
        role_name: 'DeliveryTeam',
        branch_id: null,
      };
      setToken(data.token);
      setUser(normalizedUser);
      localStorage.setItem('fizzdrop_token', data.token);
      localStorage.setItem('fizzdrop_user', JSON.stringify(normalizedUser));
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Server connection error' };
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('fizzdrop_token');
    localStorage.removeItem('fizzdrop_user');
  };

  const isSuperadmin = Boolean(
    user?.role_id === 4 ||
      user?.role_id === 1 ||
      user?.role_name?.toLowerCase().includes('super') ||
      user?.email?.toLowerCase().includes('superadmin')
  );

  const isPsr = Boolean(
    user?.role_id === 7 ||
      user?.role_name?.toLowerCase().includes('psr') ||
      user?.role_name?.toLowerCase().includes('presales') ||
      user?.email?.toLowerCase().includes('.psr@') ||
      Boolean(user?.pre_sales_officer)
  );

  const isSalesOfficer = Boolean(
    !isPsr && (
      user?.role_id === 6 ||
      (user?.role_name?.toLowerCase().includes('officer') &&
        !user?.role_name?.toLowerCase().includes('presales')) ||
      user?.email?.toLowerCase().includes('.so@') ||
      Boolean(user?.sales_officer)
    )
  );

  const isRsm = Boolean(
    user?.role_id === 8 ||
      user?.role_name?.toLowerCase() === 'rsm' ||
      Boolean(user?.rsm)
  );

  const isAsm = Boolean(
    user?.role_id === 9 ||
      user?.role_name?.toLowerCase() === 'asm' ||
      Boolean(user?.asm)
  );

  const isDelivery = Boolean(
    user?.role_id === 10 ||
      user?.role_name?.toLowerCase().includes('delivery')
  );

  const isSupplier = Boolean(
    (user?.role_id === 3 ||
      user?.role_name?.toLowerCase().includes('supplier') ||
      user?.email?.toLowerCase().includes('supplier')) &&
      !isSalesOfficer &&
      !isSuperadmin &&
      !isPsr &&
      !isRsm &&
      !isAsm &&
      !isDelivery
  );

  const isOutlet = Boolean(
    (user?.role_id === 2 ||
      user?.role_name?.toLowerCase().includes('outlet') ||
      Boolean(user?.outlet)) &&
      !isSupplier &&
      !isSalesOfficer &&
      !isSuperadmin &&
      !isPsr &&
      !isRsm &&
      !isAsm &&
      !isDelivery
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isSupplier,
        isSuperadmin,
        isOutlet,
        isSalesOfficer,
        isPsr,
        isRsm,
        isAsm,
        isDelivery,
        outlet: user?.outlet || null,
        salesOfficer: user?.sales_officer || null,
        psr: user?.pre_sales_officer || null,
        isLoading,
        login,
        loginAsSupplier,
        loginAsSuperadmin,
        loginAsOutlet,
        loginAsSalesOfficer,
        loginAsPsr,
        loginAsRsm,
        loginAsAsm,
        loginAsDelivery,
        registerOutlet,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
