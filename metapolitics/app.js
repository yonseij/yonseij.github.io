/* 홈 화면에 설치한 앱에서만 하는 일: 저장 담당(/sw.js)을 켜고, 최근 기사와 작은 그림을 미리 받고, 연결이 끊기면 알리고, 메뉴에 속보 알림을 둔다.
   브라우저로 읽을 때는 아무것도 하지 않는다. index.html의 script 한 줄을 빼면 기능이 통째로 사라진다. */
(function () {
  "use strict";
  var d = document, w = window;
  if (!d.documentElement.classList.contains("mp-app") || !("serviceWorker" in navigator)) return;
  var ready = navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then(function () { return navigator.serviceWorker.ready; });
  ready.catch(function () {});

  /* 화면 파일과 글꼴은 이미 부른 것을, 그림은 최근 7일 기사의 작은 그림(한 장 35KB쯤)을 저장한다 */
  function save() {
    if (navigator.onLine === false) return;
    var urls = performance.getEntriesByType("resource").map(function (x) { return x.name; });
    urls.push("/lock.js", "brand/metapolitics-c.svg", "brand/metapolitics-dark-c.svg", "brand/metapolitics-mobile-c.svg", "prism/weekly.json", location.pathname);
    ready.then(function (reg) {
      var to = reg.active; if (!to) return;
      to.postMessage({ mp: "save", urls: urls });
      return fetch("data/index.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (j) {
        return Promise.all(j.days.map(function (x) { return x; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 7).map(function (x) {
          return fetch("data/" + x.date + ".json?v=" + x.v).then(function (r) { return r.ok ? r.text() : ""; });
        }));
      }).then(function (all) {
        var set = {};
        all.join("\n").replace(/(?:photo|art)\/([\w.-]+)\.(?:jpe?g|png|webp)/g, function (_, n) { set["small/" + n + ".jpg"] = 1; });
        to.postMessage({ mp: "save", urls: Object.keys(set) });
      });
    }).catch(function () {});
  }
  var idle = function () { setTimeout(save, 6000); };
  d.readyState === "complete" ? idle() : w.addEventListener("load", idle);

  /* 연결이 끊기면 한 번 알린다 */
  var note = null;
  function offline() {
    if (navigator.onLine !== false || d.hidden || note || d.documentElement.classList.contains("mp-locked")) return;
    note = d.createElement("div"); note.className = "toast mp-off"; note.setAttribute("role", "status"); note.textContent = "연결이 없어 저장해 둔 기사를 보여 줍니다";
    (d.querySelector(".paper") || d.body).appendChild(note);
    setTimeout(function () { note.remove(); note = null; }, 4500);
  }
  w.addEventListener("offline", offline);
  d.addEventListener("visibilitychange", offline);
  w.addEventListener("load", function () { setTimeout(offline, 1800); });

  /* 알림을 눌러 왔는데 그 기사를 아직 받지 않았으면 새로 받는다 */
  function want() {
    if (!/^#(news|wire|article)[-\/]/.test(location.hash)) return;
    setTimeout(function () { if (!d.querySelector("#root .story") && w.MP_PULL) Promise.resolve(w.MP_PULL()).catch(function () {}); }, 900);
  }
  w.addEventListener("hashchange", want);
  navigator.serviceWorker.addEventListener("message", function (e) { var m = e.data || {}; if (m.mp === "go" && /^#[\w\/-]*$/.test(m.hash || "")) location.hash = m.hash || "#today"; });

  /* 속보 알림. 폰의 알림 주소를 사이트 비밀번호의 열쇠로 잠가 등록 글(MPAPP1.…)로 만든다. 편집국이 그 글을 seal/phones.json에 넣으면 그때부터 온다 */
  var PK = w.MP_VAPID, can = "PushManager" in w && "Notification" in w && /^[\w-]{80,}$/.test(PK || ""), SENT = "mp:phone";
  function b64(b) { var s = ""; new Uint8Array(b).forEach(function (x) { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function bytes(s) { return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), function (c) { return c.charCodeAt(0); }); }
  function had() { try { return localStorage.getItem(SENT) || ""; } catch (e) { return ""; } }
  function mine() { return ready.then(function (r) { return r.pushManager.getSubscription(); }).then(function (s) { return s && Notification.permission === "granted" && (!s.options || !s.options.applicationServerKey || b64(s.options.applicationServerKey) === PK) ? s : null; }); }
  function join() {
    return ready.then(function (r) { return r.pushManager.getSubscription().then(function (s) {
      return s && s.options && s.options.applicationServerKey && b64(s.options.applicationServerKey) !== PK ? s.unsubscribe() : null;
    }).then(function () { return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(PK) }); }); });
  }
  function code(s) {
    var j = s.toJSON(), hex = (localStorage.getItem("mp:key") || sessionStorage.getItem("mp:key") || "").split(":")[1] || "", iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.importKey("raw", new Uint8Array((hex.match(/../g) || []).map(function (x) { return parseInt(x, 16); })), "AES-GCM", false, ["encrypt"]).then(function (k) {
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, k, new TextEncoder().encode(JSON.stringify({ endpoint: s.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth })));
    }).then(function (c) { var a = new Uint8Array(12 + c.byteLength); a.set(iv); a.set(new Uint8Array(c), 12); return "MPAPP1." + b64(a); });
  }
  function state(s) { return Notification.permission === "denied" ? "막힘" : !s ? "꺼짐" : had() === s.endpoint.slice(-24) ? "켜짐" : "등록 전"; }

  var CSS = ".paper .mp-menu .mp-bell-go span{margin-left:auto;margin-right:8px;color:var(--gray);font-size:.94rem;font-weight:400}.mp-bell h2{margin:0 44px 10px 0;font-size:1.2rem;font-weight:700;line-height:1.5}.mp-bell p{margin:0 0 10px}.mp-bell .mp-definition .mp-bell-do{position:static;display:block;width:100%;height:50px;margin:16px 0 0;border-radius:9px;background:var(--ink);color:var(--paper);font-size:1.02rem;font-weight:600;text-align:center}.mp-bell .mp-definition .mp-bell-off{position:static;display:block;width:100%;height:44px;margin:6px 0 0;color:var(--gray);font-size:.92rem;text-align:center}";
  function card() {
    if (!d.getElementById("mp-bell-css")) { var c = d.createElement("style"); c.id = "mp-bell-css"; c.textContent = CSS; d.head.appendChild(c); }
    var box = d.createElement("dialog"), sub = null, text = "";
    box.className = "mp-explain mp-bell"; box.setAttribute("aria-label", "속보 알림");
    box.innerHTML = '<div class="mp-definition"><h2>속보 알림</h2><button type="button" class="x" aria-label="닫기"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="in" role="status"></div></div>';
    var put = box.querySelector(".in");
    function say(ps, go, run, off) {
      put.textContent = "";
      ps.forEach(function (x) { var p = d.createElement("p"); p.textContent = x; put.appendChild(p); });
      if (go) { var b = d.createElement("button"); b.type = "button"; b.className = "mp-bell-do"; b.textContent = go; b.addEventListener("click", function () { run(b); }); put.appendChild(b); }
      if (off) { var o = d.createElement("button"); o.type = "button"; o.className = "mp-bell-off"; o.textContent = "이 폰에서 끄기"; o.addEventListener("click", function () { sub.unsubscribe().then(function () { try { localStorage.removeItem(SENT); } catch (e) {} box.close(); }); }); put.appendChild(o); }
    }
    function copy(b) {
      var ok = function () { try { localStorage.setItem(SENT, sub.endpoint.slice(-24)); } catch (e) {} b.textContent = "복사했습니다"; };
      var by = function () { var a = d.createElement("textarea"); a.value = text; a.readOnly = true; box.appendChild(a); a.select(); var y = false; try { y = d.execCommand("copy"); } catch (e) {} a.remove(); if (y) ok(); else b.textContent = "복사하지 못했습니다. 다시 눌러 주세요"; };
      navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text).then(ok, by) : by();
    }
    function draw(s) {
      sub = s;
      if (Notification.permission === "denied") return say(["이 폰에서 MetaPolitics 알림이 막혀 있습니다.", "설정 > 알림 > MetaPolitics에서 알림을 허용한 뒤 다시 열어 주세요."]);
      if (!s) return say(["별 넷 이상인 속보와 호외가 실리면 이 폰으로 알립니다."], "알림 켜기", turn);
      return code(s).then(function (c) {
        text = c;
        if (state(s) === "켜짐") say(["별 넷 이상인 속보와 호외가 실리면 이 폰으로 알립니다.", "확인 알림을 받지 못했다면 등록 글을 다시 복사해 편집국에 보내 주세요."], "등록 글 다시 복사", copy, true);
        else say(["한 단계 남았습니다. 이 폰의 등록 글을 복사해 편집국에 보내 주세요.", "등록이 끝나면 확인 알림이 옵니다."], "등록 글 복사", copy, true);
      });
    }
    /* 아이폰은 누른 순간에 바로 물어야 허용 창이 뜬다 */
    function turn(b) {
      var ask = Notification.requestPermission();
      b.disabled = true; b.textContent = "켜는 중";
      ask.then(function (p) { return p === "granted" ? join() : null; }).then(draw).catch(function () { say(["알림을 켜지 못했습니다. 연결을 확인하고 다시 눌러 주세요."], "다시 시도", turn); });
    }
    box.addEventListener("click", function (e) { if (e.target === box || e.target.closest(".x")) box.close(); });
    box.addEventListener("close", function () { box.remove(); });
    say(["불러오는 중입니다."]); d.body.appendChild(box); box.showModal();
    mine().then(draw).catch(function () { say(["알림을 불러오지 못했습니다. 앱을 닫았다가 다시 열어 주세요."]); });
  }
  function menu() {
    var box = d.querySelector("#root .mp-menu"), go = box && !box.querySelector(".mp-bell-go") && [].filter.call(box.querySelectorAll(".mp-menu-go"), function (e) { return e.tagName === "BUTTON"; })[0];
    if (!go) return;
    if (!d.getElementById("mp-bell-css")) { var c = d.createElement("style"); c.id = "mp-bell-css"; c.textContent = CSS; d.head.appendChild(c); }
    var b = d.createElement("button"), s = d.createElement("span"), v = box.querySelector(".mp-menu-go svg");
    b.type = "button"; b.className = "mp-menu-go mp-bell-go"; b.textContent = "속보 알림"; b.appendChild(s); if (v) b.appendChild(v.cloneNode(true));
    mine().then(function (x) { s.textContent = state(x); }).catch(function () {});
    b.addEventListener("click", function () { var shut = d.querySelector("#root .sheet.is-menu .shead button"); if (shut) shut.click(); card(); });
    box.querySelector(".mp-menu-size") ? box.querySelector(".mp-menu-size").after(b) : go.before(b);
  }
  if (can) { var start = function () { new MutationObserver(menu).observe(d.getElementById("root"), { childList: true, subtree: true }); menu(); }; d.getElementById("root") ? start() : d.addEventListener("DOMContentLoaded", start); }
})();
