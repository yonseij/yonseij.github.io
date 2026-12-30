/* 기념일 제호. 날짜는 독자의 기기에서 한국 시각으로 고른다. 서버 작업이나 예약이 없어도 바뀐다.
   고르지 못했거나 파일이 하나라도 없으면 아무것도 덧씌우지 않는다. 그러면 원래 제호(B안)가 그대로 보인다.
   전체 해제: day/calendar.json의 off를 true로. 긴급: extra를 true로(호외가 실리면 24시간 동안 저절로 꺼진다). */
(function (root) {
  "use strict";
  var DAY = 864e5, KST = 324e5;
  var dayOf = function (t) { return new Date(t + KST).toISOString().slice(0, 10); };
  var isDay = function (d) { return typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) && isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d; };
  var instant = function (v) {
    return typeof v === "string" && isDay(v.slice(0, 10)) &&
      /^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/.test(v) ? Date.parse(v) : NaN;
  };
  var rank = function (e) {
    return e.id === "national-mourning" ? 40 : e.mode === "memorial" ? 30 : (e.kind === "trigger" ? 10 : 20) + ["I", "II", "III"].indexOf(e.mode);
  };
  var fill = function (s, date) { return s && s.replace(/\{y\}/g, date.slice(0, 4)).replace(/\{n\}/g, date.slice(0, 4) - 2026); };
  /* 지금(now) 또는 지난 지면(date)의 기념일 하나. 없으면 null */
  function pick(cal, o) {
    if (!cal || cal.off || !Array.isArray(cal.events)) return null;
    var past = o.date, date = past || (isFinite(o.now) ? dayOf(o.now) : "");
    if (!isDay(date) || date < cal.since || !past && (cal.extra || o.extra)) return null;
    var best = null;
    cal.events.forEach(function (e) {
      var hit = !(e.from > +date.slice(0, 4)) && (
        e.kind === "annual" ? e.date === date.slice(5) :
        e.kind === "dated" ? e.date === date :
        !past && (cal.windows || []).some(function (w) { return w && w.id === e.id && instant(w.start) <= o.now && o.now < instant(w.end); }));
      if (hit && (!best || rank(e) > rank(best))) best = e;
    });
    return best && look(best, date, cal);
  }
  /* 그림은 테마가 아니라 이벤트 ID로 찾는다. seollal-2027처럼 끝에 붙은 연도만 뗀다 */
  function look(e, date, cal) {
    return { id: e.id, theme: e.theme, mode: e.mode, v: e.v || cal.v, still: e.mode === "memorial" || e.theme === "civic", date: date,
      label: fill(e.label, date), text: fill(e.text, date), find: fill(e.find, date), links: e.links, art: (cal.art || {})[e.id.replace(/-\d{4}$/, "")] || null };
  }
  /* 실린 지 24시간이 안 된 호외가 있는가 */
  function alarm(notices, now) {
    return (notices || []).some(function (n) {
      var t = Date.parse(n.published || n.updated || n.at);
      return n.kind === "호외" && !(n.grade < 5) && !n.withdrawn && t <= now + 6e4 && now - t < DAY;
    });
  }
  /* 다음에 다시 골라야 할 시각 */
  function next(cal, now) {
    var t = (Math.floor((now + KST) / DAY) + 1) * DAY - KST;
    (cal && cal.windows || []).forEach(function (w) {
      [instant(w.start), instant(w.end)].forEach(function (x) { if (x > now && x < t) t = x; });
    });
    return t;
  }
  if (typeof document === "undefined") { module.exports = { pick: pick, alarm: alarm, next: next, dayOf: dayOf }; return; }
  if (root.MP_VIEW === "desk") return;

  var html = document.documentElement, cal, calAt = 0, packs = {}, books, shown = "", sel = null, turn = 0, timer, keep = "", watch, sizer, sized, zoom;
  var css = document.createElement("style"), art = document.createElement("style"), mark, panel;
  var json = function (u, o) { return fetch(u, o).then(function (r) { if (!r.ok) throw Error(u); return r.json(); }); };
  var uri = function (s) { return "data:image/svg+xml," + encodeURIComponent(s); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  var S = "html[data-mp-day]:not([data-mp-day=I])";
  css.textContent =
    /* 제호: 글자가 원래 자리에 그대로 오도록 맞춘 값이다(새 원본은 불꽃 같은 장식 때문에 여백이 조금 넓다) */
    S + " .paper .brand picture{position:relative}" + S + " .paper .brand picture img{opacity:0}" +
    S + " .paper .brand picture:after{content:\"\";position:absolute;inset:auto;top:0;left:-1.2535%;width:102.356%;margin-top:-.6395%;aspect-ratio:655/108;pointer-events:none;background:var(--mp-day-logo) center/100% 100% no-repeat}" +
    /* 새로고침 */
    S + " .mp-pull .mpb-refresh{background:var(--mp-day-symbol) center/contain no-repeat}" + S + " .mp-pull .mpb-refresh>*{visibility:hidden}" +
    "@media(prefers-reduced-motion:no-preference){" + S + ":not([data-mp-day-still]) .mp-pull[data-turning] .mpb-refresh{background-image:var(--mp-day-refresh)}}" +
    /* 가로선: 제호 아래 선이 있는 넓은 화면에서만 */
    "@media(min-width:768px){html:is([data-mp-day=II],[data-mp-day=III]) .paper .mp-menu-row{position:relative}" +
    "html:is([data-mp-day=II],[data-mp-day=III]) .paper .mp-menu-row:before{content:\"\";position:absolute;z-index:1;top:-6.5px;left:50%;width:168px;height:12px;margin-left:-84px;pointer-events:none;background:var(--mp-day-line) center/168px 12px no-repeat,var(--paper)}}" +
    /* 날짜 곁 표식 */
    ".mp-day-mark{display:flex;align-items:center;justify-content:center;gap:5px;flex:none;width:34px;height:44px;margin:0 -8px;padding:0;position:relative;z-index:1;color:var(--gray);font-size:.875rem;letter-spacing:-.026em;white-space:nowrap}" +
    ".mp-day-mark i{all:unset;width:18px;height:18px;flex:none;background:var(--mp-day-badge) center/contain no-repeat}.mp-day-mark span{display:none}@media(max-width:767px){.mp-day-panel{left:calc(var(--gut) - 2px)!important;right:calc(var(--gut) - 2px)!important}}" +
    /* 휴대폰은 제호가 좁고 로고에 이미 그날 장식이 있다. 날짜 곁 표식은 숨기고 설명은 메뉴의 한 줄에서 연다 */
    "@media(max-width:767px){.paper .mast .mp-day-mark{display:none}}" +
    ".paper .mp-menu .mp-day-go{justify-content:flex-start;gap:8px}.mp-day-go i{width:18px;height:18px;flex:none;background:var(--mp-day-badge) center/contain no-repeat}.mp-day-go svg{margin-left:auto}" +
    "@media(min-width:768px){.mp-day-mark{width:auto;min-width:34px;margin:0;padding:0 6px}.mp-day-mark span{display:inline}.mp-day-mark i{width:20px;height:20px}}" +
    "@media(min-width:1024px){.paper .mast .mp-day-mark{grid-area:1/1;justify-self:start;margin-left:calc(var(--mp-day-x,170px) + 8px)}}" +
    "@media(hover:hover){.mp-day-mark:hover{color:var(--ink)}}" +
    /* 설명 */
    "html[data-mp-day] .paper .mast{position:relative}html[data-mp-day] .paper .mast:has(>.mp-day-panel){z-index:40}" +
    ".mp-day-panel{position:absolute;top:calc(100% - 8px);left:var(--gut);right:var(--gut);box-sizing:border-box;padding:18px 18px 16px;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-top:2px solid var(--ink);box-shadow:0 10px 30px #0b182724;line-height:1.6;text-align:start;word-break:keep-all;outline:0}" +
    ".mp-day-panel figure{position:relative;margin:-18px -18px 15px}.mp-day-panel figure button{display:block;width:100%;padding:0;position:relative;cursor:zoom-in}.mp-day-panel img{display:block;width:100%;height:auto;object-fit:contain}" +
    ".mp-day-panel figcaption{padding:7px 18px 0;font-size:.8125rem;line-height:1.45;color:var(--gray)}" +
    ".mp-day-zoom .mp-visual-area{text-align:center}.mp-day-zoom .mp-visual-area img{display:block;height:auto;max-width:none;object-fit:contain;margin:0 auto;background:center/100% 100% no-repeat;cursor:zoom-in}.mp-day-zoom.big .mp-visual-area img{cursor:zoom-out}" +
    ".mp-day-zoom .mp-visual-tools button{font-size:1.3rem;font-weight:400}.mp-day-zoom .mp-visual-tools button:nth-of-type(2){min-width:58px;font-size:.94rem;font-weight:600}.mp-day-zoom p span{display:none}@media(max-width:767px){.mp-day-zoom:not(.big) p span{display:inline}dialog.mp-day-zoom p{padding-inline:14px}}" +
    ".mp-day-zoom p{flex:none;margin:0;padding:9px 22px 12px;font-size:.8125rem;line-height:1.5;color:var(--gray);text-align:start;word-break:keep-all}@media(min-width:900px){dialog.mp-visual-dialog.mp-day-zoom{width:min(1500px,96vw,calc((94vh - 110px)*2.597))}}" +
    ".mp-day-panel figure button span{position:absolute;right:6px;bottom:6px;padding:2px 4px;border-radius:2px;background:#ffffffd6;color:#253243;font:600 .75rem/1.1 sans-serif}" +
    ".mp-day-panel h2{margin:0;padding-right:34px;font-size:1.12rem;font-weight:660;line-height:1.4;letter-spacing:-.02em}.mp-day-panel small{display:block;margin:1px 0 9px;color:var(--gray);font-size:.8125rem}" +
    ".mp-day-panel p{margin:0;font-size:.94rem;color:var(--mp-copy,var(--ink))}.mp-day-panel h3{margin:15px 0 2px;padding-top:12px;border-top:1px solid var(--line);font-size:.8125rem;font-weight:600;color:var(--gray)}" +
    ".mp-day-panel a{display:block;padding:7px 0;font-size:.94rem;font-weight:550;line-height:1.45;color:var(--ink);text-decoration:none}.mp-day-panel a:hover{text-decoration:underline;text-underline-offset:.21em}" +
    ".mp-day-close{position:absolute;right:4px;width:44px;height:44px;margin:-10px 0 0;padding:0;text-align:center;font-size:1.35rem;font-weight:300;line-height:1;color:var(--gray)}" +
    "@media(min-width:768px){.mp-day-panel{left:auto;right:var(--gut);width:372px}}@media(min-width:1024px){.mp-day-panel{left:var(--gut);right:auto}}";
  document.head.append(css, art);

  function pack(s) {
    var k = "day/v" + s.v + "/" + s.theme + ".json";
    return packs[k] = packs[k] || json(k).then(function (p) {
      var all = [], out = {};
      ["light", "dark"].forEach(function (m) {
        out[m] = {};
        ["logo", "symbol", "refresh", "line", "badge"].forEach(function (n) {
          var img = new Image();
          out[m][n] = img.src = uri(p[m][n]);
          all.push(img.decode());
        });
      });
      return Promise.all(all).then(function () { return out; });
    }).catch(function (e) { delete packs[k]; throw e; });
  }
  function close(back) {
    if (zoom) zoom.close();
    if (!panel) return;
    panel.remove(); panel = null;
    if (mark) { mark.setAttribute("aria-expanded", "false"); if (back) (mark.offsetWidth ? mark : document.querySelector(".paper>.mast>.icon") || mark).focus(); }
  }
  function clear() {
    close(); sel = null; shown = "";
    if (watch) watch.disconnect();
    if (sizer) sizer.disconnect();
    sized = null;
    var go = document.querySelector(".mp-day-go"); if (go) go.remove();
    if (mark) { mark.remove(); mark = null; }
    delete html.dataset.mpDay; delete html.dataset.mpDayStill;
    art.textContent = "";
  }
  /* 화면이 다시 그려져도 표식을 날짜 바로 곁에 둔다 */
  function place() {
    if (!sel) return;
    var date = document.querySelector(".paper>.mast>.mp-issue-date");
    if (!date) { close(); if (mark) mark.remove(); return; }
    if (!mark) {
      mark = el("button", "mp-day-mark"); mark.type = "button";
      mark.append(el("i"), el("span", "", sel.label));
      mark.setAttribute("aria-label", sel.label + ", 기념일 설명");
      mark.setAttribute("aria-expanded", "false");
      mark.onclick = function () { panel ? close(true) : open(); };
    }
    if (mark.nextElementSibling !== date && !(panel && mark.nextElementSibling === panel)) date.before(mark);
    if (sizer && sized !== date) { sizer.disconnect(); sizer.observe(sized = date); }
    entry();
  }
  /* 휴대폰 메뉴의 기념일 줄. 표식이 보이는 넓은 화면에는 두지 않는다 */
  function entry() {
    var box = document.querySelector("#root .sheet.is-menu .mp-menu");
    if (!box || box.querySelector(".mp-day-go") || !matchMedia("(max-width:767px)").matches) return;
    var b = el("button", "mp-menu-go mp-day-go"), arrow = box.querySelector(".mp-menu-go svg");
    b.type = "button"; b.append(el("i"), el("span", "", sel.label));
    b.setAttribute("aria-label", sel.label + ", 기념일 설명");
    if (arrow) b.append(arrow.cloneNode(true));
    b.onclick = function () {
      var shut = document.querySelector("#root .sheet.is-menu .shead button");
      if (shut) shut.click();
      setTimeout(function () { if (sel && mark && mark.isConnected && !panel) open(); }, 60);
    };
    box.append(b);
  }
  function open() {
    var s = sel, box = panel = el("div", "mp-day-panel"), shut = el("button", "mp-day-close", "×");
    box.id = "mp-day-panel"; box.tabIndex = -1;
    box.setAttribute("role", "dialog"); box.setAttribute("aria-label", s.label);
    if (s.art) {
      var f = el("figure"), big = el("button"), i = el("img"), ai = el("span", "", "AI");
      i.alt = "AI 일러스트 · " + s.art.alt; i.width = 2021; i.height = 778; i.onerror = function () { f.remove(); };
      i.src = "day/art/" + s.art.file + "-s.webp"; ai.title = "AI로 제작한 일러스트";
      big.type = "button"; big.title = "크게 보기"; big.setAttribute("aria-haspopup", "dialog"); big.onclick = function () { enlarge(s, big); };
      big.append(i, ai); f.append(big); if (s.art.note) f.append(el("figcaption", "", s.art.note)); box.append(f);
    }
    shut.type = "button"; shut.setAttribute("aria-label", "설명 닫기"); shut.onclick = function () { close(true); };
    var d = new Date(s.date);
    box.append(shut, el("h2", "", s.label), el("small", "", s.date.slice(0, 4) + "년 " + +s.date.slice(5, 7) + "월 " + +s.date.slice(8) + "일 " + "일월화수목금토"[d.getUTCDay()] + "요일"), el("p", "", s.text));
    if (!s.text) box.lastChild.remove();
    mark.after(box); mark.setAttribute("aria-expanded", "true"); mark.setAttribute("aria-controls", box.id);
    box.focus({ preventScroll: true });
    related(s).then(function (list) {
      if (panel !== box || !list.length) return;
      box.append(el("h3", "", "관련 기사"));
      list.forEach(function (a) { var l = el("a", "", a.title); l.href = "#" + a.to; l.onclick = function () { close(); }; box.append(l); });
    }).catch(function () {});
  }
  /* 그림 크게 보기. 기사 자료의 '크게 보기'와 같은 모양을 쓴다. 그림이나 단추로 배율을 바꾼다 */
  function enlarge(s, back) {
    var d = zoom = el("dialog", "mp-visual-dialog mp-day-zoom"), bar = el("div", "mp-visual-tools"), area = el("div", "mp-visual-area"), i = el("img"), at = 100;
    var tool = function (text, name, f) { var b = el("button", "", text); b.type = "button"; b.setAttribute("aria-label", name); b.onclick = f; bar.append(b); return b; };
    var set = function (v, x, y) {
      v = Math.max(100, Math.min(400, v));
      var k = v / at, px = x === undefined ? area.clientWidth / 2 : x, py = y === undefined ? area.clientHeight / 2 : y;
      var l = (area.scrollLeft + px) * k - px, t = (area.scrollTop + py) * k - py;
      at = v; i.style.width = v + "%"; area.scrollLeft = l; area.scrollTop = t;
      num.textContent = v + "%"; num.setAttribute("aria-label", "배율 " + v + "%, 전체 보기"); less.disabled = v <= 100; more.disabled = v >= 400; d.classList.toggle("big", v > 100);
    };
    bar.append(el("b", "", s.label));
    var less = tool("−", "축소", function () { set(at - 50); }), num = tool("100%", "", function () { set(100); }), more = tool("+", "확대", function () { set(at + 50); });
    tool("×", "크게 보기 닫기", function () { d.close(); }).className = "mp-visual-close";
    area.tabIndex = 0; area.setAttribute("role", "region"); area.setAttribute("aria-label", s.label + " 그림");
    i.alt = "AI 일러스트 · " + s.art.alt; i.width = 2021; i.height = 778;
    i.style.backgroundImage = "url(day/art/" + s.art.file + "-s.webp)";
    i.onerror = function () { i.onerror = null; i.src = "day/art/" + s.art.file + "-s.webp"; };
    i.src = "day/art/" + s.art.file + ".webp";
    i.onclick = function (e) { var r = area.getBoundingClientRect(); set(at > 100 ? 100 : 250, e.clientX - r.left, e.clientY - r.top); };
    var p = el("p", "", (s.art.note ? s.art.note + " · " : "") + "AI 일러스트 · MetaPolitics");
    p.append(el("span", "", " · 그림을 누르면 더 커집니다")); area.append(i); d.append(bar, area, p);
    d.setAttribute("aria-label", s.label + " 그림 크게 보기");
    d.onclick = function (e) { if (e.target === d) d.close(); };
    d.onclose = function () { d.remove(); if (zoom === d) zoom = null; if (back.isConnected) back.focus({ preventScroll: true }); };
    document.body.append(d); d.showModal(); set(100); d.querySelector(".mp-visual-close").focus({ preventScroll: true });
  }
  /* 실제로 실려 있는 기사만. 제목과 이슈명에서 찾고, 그 지면 날짜까지의 최근 30호만 본다 */
  function related(s) {
    if (!s.find && !s.links) return Promise.resolve([]);
    return issues().then(function (ds) {
      return Promise.all(ds.filter(function (d) { return d.date <= s.date; }).slice(0, 30).map(issue));
    }).then(function (all) {
      var re = s.find && new RegExp(s.find), seen = {}, out = [];
      all.forEach(function (d) {
        var add = function (a, to) {
          var fixed = (s.links || []).indexOf(to) >= 0;
          if (!a || a.withdrawn || seen[a.title] || !fixed && !(re && (re.test(a.title) || re.test(a.topic || "")))) return;
          seen[a.title] = 1; out.push({ title: a.title, to: to, n: (fixed ? 100 : 0) + (+a.grade || 0) });
        };
        (d.issue && d.issue.stories || []).forEach(function (a, i) { add(a, "article/" + d.date + "/" + (i + 1)); });
        (d.wire && d.wire.items || []).concat(d.wire && d.wire.older || []).forEach(function (a) { add(a, "wire/" + d.wire.date + "/" + a.id); });
        (d.notices || []).forEach(function (a) { add(a, "news/" + a.id + "/" + (a.date || d.date)); });
      });
      return out.sort(function (a, b) { return b.n - a.n; }).slice(0, 3);
    });
  }
  function issues() { return json("data/index.json", { cache: "no-cache" }).then(function (x) { return x.days.sort(function (a, b) { return a.date < b.date ? 1 : -1; }); }); }
  function issue(d) { return json("data/" + d.date + ".json?v=" + d.v); }
  function urgent(now) {
    return issues().then(function (ds) {
      return Promise.all(ds.filter(function (d) { return d.date >= dayOf(now - DAY); }).map(issue));
    }).then(function (all) { return all.some(function (d) { return alarm(d.notices, now); }); }, function () { return false; });
  }
  /* 발행 기록에서 연 지난 지면의 날짜. 그 지면에서 연 기사까지 이어진다 */
  function past(now) {
    var h = location.hash.slice(1), m = /^date\/(\d{4}-\d\d-\d\d)/.exec(h);
    if (m) keep = m[1]; else if (keep && !(/^(article|wire|news)\//.test(h) && h.indexOf(keep) > 0)) keep = "";
    return keep && keep < dayOf(now) ? keep : "";
  }
  /* 지난 지면은 그날 적용한 기록을 먼저 쓰고, 기록이 없으면 고정된 날짜만으로 되살린다 */
  function record(date) {
    if (cal.off || date < cal.since) return Promise.resolve(null);
    books = books || json("screen.json", { cache: "no-cache" }).catch(function () { return {}; });
    return books.then(function (b) {
      var r = b.days && b.days[date];
      if (r === undefined) return pick(cal, { date: date });
      if (!r || !r.id) return null;
      var s = look(cal.events.find(function (e) { return e.id === r.id; }) || { id: r.id }, date, cal);
      s.theme = r.theme; s.mode = r.mode; s.v = r.v; s.still = r.still; s.label = r.label; if (r.art !== undefined) s.art = r.art;
      return s;
    });
  }
  function run() {
    var my = ++turn, now = Date.now();
    clearTimeout(timer);
    var fresh = cal && now - calAt < 6e5 ? Promise.resolve(cal) : json("day/calendar.json", { cache: "no-cache" }).then(function (c) { calAt = now; return cal = c; }, function (e) { if (cal) return cal; throw e; });
    fresh.then(function () {
      var old = past(now);
      if (old) return record(old);
      var s = pick(cal, { now: now });
      return s && urgent(now).then(function (x) { return pick(cal, { now: now, extra: x }); });
    }).then(function (s) {
      if (my !== turn) return;
      if (!s) return clear();
      var key = [s.id, s.theme, s.v, s.mode, s.date, s.label].join("|");
      if (key === shown) { sel = s; return place(); }
      return pack(s).then(function (p) {
        if (my !== turn) return;
        clear(); sel = s; shown = key;
        art.textContent = ["light", "dark"].map(function (m) {
          return "html" + (m === "dark" ? "[data-theme=dark]" : "") + "{" + Object.keys(p[m]).map(function (n) { return "--mp-day-" + n + ":url(\"" + p[m][n] + "\")"; }).join(";") + "}";
        }).join("");
        html.dataset.mpDay = s.mode; if (s.still) html.dataset.mpDayStill = "";
        sizer = sizer || root.ResizeObserver && new ResizeObserver(function (l) { var w = l[0].target.offsetWidth; if (mark && w) mark.style.setProperty("--mp-day-x", w + "px"); });
        watch = watch || new MutationObserver(function () { place(); });
        watch.observe(document.getElementById("root") || document.body, { childList: true, subtree: true });
        place();
      });
    }).catch(function () { if (my === turn) clear(); }).then(function () {
      if (my !== turn) return;
      var t = Date.now(); clearTimeout(timer);
      timer = setTimeout(run, Math.max(250, Math.min(next(cal, t) - t + 20, 3e5)));
    });
  }
  ["hashchange", "popstate", "mp-navigate", "pageshow", "mp-fresh"].forEach(function (n) { root.addEventListener(n, function () { if (n !== "mp-fresh" && n !== "pageshow") close(); run(); }); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) run(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && panel && !zoom) close(true); });
  document.addEventListener("pointerdown", function (e) { if (panel && !zoom && !panel.contains(e.target) && !mark.contains(e.target)) close(); });
  run();
})(typeof window === "undefined" ? globalThis : window);
