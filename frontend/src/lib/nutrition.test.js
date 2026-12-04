import { describe, expect, it } from 'vitest'
import { mergeFood, foodSummary, FOOD_KEEP_DAYS } from './nutrition.ts'

const TODAY = '2026-12-04'

describe('mergeFood', () => {
  it('keeps the daily totals, rounded, and drops what is not plausible', () => {
    const out = mergeFood(null, { days: [
      { d: '2026-12-02', kcal: 1850.4, protein: 142.6 },
      { d: '2026-12-03', kcal: 2100 },
      { d: '2026-12-01', kcal: 90000, protein: 120 },
      { d: 'nope', kcal: 2000 },
      { d: '2026-12-05', kcal: 2000 },
    ] }, { from: '2026-11-04', today: TODAY })
    expect(out.days).toEqual({
      '2026-12-02': { kcal: 1850, protein: 143 },
      '2026-12-03': { kcal: 2100 },
      '2026-12-01': { protein: 120 },
    })
  })

  it('a read is the whole truth for the days it covered, older days stay', () => {
    const store = { days: { '2026-11-20': { kcal: 2000 }, '2026-12-02': { kcal: 1800 }, '2026-12-03': { kcal: 900 } } }
    const out = mergeFood(store, { days: [{ d: '2026-12-03', kcal: 2200, protein: 150 }] }, { from: '2026-12-01', today: TODAY })
    expect(out.days).toEqual({ '2026-11-20': { kcal: 2000 }, '2026-12-03': { kcal: 2200, protein: 150 } })
  })

  it(`forgets days older than ${FOOD_KEEP_DAYS} days`, () => {
    const out = mergeFood({ days: { '2026-01-01': { kcal: 2000 } } }, { days: [] }, { from: TODAY, today: TODAY })
    expect(out.days).toEqual({})
  })
})

describe('foodSummary', () => {
  it('averages the last 7 days before today, only over the days logged', () => {
    const store = { days: {
      '2026-11-26': { kcal: 3000, protein: 100 },   // 8 days back: out
      '2026-11-27': { kcal: 2000, protein: 150 },
      '2026-11-30': { kcal: 1800 },
      '2026-12-03': { kcal: 1900, protein: 130 },
      '2026-12-04': { kcal: 400, protein: 30 },     // today, still being eaten: out
    } }
    expect(foodSummary(store, TODAY)).toEqual({ logged: 3, kcal: 1900, protein: 140 })
  })

  it('is null with nothing logged in the week, protein null without protein', () => {
    expect(foodSummary(null, TODAY)).toBeNull()
    expect(foodSummary({ days: { '2026-12-04': { kcal: 500 } } }, TODAY)).toBeNull()
    expect(foodSummary({ days: { '2026-12-01': { kcal: 2000 } } }, TODAY)).toEqual({ logged: 1, kcal: 2000, protein: null })
  })
})
