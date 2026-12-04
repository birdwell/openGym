// The calories and protein a food app saved to Apple Health (lib/nutrition.ts), as a daily average
// over the last week, under the body-weight chart on Home and in Stats: what you eat next to where
// the weight is heading. Only on the phone, with the read switched on and something logged.
import { useEffect, useState } from 'react'
import { t } from '../lib/i18n.js'
import { fmtNum, todayISO } from '../lib/format.js'
import { MOBILE } from '../lib/mobile.js'
import { loadHealth, onHealthChange } from '../lib/health-sync.js'
import { foodSummary, FOOD_WINDOW_DAYS } from '../lib/nutrition.ts'
import Icon from './Icon.jsx'

export function foodText(sum) {
  return sum.protein != null
    ? t('{0} kcal and {1} g protein a day', fmtNum(sum.kcal), fmtNum(sum.protein))
    : t('{0} kcal a day', fmtNum(sum.kcal))
}

export default function FoodLine() {
  const [h, setH] = useState(null)
  useEffect(() => {
    if (!MOBILE) return
    let gone = false
    loadHealth().then(f => { if (!gone) setH(f) }).catch(() => {})
    const off = onHealthChange(f => { if (!gone) setH(f) })
    return () => { gone = true; off() }
  }, [])
  const sum = h?.readFood ? foodSummary(h.food, todayISO()) : null
  if (!sum) return null
  return <div className="bw-food small" data-food-line>
    <Icon name="apple" style={{ fontSize: 'var(--fs-footnote)' }} />
    <span>{foodText(sum)}</span>
    {sum.logged < FOOD_WINDOW_DAYS && <span className="dim">{t('{0} of the last 7 days logged', fmtNum(sum.logged))}</span>}
  </div>
}
