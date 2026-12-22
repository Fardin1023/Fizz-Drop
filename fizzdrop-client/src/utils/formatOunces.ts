/**
 * Converts beverage volume strings in ml or litres (e.g., "250ml", "500ml", "1L", "1.5 Litre")
 * into fluid ounces (oz) for standardized case tracking and ordering.
 */
export const formatOunces = (sizeVolume?: string): string => {
  if (!sizeVolume) return '12 oz';
  const clean = sizeVolume.toLowerCase().trim();
  if (clean.includes('oz')) return sizeVolume.trim();

  if (clean === '250ml') return '8.45 oz';
  if (clean === '330ml') return '11.16 oz';
  if (clean === '355ml') return '12 oz';
  if (clean === '400ml') return '13.5 oz';
  if (clean === '500ml') return '16.9 oz';
  if (clean === '1l' || clean === '1000ml' || clean === '1 litre' || clean === '1 liter' || clean === '1 ltr') return '33.8 oz';
  if (clean === '1.5l' || clean === '1.5 litre' || clean === '1.5 liter' || clean === '1.5 ltr') return '50.7 oz';
  if (clean === '2l' || clean === '2 litre' || clean === '2 liter' || clean === '2 ltr') return '67.6 oz';

  const mlMatch = clean.match(/(\d+(?:\.\d+)?)\s*ml\b/);
  if (mlMatch) {
    const ml = parseFloat(mlMatch[1]);
    return `${(ml * 0.033814).toFixed(1)} oz`;
  }

  const litreMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:litres?|liters?|ltrs?|l)\b/);
  if (litreMatch) {
    const litres = parseFloat(litreMatch[1]);
    return `${(litres * 33.8).toFixed(1)} oz`;
  }

  return sizeVolume;
};

/**
 * Parses a product size string (ml, L, or oz) into numeric fluid ounces per 1 case/unit.
 * Uses 1L = 33.8 oz (1ml = 0.0338 oz).
 */
export const parseOuncesPerUnit = (sizeVolume?: string): number => {
  if (!sizeVolume) return 12;
  const clean = sizeVolume.toLowerCase().trim();

  const ozMatch = clean.match(/(\d+(?:\.\d+)?)\s*oz\b/);
  if (ozMatch) {
    return parseFloat(ozMatch[1]);
  }

  const mlMatch = clean.match(/(\d+(?:\.\d+)?)\s*ml\b/);
  if (mlMatch) {
    return parseFloat(mlMatch[1]) * 0.0338;
  }

  const litreMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:litres?|liters?|ltrs?|l)\b/);
  if (litreMatch) {
    return parseFloat(litreMatch[1]) * 33.8;
  }

  return 12;
};

/**
 * Calculates total ounces for a given number of cases/units and formats it cleanly.
 */
export const calculateTotalOunces = (quantity: number | string | undefined | null, sizeVolume?: string): number => {
  const qty = Number(quantity ?? 0);
  if (isNaN(qty) || qty <= 0) return 0;
  return qty * parseOuncesPerUnit(sizeVolume);
};

export const formatTotalOunces = (quantity: number | string | undefined | null, sizeVolume?: string): string => {
  const totalOz = calculateTotalOunces(quantity, sizeVolume);
  return `${totalOz.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} oz`;
};

/**
 * Returns bottles per case using explicit bottles_per_case if available,
 * otherwise matching backend Product.computeDefaultBottlesPerCase(sizeVolume).
 */
export const getBottlesPerCase = (sizeVolume?: string, bottlesPerCase?: number | null): number => {
  if (bottlesPerCase && bottlesPerCase > 0) return bottlesPerCase;
  if (!sizeVolume) return 24;
  const s = sizeVolume.trim().toLowerCase();
  const m = s.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (!m) return 24;
  const val = parseFloat(m[1]);
  const ml = s.includes('ml') ? val : s.includes('l') ? val * 1000 : val;
  if (ml <= 600) return 24;
  if (Math.abs(ml - 1000) < 1 || ml <= 1250) return 12;
  if (Math.abs(ml - 1500) < 1 || ml <= 1600) return 9;
  return 6;
};
