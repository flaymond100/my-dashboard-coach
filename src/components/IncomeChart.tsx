import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatPeriodShort, lastNPeriods } from '../lib/period'

const MONTHS_SHOWN = 6
const CHART_HEIGHT = 130
const BAR_WIDTH = 32
const BAR_GAP = 20
const TOP_PADDING = 22
const LABEL_HEIGHT = 24
const BAR_RADIUS = 4

interface MonthTotal {
  period: string
  amount: number
}

function barPath(x: number, y: number, width: number, height: number, radius: number): string {
  if (height <= 0) return ''
  const r = Math.min(radius, height, width / 2)
  return [
    `M${x},${y + height}`,
    `L${x},${y + r}`,
    `Q${x},${y} ${x + r},${y}`,
    `L${x + width - r},${y}`,
    `Q${x + width},${y} ${x + width},${y + r}`,
    `L${x + width},${y + height}`,
    'Z',
  ].join(' ')
}

export function IncomeChart() {
  const [totals, setTotals] = useState<MonthTotal[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [hovered, setHovered] = useState<string | null>(null)

  useEffect(() => {
    const periods = lastNPeriods(MONTHS_SHOWN)

    Promise.all([
      supabase.from('payments').select('period, amount').in('period', periods),
      supabase.from('extra_income').select('period, amount').in('period', periods),
    ]).then(([paymentsRes, extraRes]) => {
      if (paymentsRes.error) {
        setError(paymentsRes.error.message)
      } else if (extraRes.error) {
        setError(extraRes.error.message)
      } else {
        const sums = new Map(periods.map((period) => [period, 0]))
        for (const row of paymentsRes.data ?? []) {
          sums.set(row.period, (sums.get(row.period) ?? 0) + row.amount)
        }
        for (const row of extraRes.data ?? []) {
          sums.set(row.period, (sums.get(row.period) ?? 0) + row.amount)
        }
        setTotals(periods.map((period) => ({ period, amount: sums.get(period) ?? 0 })))
      }
      setLoading(false)
    })
  }, [])

  const max = Math.max(...totals.map((t) => t.amount), 1)
  const plotHeight = CHART_HEIGHT - TOP_PADDING
  const width = totals.length * (BAR_WIDTH + BAR_GAP) - BAR_GAP

  return (
    <section className="income-chart">
      <h2>Income per month</h2>
      {error && <p className="error">{error}</p>}
      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <svg
          className="income-chart-svg"
          viewBox={`0 0 ${Math.max(width, 1)} ${CHART_HEIGHT + LABEL_HEIGHT}`}
          role="img"
          aria-label={`Income per month for the last ${MONTHS_SHOWN} months: ${totals
            .map((t) => `${formatPeriodShort(t.period)} €${t.amount.toFixed(2)}`)
            .join(', ')}`}
        >
          <line
            x1={0}
            y1={CHART_HEIGHT}
            x2={width}
            y2={CHART_HEIGHT}
            className="chart-baseline"
          />
          {totals.map((t, i) => {
            const barHeight = (t.amount / max) * plotHeight
            const x = i * (BAR_WIDTH + BAR_GAP)
            const y = CHART_HEIGHT - barHeight
            return (
              <g
                key={t.period}
                className={`income-bar-group${hovered === t.period ? ' is-hovered' : ''}`}
                onMouseEnter={() => setHovered(t.period)}
                onMouseLeave={() => setHovered(null)}
              >
                <title>
                  {formatPeriodShort(t.period)}: €{t.amount.toFixed(2)}
                </title>
                {t.amount > 0 && (
                  <text x={x + BAR_WIDTH / 2} y={y - 8} textAnchor="middle" className="income-bar-value">
                    €{Math.round(t.amount)}
                  </text>
                )}
                <path d={barPath(x, y, BAR_WIDTH, barHeight, BAR_RADIUS)} className="income-bar" />
                <text
                  x={x + BAR_WIDTH / 2}
                  y={CHART_HEIGHT + 18}
                  textAnchor="middle"
                  className="income-bar-label"
                >
                  {formatPeriodShort(t.period)}
                </text>
              </g>
            )
          })}
        </svg>
      )}
    </section>
  )
}
