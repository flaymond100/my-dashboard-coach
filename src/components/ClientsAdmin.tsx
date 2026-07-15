import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { TIER_LABELS, TIER_PRICES } from '../types'
import type { Client, ClientStatus, ClientTier } from '../types'

interface ClientForm {
  name: string
  contact: string
  tier: ClientTier
  monthly_price: number
  status: ClientStatus
}

const emptyForm: ClientForm = {
  name: '',
  contact: '',
  tier: 'core',
  monthly_price: TIER_PRICES.core,
  status: 'active',
}

export function ClientsAdmin() {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState<ClientForm>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function load() {
    setLoading(true)
    const { data, error } = await supabase.from('clients').select('*').order('name')
    if (error) setError(error.message)
    setClients(data ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  function startEdit(client: Client) {
    setEditingId(client.id)
    setForm({
      name: client.name,
      contact: client.contact ?? '',
      tier: client.tier ?? 'core',
      monthly_price: client.monthly_price,
      status: client.status,
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(emptyForm)
  }

  function handleTierChange(tier: ClientTier) {
    setForm((f) => ({ ...f, tier, monthly_price: TIER_PRICES[tier] }))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')

    const payload = {
      name: form.name.trim(),
      contact: form.contact.trim() || null,
      tier: form.tier,
      monthly_price: form.monthly_price,
      status: form.status,
    }

    const result = editingId
      ? await supabase.from('clients').update(payload).eq('id', editingId)
      : await supabase.from('clients').insert(payload)

    if (result.error) {
      setError(result.error.message)
    } else {
      cancelEdit()
      await load()
    }
    setSaving(false)
  }

  async function setStatus(client: Client, status: ClientStatus) {
    if (status === 'archived') {
      const confirmed = window.confirm(
        `Archive ${client.name}? They'll be hidden from the dashboard but kept in the database.`,
      )
      if (!confirmed) return
    }
    const { error } = await supabase.from('clients').update({ status }).eq('id', client.id)
    if (error) setError(error.message)
    else load()
  }

  return (
    <div className="clients-admin">
      <form className="client-form" onSubmit={handleSubmit}>
        <h2>{editingId ? 'Edit client' : 'Add client'}</h2>

        <label>
          Name
          <input
            required
            value={form.name}
            onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))}
          />
        </label>

        <label>
          Contact
          <input
            value={form.contact}
            placeholder="email / phone / handle"
            onChange={(event) => setForm((f) => ({ ...f, contact: event.target.value }))}
          />
        </label>

        <label>
          Tier
          <select value={form.tier} onChange={(event) => handleTierChange(event.target.value as ClientTier)}>{
          
          Object.entries(TIER_LABELS).map(([tier, label]) => (
            <option key={tier} value={tier}>
              {label} - €{TIER_PRICES[tier as ClientTier].toFixed(2)}
            </option>
          ))
          }
            </select>
        </label>

        <label>
          Monthly price (€)
          <input
            type="number"
            min="0"
            step="0.01"
            required
            value={form.monthly_price}
            onChange={(event) => setForm((f) => ({ ...f, monthly_price: Number(event.target.value) }))}
          />
        </label>

        <label>
          Status
          <select
            value={form.status}
            onChange={(event) => setForm((f) => ({ ...f, status: event.target.value as ClientStatus }))}
          >
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="archived">Archived</option>
          </select>
        </label>

        <div className="form-actions">
          <button type="submit" disabled={saving}>
            {editingId ? 'Save changes' : 'Add client'}
          </button>
          {editingId && (
            <button type="button" onClick={cancelEdit}>
              Cancel
            </button>
          )}
        </div>

        {error && <p className="error">{error}</p>}
      </form>

      <div className="clients-list">
        <h2>All clients</h2>
        {loading ? (
          <p className="muted">Loading…</p>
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
              {clients.map((client) => (
                <tr key={client.id}>
                  <td>{client.name}</td>
                  <td className="muted">{client.tier ?? '—'}</td>
                  <td>€{client.monthly_price.toFixed(2)}</td>
                  <td>{client.status}</td>
                  <td className="row-actions">
                    <button type="button" onClick={() => startEdit(client)}>
                      Edit
                    </button>
                    {client.status !== 'active' && (
                      <button type="button" onClick={() => setStatus(client, 'active')}>
                        Activate
                      </button>
                    )}
                    {client.status !== 'paused' && (
                      <button type="button" onClick={() => setStatus(client, 'paused')}>
                        Pause
                      </button>
                    )}
                    {client.status !== 'archived' && (
                      <button type="button" onClick={() => setStatus(client, 'archived')}>
                        Archive
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
