import { useCallback } from 'react'
import { backend } from '../lib/backend'
import { useLive } from './useLive'

export function useSettings() {
  return useLive(() => backend.getSettings(), ['settings'])
}

export function useMenu() {
  const fetcher = useCallback(async () => {
    const [categories, products] = await Promise.all([backend.listCategories(), backend.listProducts()])
    return { categories, products }
  }, [])
  return useLive(fetcher, ['menu'])
}
