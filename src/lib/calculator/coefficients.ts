import {
  EnergyAnswer,
  FoodAnswer,
  HomeAnswer,
  ProfileAnswer,
  TransportAnswer,
  WasteAnswer,
} from './answers.ts';

// Meat diets: monthly kg per person × Brazilian kgCO₂e per kg of boneless meat as bought,
// without land-use change. Sources and limits: docs/fatores-de-emissao.md.
const MEAT_KG_CO2E = {
  beef: 55, // Cardoso et al. (Embrapa) 2016: 40.9 per kg carcass ÷ 0.75 boneless yield.
  chicken: 3.9, // Garzillo et al. (USP/NUPENS) 2019, raw chicken; no Brazilian per-kg LCA found.
  pork: 4.6, // Savian et al. 2023: 2.22 per kg live weight, converted; matches Garzillo 2019.
};
const VEGETARIAN_DIET_TONNES = 0.8; // No recorded source; the base every meat diet adds to.
const MONTHS_PER_YEAR = 12;
// MCTI, average CO₂ factor of the national grid (SIN) for inventories, 2025 (0.0461 tCO₂/MWh).
const GRID_KG_CO2E_PER_KWH = 0.0461;

/** Annual tCO₂e of a monthly electricity use in kWh, on the national grid. */
function electricityTonnes(monthlyKwh: number): number {
  return Math.round(monthlyKwh * MONTHS_PER_YEAR * GRID_KG_CO2E_PER_KWH) / 1000;
}

/** Annual tCO₂e of a diet: the vegetarian base plus its monthly meat, in kg per person. */
function meatDietTonnes(monthlyKg: Partial<Record<keyof typeof MEAT_KG_CO2E, number>>): number {
  const monthlyKgCo2e = Object.entries(monthlyKg).reduce(
    (total, [meat, kg]) => total + kg * MEAT_KG_CO2E[meat as keyof typeof MEAT_KG_CO2E],
    0,
  );
  // Rounded so the stored factor reads like the others (e.g. 3.11, not 3.1122…).
  return Math.round(VEGETARIAN_DIET_TONNES * 100 + (monthlyKgCo2e * MONTHS_PER_YEAR) / 10) / 100;
}

// Emission factors behind every estimate. Units:
// - profile: unitless multiplier applied to every category.
// - home, energy, food, waste: tCO₂e per year.
// - transport: kgCO₂e per km, multiplied by the weekly distance.
// - treeAbsorption: tCO₂e absorbed per tree per year.
export const coefficients = {
  weeksPerYear: 52,
  kilogramsPerTonne: 1000,
  treeAbsorption: 0.15,
  profile: {
    [ProfileAnswer.Person]: 1,
    [ProfileAnswer.Family]: 3,
    [ProfileAnswer.Company]: 10,
    [ProfileAnswer.Event]: 5,
  },
  home: {
    [HomeAnswer.Apartment]: 0.35,
    [HomeAnswer.SmallHouse]: 0.6,
    [HomeAnswer.LargeHouse]: 1.1,
  },
  transport: {
    [TransportAnswer.Gas]: 0.2,
    [TransportAnswer.Ethanol]: 0.08,
    [TransportAnswer.Electric]: 0.01,
    [TransportAnswer.Motorcycle]: 0.05,
    [TransportAnswer.Public]: 0.02,
    [TransportAnswer.Bike]: 0,
  },
  energy: {
    [EnergyAnswer.Low]: electricityTonnes(150), // 150 × 12 × 0.0461 / 1000 = 0.083 t.
    [EnergyAnswer.Medium]: electricityTonnes(300), // 0.166 t.
    [EnergyAnswer.High]: electricityTonnes(450), // 0.249 t.
  },
  food: {
    [FoodAnswer.Vegan]: 0.5,
    [FoodAnswer.Vegetarian]: VEGETARIAN_DIET_TONNES,
    [FoodAnswer.Flexitarian]: 1.2,
    // 0.8 + 12 × (3.1 × 55 + 3.8 × 3.9 + 1.6 × 4.6) / 1000 = 3.11 t; close to the Brazilian
    // average intake (≈ 37 kg beef, 46 kg chicken, 19 kg pork a year).
    [FoodAnswer.Moderate]: meatDietTonnes({ beef: 3.1, chicken: 3.8, pork: 1.6 }),
    // 0.8 + 12 × 10 × 55 / 1000 = 7.4 t.
    [FoodAnswer.High]: meatDietTonnes({ beef: 10 }),
  },
  waste: {
    [WasteAnswer.Recycle]: 0.15,
    [WasteAnswer.Sometimes]: 0.325,
    [WasteAnswer.Trash]: 0.5,
  },
};

export type CalculationCoefficients = typeof coefficients;
