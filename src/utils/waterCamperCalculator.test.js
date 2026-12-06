import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateWaterCamperEconomics, WATER_CAMPER_DEFAULTS } from './waterCamperCalculator.js'

test('calculates the supplied illustrative assumptions without spreadsheet errors', () => {
  const result = calculateWaterCamperEconomics(WATER_CAMPER_DEFAULTS)

  assert.equal(result.valid, true)
  assert.equal(result.materialCost, 1.8 * 120 / 0.95)
  assert.equal(result.variableCost, result.materialCost + 115)
  assert.equal(result.monthlyRevenue, 410000)
  assert.equal(result.breakEvenUnits, 1109)
  assert.ok(result.operatingSurplus < 0)
})

test('rejects scrap fractions at or above 100 percent', () => {
  const result = calculateWaterCamperEconomics({ ...WATER_CAMPER_DEFAULTS, scrapFraction: 1 })

  assert.equal(result.valid, false)
  assert.match(result.error, /स्क्रॅप/)
})

test('does not report a break-even quantity when contribution is zero or negative', () => {
  const result = calculateWaterCamperEconomics({ ...WATER_CAMPER_DEFAULTS, sellingPricePerUnit: 0 })

  assert.equal(result.valid, true)
  assert.equal(result.contribution < 0, true)
  assert.equal(result.breakEvenUnits, null)
})
