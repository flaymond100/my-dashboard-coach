import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { currentPeriod, formatPeriodLabel, shiftPeriod } from '../lib/period'
import type { Client, Payment } from '../types'

export function Dashboard() {
  const [period, setPeriod] = useState(currentPeriod())
  const [clients, setClients] = useState<Client[]>([])
  const [payments, setPayments] = useState<Map<string, Payment>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingId, setPendingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    const [clientsRes, paymentsRes] = await Promise.all([
      supabase.from('clients').select('*').eq('status', 'active').order('name'),
      supabase.from('payments').select('*').eq('period', period),
    ])

    if (clientsRes.error) {
      setError(clientsRes.error.message)
    } else if (paymentsRes.error) {
      setError(paymentsRes.error.message)
    } else {
      setClients(clientsRes.data ?? [])
      setPayments(new Map((paymentsRes.data ?? []).map((payment) => [payment.client_id, payment])))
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

  const paidCount = clients.filter((client) => payments.has(client.id)).length
  const collected = clients.reduce((sum, client) => sum + (payments.get(client.id)?.amount ?? 0), 0)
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
    </div>
  )
}
