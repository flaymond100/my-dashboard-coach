import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { currentPeriod, formatPeriodLabel, shiftPeriod } from '../lib/period'
import { IncomeChart } from './IncomeChart'
import type { Client, ExtraIncome, Payment } from '../types'

export function Dashboard() {
  const [period, setPeriod] = useState(currentPeriod())
  const [clients, setClients] = useState<Client[]>([])
  const [payments, setPayments] = useState<Map<string, Payment>>(new Map())
  const [extraIncome, setExtraIncome] = useState<ExtraIncome[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingId, setPendingId] = useState<string | null>(null)

  const [extraAmount, setExtraAmount] = useState('')
  const [extraNote, setExtraNote] = useState('')
  const [addingExtra, setAddingExtra] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    const [clientsRes, paymentsRes, extraRes] = await Promise.all([
      supabase.from('clients').select('*').eq('status', 'active').order('name'),
      supabase.from('payments').select('*').eq('period', period),
      supabase.from('extra_income').select('*').eq('period', period).order('received_on'),
    ])

    if (clientsRes.error) {
      setError(clientsRes.error.message)
    } else if (paymentsRes.error) {
      setError(paymentsRes.error.message)
    } else if (extraRes.error) {
      setError(extraRes.error.message)
    } else {
      setClients(clientsRes.data ?? [])
      setPayments(new Map((paymentsRes.data ?? []).map((payment) => [payment.client_id, payment])))
      setExtraIncome(extraRes.data ?? [])
    }
    setLoading(false)
  }, [period])

  useEffect(() => {
    load()
  }, [load])

  async function markPaid(client: Client) {
    setPendingId(client.id)
    setError('')
    const { data, error } = await supabase
      .from('payments')
      .insert({ client_id: client.id, period, amount: client.monthly_price })
      .select()
      .single()

    if (error) {
      setError(error.message)
    } else {
      setPayments((prev) => new Map(prev).set(client.id, data))
    }
    setPendingId(null)
  }

  async function markUnpaid(client: Client, payment: Payment) {
    const confirmed = window.confirm(
      `Remove the recorded payment for ${client.name} in ${formatPeriodLabel(period)}?`,
    )
    if (!confirmed) return

    setPendingId(client.id)
    setError('')
    const { error } = await supabase.from('payments').delete().eq('id', payment.id)

    if (error) {
      setError(error.message)
    } else {
      setPayments((prev) => {
        const next = new Map(prev)
        next.delete(client.id)
        return next
      })
    }
    setPendingId(null)
  }

  async function handleAddExtraIncome(event: FormEvent) {
    event.preventDefault()
    const amount = Number(extraAmount)
    if (!Number.isFinite(amount) || amount <= 0) return

    setAddingExtra(true)
    setError('')
    const { data, error } = await supabase
      .from('extra_income')
      .insert({ period, amount, note: extraNote.trim() || null })
      .select()
      .single()

    if (error) {
      setError(error.message)
    } else {
      setExtraIncome((prev) => [...prev, data])
      setExtraAmount('')
      setExtraNote('')
    }
    setAddingExtra(false)
  }

  async function removeExtraIncome(entry: ExtraIncome) {
    const confirmed = window.confirm(
      `Remove this €${entry.amount.toFixed(2)} entry${entry.note ? ` ("${entry.note}")` : ''}?`,
    )
    if (!confirmed) return

    setError('')
    const { error } = await supabase.from('extra_income').delete().eq('id', entry.id)
    if (error) {
      setError(error.message)
    } else {
      setExtraIncome((prev) => prev.filter((e) => e.id !== entry.id))
    }
  }

  const paidCount = clients.filter((client) => payments.has(client.id)).length
  const clientCollected = clients.reduce((sum, client) => sum + (payments.get(client.id)?.amount ?? 0), 0)
  const extraTotal = extraIncome.reduce((sum, entry) => sum + entry.amount, 0)
  const collected = clientCollected + extraTotal
  const outstanding = clients.reduce(
    (sum, client) => sum + (payments.has(client.id) ? 0 : client.monthly_price),
    0,
  )
  const isCurrentMonth = period === currentPeriod()

  return (
    <div className="dashboard">
      <div className="month-selector">
        <button type="button" onClick={() => setPeriod((p) => shiftPeriod(p, -1))} aria-label="Previous month">
          ←
        </button>
        <span className="month-label">{formatPeriodLabel(period)}</span>
        <button type="button" onClick={() => setPeriod((p) => shiftPeriod(p, 1))} aria-label="Next month">
          →
        </button>
        {!isCurrentMonth && (
          <button type="button" className="today-link" onClick={() => setPeriod(currentPeriod())}>
            Back to current month
          </button>
        )}
      </div>

      <div className="summary-line">
        {paidCount}/{clients.length} paid · €{collected.toFixed(2)} collected · €{outstanding.toFixed(2)}{' '}
        outstanding
        {extraTotal > 0 && <span className="muted"> (incl. €{extraTotal.toFixed(2)} extra income)</span>}
      </div>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : clients.length === 0 ? (
        <p className="muted">No active clients yet. Add one from the Clients tab.</p>
      ) : (
        <table className="client-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Tier</th>
              <th>Price</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {clients.map((client) => {
              const payment = payments.get(client.id)
              const isPaid = !!payment
              return (
                <tr key={client.id} className={isPaid ? 'row-paid' : 'row-unpaid'}>
                  <td>{client.name}</td>
                  <td className="muted">{client.tier ?? '—'}</td>
                  <td>€{client.monthly_price.toFixed(2)}</td>
                  <td>
                    <span className={`badge ${isPaid ? 'badge-paid' : 'badge-unpaid'}`}>
                      {isPaid ? 'Paid' : 'Unpaid'}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      disabled={pendingId === client.id}
                      onClick={() => (payment ? markUnpaid(client, payment) : markPaid(client))}
                    >
                      {isPaid ? 'Mark unpaid' : 'Mark paid'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      <section className="extra-income">
        <h2>Extra income — {formatPeriodLabel(period)}</h2>

        {extraIncome.length > 0 && (
          <ul className="extra-income-list">
            {extraIncome.map((entry) => (
              <li key={entry.id}>
                <span className="extra-income-amount">€{entry.amount.toFixed(2)}</span>
                <span className="extra-income-note muted">{entry.note || 'Untitled'}</span>
                <button type="button" className="text-button" onClick={() => removeExtraIncome(entry)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <form className="extra-income-form" onSubmit={handleAddExtraIncome}>
          <input
            type="number"
            min="0"
            step="0.01"
            required
            placeholder="Amount (€)"
            value={extraAmount}
            onChange={(event) => setExtraAmount(event.target.value)}
          />
          <input
            type="text"
            placeholder="Comment (e.g. private swimming lesson)"
            value={extraNote}
            onChange={(event) => setExtraNote(event.target.value)}
          />
          <button type="submit" disabled={addingExtra}>
            Add income
          </button>
        </form>
      </section>

      <IncomeChart />
    </div>
  )
}
