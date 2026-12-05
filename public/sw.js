// Bishop Ogez SMIS service worker: makes the system installable ("Add to home screen") and shows a friendly page
// when a screen is opened without internet. It does NOT cache school data — everything always comes fresh from the server.
//
// v2 (2026-12-05): phones (iPhone opening a link from WhatsApp, waking up, switching Wi-Fi ↔ mobile data) often fail the
// very first request for a moment. So: retry a few times before giving up; when the phone says it is online and every try
// failed, still show the page but let it retry by itself; reload automatically when the connection comes back.
const OFFLINE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Connecting…</title><style>body{font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif;background:#f8fafc;color:#0f172a;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px}
.c{max-width:380px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;text-align:center}h1{font-size:20px;margin:0 0 8px}p{color:#475569;line-height:1.5}
button{margin-top:12px;background:#1e3a8a;color:#fff;border:0;border-radius:8px;padding:10px 18px;font-size:16px}small{display:block;margin-top:10px;color:#94a3b8}</style></head>
<body><div class="c"><h1 id="t">Connecting to the school system…</h1><p id="m">The connection is slow or was interrupted. Trying again…</p>
<button onclick="location.reload()">Try again now</button><small id="s"></small></div>
<script>
var n=0;function again(){n++;document.getElementById('s').textContent='Attempt '+n+'…';fetch(location.href,{cache:'no-store'}).then(function(r){if(r.ok||r.status<500||r.type==='opaqueredirect')location.reload();else wait();}).catch(wait);}
function wait(){if(!navigator.onLine){document.getElementById('t').textContent='No internet connection';document.getElementById('m').textContent='The school system needs the internet. Marks you already typed are kept on this phone or computer until you save them. This page will open by itself when the connection is back.';}setTimeout(again,Math.min(15000,2000+n*2000));}
window.addEventListener('online',function(){location.reload();});wait();
</script></body></html>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Try the page up to 3 times (0 s, 0.8 s, 2 s) — a first failure right after switching apps or networks is common. */
async function fetchWithRetry(request) {
  const waits = [0, 800, 2000];
  let lastError;
  for (const w of waits) {
    if (w) await sleep(w);
    try {
      return await fetch(request);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate" || e.request.method !== "GET") return; // let the browser handle everything else normally
  e.respondWith(
    fetchWithRetry(e.request).catch(() => new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } })),
  );
});
