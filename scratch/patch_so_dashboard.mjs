import fs from 'fs';

const filePath = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/SalesOfficer/SalesOfficerDashboard.tsx';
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

// 1. Import the two new ledger components
replaceExact(
`import { useAuth } from '../../context/AuthContext';`,
`import { useAuth } from '../../context/AuthContext';
import { SoProgressTrackerLedger } from './SoProgressTrackerLedger';
import { SoSupplierPurchasesLedger } from './SoSupplierPurchasesLedger';`,
'imports'
);

// 2. Update validTabs & activeTab type (remove demands, add supplier-purchases)
replaceExact(
`  const validTabs = ['overview', 'requests', 'orders-tracking', 'network', 'fleet-tracking', 'profit-ledger', 'distributions', 'outlets', 'demands', 'psr-team', 'supplier-link', 'offers'];
  const rawTab = searchParams.get('tab');
  const initialTab = rawTab === 'supplier-link' ? 'network' : ((rawTab as any) || 'overview');
  const [activeTab, setActiveTab] = useState<'overview' | 'requests' | 'orders-tracking' | 'network' | 'fleet-tracking' | 'profit-ledger' | 'distributions' | 'outlets' | 'demands' | 'psr-team' | 'supplier-link' | 'offers'>(`,
`  const validTabs = ['overview', 'requests', 'orders-tracking', 'network', 'fleet-tracking', 'profit-ledger', 'distributions', 'outlets', 'supplier-purchases', 'psr-team', 'supplier-link', 'offers'];
  const rawTab = searchParams.get('tab');
  const initialTab = rawTab === 'supplier-link' ? 'network' : ((rawTab as any) || 'overview');
  const [activeTab, setActiveTab] = useState<'overview' | 'requests' | 'orders-tracking' | 'network' | 'fleet-tracking' | 'profit-ledger' | 'distributions' | 'outlets' | 'supplier-purchases' | 'psr-team' | 'supplier-link' | 'offers'>(`,
'validTabs & activeTab'
);

// 3. Add soSupplierPurchases state and populate from data.so_supplier_purchases
replaceExact(
`  const [supplierPurchasedStocks, setSupplierPurchasedStocks] = useState<SupplierPurchasedStockItem[]>([]);`,
`  const [supplierPurchasedStocks, setSupplierPurchasedStocks] = useState<SupplierPurchasedStockItem[]>([]);
  const [soSupplierPurchases, setSoSupplierPurchases] = useState<any[]>([]);`,
'soSupplierPurchases state'
);

replaceExact(
`        setSupplierPurchasedStocks(data.supplier_purchased_stocks || []);`,
`        setSupplierPurchasedStocks(data.supplier_purchased_stocks || []);
        setSoSupplierPurchases(data.so_supplier_purchases || []);`,
'setSoSupplierPurchases'
);

// 4. Replace orders-tracking block with SoProgressTrackerLedger
const otStart = norm("        {activeTab === 'orders-tracking' && (");
const psrTeamStart = norm("        {/* TAB: DEDICATED PSR FLEET & ROUTE VACANCY MANAGEMENT */}");
const otIdx1 = content.indexOf(otStart);
const otIdx2 = content.indexOf(psrTeamStart);
if (otIdx1 === -1 || otIdx2 === -1 || otIdx2 <= otIdx1) {
  throw new Error('Could not locate orders-tracking block');
}
const otReplacement = norm(
`        {activeTab === 'orders-tracking' && (
          <SoProgressTrackerLedger
            requisitions={requisitions}
            distributions={distributions}
            suppliers={suppliers}
            defaultSupplier={supplier}
            outlets={outlets}
            products={products}
          />
        )}

`
);
content = content.slice(0, otIdx1) + otReplacement + content.slice(otIdx2);

// 5. Replace demands block with supplier-purchases block
const demStart = norm("        {activeTab === 'demands' && (");
const offersStart = norm("        {/* TAB: TERRITORY TRADE OFFERS & BONUS SCHEMES */}");
const dIdx1 = content.indexOf(demStart);
const dIdx2 = content.indexOf(offersStart);
if (dIdx1 === -1 || dIdx2 === -1 || dIdx2 <= dIdx1) {
  throw new Error('Could not locate demands block');
}
const spReplacement = norm(
`        {activeTab === 'supplier-purchases' && (
          <SoSupplierPurchasesLedger
            purchases={soSupplierPurchases}
            suppliers={suppliers}
            products={products}
          />
        )}

`
);
content = content.slice(0, dIdx1) + spReplacement + content.slice(dIdx2);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully patched SalesOfficerDashboard.tsx');
