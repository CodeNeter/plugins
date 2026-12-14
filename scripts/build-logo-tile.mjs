// Builds a 64×64 rounded logo tile from a single-colour SVG mark. Only path data is read
// from the source; the output is written from scratch.
// Usage: node scripts/build-logo-tile.mjs <mark.svg> <RRGGBB> <out.svg> [--glyph RRGGBB] [--inset 16]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const [source, background, out, ...rest] = process.argv.slice(2)
if (!source || !/^[0-9A-Fa-f]{6}$/.test(background ?? '') || !out) {
  console.error('Usage: node scripts/build-logo-tile.mjs <mark.svg> <RRGGBB> <out.svg> [--glyph RRGGBB] [--inset 16]')
  process.exit(1)
}
const option = name => { const at = rest.indexOf(name); return at >= 0 ? rest[at + 1] : undefined }
const text = readFileSync(source, 'utf8')
const viewBox = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(text)
const paths = [...text.matchAll(/\sd="([^"]+)"/g)].map(match => match[1])
if (!viewBox || viewBox[1] !== viewBox[2] || !paths.length || paths.some(d => !/^[MmZzLlHhVvCcSsQqTtAa0-9eE.,\s+-]+$/.test(d))) {
  throw new Error('Expected a square SVG made of plain paths.')
}
if (/fill-rule|clip-rule|transform=|<use|<style|<image|<script|<mask|<linearGradient/.test(text)) {
  throw new Error('This mark uses features the tile would drop. Leave the icon out and say so in the pull request.')
}
const luminance = hex => {
  const channel = value => { const c = parseInt(value, 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * channel(hex.slice(0, 2)) + 0.7152 * channel(hex.slice(2, 4)) + 0.0722 * channel(hex.slice(4, 6))
}
const inset = Number(option('--inset') ?? 16)
const glyph = (option('--glyph') ?? (luminance(background) > 0.45 ? '1C1C1C' : 'FFFFFF')).toUpperCase()
const scale = +((64 - inset * 2) / Number(viewBox[1])).toFixed(5)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#${background.toUpperCase()}"/><g fill="#${glyph}" transform="translate(${inset} ${inset}) scale(${scale})">${paths.map(d => `<path d="${d}"/>`).join('')}</g></svg>\n`
mkdirSync(path.dirname(out), { recursive: true })
writeFileSync(out, svg)
console.log(`${out}: ${svg.length} bytes`)
