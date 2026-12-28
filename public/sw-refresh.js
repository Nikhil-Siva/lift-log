/* Runs inside the service worker when a new version takes over.
   Pages that know how to update themselves answer "ok" and choose their own moment (see src/lib/update.ts).
   Pages from before that existed stay silent, so they are reloaded here. Workouts are saved as you go, so nothing is lost. */
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const pages = await self.clients.matchAll({ type: 'window' });
    const silent = await Promise.all(pages.map((page) => new Promise((done) => {
      const line = new MessageChannel(), t = setTimeout(() => done(page), 1200);
      line.port1.onmessage = () => { clearTimeout(t); done(null); };
      page.postMessage({ type: 'new-version' }, [line.port2]);
    })));
    // Not awaited: the reload itself needs this worker to finish activating first.
    silent.forEach((page) => { if (page) page.navigate(page.url).catch(() => {}); });
  })());
});
