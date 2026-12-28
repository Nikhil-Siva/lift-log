import react from '@vitejs/plugin-react';
import { readFileSync, writeFileSync } from 'node:fs';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
/** Puts the contact address into the privacy and terms pages. Set VITE_CONTACT_EMAIL before inviting people. */
const legal = (mode: string, dir: string) => ({ name: 'legal-pages', writeBundle() {
  const mail = (loadEnv(mode, process.cwd(), 'VITE_').VITE_CONTACT_EMAIL ?? '').replace(/[^\w.+@-]/g, ''); if (!mail) console.warn('VITE_CONTACT_EMAIL is not set: the privacy and terms pages have no contact address.');
  for (const f of ['privacy', 'terms']) { const p = `${dir}/${f}.html`; writeFileSync(p, readFileSync(p, 'utf8').replace('%CONTACT%', mail ? `<a href="mailto:${mail}">${mail}</a>` : 'Contact details will be added here before launch.')); }
} });
// `npm run build` makes the public web app. `--mode preview` makes the Claude-hosted preview, which can't run a service worker.
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __BUILT__: JSON.stringify(new Date().toISOString()) },
  build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist', target: 'es2022' },
  plugins: [react(), legal(mode, mode === 'preview' ? 'dist-preview' : 'dist'), mode !== 'preview' && VitePWA({ registerType: 'autoUpdate', injectRegister: false, includeAssets: ['icon.svg', 'icon-180.png'], workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['sw-refresh.js'], importScripts: ['sw-refresh.js'], skipWaiting: true, clientsClaim: true },
    manifest: { name: 'XRT/EXERT', short_name: 'XRT/EXERT', description: 'Plan your split, log every set and see your progress.', display: 'standalone', orientation: 'portrait', background_color: '#0b0910', theme_color: '#0b0910', start_url: './#today', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] } })],
  test: { include: ['tests/**/*.test.ts'] },
}));
