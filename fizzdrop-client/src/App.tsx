import { useState, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Navigation from './components/Navigation/Navigation';
import HomePage from './pages/HomePage';
import ProductListPage from './pages/ProductListPage/ProductListPage';
import AdminDashboard from './pages/Admin/AdminDashboard';
import SuperadminDashboard from './pages/Superadmin/SuperadminDashboard';
import { OutletDashboard } from './pages/Outlet/OutletDashboard';
import { OutletAuth } from './pages/Outlet/OutletAuth';
import SalesOfficerDashboard from './pages/SalesOfficer/SalesOfficerDashboard';
import PsrDashboard from './pages/PSR/PsrDashboard';
import PsrRecruitmentPortal from './pages/PSR/PsrRecruitmentPortal';
import DeliveryTeamPortal from './pages/Delivery/DeliveryTeamPortal';
import RsmDashboard from './pages/SalesManagement/RsmDashboard';
import AsmDashboard from './pages/SalesManagement/AsmDashboard';
import AdminLogin from './pages/Admin/AdminLogin';
import { AuthProvider } from './context/AuthContext';

function App() {
  const [cartCount, setCartCount] = useState<number>(0);
  const [selectedBranchId, setSelectedBranchId] = useState<number | string>('');
  const [outlets, setOutlets] = useState<{ branchId: string | number; branchName: string }[]>([]);
  const location = useLocation();

  // Hide the customer navigation bar on Admin, Supplier, Superadmin, Outlet, Sales Officer, PSR and Delivery Team portals
  const isAdminOrSuperadmin =
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/login') ||
    location.pathname.startsWith('/supplier') ||
    location.pathname.startsWith('/superadmin') ||
    location.pathname.startsWith('/outlet') ||
    location.pathname.startsWith('/sales-officer') ||
    location.pathname.startsWith('/psr') ||
    location.pathname.startsWith('/delivery-team') ||
    location.pathname.startsWith('/rsm') ||
    location.pathname.startsWith('/asm') ||
    location.pathname.startsWith('/sales-management');

  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        const res = await fetch('http://localhost:8080/api/outlets');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setOutlets(
              data.map((o: any) => ({
                branchId: o.outlet_id || o.branch_id,
                branchName: o.outlet_name || o.branch_name,
              }))
            );
          }
        }
      } catch (err) {
        // ignore
      }
    };
    fetchOutlets();
  }, []);

  const handleAddToCart = () => {
    setCartCount((prev) => prev + 1);
  };

  return (
    <AuthProvider>
      <div className="min-h-screen bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col">
        {/* Persistent navbar across customer routes (hidden on Admin & Superadmin pages) */}
        {!isAdminOrSuperadmin && (
          <Navigation
            cartCount={cartCount}
            outlets={outlets}
            selectedBranch={selectedBranchId}
            onSelectBranch={setSelectedBranchId}
          />
        )}

        <main className="flex-1">
          <Routes>
            <Route
              path="/"
              element={
                <HomePage
                  branchId={selectedBranchId}
                  onAddToCart={handleAddToCart}
                />
              }
            />
            <Route
              path="/shop"
              element={
                <ProductListPage
                  branchId={selectedBranchId}
                  onAddToCart={handleAddToCart}
                />
              }
            />
            <Route
              path="/beverages"
              element={
                <ProductListPage
                  branchId={selectedBranchId}
                  onAddToCart={handleAddToCart}
                />
              }
            />
            <Route
              path="/login"
              element={<AdminLogin requiredRole="any" />}
            />
            <Route
              path="/admin-login"
              element={<AdminLogin requiredRole="any" />}
            />
            <Route
              path="/admin"
              element={<AdminDashboard />}
            />
            <Route
              path="/admin/*"
              element={<AdminDashboard />}
            />
            <Route
              path="/supplier"
              element={<AdminDashboard />}
            />
            <Route
              path="/supplier/*"
              element={<AdminDashboard />}
            />
            <Route
              path="/superadmin"
              element={<SuperadminDashboard />}
            />
            <Route
              path="/superadmin/*"
              element={<SuperadminDashboard />}
            />
            <Route
              path="/outlet"
              element={<OutletDashboard />}
            />
            <Route
              path="/outlet/login"
              element={<OutletAuth />}
            />
            <Route
              path="/outlet/*"
              element={<OutletDashboard />}
            />
            <Route
              path="/sales-officer"
              element={<SalesOfficerDashboard />}
            />
            <Route
              path="/sales-officer/*"
              element={<SalesOfficerDashboard />}
            />
            <Route
              path="/psr"
              element={<PsrDashboard />}
            />
            <Route
              path="/psr/*"
              element={<PsrDashboard />}
            />
            <Route
              path="/psr-recruitment"
              element={<PsrRecruitmentPortal />}
            />
            <Route
              path="/psr-recruitment/*"
              element={<PsrRecruitmentPortal />}
            />
            <Route
              path="/delivery-team"
              element={<DeliveryTeamPortal />}
            />
            <Route
              path="/delivery-team/*"
              element={<DeliveryTeamPortal />}
            />
            <Route
              path="/rsm"
              element={<RsmDashboard />}
            />
            <Route
              path="/rsm/*"
              element={<RsmDashboard />}
            />
            <Route
              path="/asm"
              element={<AsmDashboard />}
            />
            <Route
              path="/asm/*"
              element={<AsmDashboard />}
            />
            <Route
              path="/sales-management/asm"
              element={<AsmDashboard />}
            />
            <Route
              path="/sales-management/asm/*"
              element={<AsmDashboard />}
            />
            <Route
              path="/sales-management/rsm"
              element={<RsmDashboard />}
            />
            <Route
              path="/sales-management/rsm/*"
              element={<RsmDashboard />}
            />
          </Routes>
        </main>
      </div>
    </AuthProvider>
  );
}

export default App;
