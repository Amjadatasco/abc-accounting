// Shared print cost formulas (aligned with DTFCalculatorTab & UVCalculatorTab workshop specs)

export function calcDtfMetersFromLogo(widthCm: number, heightCm: number, count: number): number {
  if (widthCm <= 0 || heightCm <= 0 || count <= 0) return 0;
  const printableWidth = 58; // 58cm printable width on 60cm roll
  const logosPerRow = Math.max(1, Math.floor(printableWidth / widthCm));
  const rows = Math.ceil(count / logosPerRow);
  const meters = Number(((rows * heightCm) / 100).toFixed(2));
  return Math.max(0.05, meters);
}

export function calcDtfDirectCostUSD(
  meters: number,
  effectiveRate: number,
  cmykCov = 70,
  whiteCov = 85
): number {
  if (!meters || meters <= 0) return 0;
  const rollWidthM = 0.60;
  const totalM2 = meters * rollWidthM;
  const filmCost = meters * 0.60;
  const powderCost = ((totalM2 * 50) / 1000) * 10;
  const calcInk = (m2: number, cov: number, pricePerL: number, consML: number) =>
    ((m2 * (cov / 100) * consML) / 1000) * pricePerL * 1.15;
  const inkCMYK = 4 * calcInk(totalM2, cmykCov, 20, 7);
  const inkWhite = calcInk(totalM2, whiteCov, 20, 12);

  const printH = totalM2 / 7;
  const prepH = 5 / 60;
  const rate = effectiveRate > 0 ? effectiveRate : 158;
  const elecUSD = 1.7 / rate;
  const elecTotal = ((1.4 * printH) + (0.3 * prepH * 0.5) + (4.0 * printH)) * elecUSD;
  const headWear = (totalM2 / 1200) * 500;

  return Math.round((filmCost + powderCost + inkCMYK + inkWhite + elecTotal + headWear) * 100) / 100;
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

  const calcInk = (m2: number, cov: number, pricePerL: number, consML: number) =>
    ((m2 * (cov / 100) * consML) / 1000) * pricePerL * 1.15;
  const inkCMYK = 4 * calcInk(totalM2, cmykCov, 40, 2.5);
  const inkWhite = calcInk(totalM2, whiteCov, 50, 10);
  const inkVarnish = calcInk(totalM2, varnishCov, 45, 5);

  const printH = totalM2 / 3;
  const prepH = 5 / 60;
  const rate = effectiveRate > 0 ? effectiveRate : 158;
  const elecUSD = 1.7 / rate;
  const elecTotal = ((2.45 * printH) + (0.3 * prepH)) * elecUSD;
  const headWear = Math.max(0.05, (totalM2 / 1000) * 750);

  return Math.round((inkCMYK + inkWhite + inkVarnish + elecTotal + headWear) * 100) / 100;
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
