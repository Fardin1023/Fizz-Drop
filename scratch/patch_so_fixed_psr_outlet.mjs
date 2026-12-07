import fs from 'fs';

const fp = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/SalesOfficer/SalesOfficerDashboard.tsx';
const raw = fs.readFileSync(fp, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const norm = raw.replace(/\r\n/g, '\n');

const replacements = [
  [
    `        const preSelected = rawAll
          .filter((s: any) => s.assigned_psr_id === psr.id)
          .map((s: any) => s.outlet_id);

        if (preSelected.length === 0 && rawSub.length > 0) {
          setAllotSelectedOutletIds(rawSub.map((s: any) => s.outlet_id));
        } else {
          setAllotSelectedOutletIds(preSelected);
        }`,
    `        const preSelected = rawAll
          .filter((s: any) => Number(s.assigned_psr_id) === Number(psr.id))
          .map((s: any) => s.outlet_id);

        if (preSelected.length === 0 && rawSub.length > 0) {
          const availableSubIds = rawSub
            .filter((s: any) => !s.assigned_psr_id || Number(s.assigned_psr_id) === Number(psr.id))
            .map((s: any) => s.outlet_id);
          setAllotSelectedOutletIds(availableSubIds);
        } else {
          setAllotSelectedOutletIds(preSelected);
        }`,
  ],
  [
    `        // Automatically check shops that belong to this sub-route
        if (rawSub.length > 0) {
          const ids = rawSub.map((s: any) => s.outlet_id);
          setAllotSelectedOutletIds((prev) => Array.from(new Set([...prev.filter(Boolean), ...ids])));
        }`,
    `        // Automatically check only unassigned or self-assigned shops that belong to this sub-route
        if (rawSub.length > 0) {
          const ids = rawSub
            .filter((s: any) => !s.assigned_psr_id || Number(s.assigned_psr_id) === Number(allotPsr?.id))
            .map((s: any) => s.outlet_id);
          setAllotSelectedOutletIds((prev) => Array.from(new Set([...prev.filter(Boolean), ...ids])));
        }`,
  ],
  [
    `  const toggleOutletAllotment = (outletId: number) => {
    if (!outletId) return;
    setAllotSelectedOutletIds((prev) => {
      const cleanPrev = prev.filter((id) => typeof id === 'number' && id > 0);
      return cleanPrev.includes(outletId) ? cleanPrev.filter((id) => id !== outletId) : [...cleanPrev, outletId];
    });
  };`,
    `  const isShopLockedToOtherPsr = (shop: any) => {
    const ownerId = shop?.assigned_psr_id ?? shop?.ASSIGNED_PSR_ID;
    return ownerId != null && Number(ownerId) > 0 && Number(ownerId) !== Number(allotPsr?.id);
  };

  const toggleOutletAllotment = (outletId: number) => {
    if (!outletId) return;
    const shopObj =
      allAreaShops.find((s) => (s.outlet_id ?? s.OUTLET_ID) === outletId) ||
      subRouteShops.find((s) => (s.outlet_id ?? s.OUTLET_ID) === outletId);
    if (shopObj && isShopLockedToOtherPsr(shopObj)) {
      return;
    }
    setAllotSelectedOutletIds((prev) => {
      const cleanPrev = prev.filter((id) => typeof id === 'number' && id > 0);
      return cleanPrev.includes(outletId) ? cleanPrev.filter((id) => id !== outletId) : [...cleanPrev, outletId];
    });
  };`,
  ],
  [
    `                      onClick={() => {
                        const targetList = subRouteShops.length > 0 ? subRouteShops : allAreaShops;
                        const ids = targetList
                          .map((s: any) => s.outlet_id ?? s.OUTLET_ID)
                          .filter((id: any) => typeof id === 'number' && id > 0);
                        setAllotSelectedOutletIds(ids);
                      }}`,
    `                      onClick={() => {
                        const targetList = subRouteShops.length > 0 ? subRouteShops : allAreaShops;
                        const ids = targetList
                          .filter((s: any) => !isShopLockedToOtherPsr(s))
                          .map((s: any) => s.outlet_id ?? s.OUTLET_ID)
                          .filter((id: any) => typeof id === 'number' && id > 0);
                        setAllotSelectedOutletIds(ids);
                      }}`,
  ],
  [
    `                      {subRouteShops.map((shop) => {
                        const sId = shop.outlet_id ?? shop.OUTLET_ID;
                        const isSelected = allotSelectedOutletIds.includes(sId);
                        const displayName = getShopDisplayName(shop);
                        const addressText = shop.address || shop.ADDRESS || 'Address on file';
                        return (
                          <option key={\`sub-\${sId}\`} value={sId}>
                            {isSelected ? '✓ ' : '+ '} {displayName} — {addressText}
                          </option>
                        );
                      })}`,
    `                      {subRouteShops.map((shop) => {
                        const sId = shop.outlet_id ?? shop.OUTLET_ID;
                        const isSelected = allotSelectedOutletIds.includes(sId);
                        const locked = isShopLockedToOtherPsr(shop);
                        const ownerName = shop.assigned_psr_name || \`PSR #\${shop.assigned_psr_id}\`;
                        const displayName = getShopDisplayName(shop);
                        const addressText = shop.address || shop.ADDRESS || 'Address on file';
                        return (
                          <option key={\`sub-\${sId}\`} value={sId} disabled={locked}>
                            {locked ? \`🔒 [Fixed to \${ownerName}] \` : isSelected ? '✓ ' : '+ '}
                            {displayName} — {addressText}
                          </option>
                        );
                      })}`,
  ],
  [
    `                        {otherShops.map((shop) => {
                          const sId = shop.outlet_id ?? shop.OUTLET_ID;
                          const isSelected = allotSelectedOutletIds.includes(sId);
                          const displayName = getShopDisplayName(shop);
                          const addressText = shop.address || shop.ADDRESS || 'Address on file';
                          return (
                            <option key={\`area-\${sId}\`} value={sId}>
                              {isSelected ? '✓ ' : '+ '} {displayName} — {addressText}
                            </option>
                          );
                        })}`,
    `                        {otherShops.map((shop) => {
                          const sId = shop.outlet_id ?? shop.OUTLET_ID;
                          const isSelected = allotSelectedOutletIds.includes(sId);
                          const locked = isShopLockedToOtherPsr(shop);
                          const ownerName = shop.assigned_psr_name || \`PSR #\${shop.assigned_psr_id}\`;
                          const displayName = getShopDisplayName(shop);
                          const addressText = shop.address || shop.ADDRESS || 'Address on file';
                          return (
                            <option key={\`area-\${sId}\`} value={sId} disabled={locked}>
                              {locked ? \`🔒 [Fixed to \${ownerName}] \` : isSelected ? '✓ ' : '+ '}
                              {displayName} — {addressText}
                            </option>
                          );
                        })}`,
  ],
  [
    `                      {subRouteShops.map((shop) => {
                        const sId = shop.outlet_id ?? shop.OUTLET_ID;
                        const isSelected = allotSelectedOutletIds.includes(sId);
                        const displayName = getShopDisplayName(shop);
                        const addressText = shop.address || shop.ADDRESS || 'Address on file';
                        return (
                          <label
                            key={\`sub-chk-\${sId}\`}
                            className={\`pt-1.5 first:pt-0 flex items-start gap-2.5 p-2 rounded-lg cursor-pointer transition \${
                              isSelected ? 'bg-orange-50/90 border border-orange-200' : 'hover:bg-white'
                            }\`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleOutletAllotment(sId)}
                              className="mt-0.5 rounded text-orange-600 focus:ring-orange-500 cursor-pointer"
                            />
                            <div className="flex-1 min-w-0 text-xs">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-bold text-slate-900 truncate">
                                  {displayName}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-bold bg-orange-100 text-orange-800 shrink-0">
                                  Sub-Route Shop
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">{addressText}</p>
                            </div>
                          </label>
                        );
                      })}`,
    `                      {subRouteShops.map((shop) => {
                        const sId = shop.outlet_id ?? shop.OUTLET_ID;
                        const isSelected = allotSelectedOutletIds.includes(sId);
                        const locked = isShopLockedToOtherPsr(shop);
                        const ownerName = shop.assigned_psr_name || \`PSR #\${shop.assigned_psr_id}\`;
                        const displayName = getShopDisplayName(shop);
                        const addressText = shop.address || shop.ADDRESS || 'Address on file';
                        return (
                          <label
                            key={\`sub-chk-\${sId}\`}
                            className={\`pt-1.5 first:pt-0 flex items-start gap-2.5 p-2 rounded-lg transition \${
                              locked
                                ? 'bg-slate-100/80 opacity-65 cursor-not-allowed'
                                : isSelected
                                ? 'bg-orange-50/90 border border-orange-200 cursor-pointer'
                                : 'hover:bg-white cursor-pointer'
                            }\`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={locked}
                              onChange={() => toggleOutletAllotment(sId)}
                              className="mt-0.5 rounded text-orange-600 focus:ring-orange-500 cursor-pointer disabled:cursor-not-allowed"
                            />
                            <div className="flex-1 min-w-0 text-xs">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-bold text-slate-900 truncate">
                                  {displayName}
                                </span>
                                {locked ? (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-bold bg-slate-200 text-slate-700 shrink-0">
                                    🔒 Fixed to {ownerName}
                                  </span>
                                ) : (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-bold bg-orange-100 text-orange-800 shrink-0">
                                    Sub-Route Shop
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">{addressText}</p>
                            </div>
                          </label>
                        );
                      })}`,
  ],
  [
    `                        .map((shop) => {
                          const sId = shop.outlet_id ?? shop.OUTLET_ID;
                          const isSelected = allotSelectedOutletIds.includes(sId);
                          const displayName = getShopDisplayName(shop);
                          const addressText = shop.address || shop.ADDRESS || 'Address on file';
                          return (
                            <label
                              key={\`area-chk-\${sId}\`}
                              className={\`pt-1.5 flex items-start gap-2.5 p-2 rounded-lg cursor-pointer transition \${
                                isSelected ? 'bg-orange-50/90 border border-orange-200' : 'hover:bg-white'
                              }\`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleOutletAllotment(sId)}
                                className="mt-0.5 rounded text-orange-600 focus:ring-orange-500 cursor-pointer"
                              />
                              <div className="flex-1 min-w-0 text-xs">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-bold text-slate-900 truncate">
                                    {displayName}
                                  </span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold bg-slate-100 text-slate-600 shrink-0">
                                    Area Shop
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500 truncate mt-0.5">{addressText}</p>
                              </div>
                            </label>
                          );
                        })`,
    `                        .map((shop) => {
                          const sId = shop.outlet_id ?? shop.OUTLET_ID;
                          const isSelected = allotSelectedOutletIds.includes(sId);
                          const locked = isShopLockedToOtherPsr(shop);
                          const ownerName = shop.assigned_psr_name || \`PSR #\${shop.assigned_psr_id}\`;
                          const displayName = getShopDisplayName(shop);
                          const addressText = shop.address || shop.ADDRESS || 'Address on file';
                          return (
                            <label
                              key={\`area-chk-\${sId}\`}
                              className={\`pt-1.5 flex items-start gap-2.5 p-2 rounded-lg transition \${
                                locked
                                  ? 'bg-slate-100/80 opacity-65 cursor-not-allowed'
                                  : isSelected
                                  ? 'bg-orange-50/90 border border-orange-200 cursor-pointer'
                                  : 'hover:bg-white cursor-pointer'
                              }\`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                disabled={locked}
                                onChange={() => toggleOutletAllotment(sId)}
                                className="mt-0.5 rounded text-orange-600 focus:ring-orange-500 cursor-pointer disabled:cursor-not-allowed"
                              />
                              <div className="flex-1 min-w-0 text-xs">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-bold text-slate-900 truncate">
                                    {displayName}
                                  </span>
                                  {locked ? (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-bold bg-slate-200 text-slate-700 shrink-0">
                                      🔒 Fixed to {ownerName}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold bg-slate-100 text-slate-600 shrink-0">
                                      Area Shop
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500 truncate mt-0.5">{addressText}</p>
                              </div>
                            </label>
                          );
                        })`,
  ],
];

const missing = replacements.map(([t], i) => (norm.includes(t) ? -1 : i)).filter((i) => i !== -1);
if (missing.length > 0) {
  console.error('Missing targets:', missing);
  process.exit(1);
}

let updated = norm;
for (const [t, r] of replacements) {
  updated = updated.replace(t, r);
}
fs.writeFileSync(fp, updated.replace(/\n/g, eol), 'utf8');
console.log('Successfully patched SalesOfficerDashboard.tsx');
