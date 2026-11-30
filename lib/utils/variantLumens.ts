export function variantLumens(
  variant: { wattage?: number | null; lumens?: number | null },
  efficacy?: number | null,
): number | null {
  if (variant.lumens) return variant.lumens;
  if (!variant.wattage || !efficacy) return null;
  return Math.round((variant.wattage * efficacy) / 10) * 10;
}
