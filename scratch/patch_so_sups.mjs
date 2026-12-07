import fs from 'fs';

const fp = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages\\SalesOfficer\\SalesOfficerDashboard.tsx';
let content = fs.readFileSync(fp, 'utf8');
const eol = content.includes('\r\n') ? '\r\n' : '\n';
const norm = content.replace(/\r\n/g, '\n');

const t1 = `      const [dashRes, allOffRes, allSuppliersRes] = await Promise.all([
        fetch(\`http://localhost:8080/api/v1/sales-officer/dashboard?\${officerParam}\${supParam}\`),
        fetch('http://localhost:8080/api/v1/sales-officers'),
        fetch('http://localhost:8080/api/v1/suppliers'),
      ]);`;

const r1 = `      const [dashRes, allOffRes] = await Promise.all([
        fetch(\`http://localhost:8080/api/v1/sales-officer/dashboard?\${officerParam}\${supParam}\`),
        fetch('http://localhost:8080/api/v1/sales-officers'),
      ]);`;

const t2 = `        if (data.suppliers && Array.isArray(data.suppliers)) {
          setSuppliers(data.suppliers);
        }`;

const r2 = `        const allocatedSups = data.allocated_suppliers || data.suppliers || [];
        setSuppliers(Array.isArray(allocatedSups) ? allocatedSups : []);`;

const t3 = `      if (allSuppliersRes.ok) {
        const supList = await allSuppliersRes.json();
        if (Array.isArray(supList) && supList.length > 0) {
          setSuppliers(supList);
        }
      }

      if (allOffRes.ok) {`;

const r3 = `      if (allOffRes.ok) {`;

if (!norm.includes(t1) || !norm.includes(t2) || !norm.includes(t3)) {
  console.error('Mismatch:', norm.includes(t1), norm.includes(t2), norm.includes(t3));
  process.exit(1);
}

const updated = norm.replace(t1, r1).replace(t2, r2).replace(t3, r3).replace(/\n/g, eol);
fs.writeFileSync(fp, updated, 'utf8');
console.log('Successfully patched SalesOfficerDashboard.tsx');
