/**
 * Generates standard sub-route names for a given municipal area and merges any
 * existing custom sub-routes discovered from outlets or PSRs in that area.
 */
export const getSubRoutesForArea = (area?: string, extraRoutes: string[] = []): string[] => {
  const cleanArea = (area || '').trim();
  const base = cleanArea
    ? [
        `${cleanArea}-Circle North Route`,
        `${cleanArea}-Avenue South Route`,
        `${cleanArea}-Commercial Center Route`,
        `${cleanArea}-Retail Market Route`,
      ]
    : [
        'Circle North Route',
        'Avenue South Route',
        'Commercial Center Route',
        'Retail Market Route',
      ];

  const seen = new Set<string>();
  const result: string[] = [];

  for (const r of [...extraRoutes, ...base]) {
    const trimmed = (r || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
};
