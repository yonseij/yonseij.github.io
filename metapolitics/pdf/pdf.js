/* 기사와 인물 글(PROFILE)을 A4 PDF로 뽑는 단추. 글머리의 도구 줄, 글 끝의 공유 단추 옆, 공유 창에 넣는다.
   누르면 make.js가 이 브라우저 안에서 PDF를 짓는다. 서버로 보내는 것은 없다.
   이 폴더의 파일을 고치면 index.html의 pdf/pdf.js?v= 값도 바꾼다. 화면이 옛 파일을 붙들지 않게 하려는 것이다.
   인물 글은 profile/make/build.py가 이 값을 셈해 적는다. 고친 뒤 build.py도 한 번 돌린다.
   index.html과 build.py의 script 한 줄을 빼면 기능이 통째로 사라진다. */
(function () {
  "use strict";
  if (window.name === "mp-pdf") return;   // PDF를 짓는 틀 안에서는 단추를 넣지 않는다
  var d = document, me = d.currentScript, BASE = me.src.replace(/pdf\.js.*$/, ""), VER = (/\?.*/.exec(me.src) || [""])[0], making = null, done = {};
  var WHO = /^\/profile\/(?!index)[\w-]+(\.html)?$/.test(location.pathname);
  var route = function () { if (WHO) return "profile"; var r = decodeURIComponent(location.hash.slice(1)); if (/^prism\/\d{4}-\d\d-\d\d-report$/.test(r)) return r; return /^(article|wire|news)\/[^/]+\/[^/]+$/.test(r) ? r : ""; };
  var ICON = function (n) { return '<svg width="' + n + '" height="' + n + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-12z"/><path d="M14.5 2.5v5h5"/><path d="M12 11v6.5M9.2 14.9 12 17.7l2.8-2.8"/></svg>'; };
  var css = d.createElement("style");
  css.textContent = ".mp-pdf-box{--mp-pdf-c:var(--red,var(--blue))}.mp-pdf-send{display:flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;width:100%;min-height:44px;margin:-6px 0 16px;border:1px solid var(--line);border-radius:7px;background:var(--paper);color:var(--red);font:700 15px/1.58 var(--mp,inherit);letter-spacing:-.015em;cursor:pointer}" +
    "@media(min-width:760px){.mp-quote-dialog.mp-pdf-box{inset:0;width:420px;max-width:420px;height:fit-content;margin:auto;border-radius:14px}}.mp-pdf-box .mp-pdf-in{padding:4px 0 6px}.mp-pdf-box .mp-pdf-in p{margin:0 0 14px;font-size:15px;line-height:1.6;color:var(--ink);word-break:keep-all}.mp-pdf-box .mp-pdf-in p.sub{margin:12px 0 0;font-size:13px;color:var(--gray)}" +
    ".mp-pdf-bar{height:3px;margin:2px 0 16px;border-radius:2px;background:var(--line);overflow:hidden}.mp-pdf-bar i{display:block;height:100%;width:100%;background:var(--mp-pdf-c);transform:scaleX(.04);transform-origin:0 0;transition:transform .35s}" +
    ".mp-pdf-box .mp-quote-actions{display:flex;gap:10px;margin:0}.mp-pdf-box .mp-quote-actions>*{flex:1 1 0;box-sizing:border-box;text-decoration:none}@media(prefers-reduced-motion:reduce){.mp-pdf-bar i{transition:none}}@media print{.mp-pdf-send{display:none}}";
  /* 인물 글에는 본지의 창 모양(home.css)이 없어 같은 것을 적어 둔다 */
  if (WHO) css.textContent += ".mp-pdf-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.hero .mp-pdf-row .share.up{margin:0}.mp-pdf-up{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 15px;border:1px solid var(--line);border-radius:7px;color:var(--blue);font-weight:400;font-size:15px;line-height:1;letter-spacing:-.015em}.mp-pdf-send{min-height:48px;margin:2px 0 8px;color:var(--blue);font-weight:400}" +
    ".sheet button.mp-pdf-share{display:flex;align-items:center;width:100%;min-height:52px;border-bottom:1px solid var(--line);font-weight:600;font-size:16px;line-height:1.4;text-align:left}" +
    ".mp-quote-dialog{position:fixed;inset:auto 0 0;width:100%;max-width:530px;margin:0 auto;padding:0;border:0;overflow:hidden;background:var(--paper);color:var(--ink);border-radius:18px 18px 0 0}.mp-quote-dialog::backdrop{background:#091c2f70}.mp-pdf-box .mp-quote-sheet{padding:8px var(--gut) max(16px,env(safe-area-inset-bottom))}.mp-quote-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}.mp-quote-head h2{margin:0;font-size:19px;letter-spacing:-.02em}.mp-quote-head button{display:grid;place-items:center;width:44px;height:44px;margin-right:-10px}" +
    ".mp-pdf-box .mp-quote-actions>*{display:flex;align-items:center;justify-content:center;min-height:44px;border:1px solid var(--line);border-radius:7px;font-weight:700;font-size:15px;color:var(--ink)}.mp-pdf-box .mp-quote-actions>:last-child:not(:only-child){background:var(--ink);color:var(--paper);border-color:var(--ink)}@media(min-width:760px){.mp-quote-dialog.mp-pdf-box{inset:0;width:420px;height:fit-content;margin:auto;border-radius:14px}}";
  d.head.appendChild(css);

  function engine() { return window.MP_PDF ? Promise.resolve() : new Promise(function (ok, no) { var s = d.createElement("script"); s.src = BASE + "make.js" + VER; s.onload = ok; s.onerror = function () { s.remove(); no(Error("make.js")); }; d.head.appendChild(s); }); }
  function build(r, tell) {
    if (done.r === r && done.t > Date.now() - 3e5) return Promise.resolve(done.x);
    if (making && making.r === r) { making.tell = tell; return making.job; }
    var m = making = { r: r, tell: tell };
    m.job = engine().then(function () { return window.MP_PDF(r, function (v) { m.tell(v); }); }).then(function (x) { done = { r: r, t: Date.now(), x: x }; return x; }).finally(function () { if (making === m) making = null; });
    return m.job;
  }

  function show(r) {
    var box = d.createElement("dialog"), url = "", from = d.activeElement;
    box.className = "mp-quote-dialog mp-share mp-pdf-box"; box.setAttribute("aria-labelledby", "mp-pdf-title");
    box.innerHTML = '<div class="mp-quote-sheet mp-quote"><div class="mp-quote-head"><h2 id="mp-pdf-title">PDF로 저장</h2><button type="button" data-x aria-label="닫기"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div class="mp-pdf-in" role="status"></div></div>';
    var put = box.querySelector(".mp-pdf-in");
    box.addEventListener("click", function (e) { if (e.target === box || e.target.closest("[data-x]")) box.close(); });
    box.addEventListener("close", function () { box.remove(); if (url) setTimeout(function () { URL.revokeObjectURL(url); }, 6e5); if (from && from.isConnected) from.focus({ preventScroll: true }); });
    d.body.appendChild(box); box.showModal(); go();
    function go() {
      put.innerHTML = '<p>' + (r.startsWith('prism/') ? '보고서를' : '기사를') + ' A4에 맞춰 옮기고 있습니다.</p><div class="mp-pdf-bar"><i></i></div>';
      var bar = put.querySelector("i"), tell = function (v) { bar.style.transform = "scaleX(" + Math.max(.04, v) + ")"; };
      build(r, tell).then(function (x) {
        if (!box.isConnected) return;
        url = URL.createObjectURL(x.file);
        var mb = x.file.size / 1048576, touch = matchMedia("(pointer:coarse)").matches, send = false; try { send = touch && !!navigator.canShare && navigator.canShare({ files: [x.file] }); } catch (e) {}
        put.innerHTML = "<p></p><div class=\"mp-quote-actions\">" + (send ? '<button type="button" data-send>보내기·인쇄</button>' : '<a data-open target="_blank" rel="noopener">열어서 인쇄</a>') + "<a data-save>저장</a></div>";
        put.firstChild.textContent = "A4 " + x.pages + "쪽, " + (mb < .95 ? Math.round(mb * 10) * 100 + "KB" : mb.toFixed(1) + "MB") + "입니다.";
        var a = put.querySelector("[data-save]"), b = put.querySelector("[data-open]"), c = put.querySelector("[data-send]");
        a.href = url; a.download = x.file.name; if (b) b.href = url;
        if (c) c.addEventListener("click", function () { navigator.share({ files: [x.file] }).catch(function (e) { if (e.name !== "AbortError") say("보내기 창을 열지 못했습니다. 저장을 눌러 주세요."); }); });
        if (/KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent)) say("이 앱 안에서는 저장이 막힐 수 있습니다. 그럴 때는 사파리나 크롬에서 열어 주세요.");
      }, function (e) {
        console.error(e); if (!box.isConnected) return;
        put.innerHTML = '<p>PDF를 만들지 못했습니다. 잠시 뒤 다시 눌러 주세요.</p><div class="mp-quote-actions"><button type="button">다시 만들기</button></div>';
        put.querySelector("button").addEventListener("click", go);
      });
    }
    function say(t) { var p = put.querySelector(".sub") || put.appendChild(d.createElement("p")); p.className = "sub"; p.textContent = t; }
  }

  function button(cls, html, label) {
    var b = d.createElement("button"); b.type = "button"; b.className = cls; b.innerHTML = html; if (label) { b.setAttribute("aria-label", label); b.title = label; } b.setAttribute("aria-haspopup", "dialog");
    b.addEventListener("click", function () {
      var r = route(), s = b.closest("dialog"); if (!r) return;
      if (s) { var x = s.querySelector(".mp-quote-head button"); x ? x.click() : s.close(); }
      show(r);
    });
    return b;
  }
  /* 지면이 새로 그려질 때마다 빠진 자리에 다시 넣는다 */
  function put() {
    if (!route()) return;
    if (WHO) {
      var up = d.querySelector(".hero .share.up"), down = d.querySelector("#text .share.down"), pics = d.querySelector("#share [data-a=text]");
      if (up && !d.querySelector(".mp-pdf-up")) { var line = d.createElement("div"); line.className = "mp-pdf-row"; up.before(line); line.append(up, button("mp-pdf-up", ICON(17) + "PDF 저장")); }
      if (down && !d.querySelector(".mp-pdf-send")) down.after(button("mp-pdf-send", ICON(17) + "PDF 저장"));
      if (pics && !d.querySelector(".mp-pdf-share")) pics.after(button("mp-pdf-share", "PDF로 저장"));
      return;
    }
    var a = d.querySelector("#root article.story"), kit = a && a.querySelector(".mp-kit"), end = a && a.querySelector(".mp-story-send");
    if (kit && !kit.querySelector(".mp-pdf-go")) kit.insertBefore(button("icon mp-pdf-go", ICON(18), "PDF로 저장"), kit.lastElementChild);
    if (end && !a.querySelector(".mp-pdf-send")) { var q = a.querySelector(":scope>.mp-quote"); (q || end).after(button("mp-pdf-send", ICON(17) + "PDF 저장")); }
    var list = d.querySelector("dialog.mp-share:not(.mp-pdf-box) .mp-share-list");
    if (list && !list.querySelector(".mp-pdf-share")) list.append(button("mp-pdf-share", ICON(19) + "<span>PDF로 저장</span>"));
  }
  var due = 0, soon = function () { if (!due) due = requestAnimationFrame(function () { due = 0; put(); }); };
  function start() { new MutationObserver(soon).observe(d.body, { childList: true, subtree: true }); addEventListener("hashchange", soon); put(); }
  d.body ? start() : d.addEventListener("DOMContentLoaded", start);
})();
