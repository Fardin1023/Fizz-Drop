import fs from 'fs';

const fp = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages\\Superadmin\\SuperadminPsrManagement.tsx';
let content = fs.readFileSync(fp, 'utf8');
const eol = content.includes('\r\n') ? '\r\n' : '\n';
const norm = content.replace(/\r\n/g, '\n');

const t1 = `                  <th className="p-3">Allocated Supplier</th>\n                  <th className="p-3">Designated Sub-Route</th>\n                  <th className="p-3">Territory Area</th>`;
const r1 = `                  <th className="p-3">Allocated Supplier</th>\n                  <th className="p-3">Territory Area</th>`;

const t2 = `                      <td className="p-3">\n                        <span className="font-semibold text-slate-800 block max-w-xs truncate" title={psr.sub_route}>\n                          {psr.sub_route}\n                        </span>\n                      </td>\n\n`;
const r2 = ``;

if (!norm.includes(t1) || !norm.includes(t2)) {
  console.error('Mismatch:', norm.includes(t1), norm.includes(t2));
  process.exit(1);
}

const updated = norm.replace(t1, r1).replace(t2, r2).replace(/\n/g, eol);
fs.writeFileSync(fp, updated, 'utf8');
console.log('Successfully patched SuperadminPsrManagement.tsx');
