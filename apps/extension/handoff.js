// Runs on Peak Fiction's import page. When the page says it is ready, hands over the history the
// popup collected, once, and forgets it. Talks only to this window, on this origin.
window.addEventListener('message', async (event) => {
  if (event.source !== window || event.origin !== window.location.origin) return;
  const m = event.data;
  if (!m || m.source !== 'peakfiction' || m.kind !== 'ready' || m.want !== 'crunchyroll') return;
  const { crunchyroll } = await chrome.storage.local.get('crunchyroll');
  // Older than half an hour is stale: collect again rather than import an old picture.
  if (!crunchyroll || !Array.isArray(crunchyroll.groups) || Date.now() - crunchyroll.at > 30 * 60 * 1000) return;
  await chrome.storage.local.remove('crunchyroll');
  window.postMessage({ source: 'peakfiction-extension', kind: 'crunchyroll', data: crunchyroll.groups }, window.location.origin);
});
