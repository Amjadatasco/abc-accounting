// Shared print cost formulas (100% aligned with DTFCalculatorTab & UVCalculatorTab workshop specs)

export function calcDtfMetersFromLogo(widthCm: number, heightCm: number, count: number): number {
  if (widthCm <= 0 || heightCm <= 0 || count <= 0) return 0;
  const printableWidth = 58; // 58cm printable width on 60cm roll
  const logosPerRow = Math.max(1, Math.floor(printableWidth / widthCm));
  const rows = Math.ceil(count / logosPerRow);
  const meters = Number(((rows * heightCm) / 100).toFixed(2));
  return Math.max(0.5, meters);
}

export function calcDtfDirectCostUSD(
  meters: number,
  effectiveRate: number,
  cmykCov = 70,
  whiteCov = 85
): number {
  if (!meters || meters <= 0) return 0;
  const currentMeters = Math.max(0.1, meters);
  const rollWidthM = 0.60;
  const totalM2 = currentMeters * rollWidthM;

  // 1. Film & Powder
  const filmCost = currentMeters * 0.60;
  const powderCost = ((totalM2 * 50) / 1000) * 10;

  // 2. Inks
  const calcInk = (m2: number, cov: number, pricePerL: number, consML: number) =>
    ((m2 * (cov / 100) * consML) / 1000) * pricePerL * 1.15;
  const inkCMYK = 4 * calcInk(totalM2, cmykCov, 20, 7);
  const inkWhite = calcInk(totalM2, whiteCov, 20, 12);

  // 3. Printing & Curing Times
  const printH = totalM2 / 7;
  const ovenH = printH;
  const prepH = 5 / 60;
  const totalShopH = prepH + printH;

  // 4. Electricity (Homs: 1.7 New SYP / kWh)
  const rate = effectiveRate > 0 ? effectiveRate : 158;
  const elecUSD = 1.7 / rate;
  const elecPrinter = ((1.4 * printH) + (0.3 * prepH * 0.5)) * elecUSD;
  const elecOven = ((4.0 * ovenH) + (0.3 * prepH * 0.5)) * elecUSD;
  const elecTotal = elecPrinter + elecOven;

  // 5. Heads Wear & Maintenance (2x XP600)
  const headWear = (totalM2 / 1200) * 500;
  const headCost = Math.max(0.05, headWear);

  // 6. Direct Raw Materials + Shop Overhead ($300 + $200 + $50 / 60h = $9.17/hr)
  const directMaterials = filmCost + powderCost + inkCMYK + inkWhite + elecTotal + headCost;
  const hourlyRate = (300 + 200 + 50) / 60;
  const overhead = hourlyRate * totalShopH;
  const totalCostUsd = Math.max(1.5, directMaterials + overhead);

  return Math.round(totalCostUsd * 100) / 100;
}

export function calcUvDirectCostUSD(
  widthCm: number,
  heightCm: number,
  qty = 1,
  effectiveRate = 158,
  cmykCov = 70,
  whiteCov = 0,
  varnishCov = 0
): number {
  if (!widthCm || !heightCm || widthCm <= 0 || heightCm <= 0) return 0;
  const w = widthCm / 100;
  const h = heightCm / 100;
  const count = Math.max(1, qty || 1);
  const totalM2 = w * h * count;

  // 1. Inks
  const calcInk = (m2: number, cov: number, pricePerL: number, consML: number) =>
    ((m2 * (cov / 100) * consML) / 1000) * pricePerL * 1.15;
  const inkCMYK = 4 * calcInk(totalM2, cmykCov, 40, 2.5);
  const inkWhite = calcInk(totalM2, whiteCov, 50, 10);
  const inkVarnish = calcInk(totalM2, varnishCov, 45, 5);

  // 2. Printing Speed & Machine Times
  const printH = totalM2 / 3;
  const prepH = 5 / 60;
  const totalShopH = prepH + printH;

  // 3. Electricity (Homs: 1.7 New SYP / kWh)
  const rate = effectiveRate > 0 ? effectiveRate : 158;
  const elecUSD = 1.7 / rate;
  const elecTotal = ((2.45 * printH) + (0.3 * prepH)) * elecUSD;

  // 4. Heads Wear (3x XP600)
  const headWear = (totalM2 / 1000) * 750;
  const headCost = Math.max(0.05, headWear);

  // 5. Direct Raw Materials + Shop Overhead ($300 + $200 + $50 / 60h = $9.17/hr)
  const directMaterials = inkCMYK + inkWhite + inkVarnish + elecTotal + headCost;
  const hourlyRate = (300 + 200 + 50) / 60;
  const overhead = hourlyRate * totalShopH;
  const totalCostUsd = Math.max(1.5, directMaterials + overhead);

  return Math.round(totalCostUsd * 100) / 100;
}

export function getInvoiceCostInCurrency(inv: {
  totalCost?: number;
  costPrice?: number;
  printCost?: number;
  externalCost?: number;
  items?: Array<{ quantity?: number; costPrice?: number }>;
}): number {
  if (inv.totalCost !== undefined && inv.totalCost !== null) {
    return Number(inv.totalCost) || 0;
  }
  const itemCost = (inv.items || []).reduce(
    (s, it) => s + (Number(it.costPrice) || 0) * (Number(it.quantity) || 1),
    0
  );
  const baseCost = itemCost > 0 ? itemCost : Number(inv.costPrice) || 0;
  return baseCost + (Number(inv.printCost) || 0) + (Number(inv.externalCost) || 0);
}
