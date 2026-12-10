import fs from 'fs';

const fp = 'd:/Projects/Fizz-Drop/fizzdrop-client/src/pages/Delivery/DeliveryTeamPortal.tsx';
const raw = fs.readFileSync(fp, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const norm = raw.replace(/\r\n/g, '\n');

const replacements = [
  [
    `        // Find active in-progress trips (only active dispatches populate the front delivery view)
        const activeRuns = trs.filter((t: any) =>
          t.status === 'DISPATCHED' || t.status === 'BOARDED' || t.status === 'IN_TRANSIT' || t.status === 'DELIVERING'
        );`,
    `        // Find active in-progress trips (keep trips with un-reallocated cancelled/denied onboarded stock visible)
        const activeRuns = trs.filter((t: any) => {
          const isRunStatus =
            t.status === 'DISPATCHED' ||
            t.status === 'BOARDED' ||
            t.status === 'IN_TRANSIT' ||
            t.status === 'DELIVERING';
          if (isRunStatus) return true;
          const hasUnreallocatedStock =
            Array.isArray(t.items) &&
            t.items.some(
              (it: any) =>
                (it.stop_status === 'CANCELLED' || it.stop_status === 'OFFER_DENIED') &&
                !it.reallocated_to_outlet_id
            );
          return hasUnreallocatedStock;
        });`,
  ],
  [
    `  const handleOpenOfferModal = (stop: any) => {
    setOfferSourceStop(stop);
    const defaultQty = stop?.total_assigned_cases || stop?.items?.[0]?.assigned_cases || 10;
    setOfferCases(defaultQty);

    // Identify the source stop's district and area
    const sourceOutlet = availableOutlets.find((o) => o.outlet_id === stop?.outlet_id);
    const sourceDistrict = (sourceOutlet?.district_name || sourceOutlet?.city || '').trim().toLowerCase();
    const sourceArea = (sourceOutlet?.area || '').trim().toLowerCase();
    const sourceSubRoute = (stop?.sub_route || sourceOutlet?.sub_route || '').trim().toLowerCase();

    // Filter candidate outlets strictly within the same area and district (never other districts and cities)
    const candidates = availableOutlets.filter((o) => {
      if (o.outlet_id === stop?.outlet_id) return false;

      const oDistrict = (o.district_name || o.city || '').trim().toLowerCase();
      // Strictly exclude outlets of other districts and cities
      if (sourceDistrict && oDistrict && oDistrict !== sourceDistrict) {
        return false;
      }

      const oArea = (o.area || '').trim().toLowerCase();
      const oSubRoute = (o.sub_route || '').trim().toLowerCase();
      const oAddress = (o.location_address || '').trim().toLowerCase();

      if (sourceArea) {
        if (oArea && (oArea === sourceArea || oArea.includes(sourceArea) || sourceArea.includes(oArea))) return true;
        if (oSubRoute && (oSubRoute.includes(sourceArea) || sourceArea.includes(oSubRoute))) return true;
        if (oAddress && oAddress.includes(sourceArea)) return true;
        return false;
      }

      if (sourceSubRoute) {
        if (oSubRoute && (oSubRoute === sourceSubRoute || oSubRoute.includes(sourceSubRoute) || sourceSubRoute.includes(oSubRoute))) return true;
        if (oAddress && oAddress.includes(sourceSubRoute)) return true;
        return false;
      }

      return true;
    });

    if (candidates.length > 0) {
      setSelectedRecipientOutletId(candidates[0].outlet_id);
    } else {
      setSelectedRecipientOutletId('');
    }
    setOfferNotes(\`⚡ Driver \${team?.driver_name || ''} offering onboarded stock directly to your store\`);
    setIsOfferModalOpen(true);
  };`,
    `  const getNearbyCandidateOutlets = (stop: any) => {
    if (!stop) return [];
    const sourceOutlet = availableOutlets.find((o) => o.outlet_id === stop?.outlet_id);
    const sourceDistrict = (sourceOutlet?.district_name || sourceOutlet?.city || '').trim().toLowerCase();
    const sourceArea = (sourceOutlet?.area || '').trim().toLowerCase();
    const sourceSubRoute = (stop?.sub_route || sourceOutlet?.sub_route || '').trim().toLowerCase();

    const districtMatches = availableOutlets.filter((o) => {
      if (o.outlet_id === stop?.outlet_id) return false;
      const oDistrict = (o.district_name || o.city || '').trim().toLowerCase();
      if (sourceDistrict && oDistrict && oDistrict !== sourceDistrict) return false;
      return true;
    });

    const areaMatches = districtMatches.filter((o) => {
      const oArea = (o.area || '').trim().toLowerCase();
      const oSubRoute = (o.sub_route || '').trim().toLowerCase();
      const oAddress = (o.location_address || '').trim().toLowerCase();

      if (sourceArea) {
        if (oArea && (oArea === sourceArea || oArea.includes(sourceArea) || sourceArea.includes(oArea))) return true;
        if (oSubRoute && (oSubRoute.includes(sourceArea) || sourceArea.includes(oSubRoute))) return true;
        if (oAddress && oAddress.includes(sourceArea)) return true;
        return false;
      }

      if (sourceSubRoute) {
        if (oSubRoute && (oSubRoute === sourceSubRoute || oSubRoute.includes(sourceSubRoute) || sourceSubRoute.includes(oSubRoute))) return true;
        if (oAddress && oAddress.includes(sourceSubRoute)) return true;
        return false;
      }

      return true;
    });

    // Prefer same-area stores; fall back to same-district stores if none match strictly by area name
    return areaMatches.length > 0 ? areaMatches : districtMatches;
  };

  const handleOpenOfferModal = (stop: any) => {
    setOfferSourceStop(stop);
    const defaultQty = stop?.total_assigned_cases || stop?.items?.[0]?.assigned_cases || 10;
    setOfferCases(defaultQty);

    const candidates = getNearbyCandidateOutlets(stop);
    if (candidates.length > 0) {
      setSelectedRecipientOutletId(candidates[0].outlet_id);
    } else {
      setSelectedRecipientOutletId('');
    }
    setOfferNotes(\`⚡ Driver \${team?.driver_name || ''} offering onboarded stock directly to your store\`);
    setIsOfferModalOpen(true);
  };`,
  ],
  [
    `        body: JSON.stringify({
          target_outlet_id: Number(selectedRecipientOutletId),
          cases: offerCases,
          driver_notes: offerNotes,
        }),`,
    `        body: JSON.stringify({
          source_outlet_id: offerSourceStop?.outlet_id,
          target_outlet_id: Number(selectedRecipientOutletId),
          cases: offerCases,
          driver_notes: offerNotes,
        }),`,
  ],
  [
    `    (o) => o.stop_status === 'DELIVERED_BY_DRIVER' || o.stop_status === 'CONFIRMED_BY_OUTLET' || o.stop_status === 'CANCELLED'
  );

  // Scoped candidate outlets within the same area & district for stock re-offering
  const sourceOutletForOffer = availableOutlets.find((o) => o.outlet_id === offerSourceStop?.outlet_id);
  const sourceDistrictForOffer = (sourceOutletForOffer?.district_name || sourceOutletForOffer?.city || '').trim().toLowerCase();
  const sourceAreaForOffer = (sourceOutletForOffer?.area || '').trim().toLowerCase();
  const sourceSubRouteForOffer = (offerSourceStop?.sub_route || sourceOutletForOffer?.sub_route || '').trim().toLowerCase();

  const nearbyCandidateOutlets = availableOutlets.filter((o) => {
    if (o.outlet_id === offerSourceStop?.outlet_id) return false;

    const oDistrict = (o.district_name || o.city || '').trim().toLowerCase();
    // Strictly exclude other districts and cities
    if (sourceDistrictForOffer && oDistrict && oDistrict !== sourceDistrictForOffer) {
      return false;
    }

    const oArea = (o.area || '').trim().toLowerCase();
    const oSubRoute = (o.sub_route || '').trim().toLowerCase();
    const oAddress = (o.location_address || '').trim().toLowerCase();

    if (sourceAreaForOffer) {
      if (oArea && (oArea === sourceAreaForOffer || oArea.includes(sourceAreaForOffer) || sourceAreaForOffer.includes(oArea))) return true;
      if (oSubRoute && (oSubRoute.includes(sourceAreaForOffer) || sourceAreaForOffer.includes(oSubRoute))) return true;
      if (oAddress && oAddress.includes(sourceAreaForOffer)) return true;
      return false;
    }

    if (sourceSubRouteForOffer) {
      if (oSubRoute && (oSubRoute === sourceSubRouteForOffer || oSubRoute.includes(sourceSubRouteForOffer) || sourceSubRouteForOffer.includes(oSubRoute))) return true;
      if (oAddress && oAddress.includes(sourceSubRouteForOffer)) return true;
      return false;
    }

    return true;
  });`,
    `    (o) =>
      o.stop_status === 'DELIVERED_BY_DRIVER' ||
      o.stop_status === 'CONFIRMED_BY_OUTLET' ||
      o.stop_status === 'CANCELLED' ||
      o.stop_status === 'REALLOCATED'
  );

  // Scoped candidate outlets within the same area & district (with district fallback) for stock re-offering
  const sourceOutletForOffer = availableOutlets.find((o) => o.outlet_id === offerSourceStop?.outlet_id);
  const nearbyCandidateOutlets = getNearbyCandidateOutlets(offerSourceStop);`,
  ],
  [
    `                    const isCancelled = outlet.stop_status === 'CANCELLED';`,
    `                    const isReallocated =
                      outlet.stop_status === 'REALLOCATED' ||
                      (Array.isArray(outlet.items) &&
                        outlet.items.length > 0 &&
                        outlet.items.every((it: any) => Boolean(it.reallocated_to_outlet_id) || it.stop_status === 'REALLOCATED'));
                    const isCancelled = outlet.stop_status === 'CANCELLED' || isReallocated;`,
  ],
  [
    `                              <div className="flex items-center gap-2 shrink-0">
                                <span className="px-2.5 py-1.5 rounded-xl bg-rose-100 text-rose-800 font-bold text-[10px] uppercase border border-rose-300">
                                  {isOfferDenied ? 'Offer Declined' : 'Skip Stop'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleOpenOfferModal(outlet)}
                                  className="px-3.5 py-1.5 rounded-xl bg-[#EBFFD8] hover:bg-[#dbf8be] text-[#0F172A] font-black text-xs border border-[#8DBCC7] shadow-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                                >
                                  <Zap className="w-3.5 h-3.5 fill-[#0F172A]" />
                                  <span>Offer Stock to Other Outlet ⚡</span>
                                </button>
                              </div>`,
    `                              <div className="flex items-center gap-2 shrink-0">
                                {isReallocated ? (
                                  <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 font-bold text-[11px] border border-emerald-300">
                                    ✓ Offered to {outlet.items?.[0]?.reallocated_to_outlet_name || 'Nearby Outlet'}
                                  </span>
                                ) : (
                                  <>
                                    <span className="px-2.5 py-1.5 rounded-xl bg-rose-100 text-rose-800 font-bold text-[10px] uppercase border border-rose-300">
                                      {isOfferDenied ? 'Offer Declined' : 'Skip Stop'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenOfferModal(outlet)}
                                      className="px-3.5 py-1.5 rounded-xl bg-[#EBFFD8] hover:bg-[#dbf8be] text-[#0F172A] font-black text-xs border border-[#8DBCC7] shadow-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                                    >
                                      <Zap className="w-3.5 h-3.5 fill-[#0F172A]" />
                                      <span>Offer Stock to Other Outlet ⚡</span>
                                    </button>
                                  </>
                                )}
                              </div>`,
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
console.log('Successfully patched DeliveryTeamPortal.tsx');
