// PWA ikonlarını public/ klasörüne üretir:  npm run icons
import { Resvg } from '@resvg/resvg-js'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')

// Fincan çizimi (64x64 koordinat sisteminde)
const cup = `
  <path d="M20 13c-2.2 3 2.2 5 0 8M28 11c-2.2 3 2.2 5 0 8M36 13c-2.2 3 2.2 5 0 8" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>
  <path d="M12 27h32v8a14 14 0 0 1-14 14h-4a14 14 0 0 1-14-14z" fill="#fff"/>
  <path d="M44 30.5h3.5a5.5 5.5 0 0 1 0 11H43" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <rect x="8" y="51" width="40" height="4" rx="2" fill="#fff"/>`

// Fincan + kulp genişliği 8..53 → ortalamak için 2px sağa kaydır
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#ea580c"/>
  <g transform="translate(2 0)">${cup}</g>
</svg>`

const fullBleed = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#ea580c"/>
  <g transform="translate(32 32) scale(${scale}) translate(-30 -33)">${cup}</g>
</svg>`

function png(svg, size, file) {
  const out = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng()
  writeFileSync(join(pub, file), out)
  console.log('yazıldı:', file)
}

writeFileSync(join(pub, 'favicon.svg'), rounded)
png(rounded, 192, 'icon-192.png')
png(rounded, 512, 'icon-512.png')
png(fullBleed(0.72), 512, 'icon-maskable-512.png')
png(fullBleed(0.8), 180, 'apple-touch-icon.png')
