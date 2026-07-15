export type ClientTier = 'basic' | 'coreDiscount' | 'core' | 'performance' | 'pro'
export type ClientStatus = 'active' | 'paused' | 'archived'
export type PaymentMethod = 'transfer' | 'stripe' | 'cash' | 'other'

export interface Client {
  id: string
  user_id: string
  name: string
  contact: string | null
  tier: ClientTier | null
  monthly_price: number
  status: ClientStatus
  joined_at: string
}

export interface Payment {
  id: string
  user_id: string
  client_id: string
  period: string
  amount: number
  paid_on: string
  method: PaymentMethod | null
  note: string | null
}

export interface ExtraIncome {
  id: string
  user_id: string
  period: string
  amount: number
  note: string | null
  received_on: string
}

export const TIER_PRICES: Record<ClientTier, number> = {
  basic: 100,
  coreDiscount: 120,
  core: 150,
  performance: 250,
  pro: 350,
}

export const TIER_LABELS: Record<ClientTier, string> = {
  basic: 'Basic (old)',
  coreDiscount: 'Core Discount (old)',
  core: 'Core (old)',
  performance: 'Performance (old)',
  pro: 'PRO (old)',
}
