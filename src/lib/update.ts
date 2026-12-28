import { getState, patch } from './store';

/** Keeps an installed copy current. Phones keep home-screen apps open for days, so we look for a new version
    on opening, on coming back to the app and every half hour, then switch over when it won't interrupt. */
declare const __BUILT__: string;
export const built = new Date(__BUILT__);
const usable = () => import.meta.env.PROD && import.meta.env.MODE !== 'preview' && 'serviceWorker' in navigator;
let reg: ServiceWorkerRegistration | undefined, seen = 0, leaving = false;

/** Fine to reload without asking: just arrived (or not looking), not training, nothing open or half typed. */
const quiet = () => (document.visibilityState === 'hidden' || Date.now() - seen < 20000) && !getState().live && !document.querySelector('dialog[open]') && !document.activeElement?.matches('input,textarea,select');
const justReloaded = () => { try { return Date.now() - Number(sessionStorage.getItem('updated') ?? 0) < 20000; } catch { return true; } };
export function applyUpdate() {
  if (leaving) return; leaving = true; try { sessionStorage.setItem('updated', String(Date.now())); } catch { /* private mode */ }
  setTimeout(() => location.reload(), 250); // lets the last change reach the disk
}
function ready() { patch({ update: true }); if (quiet() && !justReloaded()) applyUpdate(); }
export async function checkForUpdate(): Promise<'new' | 'current' | 'offline' | 'unsupported'> {
  if (!usable() || !reg) return 'unsupported'; if (getState().update) return 'new';
  try { await reg.update(); } catch { return 'offline'; }
  const next = reg.installing ?? reg.waiting; if (!next) return getState().update ? 'new' : 'current';
  await new Promise<void>((done) => { const f = () => { if (next.state === 'activated' || next.state === 'redundant') done(); }; next.addEventListener('statechange', f); f(); setTimeout(done, 30000); });
  return 'new';
}
export async function watchForUpdates() {
  if (!usable()) return; const sw = navigator.serviceWorker; let had = !!sw.controller; seen = Date.now();
  sw.addEventListener('message', (e) => { if (e.data?.type === 'new-version') e.ports[0]?.postMessage('ok'); }); sw.startMessages();
  sw.addEventListener('controllerchange', () => { if (had) ready(); had = true; }); // the very first install is not an update
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { seen = Date.now(); void checkForUpdate(); } else if (getState().update && quiet()) applyUpdate(); });
  addEventListener('online', () => void checkForUpdate()); setInterval(() => { if (document.visibilityState === 'visible') void checkForUpdate(); }, 18e5);
  try { reg = await sw.register('./sw.js', { scope: './', updateViaCache: 'none' }); } catch { return; }
  void checkForUpdate();
}
