import { useCallback, useEffect, useRef, useState } from 'react'
import { backend, errorMessage } from '../lib/backend'
import type { Topic } from '../lib/types'

/**
 * Veriyi çeker ve ilgili tablo değiştiğinde (kantin sipariş durumunu güncelleyince vb.) yeniden çeker.
 */
export function useLive<T>(fetcher: () => Promise<T>, topics: Topic[], deps: unknown[] = []) {
  const [data, setData] = useState<T | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const reqId = useRef(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    const id = ++reqId.current
    try {
      const d = await fetcher()
      if (id === reqId.current) {
        setData(d)
        setError(null)
      }
    } catch (e) {
      if (id === reqId.current) setError(errorMessage(e))
    } finally {
      if (id === reqId.current) setLoading(false)
    }
  }, deps)

  const topicKey = topics.join(',')
  useEffect(() => {
    setLoading(true)
    reload()
    const unsubs = topicKey ? topicKey.split(',').map((t) => backend.subscribe(t as Topic, reload)) : []
    return () => unsubs.forEach((u) => u())
  }, [reload, topicKey])

  return { data, error, loading, reload, setData }
}
