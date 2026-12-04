// Food from the phone's health store: the calories and protein a food app (MyFitnessPal, Lose It!,
// Cronometer...) saved to Apple Health, as a total per day. Read-only and on this phone only, like
// the vitals (lib/vitals.js): lib/health-sync.js reads them behind their own switch and keeps them
// in the phone's health file, never in the log, so they do not sync and never reach a server. The
// line under the body-weight trend (components/FoodLine.jsx) shows the last week's daily average.
//
// The native side hands over the store's own daily totals from local midnight of `from` on:
//
//   { days: [{ d: 'YYYY-MM-DD', kcal?, protein? }] }   kcal, protein in grams; a missing one is not logged
import { isoOf } from './format.js'
import type { ISODate } from '../types/model.ts'

export interface FoodDay { kcal?: number; protein?: number }
export interface FoodStore { days: Record<ISODate, FoodDay> }
export interface FoodRaw { days?: Array<{ d?: unknown; kcal?: unknown; protein?: unknown }> }
export interface FoodSummary {
  /** Days with calories logged, of the 7 looked at. */
  logged: number
  /** Mean calories a day over the logged days. */
  kcal: number
  /** Mean protein a day (g) over the days with protein logged, or null with none. */
  protein: number | null
}

export const FOOD_KEEP_DAYS = 120
// How many days back the average looks, today left out (it is still being eaten).
export const FOOD_WINDOW_DAYS = 7
const DAY = 86400000
const ISO = /^\d{4}-\d{2}-\d{2}$/
// Plausible bounds: outside them it is a typo in the food app (a 50,000 kcal day).
const KCAL_MAX = 15000
const PROTEIN_MAX = 800

const back = (today: ISODate, n: number): ISODate => isoOf(new Date(new Date(today + 'T12:00:00').getTime() - n * DAY))
const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/**
 * The stored days with a read merged in. A read is the whole truth for the days it covered (from
 * `from` up to today): a day it no longer has (the meals were deleted) goes. Older days stay, up
 * to FOOD_KEEP_DAYS.
 */
export function mergeFood(store: unknown, raw: FoodRaw | null | undefined, { from, today = isoOf(new Date()) }: { from?: ISODate; today?: ISODate } = {}): FoodStore {
  const was = isMap(store) && isMap(store.days) ? (store.days as Record<string, FoodDay>) : {}
  const days: Record<ISODate, FoodDay> = {}
  for (const [d, v] of Object.entries(was)) if (!(from && d >= from && d <= today)) days[d] = v
  for (const r of Array.isArray(raw?.days) ? raw.days : []) {
    const d = r?.d
    if (typeof d !== 'string' || !ISO.test(d) || (from && d < from) || d > today) continue
    const day: FoodDay = {}
    const kcal = Math.round(Number(r.kcal))
    const protein = Math.round(Number(r.protein))
    if (kcal > 0 && kcal <= KCAL_MAX) day.kcal = kcal
    if (protein > 0 && protein <= PROTEIN_MAX) day.protein = protein
    if (day.kcal || day.protein) days[d] = day
  }
  const keepFrom = back(today, FOOD_KEEP_DAYS)
  for (const d of Object.keys(days)) if (d < keepFrom) delete days[d]
  return { days }
}

/**
 * The daily average over the last FOOD_WINDOW_DAYS days before today, counting only days with
 * calories logged (a day nobody logged is not a day of fasting). Null when none was logged.
 */
export function foodSummary(store: unknown, today: ISODate = isoOf(new Date())): FoodSummary | null {
  const days = isMap(store) && isMap(store.days) ? (store.days as Record<string, FoodDay>) : {}
  const from = back(today, FOOD_WINDOW_DAYS)
  const inWindow = Object.entries(days).filter(([d]) => d >= from && d < today).map(([, v]) => v)
  const kcals = inWindow.map(v => v.kcal).filter((n): n is number => typeof n === 'number' && n > 0)
  if (!kcals.length) return null
  const proteins = inWindow.map(v => v.protein).filter((n): n is number => typeof n === 'number' && n > 0)
  const mean = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)
  return { logged: kcals.length, kcal: mean(kcals), protein: proteins.length ? mean(proteins) : null }
}
