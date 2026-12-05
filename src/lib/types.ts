export type Role = 'customer' | 'admin'

export interface User {
  id: string
  email: string
  name: string
  role: Role
}

/** Teslim alma zamanı (ör. "1. Teneffüs"). time doluysa o saat geçince seçilemez. */
export interface Slot {
  id: string
  name: string
  time: string | null // "10:30"
  capacity: number
  active: boolean
  sort: number
}

export interface Settings {
  canteenName: string
  acceptingOrders: boolean
  closedMessage: string
  slots: Slot[]
}

export interface Category {
  id: string
  name: string
  emoji: string
  sort: number
}

export interface OptionChoice {
  id: string
  name: string
  priceDelta: number
}

export interface OptionGroup {
  id: string
  name: string
  required: boolean
  multiple: boolean
  choices: OptionChoice[]
}

export interface Product {
  id: string
  categoryId: string | null
  name: string
  description: string
  price: number
  imageUrl: string | null
  emoji: string
  /** false = tükendi (menüde görünür ama sipariş verilemez) */
  available: boolean
  /** false = menüden kaldırıldı (öğrenciler görmez) */
  active: boolean
  options: OptionGroup[]
  sort: number
}

export interface SelectedOption {
  groupId: string
  groupName: string
  choiceId: string
  choiceName: string
  priceDelta: number
}

export type OrderStatus = 'received' | 'preparing' | 'ready' | 'delivered' | 'cancelled'
export type PaymentMethod = 'card_demo' | 'pay_at_pickup'
export type PaymentStatus = 'paid' | 'unpaid'

export interface OrderItem {
  productId: string
  name: string
  qty: number
  unitPrice: number
  options: SelectedOption[]
  lineTotal: number
}

export interface Order {
  id: string
  number: number
  code: string
  userId: string
  userName: string
  items: OrderItem[]
  total: number
  slotId: string
  slotName: string
  pickupDate: string // YYYY-MM-DD
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  status: OrderStatus
  note: string
  createdAt: string
  updatedAt: string
}

export interface PlaceOrderItemInput {
  productId: string
  qty: number
  options: { groupId: string; choiceIds: string[] }[]
}

export interface PlaceOrderInput {
  items: PlaceOrderItemInput[]
  slotId: string
  paymentMethod: PaymentMethod
  note: string
}

export interface SearchLog {
  id: string
  term: string
  normalized: string
  resultCount: number
  userId: string | null
  createdAt: string
}

export interface ProductRequest {
  id: string
  term: string
  normalized: string
  userId: string | null
  createdAt: string
}

export interface DateRange {
  from: string // ISO
  to: string // ISO
}

export type Topic = 'orders' | 'menu' | 'settings'
