import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  ShieldCheck,
  Crown,
  Lock,
  User,
  Mail,
  Phone,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Home,
  Store,
  UserPlus,
  Eye,
  EyeOff,
} from 'lucide-react';
import { AnimatedFizzdropBackdrop } from '../../components/Background/AnimatedFizzdropBackdrop';

interface AdminLoginProps {
  onSuccess?: () => void;
  requiredRole?: 'superadmin' | 'supplier' | 'sales_officer' | 'psr' | 'rsm' | 'asm' | 'delivery' | 'any';
}

const AdminLogin: React.FC<AdminLoginProps> = ({ onSuccess, requiredRole = 'any' }) => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Sign In state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Register state (public self-registration is Customer only)
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const navigateByRole = (user?: any) => {
    const roleId = user?.role_id;
    const roleName = (user?.role_name || '').toLowerCase();
    if (roleId === 4 || roleId === 1 || roleName.includes('super')) {
      navigate('/superadmin');
    } else if (roleId === 7 || roleName.includes('psr') || roleName.includes('presales')) {
      navigate('/psr');
    } else if (roleId === 6 || (roleName.includes('officer') && !roleName.includes('presales'))) {
      navigate('/sales-officer');
    } else if (roleId === 8 || roleName === 'rsm') {
      navigate('/rsm');
    } else if (roleId === 9 || roleName === 'asm') {
      navigate('/asm');
    } else if (roleId === 10 || roleName.includes('delivery')) {
      navigate('/delivery-team');
    } else if (roleId === 2 || roleName.includes('outlet')) {
      navigate('/outlet');
    } else if (roleId === 5 || roleName.includes('customer')) {
      navigate('/');
    } else {
      navigate('/supplier');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    const res = await login(identifier.trim(), password);
    setLoading(false);

    if (res.success) {
      if (onSuccess) onSuccess();
      navigateByRole(res.user);
    } else {
      setError(res.error || 'Authentication failed. Please verify your ID and password.');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!regName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setError('Please fill in your name, email, and password.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('http://localhost:8080/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim(),
          phone: regPhone.trim(),
          password: regPassword,
          role: 'CUSTOMER',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || data.error || 'Registration failed.');
      }

      const assignedId = data.incremental_id;
      setSuccessMsg(data.message || `Account registered! Your ID is ${assignedId}.`);
      setIdentifier(assignedId || regEmail.trim());
      setPassword(regPassword);
      setMode('login');
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
    } catch (err: any) {
      setError(err.message || 'Unable to register account.');
    } finally {
      setLoading(false);
    }
  };

  const getIdPlaceholder = () => 'Enter your User ID or Email';

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 pt-10 pb-20 sm:py-16 relative overflow-hidden">
      <AnimatedFizzdropBackdrop subtitle="UNIFIED ACCESS & STOREFRONT PORTAL" />

      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="mb-3 flex items-center justify-between px-1">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            <Home className="w-3.5 h-3.5 text-indigo-600" />
            <span>← Back to Storefront</span>
          </Link>
          <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider font-semibold">
            FizzDrop Account
          </span>
        </div>

        <div className="bg-white/85 dark:bg-zinc-900/90 backdrop-blur-xl border border-zinc-200/80 dark:border-zinc-800 rounded-3xl p-5 sm:p-8 shadow-2xl shadow-indigo-500/5 transition-all">
          {/* Header */}
          <div className="text-center mb-6">
            <div
              className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl text-white mb-4 shadow-lg ring-8 ${
                mode === 'register'
                  ? 'bg-gradient-to-tr from-emerald-500 to-teal-600 shadow-emerald-500/20 ring-emerald-50 dark:ring-emerald-950/40'
                  : 'bg-gradient-to-tr from-indigo-600 to-purple-600 shadow-indigo-600/20 ring-indigo-50 dark:ring-indigo-950/40'
              }`}
            >
              {mode === 'register' ? (
                <UserPlus className="w-8 h-8 text-white" />
              ) : (
                <ShieldCheck className="w-8 h-8 text-white" />
              )}
            </div>
            <h2 className="text-2xl font-bold font-oswald uppercase tracking-wide text-zinc-900 dark:text-zinc-50">
              {mode === 'register' ? (
                <>Create <span className="text-emerald-600">Account</span></>
              ) : (
                <>FizzDrop <span className="text-indigo-600">Sign In</span></>
              )}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-xs mx-auto">
              {mode === 'register'
                ? 'Register as a Customer. Staff IDs (SO, PSR, ASM, RSM) are issued by Superadmin.'
                : 'Sign in with your User ID or email and password to access your account'}
            </p>
          </div>

          {error && (
            <div className="mb-5 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-5 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="overflow-hidden">
            <div
              className="flex w-[200%] transition-transform duration-500 ease-in-out items-start"
              style={{ transform: mode === 'login' ? 'translateX(0%)' : 'translateX(-50%)' }}
            >
              {/* Slide 1: Sign In */}
              <div
                className={`w-1/2 shrink-0 px-0.5 transition-all duration-500 ${
                  mode === 'login'
                    ? 'max-h-[1200px] opacity-100'
                    : 'max-h-0 overflow-hidden opacity-0 pointer-events-none'
                }`}
              >
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                      User ID / Incremental ID
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        required={mode === 'login'}
                        autoComplete="username"
                        placeholder={getIdPlaceholder()}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/60 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required={mode === 'login'}
                        autoComplete="current-password"
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/60 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors cursor-pointer bg-transparent"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full mt-2 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Sign In</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">New user? </span>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSuccessMsg(null);
                        setMode('register');
                      }}
                      className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Register Now
                    </button>
                  </div>
                </form>
              </div>

              {/* Slide 2: Register */}
              <div
                className={`w-1/2 shrink-0 px-0.5 transition-all duration-500 ${
                  mode === 'register'
                    ? 'max-h-[1200px] opacity-100'
                    : 'max-h-0 overflow-hidden opacity-0 pointer-events-none'
                }`}
              >
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-[11px] text-emerald-800 dark:text-emerald-200 font-medium">
                    Registering as <strong className="font-bold">Customer</strong>. SO, PSR, ASM, RSM &amp; Delivery credentials are provided by Superadmin.
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Full Name / Business Name *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        type="text"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        required={mode === 'register'}
                        placeholder="e.g. Tariq Rahman or Dhaka Supply Ltd."
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/60 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Email Address *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        required={mode === 'register'}
                        placeholder="user@fizzdrop.com"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/60 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        type="text"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="+8801711-000000"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/60 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Password *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        required={mode === 'register'}
                        minLength={6}
                        placeholder="Minimum 6 characters"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/60 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((prev) => !prev)}
                        aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors cursor-pointer bg-transparent"
                      >
                        {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full mt-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        <span>Register Now</span>
                      </>
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">Already have an ID? </span>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSuccessMsg(null);
                        setMode('login');
                      }}
                      className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>

          {/* Outlet Portal Link */}
          <div className="mt-6 pt-5 border-t border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">Retail Outlet Branch?</span>
            <Link
              to="/outlet/login"
              className="inline-flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400 hover:underline"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Outlet Login →</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;
