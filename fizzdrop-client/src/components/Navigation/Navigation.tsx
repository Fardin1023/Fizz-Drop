import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ShoppingBag, Heart, MapPin, ChevronDown, Menu, X, ShieldCheck, Crown, Store, LogIn, LogOut } from 'lucide-react';
import fizzdropLogo from '../../assets/img/fizzdrop-logo.png';
import { useAuth } from '../../context/AuthContext';

export interface Outlet {
  branchId: number | string;
  branchName: string;
}

interface NavigationProps {
  cartCount?: number;
  outlets?: Outlet[];
  selectedBranch?: number | string;
  onSelectBranch?: (branchId: string) => void;
}

const Navigation: React.FC<NavigationProps> = ({
  cartCount = 0,
  outlets = [],
  selectedBranch = '',
  onSelectBranch,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isAuthenticated, user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-[#DCE8E9] shadow-xs">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 sm:h-20 items-center justify-between gap-2 sm:gap-4">
          
          {/* Brand Logo */}
          <Link to="/" className="flex items-center group transition-transform duration-200 hover:scale-105 shrink-0" title="FizzDrop Beverage Co.">
            <img
              src={fizzdropLogo}
              alt="FizzDrop Beverage Co."
              className="h-11 sm:h-16 w-auto max-w-[135px] sm:max-w-[240px] object-contain rounded-xl sm:rounded-2xl bg-white shadow-xs border border-[#DCE8E9] group-hover:border-[#FF6A00] group-hover:shadow-md transition-all p-1"
            />
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden xl:flex items-center gap-3 text-sm font-medium text-[#3D5558]">
            <Link to="/shop" className="hover:text-[#FF6A00] transition-colors font-bold">
              Shop
            </Link>
            <Link to="/beverages" className="hover:text-[#FF6A00] transition-colors font-bold">
              Beverages
            </Link>
            <Link to="/shop" className="hover:text-[#FF6A00] transition-colors flex items-center gap-1 font-bold">
              <span>Deals</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#FF6A00]/15 text-[#FF6A00] font-black uppercase border border-[#FF6A00]/30 shadow-2xs">
                Hot
              </span>
            </Link>
          </nav>

          {/* Search, Outlet Selector & User Actions */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            {/* Search Input */}
            <div className="hidden lg:flex items-center relative">
              <Search className="absolute left-3 w-4 h-4 text-[#6B8487]" />
              <input
                type="text"
                placeholder="Search flavors, drops..."
                className="pl-9 pr-4 py-1.5 text-xs rounded-xl bg-[#EDF7F7] border border-[#DCE8E9] focus:border-[#FF6A00] text-[#1A282A] outline-none w-44 transition-all shadow-xs placeholder-[#6B8487]"
              />
            </div>

            {/* Dynamic Outlet Dropdown */}
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EDF7F7] border border-[#DCE8E9] text-xs font-medium text-[#1A282A] transition-colors shadow-xs">
              <MapPin className="w-3.5 h-3.5 text-[#FF6A00] shrink-0" />
              <select
                value={selectedBranch}
                onChange={(e) => onSelectBranch && onSelectBranch(e.target.value)}
                className="bg-transparent font-bold focus:outline-none cursor-pointer max-w-[130px] truncate pr-1 text-[#1A282A]"
              >
                <option value="" className="bg-white text-[#1A282A]">
                  {outlets.length > 0 ? 'All Outlets' : 'No Outlets (Add in Superadmin)'}
                </option>
                {outlets.map((outlet) => (
                  <option
                    key={outlet.branchId}
                    value={outlet.branchId}
                    className="bg-white text-[#1A282A]"
                  >
                    {outlet.branchName}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-[#6B8487] shrink-0 pointer-events-none" />
            </div>

            {/* Wishlist */}
            <Link
              to="/shop"
              className="p-2 rounded-xl text-[#3D5558] hover:text-[#FF6A00] hover:bg-[#EDF7F7] transition-colors"
              aria-label="Wishlist"
            >
              <Heart className="w-5 h-5" />
            </Link>

            {/* Cart Icon */}
            <Link
              to="/shop"
              className="relative p-2 rounded-xl text-[#3D5558] hover:text-[#FF6A00] hover:bg-[#EDF7F7] transition-colors"
              aria-label="Cart"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#FF6A00] text-[10px] font-bold text-white shadow-sm">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* Account / Sign In or Logout */}
            {isAuthenticated && user ? (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/login"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EDF7F7] border border-[#DCE8E9] text-[11px] font-bold text-[#163A3C] hover:bg-[#DCF1F2] transition"
                  title={`Signed in as ${user.email} (${user.role_name})`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span>{user.role_name}</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="p-2 rounded-xl text-[#3D5558] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  aria-label="Sign Out"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-[11px] sm:text-xs font-bold shadow-xs transition cursor-pointer whitespace-nowrap"
                title="Sign In to FizzDrop Portals"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </Link>
            )}

            {/* Account / Admin Portal */}
            <Link
              to="/superadmin"
              className="p-2 rounded-xl text-[#3D5558] hover:text-[#FF6A00] hover:bg-[#EDF7F7] transition-colors cursor-pointer"
              aria-label="Superadmin Portal"
              title="Superadmin & Database Controls"
            >
              <Crown className="w-5 h-5 text-[#FFB62A]" />
            </Link>

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="xl:hidden p-2 rounded-xl text-[#3D5558] hover:text-[#FF6A00]"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-[#DCE8E9] bg-white px-4 py-4 space-y-3 shadow-lg">
          {/* Mobile Outlet Selector */}
          <div className="flex items-center gap-2 p-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 text-xs text-zinc-700 dark:text-zinc-300">
            <MapPin className="w-4 h-4 text-indigo-600 shrink-0" />
            <select
              value={selectedBranch}
              onChange={(e) => {
                onSelectBranch && onSelectBranch(e.target.value);
                setMobileMenuOpen(false);
              }}
              className="w-full bg-transparent font-medium focus:outline-none"
            >
              <option value="" className="bg-white dark:bg-zinc-900">
                {outlets.length > 0 ? 'All Outlets' : 'No Outlets (Add in Superadmin)'}
              </option>
              {outlets.map((outlet) => (
                <option
                  key={outlet.branchId}
                  value={outlet.branchId}
                  className="bg-white dark:bg-zinc-900"
                >
                  {outlet.branchName}
                </option>
              ))}
            </select>
          </div>

          <Link
            to="/shop"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-medium text-zinc-800 dark:text-zinc-200 py-1"
          >
            Shop All Catalog
          </Link>
        </div>
      )}
    </header>
  );
};

export default Navigation;
