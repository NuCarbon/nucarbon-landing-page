import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateAmount, PRICE_PER_TREE_CENTS } from '../src/lib/checkout/amount.ts';

test('mudas cost R$ 30 each and carry their absorbed tonnes', () => {
  assert.equal(PRICE_PER_TREE_CENTS, 3000);
  assert.deepEqual(calculateAmount({ mode: 'manual', trees: 3 }), {
    trees: 3,
    quantityTonnes: 0.45,
    totalCents: 9000,
  });
  assert.deepEqual(calculateAmount({ mode: 'manual', trees: 5000 }).totalCents, 15_000_000);
});

test('footprint percentages convert tonnes to mudas, rounded up', () => {
  assert.deepEqual(calculateAmount({ mode: 'percentage', percentage: 25, annualFootprint: 4.8 }), {
    trees: 8,
    quantityTonnes: 1.2,
    totalCents: 24000,
  });
  assert.deepEqual(calculateAmount({ mode: 'percentage', percentage: 100, annualFootprint: 4.8 }), {
    trees: 32,
    quantityTonnes: 4.8,
    totalCents: 96000,
  });
  // 25% of 0.1 t is less than one muda absorbs: still one muda.
  assert.equal(
    calculateAmount({ mode: 'percentage', percentage: 25, annualFootprint: 0.1 }).trees,
    1,
  );
});

test('rejects invalid mudas, footprints and percentages', () => {
  for (const trees of [0, -1, 1.5, 5001, NaN, Infinity])
    assert.throws(() => calculateAmount({ mode: 'manual', trees }));
  assert.throws(() => calculateAmount({ mode: 'percentage', percentage: 25, annualFootprint: 0 }));
  assert.throws(() =>
    calculateAmount({ mode: 'percentage', percentage: 50, annualFootprint: 4.8 }),
  );
  // 100% of 1000 t needs 6667 mudas, above the 5000 limit.
  assert.throws(() =>
    calculateAmount({ mode: 'percentage', percentage: 100, annualFootprint: 1000 }),
  );
});
