// Tree equivalence of a contribution: the tonnes it pays for, divided by what one tree absorbs
// in a year. Frozen into the order and the certificate when the order is created.
import { coefficients } from '../calculator/coefficients.ts';

export function treesForTonnes(tonnes: number): number {
  if (!Number.isFinite(tonnes) || tonnes <= 0) return 0;
  // Rounding first keeps 0.3 / 0.15 at 2 instead of 2.0000000000000004 → 3.
  return Math.ceil(Math.round((tonnes / coefficients.treeAbsorption) * 1e6) / 1e6);
}

/** Tonnes of CO₂e that `trees` absorb in a year, rounded to 0,01 t. */
export const tonnesForTrees = (trees: number) =>
  Math.round(trees * coefficients.treeAbsorption * 100) / 100;
