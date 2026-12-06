export const WATER_CAMPER_DEFAULTS = {
  finishedWeightKg: 1.8,
  polymerPricePerKg: 120,
  scrapFraction: 0.05,
  accessoriesPerUnit: 55,
  printingPackingPerUnit: 15,
  conversionPerUnit: 35,
  freightCommissionPerUnit: 10,
  sellingPricePerUnit: 410,
  monthlyUnits: 1000,
  monthlyFixedCosts: 75000
}

const numericInputs = Object.keys(WATER_CAMPER_DEFAULTS)

export function calculateWaterCamperEconomics(inputs) {
  if (numericInputs.some((key) => !Number.isFinite(inputs[key]) || inputs[key] < 0)) {
    return { valid: false, error: 'सर्व मूल्ये शून्य किंवा त्याहून अधिक संख्यात्मक असावीत.' }
  }

  if (inputs.scrapFraction >= 1) {
    return { valid: false, error: 'स्क्रॅप टक्केवारी ०% ते १००% पेक्षा कमी असावी.' }
  }

  const materialCost = (inputs.finishedWeightKg * inputs.polymerPricePerKg) / (1 - inputs.scrapFraction)
  const variableCost = materialCost
    + inputs.accessoriesPerUnit
    + inputs.printingPackingPerUnit
    + inputs.conversionPerUnit
    + inputs.freightCommissionPerUnit
  const contribution = inputs.sellingPricePerUnit - variableCost
  const monthlyRevenue = inputs.sellingPricePerUnit * inputs.monthlyUnits
  const monthlyContribution = contribution * inputs.monthlyUnits

  return {
    valid: true,
    materialCost,
    variableCost,
    contribution,
    monthlyRevenue,
    monthlyContribution,
    operatingSurplus: monthlyContribution - inputs.monthlyFixedCosts,
    breakEvenUnits: contribution > 0 ? Math.ceil(inputs.monthlyFixedCosts / contribution) : null
  }
}
