// Generates web-optimized assets into public/:
//   public/img/*.webp  graded-ready project screenshots + avatar (from assets-src/)
//   public/og.png      1200x630 Open Graph image (route map + name, site palette)
// Usage: npm run assets:images
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'assets-src');
const pub = join(root, 'public');
mkdirSync(join(pub, 'img'), { recursive: true });

const images = [
  ['crypto.jpeg', 'crypto.webp', 1200],
  ['socialnetworking.png', 'socialnetworking.webp', 1200],
  ['chamber.jpg', 'chamber.webp', 1200],
  ['cartrader.png', 'cartrader.webp', 1200],
  ['self.jpg', 'self.webp', 224],
];

for (const [src, out, width] of images) {
  const info = await sharp(join(srcDir, src))
    .rotate()
    .resize({ width, height: out === 'self.webp' ? width : undefined, fit: 'cover', withoutEnlargement: true })
    .webp({ quality: 78 })
    .toFile(join(pub, 'img', out));
  console.log(`img/${out}: ${info.width}x${info.height}, ${(info.size / 1024).toFixed(0)} KB`);
}

// ---- OG image: the three Archipelago islands as line art (same sketch as the Tier C fallback) ----
const glyph = (accent, sym) => {
  const top = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.25;
    top.push([Math.cos(a) * 90, Math.sin(a) * 34]);
  }
  const pts = (arr, dy = 0) => arr.map(([x, y]) => `${x.toFixed(1)},${(y + dy).toFixed(1)}`).join(' ');
  const front = top.filter(([, y]) => y > -6);
  const jag = [-10, 6, -4, 8];
  const sides = front
    .map(([x, y], i) => `<path d="M${x} ${y} v14"/><path stroke-opacity="0.6" d="M${x} ${y + 14} L${(x * 0.45 + jag[i % 4]).toFixed(1)} ${y * 0.4 + 70} L0 128"/>`)
    .join('');
  return `<g stroke="${accent}"><polygon points="${pts(top)}"/><polyline points="${pts(front, 14)}"/>${sides}${sym}</g>`;
};
const city = [[-46, 4, 14], [-28, -6, 26], [-12, 6, 40], [6, -4, 58], [22, 6, 34], [38, -2, 22], [54, 4, 12]]
  .map(([x, y, h]) => `<path d="M${x - 6} ${y} v${-h} h12 v${h} M${x - 6} ${y - h} l5 -4 h12 l-5 4 M${x + 6} ${y} v${-h} l5 -4 v${h}"/>`)
  .join('') + '<path d="M32 -2 v-78"/><circle cx="32" cy="-86" r="5"/>';
let cubes = '';
for (let i = -3; i <= 3; i++)
  for (let j = -3; j <= 3; j++) {
    if (Math.hypot(i, j) > 3.2) continue;
    const x = (i - j) * 11;
    const y = (i + j) * 4.5 - 10;
    cubes += `<path d="M${x} ${y - 4} l6 2.5 l-6 2.5 l-6 -2.5 z"/>`;
  }
cubes += '<ellipse cx="0" cy="-14" rx="78" ry="18" stroke-dasharray="2 4"/><circle cx="96" cy="-60" r="8"/>';
const contours = [70, 54, 38, 22, 8]
  .map((r, i) => `<path d="M${-r} ${-i * 5} C ${-r * 0.6} ${-i * 5 - r * 0.45}, ${r * 0.6} ${-i * 5 - r * 0.32}, ${r} ${-i * 5} C ${r * 0.6} ${-i * 5 + r * 0.42}, ${-r * 0.6} ${-i * 5 + r * 0.36}, ${-r} ${-i * 5}"/>`)
  .join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#07080B"/>
  <g transform="translate(560 40) scale(1.0)" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M320 150 Q 240 40 150 60 M150 60 Q 330 -20 500 40" stroke="#A1A1A6" stroke-opacity="0.35" stroke-dasharray="6 7"/>
    <g transform="translate(150 140) scale(0.9)">${glyph('#FFB454', cubes)}</g>
    <g transform="translate(470 110) scale(0.9)">${glyph('#A5B4FC', contours)}</g>
    <g transform="translate(320 300) scale(1.25)">${glyph('#7DD3FC', city)}</g>
  </g>
  <text x="72" y="250" font-family="Inter Tight, Inter, Segoe UI, Arial, sans-serif" font-size="30" font-weight="600" fill="#A1A1A6">Shiwei Ge</text>
  <text x="72" y="318" font-family="Inter Tight, Inter, Segoe UI, Arial, sans-serif" font-size="44" font-weight="600" fill="#F5F5F7" letter-spacing="-1">Software Engineer @</text>
  <text x="72" y="372" font-family="Inter Tight, Inter, Segoe UI, Arial, sans-serif" font-size="44" font-weight="600" fill="#F5F5F7" letter-spacing="-1">Google Maps Platform</text>
  <text x="72" y="436" font-family="JetBrains Mono, Consolas, monospace" font-size="20" fill="#8E8E93" letter-spacing="2">EX-AWS · MS @ UPENN</text>
</svg>`;
const og = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(join(pub, 'og.png'));
console.log(`og.png: ${og.width}x${og.height}, ${(og.size / 1024).toFixed(0)} KB`);
