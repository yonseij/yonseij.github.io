/* 홈 화면에 설치한 MetaPolitics 앱의 저장 담당(서비스 워커). 설치한 앱에서만 metapolitics/app.js가 켠다. 브라우저로 읽는 독자에게는 돌지 않는다.
   연결이 되면 늘 새것을 받고, 안 되거나 너무 느리면 저장해 둔 것을 준다. 기사 자료는 잠긴 그대로 저장한다.
   끄려면 이 파일 내용을 self.addEventListener("activate",()=>self.registration.unregister()) 한 줄로 바꾼다. */
"use strict";
const PAGE = "mp-page-1", DATA = "mp-data-1", PIC = "mp-pic-1", KEEP = [PAGE, DATA, PIC];
const DAYS = 30, PICS = 400, CDN = "https://cdn.jsdelivr.net";
let slow = 0;   // 한 번 느렸으면 잠깐은 기다리지 않고 저장한 것부터 준다

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("mp-") && !KEEP.includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

const bare = u => { const x = new URL(u); return x.origin + x.pathname; };
const good = r => r && (r.ok || r.type === "opaque") && r.status !== 206;
const keep = async (box, key, r) => { try { await (await caches.open(box)).put(key, r); } catch (e) {} };
const find = async (box, key) => (await caches.open(box)).match(key);

/* 새것 먼저. wait 밀리초 안에 안 오면 저장한 것을 주고, 늦게 온 것은 다음을 위해 저장한다 */
async function fresh(e, box, key, wait, old) {
  const net = fetch(e.request).then(async r => { if (good(r)) await keep(box, key, r.clone()); return r; });
  e.waitUntil(net.catch(() => {}));
  const late = new Promise(ok => setTimeout(ok, Date.now() < slow ? 300 : wait, "late"));
  const r = await Promise.race([net.catch(() => "down"), late]);
  if (r !== "late" && r !== "down" && r.status < 500) return r;
  if (r === "late") slow = Date.now() + 8000;
  const had = await (old ? old() : find(box, key));
  return had || (r === "late" ? net : r === "down" ? Response.error() : r);
}
/* 이름이나 ?v=에 내용 지문이 든 파일은 저장한 것 먼저 */
async function once(e, box, key) {
  const had = await find(box, key);
  if (had) return had;
  const r = await fetch(e.request);
  if (good(r)) { const c = r.clone(); e.waitUntil((async () => { if (box === PAGE) await older(key); await keep(box, key, c); if (box === PIC) await trim(); })()); }
  return r;
}
/* 같은 파일의 지난 판을 치운다 */
async function older(key) {
  const c = await caches.open(PAGE), b = bare(key);
  if (b.startsWith(CDN)) return;
  for (const q of await c.keys()) if (bare(q.url) === b && q.url !== key) await c.delete(q);
}
async function trim() { const c = await caches.open(PIC), k = await c.keys(); for (const q of k.slice(0, Math.max(0, k.length - PICS))) await c.delete(q); }

/* 기사 자료: 같은 날짜의 지난 판을 치우고 최근 30일 치만 둔다 */
async function keepDay(key, r) {
  const c = await caches.open(DATA);
  await c.put(key, r);
  const day = /\/(20[\d-]{8})\.json/, all = (await c.keys()).filter(q => day.test(q.url));
  const days = [...new Set(all.map(q => day.exec(q.url)[1]))].sort().reverse().slice(0, DAYS);
  for (const q of all) if (!days.includes(day.exec(q.url)[1]) || bare(q.url) === bare(key) && q.url !== key) await c.delete(q);
}
async function dayFile(e) {
  const key = e.request.url, d = /(20[\d-]{8})\.json/.exec(key)[1], had = await find(DATA, key);
  if (had && Date.now() - Date.parse(d + "T00:00:00+09:00") > 2 * 864e5) return had;
  const net = fetch(e.request).then(async r => { if (good(r)) await keepDay(key, r.clone()).catch(() => {}); return r; });
  e.waitUntil(net.catch(() => {}));
  if (!had) return net;
  const r = await Promise.race([net.catch(() => null), new Promise(ok => setTimeout(ok, 3000, null))]);
  return r && r.ok ? r : had;
}
/* 연결이 없을 때의 지면 목록: 저장해 둔 날만 넣는다. 저장하지 않은 날이 끼면 지면 전체가 열리지 않는다 */
async function shelf() {
  const r = await find(DATA, self.location.origin + "/metapolitics/data/index.json");
  if (!r) return;
  const j = await r.json(), c = await caches.open(DATA), have = {};
  for (const q of await c.keys()) { const m = /\/(20[\d-]{8})\.json\?v=(\w+)/.exec(q.url); if (m) have[m[1]] = m[2]; }
  j.days = j.days.filter(x => have[x.date]).map(x => ({ ...x, v: have[x.date] }));
  if (j.days.length) return new Response(JSON.stringify(j), { headers: { "Content-Type": "application/json" } });
}
/* 그림: 큰 것이 없으면 작은 것이라도 준다 */
async function picture(e) {
  try { const r = await once(e, PIC, e.request.url); if (r.ok || r.type === "opaque") return r; throw r; }
  catch (x) {
    const m = /^(.*\/metapolitics\/)(?:photo|art)\/([\w.-]+?)(?:-\d+)?\.\w+$/.exec(bare(e.request.url)), s = m && await find(PIC, m[1] + "small/" + m[2] + ".jpg");
    return s || (x instanceof Response ? x : Response.error());
  }
}

