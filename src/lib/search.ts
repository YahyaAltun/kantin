import type { Category, Product } from './types'

/**
 * Aramaları gruplamak için yazımı sadeleştirir:
 * "Türk Kahvesi", "turk kahvesi", "TÜRK  KAHVESİ" → "turk kahvesi"
 */
export function normalize(s: string): string {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/i̇/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/û/g, 'u')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Ürün adında, açıklamasında veya kategorisinde aranan tüm kelimeler geçiyorsa eşleşir. */
export function matchProducts(query: string, products: Product[], categories: Category[]): Product[] {
  const q = normalize(query)
  if (!q) return products
  const words = q.split(' ')
  const catName = new Map(categories.map((c) => [c.id, normalize(c.name)]))
  return products.filter((p) => {
    const hay = `${normalize(p.name)} ${normalize(p.description)} ${catName.get(p.categoryId ?? '') ?? ''}`
    return words.every((w) => hay.includes(w))
  })
}
