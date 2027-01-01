#!/usr/bin/env node
// Build do site para o domínio próprio (Worker de produção, worker/producao.ts):
// base "/", endereço oficial nas páginas, sitemap e Open Graph, e o /admin falando
// com a API no mesmo domínio (VITE_CAROL_API_ORIGIN=self, sem modo demonstração).
//   npm run build:producao                       → https://www.carolcomponentes.com.br (endereço principal, com www)
//   CAROL_SITE_ORIGIN=https://... npm run build:producao   → outro endereço (ex.: teste)
import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';

const OUT = 'dist-producao';
const origin = (process.env.CAROL_SITE_ORIGIN || 'https://www.carolcomponentes.com.br').replace(/\/$/, '');
const env = { ...process.env, CAROL_PAGES_OUT: OUT, CAROL_PAGES_BASE: '/', CAROL_SITE_ORIGIN: origin, VITE_CAROL_API_ORIGIN: 'self' };
const result = spawnSync(process.execPath, ['scripts/build-pages.mjs'], { stdio: 'inherit', env });
if (result.status !== 0) process.exit(result.status || 1);
rmSync(`${OUT}/.nojekyll`, { force: true }); // só o GitHub Pages usa
// Cabeçalhos dos arquivos do site (Cloudflare lê o _headers da pasta de assets).
writeFileSync(`${OUT}/_headers`, [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  X-Frame-Options: SAMEORIGIN',
  '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()',
  '  Strict-Transport-Security: max-age=31536000',
  "  Content-Security-Policy: frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self' https://api.whatsapp.com https://wa.me",
  '/assets/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '/fonts/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '/admin/*',
  '  X-Robots-Tag: noindex, nofollow',
  '',
].join('\n'));
console.log(`Build de produção pronto em ${OUT}/ para ${origin} (API no mesmo endereço).`);
