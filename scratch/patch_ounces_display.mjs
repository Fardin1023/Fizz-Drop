import fs from 'fs';

function patchFile(fp, replacements) {
  const raw = fs.readFileSync(fp, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const norm = raw.replace(/\r\n/g, '\n');

  const missing = replacements
    .map(([t], i) => (norm.includes(t) ? -1 : i))
    .filter((i) => i !== -1);

  if (missing.length > 0) {
    console.error(`Missing targets in ${fp}:`, missing);
    process.exit(1);
  }

  let updated = norm;
  for (const [t, r] of replacements) {
    updated = updated.replace(t, r);
  }

  fs.writeFileSync(fp, updated.replace(/\n/g, eol), 'utf8');
  console.log(`Successfully patched ${fp}`);
}

patchFile('d:/Projects/Fizz-Drop/fizzdrop-client/src/pages/Admin/SupplierRequisitionHistory.tsx', [
  [
    `import React, { useState, useEffect } from 'react';`,
    `import React, { useState, useEffect } from 'react';
import { formatOunces } from '../../utils/formatOunces';`,
  ],
  [
    `SKU: {item.sku || \`FD-\${item.product_id}\`} • {item.packaging || 'Case'} ({item.size_volume || '500ml'})`,
    `SKU: {item.sku || \`FD-\${item.product_id}\`} • {item.packaging || 'Case'} ({formatOunces(item.size_volume || '500ml')})`,
  ],
]);

patchFile('d:/Projects/Fizz-Drop/fizzdrop-client/src/components/Invoice/InvoiceModal.tsx', [
  [
    `import React, { useRef, useState } from 'react';`,
    `import React, { useRef, useState } from 'react';
import { formatOunces } from '../../utils/formatOunces';`,
  ],
  [
    `{item.packaging || 'Bottle'} ({item.size_volume || '500ml'})`,
    `{item.packaging || 'Bottle'} ({formatOunces(item.size_volume || '500ml')})`,
  ],
]);
