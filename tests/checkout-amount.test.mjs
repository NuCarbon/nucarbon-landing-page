import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateAmount, isChargeable, MIN_CHARGE_CENTS } from '../src/lib/checkout/amount.ts';

test('manual quantities and percentage selections use integer cents', () => {
  assert.deepEqual(calculateAmount({ mode: 'manual', quantity: 0.29 }, 7500), {
    quantityTonnes: 0.29,
    totalCents: 2175,
  });
  assert.deepEqual(
    calculateAmount({ mode: 'percentage', percentage: 25, annualFootprint: 4.8 }, 7500),
    { quantityTonnes: 1.2, totalCents: 9000 },
  );
  assert.deepEqual(
    calculateAmount({ mode: 'percentage', percentage: 100, annualFootprint: 4.8 }, 7500),
    { quantityTonnes: 4.8, totalCents: 36000 },
  );
  assert.deepEqual(calculateAmount({ mode: 'manual', quantity: 0.01 }, 7555), {
    quantityTonnes: 0.01,
    totalCents: 76,
  });
});
test('rejects invalid quantities and prices', () => {
  for (const quantity of [0, -0.01, 0.001, 1000.01, NaN, Infinity])
    assert.throws(() => calculateAmount({ mode: 'manual', quantity }, 7500));
  assert.throws(() =>
    calculateAmount({ mode: 'percentage', percentage: 25, annualFootprint: 0 }, 7500),
  );
  assert.throws(() =>
    calculateAmount({ mode: 'percentage', percentage: 50, annualFootprint: 4.8 }, 7500),
  );
  assert.throws(() => calculateAmount({ mode: 'manual', quantity: 1 }, 0));
});

test("totals below Stripe's BRL minimum cannot be charged", () => {
  assert.equal(MIN_CHARGE_CENTS, 50);
  assert.equal(isChargeable(49), false);
  assert.equal(isChargeable(50), true);
  // At the live R$ 1,00/t, the 0,01 t minimum quantity totals R$ 0,01.
  assert.equal(
    isChargeable(calculateAmount({ mode: 'manual', quantity: 0.01 }, 100).totalCents),
    false,
  );
});
