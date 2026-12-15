// Contribution pricing shared by the project page (preview) and the checkout API (authoritative).
// Contributions are counted in mudas (seedlings) at one price for every project.
import { tonnesForTrees, treesForTonnes } from './trees.ts';

/** Selectable mudas per contribution. */
export const QUANTITY_TREES = { min: 1, max: 5000, step: 1 } as const;

/** R$ 30,00 per muda, well above Stripe's R$ 0,50 BRL minimum. */
export const PRICE_PER_TREE_CENTS = 3000;

/** Shares of the annual footprint offered as presets. */
export const CONTRIBUTION_PERCENTAGES = [25, 100] as const;
export type ContributionPercentage = (typeof CONTRIBUTION_PERCENTAGES)[number];

export type AmountInput =
  | { mode: 'manual'; trees: number }
  | { mode: 'percentage'; percentage: ContributionPercentage; annualFootprint: number };

export const isValidTrees = (trees: number) =>
  Number.isSafeInteger(trees) && trees >= QUANTITY_TREES.min && trees <= QUANTITY_TREES.max;

/** Resolves the mudas, their tonnes and the integer-cent total. Throws for any invalid input. */
export function calculateAmount(input: AmountInput) {
  let trees: number;
  if (input.mode === 'manual') {
    trees = input.trees;
  } else {
    if (
      !CONTRIBUTION_PERCENTAGES.includes(input.percentage) ||
      !Number.isFinite(input.annualFootprint) ||
      input.annualFootprint < 0
    ) {
      throw new Error('Invalid footprint or percentage');
    }
    trees = treesForTonnes((input.annualFootprint * input.percentage) / 100);
  }
  if (!isValidTrees(trees)) throw new Error('Quantity out of range');

  return {
    trees,
    quantityTonnes: tonnesForTrees(trees),
    totalCents: trees * PRICE_PER_TREE_CENTS,
  };
}
