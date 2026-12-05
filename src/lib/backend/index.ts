import { createDemoBackend } from './demo'
import { createSupabaseBackend } from './supabase'
import type { Backend } from './types'

/**
 * VITE_SUPABASE_URL ve VITE_SUPABASE_KEY tanımlıysa gerçek (ortak) veritabanı kullanılır,
 * değilse site "deneme sürümü" olarak tarayıcıda çalışır.
 */
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY

export const backend: Backend = url && key ? createSupabaseBackend(url, key) : createDemoBackend()

export { AppError } from './types'
export type { Backend } from './types'

export function errorMessage(e: unknown): string {
  if (e instanceof Error && e.message) return e.message
  return 'Bir şeyler ters gitti. Lütfen tekrar dene.'
}
