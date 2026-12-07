import fs from 'fs';

const fp = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages\\Superadmin\\SuperadminSalesOfficerManagement.tsx';
let content = fs.readFileSync(fp, 'utf8');
const eol = content.includes('\r\n') ? '\r\n' : '\n';
const norm = content.replace(/\r\n/g, '\n');

const t1 = `  const fetchData = async () => {
    setLoading(true);
    try {
      const [officersRes, suppliersRes] = await Promise.all([
        fetch('http://localhost:8080/api/v1/sales-officers'),
        fetch('http://localhost:8080/api/v1/suppliers'),
      ]);

      if (officersRes.ok) {
        const data = await officersRes.json();
        setOfficers(Array.isArray(data) ? data : []);
      }`;

const r1 = `  const [psrCountBySo, setPsrCountBySo] = useState<Record<number, number>>({});

  const fetchData = async () => {
    setLoading(true);
    try {
      const [officersRes, suppliersRes, psrRes] = await Promise.all([
        fetch('http://localhost:8080/api/v1/sales-officers'),
        fetch('http://localhost:8080/api/v1/suppliers'),
        fetch('http://localhost:8080/api/v1/psr/all'),
      ]);

      if (officersRes.ok) {
        const data = await officersRes.json();
        setOfficers(Array.isArray(data) ? data : []);
      }
      if (psrRes.ok) {
        const pData = await psrRes.json();
        const counts: Record<number, number> = {};
        if (Array.isArray(pData)) {
          for (const p of pData) {
            const soId = Number(p.sales_officer_id ?? p.salesOfficerId);
            if (!Number.isNaN(soId) && soId > 0) {
              counts[soId] = (counts[soId] || 0) + 1;
            }
          }
        }
        setPsrCountBySo(counts);
      }`;

const t2 = `                  <th className="px-4 py-3.5 text-center">Retail Outlets</th>`;
const r2 = `                  <th className="px-4 py-3.5 text-center">Assigned PSRs</th>`;

const t3 = `                    {/* Outlets in Jurisdiction */}
                    <td className="px-4 py-4 text-center">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono">
                        <Store className="w-3 h-3 text-emerald-600" />
                        {so.outlet_count || 0} Stores
                      </span>
                    </td>`;

const r3 = `                    {/* PSRs Assigned to SO */}
                    <td className="px-4 py-4 text-center">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 font-mono">
                        <UserCheck className="w-3 h-3 text-blue-600" />
                        {psrCountBySo[so.id] || 0} {(psrCountBySo[so.id] || 0) === 1 ? 'PSR' : 'PSRs'}
                      </span>
                    </td>`;

if (!norm.includes(t1) || !norm.includes(t2) || !norm.includes(t3)) {
  console.error('Mismatch:', norm.includes(t1), norm.includes(t2), norm.includes(t3));
  process.exit(1);
}

const updated = norm.replace(t1, r1).replace(t2, r2).replace(t3, r3).replace(/\n/g, eol);
fs.writeFileSync(fp, updated, 'utf8');
console.log('Successfully patched SuperadminSalesOfficerManagement.tsx');
