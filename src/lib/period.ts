export function currentPeriod(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function shiftPeriod(period: string, delta: number): string {
  const [year, month] = period.split('-').map(Number)
  const shifted = new Date(year, month - 1 + delta, 1)
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}`
}

export function formatPeriodLabel(period: string): string {
  const [year, month] = period.split('-').map(Number)
  const date = new Date(year, month - 1, 1)
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

export function formatPeriodShort(period: string): string {
  const [year, month] = period.split('-').map(Number)
  const date = new Date(year, month - 1, 1)
  return date.toLocaleDateString('en-US', { month: 'short' })
}

/** The `n` periods ending at (and including) `endPeriod`, oldest first. */
export function lastNPeriods(n: number, endPeriod: string = currentPeriod()): string[] {
  const periods: string[] = []
  for (let i = n - 1; i >= 0; i--) {
    periods.push(shiftPeriod(endPeriod, -i))
  }
  return periods
}
