import fs from 'fs';

const filePath = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/PSR/PsrDashboard.tsx';
let content = fs.readFileSync(filePath, 'utf8');
const nl = content.includes('\r\n') ? '\r\n' : '\n';
const norm = (s) => s.replace(/\r?\n/g, nl);

const replaceExact = (target, replacement, label) => {
  const t = norm(target);
  const r = norm(replacement);
  if (!content.includes(t)) {
    throw new Error(`Target not found for: ${label}`);
  }
  content = content.replace(t, r);
};

// 1. Import PsrSidebarNav
replaceExact(
`import psrLogo from '../../assets/img/psr-logo.jpg';`,
`import psrLogo from '../../assets/img/psr-logo.jpg';
import { PsrSidebarNav } from './PsrSidebarNav';`,
'import PsrSidebarNav'
);

// 2. Wrap main workspace with PsrSidebarNav
replaceExact(
`      {/* Main Workspace */}
      <main className="max-w-7xl mx-auto w-full p-4 sm:p-6 flex-1 flex flex-col gap-5">`,
`      {/* Main Workspace with Left Side Navbar */}
      <div className="max-w-[1440px] mx-auto w-full flex-1 flex flex-col md:flex-row">
        <PsrSidebarNav
          activeTab={activeTab}
          onTabChange={(t) => handleTabChange(t)}
          psrName={data?.psr?.name || user?.pre_sales_officer?.name || 'Pre-Sales Officer'}
          psrCode={data?.psr?.psr_code || user?.pre_sales_officer?.psr_code || 'PSR'}
          subRoute={data?.sub_route || 'Assigned Sub-Route'}
          outletsCount={data?.outlets?.length || 0}
          ordersCount={groupedOrders.length}
          refundsCount={data?.refunds?.length || 0}
          visitsCount={data?.visits?.length || 0}
          offersCount={tradeOffers.length}
          onLogout={handleLogout}
        />

      <main className="flex-1 min-w-0 p-4 sm:p-6 flex flex-col gap-5">`,
'wrap main with PsrSidebarNav'
);

// 3. Remove horizontal tab pill strip and keep only contextual search / batch button bar
replaceExact(
`        {/* Tab Navigation & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#c4dde9] pb-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              onClick={() => handleTabChange('outlets')}
              className={\`shrink-0 whitespace-nowrap flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer \${
                activeTab === 'outlets'
                  ? 'bg-[#0F172A] text-white shadow-xs border border-[#0F172A]'
                  : 'bg-[#f7fbff] text-[#334155] hover:bg-[#d6ecff] hover:text-[#0F172A] border border-[#c4dde9]'
              }\`}
            >
              <Store className="h-4 w-4" />
              Sub-Route Outlets ({data?.outlets?.length || 0})
            </button>
            <button
              onClick={() => handleTabChange('orders')}
              className={\`shrink-0 whitespace-nowrap flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer \${
                activeTab === 'orders'
                  ? 'bg-[#0F172A] text-white shadow-xs border border-[#0F172A]'
                  : 'bg-[#f7fbff] text-[#334155] hover:bg-[#d6ecff] hover:text-[#0F172A] border border-[#c4dde9]'
              }\`}
            >
              <ClipboardList className="h-4 w-4" />
              Field Orders ({groupedOrders.length})
            </button>
            <button
              onClick={() => handleTabChange('refunds')}
              className={\`shrink-0 whitespace-nowrap flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer \${
                activeTab === 'refunds'
                  ? 'bg-[#0F172A] text-white shadow-xs border border-[#0F172A]'
                  : 'bg-[#f7fbff] text-[#334155] hover:bg-[#d6ecff] hover:text-[#0F172A] border border-[#c4dde9]'
              }\`}
            >
              <RotateCcw className="h-4 w-4" />
              Refund Requests ({data?.refunds?.length || 0})
            </button>
            <button
              onClick={() => handleTabChange('visits')}
              className={\`shrink-0 whitespace-nowrap flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer \${
                activeTab === 'visits'
                  ? 'bg-[#0F172A] text-white shadow-xs border border-[#0F172A]'
                  : 'bg-[#f7fbff] text-[#334155] hover:bg-[#d6ecff] hover:text-[#0F172A] border border-[#c4dde9]'
              }\`}
            >
              <Clock className="h-4 w-4" />
              Route Visit Logs ({data?.visits?.length || 0})
            </button>
            <button
              onClick={() => handleTabChange('offers')}
              className={\`shrink-0 whitespace-nowrap flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer \${
                activeTab === 'offers'
                  ? 'bg-[#0F172A] text-white shadow-xs border border-[#0F172A]'
                  : 'bg-[#f7fbff] text-[#334155] hover:bg-[#d6ecff] hover:text-[#0F172A] border border-[#c4dde9]'
              }\`}
            >
              <Gift className="h-4 w-4 text-amber-500" />
              Trade Offers ({tradeOffers.length})
            </button>
          </div>

          {activeTab === 'outlets' && (
            <div className="relative w-full sm:w-64">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#475569]" />
              <input
                type="text"
                placeholder="Search shops & outlets..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#c4dde9] bg-[#f7fbff] text-xs sm:text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#b7c4cd]"
              />
            </div>
          )}

          {activeTab === 'orders' && (
            <button
              onClick={handleBatchSubmit}
              disabled={actionLoading}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0F172A] hover:bg-[#1E293B] text-white shadow-xs border border-[#b7c4cd] transition self-end cursor-pointer disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Submit All Drafts to SO</span>
            </button>
          )}
        </div>`,
`        {/* Contextual Search & Batch Action Bar */}
        {(activeTab === 'outlets' || activeTab === 'orders') && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#c4dde9] pb-3">
            <span className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
              {activeTab === 'outlets'
                ? \`Sub-Route Outlets (\${data?.outlets?.length || 0})\`
                : \`Field Orders (\${groupedOrders.length})\`}
            </span>

            {activeTab === 'outlets' && (
              <div className="relative w-full sm:w-64">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#475569]" />
                <input
                  type="text"
                  placeholder="Search shops & outlets..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#c4dde9] bg-[#f7fbff] text-xs sm:text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#b7c4cd]"
                />
              </div>
            )}

            {activeTab === 'orders' && (
              <button
                onClick={handleBatchSubmit}
                disabled={actionLoading}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0F172A] hover:bg-[#1E293B] text-white shadow-xs border border-[#b7c4cd] transition self-end cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Submit All Drafts to SO</span>
              </button>
            )}
          </div>
        )}`,
'remove horizontal tab pills'
);

// 4. Close the flex wrapper after </main>
replaceExact(
`      </main>

      {/* MODAL: TAKE OUTLET ORDER */}`,
`      </main>
      </div>

      {/* MODAL: TAKE OUTLET ORDER */}`,
'close flex wrapper'
);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully integrated PsrSidebarNav into PsrDashboard.tsx');
