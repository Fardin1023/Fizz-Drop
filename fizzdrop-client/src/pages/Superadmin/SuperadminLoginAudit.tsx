import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Search,
  FileText,
  Download,
  Printer,
  Users,
  Clock,
  Activity,
  X,
} from 'lucide-react';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';

interface DailyLoginRow {
  id: number;
  log_date: string;
  user_key: string;
  role_type: 'Supplier' | 'SO' | 'PSR' | 'RSM' | 'ASM' | string;
  user_code: string;
  user_name: string;
  user_email: string;
  login_count: number;
  first_login_at: string;
  last_login_at: string;
}

interface RoleStats {
  unique_users: number;
  total_logins: number;
}

const ROLES = ['ALL', 'Supplier', 'SO', 'PSR', 'RSM', 'ASM'] as const;

export const SuperadminLoginAudit: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [logDate, setLogDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [totalLogins, setTotalLogins] = useState<number>(0);
  const [uniqueUsers, setUniqueUsers] = useState<number>(0);
  const [byRole, setByRole] = useState<Record<string, RoleStats>>({});
  const [logs, setLogs] = useState<DailyLoginRow[]>([]);
  const [roleFilter, setRoleFilter] = useState<(typeof ROLES)[number]>('ALL');
  const [search, setSearch] = useState<string>('');
  const [showReportModal, setShowReportModal] = useState<boolean>(false);

  const fetchTodayAudit = async () => {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:8080/api/admin/login-audit/today');
      if (res.ok) {
        const data = await res.json();
        setLogDate(data.date || new Date().toISOString().slice(0, 10));
        setTotalLogins(Number(data.total_logins || 0));
        setUniqueUsers(Number(data.unique_users || 0));
        setByRole(data.by_role || {});
        setLogs(Array.isArray(data.logs) ? data.logs : []);
      }
    } catch (err) {
      console.error('Error loading daily login audit:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTodayAudit();
  }, []);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((row) => {
      const matchesRole = roleFilter === 'ALL' || (row.role_type || '').toUpperCase() === roleFilter.toUpperCase();
      const matchesSearch =
        !q ||
        (row.user_name || '').toLowerCase().includes(q) ||
        (row.user_code || '').toLowerCase().includes(q) ||
        (row.user_email || '').toLowerCase().includes(q) ||
        (row.role_type || '').toLowerCase().includes(q);
      return matchesRole && matchesSearch;
    });
  }, [logs, roleFilter, search]);

  const getRoleBadgeClass = (role: string) => {
    switch (role) {
      case 'Supplier':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'SO':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'PSR':
        return 'bg-orange-50 text-orange-800 border-orange-200';
      case 'RSM':
        return 'bg-teal-50 text-teal-800 border-teal-200';
      case 'ASM':
        return 'bg-indigo-50 text-indigo-800 border-indigo-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const handleExportCsv = () => {
    const headers = ['Date', 'Role', 'User ID / Code', 'Name', 'Email', 'Logins Today', 'First Login', 'Last Login'];
    const rows = filteredLogs.map((r) => [
      r.log_date || logDate,
      r.role_type,
      r.user_code || '-',
      `"${(r.user_name || '').replace(/"/g, '""')}"`,
      r.user_email || '-',
      String(r.login_count ?? 0),
      r.first_login_at ? new Date(r.first_login_at).toLocaleTimeString() : '-',
      r.last_login_at ? new Date(r.last_login_at).toLocaleTimeString() : '-',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fizzdrop-daily-login-report-${logDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="px-4 py-3.5 rounded-2xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-bold text-[#101B14] bg-[#CFE0D2] px-2 py-0.5 rounded border border-[#B8CBBE]">
              <ShieldCheck className="w-3 h-3" />
              DAILY LOGIN AUDIT
            </span>
            <span className="text-[11px] font-mono font-bold text-[#3D483F] bg-[#F2E6D5] px-2 py-0.5 rounded border border-[#D9CBB8]">
              Date: {logDate}
            </span>
            <LoadingIndicator loading={loading} iconClassName="w-3.5 h-3.5 text-[#193824]" />
          </div>
          <h2 className="font-oswald text-lg sm:text-xl font-black text-[#101B14] uppercase tracking-tight mt-1">
            Daily User Login Audit &amp; Report
          </h2>
          <p className="text-xs text-[#535E56]">
            Tracks today&apos;s login counts per Supplier, SO, PSR, RSM, and ASM. Previous days are automatically pruned to save database space.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="px-3.5 py-2 rounded-xl bg-[#193824] hover:bg-[#102618] text-[#EBF5EE] font-bold text-xs shadow-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Generate Daily Report</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredLogs.length === 0}
            className="px-3 py-2 rounded-xl bg-white hover:bg-[#F2E6D5] text-[#101B14] border border-[#D9CBB8] font-bold text-xs shadow-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Role-Wise KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="p-3 rounded-2xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-2xs">
          <span className="text-[10px] font-mono font-bold uppercase text-[#535E56] block">Total Logins Today</span>
          <span className="font-oswald text-2xl font-black text-[#101B14] block mt-0.5">{totalLogins}</span>
          <span className="text-[10px] text-[#717E75]">{uniqueUsers} active users</span>
        </div>

        {(['Supplier', 'SO', 'PSR', 'RSM', 'ASM'] as const).map((role) => {
          const st = byRole[role] || { unique_users: 0, total_logins: 0 };
          return (
            <div key={role} className="p-3 rounded-2xl bg-white border border-[#D9CBB8] shadow-2xs">
              <span className="text-[10px] font-mono font-bold uppercase text-[#535E56] block">{role}</span>
              <span className="font-oswald text-2xl font-black text-[#101B14] block mt-0.5">{st.total_logins}</span>
              <span className="text-[10px] text-[#717E75]">{st.unique_users} user(s)</span>
            </div>
          );
        })}
      </div>

      {/* Filter & Search Bar */}
      <div className="p-3 rounded-2xl bg-[#FFF9F0] border border-[#D9CBB8] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {ROLES.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                roleFilter === role
                  ? 'bg-[#193824] text-[#EBF5EE] shadow-xs'
                  : 'bg-white text-[#3D483F] border border-[#D9CBB8] hover:bg-[#CFE0D2]/50'
              }`}
            >
              {role}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#535E56]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, name, email..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white border border-[#D9CBB8] text-xs text-[#101B14] focus:outline-none focus:ring-2 focus:ring-[#193824]/25"
          />
        </div>
      </div>

      {/* Today's Audit Table */}
      <div className="rounded-2xl bg-white border border-[#D9CBB8] shadow-xs overflow-x-auto">
        {filteredLogs.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#535E56]">
            <Users className="w-8 h-8 text-[#8FA996] mx-auto mb-2" />
            <p className="font-bold text-[#101B14]">No login activity recorded for {logDate} yet.</p>
            <p className="mt-0.5">As Suppliers, SOs, PSRs, RSMs, and ASMs log in today, their daily counts will appear here.</p>
          </div>
        ) : (
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead className="bg-[#F2E6D5]/70 border-b border-[#D9CBB8] text-[10px] uppercase font-mono text-[#3D483F]">
              <tr>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">User ID / Code</th>
                <th className="py-3 px-4">User Name &amp; Email</th>
                <th className="py-3 px-4 text-center">Logins Today</th>
                <th className="py-3 px-4">First Login</th>
                <th className="py-3 px-4">Last Login</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((row) => (
                <tr key={row.id || row.user_key} className="hover:bg-[#FFF9F0]/60 transition-colors">
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getRoleBadgeClass(row.role_type)}`}>
                      {row.role_type}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-[#101B14]">
                    {row.user_code || '—'}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#101B14]">{row.user_name || 'User'}</div>
                    <div className="text-[11px] text-[#535E56] font-mono">{row.user_email || '—'}</div>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#CFE0D2] text-[#101B14] font-mono font-black text-xs border border-[#B8CBBE]">
                      <Activity className="w-3 h-3" />
                      {row.login_count}x
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#535E56]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {row.first_login_at ? new Date(row.first_login_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#101B14] font-semibold">
                    {row.last_login_at ? new Date(row.last_login_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Daily Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-[#FFFDF7] rounded-3xl border border-[#D9CBB8] shadow-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-[#E5DECF] pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-[#CFE0D2] text-[#101B14] border border-[#B8CBBE]">
                  Daily Report • {logDate}
                </span>
                <h3 className="font-oswald text-xl font-black text-[#101B14] uppercase mt-1">
                  FizzDrop Daily User Login Summary Report
                </h3>
                <p className="text-xs text-[#535E56]">
                  Single-day audit report for {logDate} ({uniqueUsers} unique users, {totalLogins} total logins)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="p-1.5 rounded-xl hover:bg-[#F2E6D5] text-[#3D483F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(['Supplier', 'SO', 'PSR', 'RSM', 'ASM'] as const).map((role) => {
                const st = byRole[role] || { unique_users: 0, total_logins: 0 };
                return (
                  <div key={role} className="p-2.5 rounded-xl bg-white border border-[#D9CBB8] text-center">
                    <div className="text-[10px] font-mono font-bold uppercase text-[#535E56]">{role}</div>
                    <div className="font-oswald text-lg font-black text-[#101B14]">{st.total_logins} logins</div>
                    <div className="text-[10px] text-[#717E75]">{st.unique_users} user(s)</div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-[#D9CBB8] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F2E6D5]/70 border-b border-[#D9CBB8] text-[10px] font-mono uppercase text-[#3D483F]">
                  <tr>
                    <th className="py-2 px-3">Role</th>
                    <th className="py-2 px-3">Code</th>
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-3 text-center">Count</th>
                    <th className="py-2 px-3">Last Login</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((r) => (
                    <tr key={r.id || r.user_key}>
                      <td className="py-2 px-3 font-bold">{r.role_type}</td>
                      <td className="py-2 px-3 font-mono">{r.user_code || '—'}</td>
                      <td className="py-2 px-3">{r.user_name}</td>
                      <td className="py-2 px-3 text-center font-mono font-bold">{r.login_count}</td>
                      <td className="py-2 px-3 font-mono text-[11px]">
                        {r.last_login_at ? new Date(r.last_login_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                    </tr>
                  ))}
                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#535E56]">
                        No logins recorded for {logDate}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E5DECF]">
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F2E6D5] text-[#101B14] border border-[#D9CBB8] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 rounded-xl bg-[#193824] hover:bg-[#102618] text-[#EBF5EE] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Report</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperadminLoginAudit;