self.addEventListener("fetch", e => {
  const q = e.request;
  if (q.method !== "GET" || q.headers.has("range")) return;
  const u = new URL(q.url), p = u.pathname, B = bare(q.url);
  if (u.origin === CDN) return e.respondWith(once(e, PAGE, q.url));
  if (u.origin !== self.location.origin) return;
  if (q.mode === "navigate") return e.respondWith(fresh(e, PAGE, B.replace(/index\.html$/, ""), 4000));
  if (p === "/metapolitics/data/index.json") return e.respondWith(fresh(e, DATA, B, 6000, shelf));
  if (/^\/metapolitics\/data\/20[\d-]+\.json$/.test(p)) return e.respondWith(dayFile(e));
  if (/^\/metapolitics\/(photo|small|img)\//.test(p)) return e.respondWith(picture(e));
  if (/^\?(v=)?\w{6,}$/.test(u.search) && !/^\?\d+$/.test(u.search) && /\.(js|css|json|webp|jpe?g|png|svg|woff2)$/.test(p)) return e.respondWith(once(e, PAGE, q.url));
  if (/\.(html|js|css|json|webmanifest|svg|png|jpe?g|webp|ico|woff2)$/.test(p) || p.endsWith("/")) return e.respondWith(fresh(e, /^\/metapolitics\/art\//.test(p) ? PIC : PAGE, B, 3000));
});

/* 첫 실행 때 이미 불러 둔 화면 파일과, 미리 받아 둘 최근 기사의 작은 그림 */
self.addEventListener("message", e => {
  const m = e.data || {};
  if (m.mp !== "save") return;
  e.waitUntil((async () => {
    for (const raw of m.urls || []) {
      let u; try { u = new URL(raw, self.location.origin + "/metapolitics/"); } catch (x) { continue; }
      u.hash = "";
      if (u.origin !== self.location.origin && u.origin !== CDN || /^\/metapolitics\/data\//.test(u.pathname)) continue;
      const pic = /^\/metapolitics\/(photo|small|img|art)\//.test(u.pathname), print = u.origin === CDN || pic || /^\?(v=)?(?!\d+$)\w{6,}$/.test(u.search);
      const box = pic ? PIC : PAGE, key = print ? u.href : bare(u.href);
      if (await find(box, key)) continue;
      try { const r = await fetch(u.href, u.origin === CDN && /\.css/.test(u.pathname) ? { mode: "no-cors" } : {}); if (good(r)) { if (box === PAGE && print) await older(key); await keep(box, key, r); } } catch (x) {}
    }
    await trim();
  })());
});

/* 속보 알림. 보내는 쪽은 seal/push.mjs다. iOS 18.4부터는 기기가 바로 띄우므로 이 부분을 거치지 않을 수 있다 */
self.addEventListener("push", e => {
  let n = {}; try { n = e.data.json().notification || {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(n.title || "MetaPolitics", { body: n.body || "", tag: n.tag || "mp", lang: "ko", icon: "/metapolitics/icon-192-c.png", data: { url: n.navigate || "/metapolitics/" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const u = new URL((e.notification.data || {}).url || "/metapolitics/", self.location.origin);
  if (u.origin !== self.location.origin) return;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true }), c = all.find(x => new URL(x.url).pathname === "/metapolitics/");
    if (c) { c.postMessage({ mp: "go", hash: u.hash }); return c.focus(); }
    return self.clients.openWindow(u.href);
  })());
});
