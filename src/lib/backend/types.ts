import type {
  Category,
  DateRange,
  Order,
  OrderStatus,
  PlaceOrderInput,
  Product,
  ProductRequest,
  Role,
  SearchLog,
  Settings,
  Topic,
  User,
} from '../types'

/**
 * Uygulamanın konuştuğu tek arayüz. İki uygulaması var:
 *  - demo: her şey tarayıcıda (localStorage) saklanır, kurulum gerektirmez
 *  - supabase: gerçek ortak veritabanı (kantin ve öğrenciler aynı veriyi görür)
 */
export interface Backend {
  mode: 'demo' | 'supabase'

  // Giriş
  getCurrentUser(): Promise<User | null>
  onAuthChange(cb: (u: User | null) => void): () => void
  signIn(email: string, password: string): Promise<User>
  signUp(name: string, email: string, password: string): Promise<User>
  signOut(): Promise<void>
  resetPassword(email: string): Promise<void>
  updatePassword?(password: string): Promise<void>
  demoSignIn?(role: Role): Promise<User>

  // Ayarlar
  getSettings(): Promise<Settings>
  saveSettings(s: Settings): Promise<void>

  // Menü
  listCategories(): Promise<Category[]>
  saveCategory(c: Omit<Category, 'id'> & { id?: string }): Promise<Category>
  deleteCategory(id: string): Promise<void>
  listProducts(): Promise<Product[]>
  saveProduct(p: Omit<Product, 'id'> & { id?: string }): Promise<Product>
  deleteProduct(id: string): Promise<void>
  uploadImage(file: Blob): Promise<string>

  // Siparişler
  getSlotUsage(date: string): Promise<Record<string, number>>
  placeOrder(input: PlaceOrderInput): Promise<Order>
  cancelMyOrder(id: string): Promise<void>
  getOrder(id: string): Promise<Order | null>
  listMyOrders(): Promise<Order[]>
  listOrders(range: DateRange): Promise<Order[]>
  setOrderStatus(id: string, status: OrderStatus): Promise<void>

  // Analiz
  logSearch(term: string, normalized: string, resultCount: number): Promise<void>
  requestProduct(term: string, normalized: string): Promise<void>
  listSearchLogs(range: DateRange): Promise<SearchLog[]>
  listProductRequests(range: DateRange): Promise<ProductRequest[]>

  // Canlı güncelleme
  subscribe(topic: Topic, cb: () => void): () => void

  // Sadece demo
  resetDemo?(withHistory: boolean): Promise<void>
}

export class AppError extends Error {}
