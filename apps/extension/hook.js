// Runs inside crunchyroll.com pages. Crunchyroll's own site signs each of its requests with a short-lived
// token; this remembers the latest one in the page, so the import can ask for your history the same way
// the site does. It is never sent anywhere but crunchyroll.com, and your password is never seen.
(() => {
  const keep = (value) => {
    if (typeof value === 'string' && /^Bearer\s+\S+/.test(value)) window.__peakFictionToken = value;
  };
  const setHeader = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
    if (String(name).toLowerCase() === 'authorization') keep(value);
    return setHeader.apply(this, arguments);
  };
  const realFetch = window.fetch;
  window.fetch = function (input, init) {
    try {
      const headers = (init && init.headers) || (input instanceof Request ? input.headers : null);
      if (headers instanceof Headers) keep(headers.get('authorization'));
      else if (Array.isArray(headers)) for (const [name, value] of headers) { if (String(name).toLowerCase() === 'authorization') keep(value); }
      else if (headers && typeof headers === 'object') for (const name of Object.keys(headers)) { if (name.toLowerCase() === 'authorization') keep(headers[name]); }
    } catch {
      // Reading headers must never break the site's own request.
    }
    return realFetch.apply(this, arguments);
  };
})();
