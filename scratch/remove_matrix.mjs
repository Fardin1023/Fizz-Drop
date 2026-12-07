import fs from 'fs';

const fp = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages\\Admin\\StockDistributionView.tsx';
let content = fs.readFileSync(fp, 'utf8');
const eol = content.includes('\r\n') ? '\r\n' : '\n';
const norm = content.replace(/\r\n/g, '\n');

const switcherStart = `      {/* Plain View Switcher */}`;
const flowStart = `      {trackingTab === 'flow' && (`;
const swSIdx = norm.indexOf(switcherStart);
const flSIdx = norm.indexOf(flowStart);

const branchStart = `      {/* Active Branch Filter Banner */}`;
const modalStart = `      {/* Modal */}`;
const brSIdx = norm.indexOf(branchStart);
const mdSIdx = norm.indexOf(modalStart);

if (swSIdx === -1 || flSIdx === -1 || brSIdx === -1 || mdSIdx === -1 || flSIdx <= swSIdx || mdSIdx <= brSIdx) {
  console.error('Mismatch:', swSIdx, flSIdx, brSIdx, mdSIdx);
  process.exit(1);
}

// Remove the switcher and unwrap {trackingTab === 'flow' && ( ... )} + remove the old matrix section
let updated =
  norm.slice(0, swSIdx) +
  norm.slice(flSIdx).replace(`      {trackingTab === 'flow' && (\n`, '').replace(`        </div>\n      )}\n\n`, `        </div>\n\n`) ;

const brIdx2 = updated.indexOf(branchStart);
const mdIdx2 = updated.indexOf(modalStart);
if (brIdx2 === -1 || mdIdx2 === -1 || mdIdx2 <= brIdx2) {
  console.error('Second pass mismatch:', brIdx2, mdIdx2);
  process.exit(1);
}

updated = updated.slice(0, brIdx2) + updated.slice(mdIdx2);
fs.writeFileSync(fp, updated.replace(/\n/g, eol), 'utf8');
console.log('Successfully removed Franchise Stock & Supplier Allocation Matrix section');
