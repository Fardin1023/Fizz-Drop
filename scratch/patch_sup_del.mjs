import fs from 'fs';

const fp = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages\\Admin\\SupplierDeliveryManagement.tsx';
let content = fs.readFileSync(fp, 'utf8');
const eol = content.includes('\r\n') ? '\r\n' : '\n';
const norm = content.replace(/\r\n/g, '\n');

const t1 = `import { LoadingIndicator } from '../../components/common/LoadingIndicator';`;
const r1 = `import { LoadingIndicator } from '../../components/common/LoadingIndicator';\nimport { useAuth } from '../../context/AuthContext';`;

const t2 = `  const [searchParams, setSearchParams] = useSearchParams();`;
const r2 = `  const { isSuperadmin } = useAuth();\n  const [searchParams, setSearchParams] = useSearchParams();`;

const t3 = `      {/* 0. Dedicated Supplier Profile Switcher Bar */}
      {allSuppliers.length > 0 && (`;
const r3 = `      {/* 0. Dedicated Supplier Profile Switcher Bar (Superadmin only) */}
      {isSuperadmin && allSuppliers.length > 0 && (`;

if (!norm.includes(t1) || !norm.includes(t2) || !norm.includes(t3)) {
  console.error('Mismatch:', norm.includes(t1), norm.includes(t2), norm.includes(t3));
  process.exit(1);
}

const updated = norm.replace(t1, r1).replace(t2, r2).replace(t3, r3).replace(/\n/g, eol);
fs.writeFileSync(fp, updated, 'utf8');
console.log('Successfully patched SupplierDeliveryManagement.tsx');
