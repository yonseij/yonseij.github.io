/* 기사 한 편을 A4 PDF로 짓는다. pdf.js가 단추를 눌렀을 때만 이 파일을 부른다.
   1. 보이지 않는 틀(iframe, 너비 900px)에 같은 기사를 띄운다. 휴대전화에서 뽑아도 컴퓨터와 같은 지면이 나온다.
   2. 틀 안에서 단추와 메뉴를 걷어내고 print.css를 입힌 다음, 글자와 선과 그림의 자리를 잰다.
   3. A4에 쪽을 나눈다(plan). 그림과 표는 쪼개지 않고, 자리가 모자라면 다음 쪽 맨 위로 보내고 글을 먼저 채운다.
   4. 잰 자리에 글자는 글자로, 도표는 선으로 옮긴다. 화면을 찍은 그림이 아니라서 인쇄해도 또렷하고 글을 찾거나 복사할 수 있다.
   인물 글(PROFILE)도 여기서 짓는다. 손질(person)만 다르고 재기, 쪽 나누기, 옮기기는 같다.
   새 시각자료가 생겨도 HTML이나 SVG로 그려져 있으면 고칠 것이 없다. */
(function () {
  "use strict";
  var me = document.currentScript, BASE = me.src.replace(/make\.js.*$/, ""), VER = (/\?.*/.exec(me.src) || [""])[0];
  var A4 = [595.28, 841.89], SIDE = 62.4, W = 700, S = (A4[0] - SIDE * 2) / W;   // W: 틀 안 본문 너비(px), S: px를 pt로
  var TOP1 = 42, TOP = 74, BOTTOM = 66, FOOT = 38;
  var FACES = [400, 500, 600, 700];
  var face = function (w) { w = +w || 400; return w < 450 ? 400 : w < 560 ? 500 : w < 650 ? 600 : 700; };
  var wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  var WHO = /^\/profile\/(?!index)[\w-]+(\.html)?$/.test(location.pathname);   // 인물 글
  var libs = null, fonts = null;

  function script(name) {
    return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = BASE + name; s.onload = ok; s.onerror = function () { s.remove(); no(Error(name)); }; document.head.appendChild(s); });
  }
  function load() {
    libs = libs || Promise.all([script("pdf-lib.min.js"), script("fontkit.min.js")]).catch(function (e) { libs = null; throw e; });
    fonts = fonts || Promise.all(FACES.map(function (w) {
      return fetch(BASE + "text-" + w + ".ttf.gz").then(function (r) { if (!r.ok) throw Error("font " + r.status); return r.arrayBuffer(); }).then(function (b) {
        var u = new Uint8Array(b);   // 서버가 압축을 풀어 보내면 그대로 쓴다
        return u[0] === 31 && u[1] === 139 ? new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b;
      }).then(function (b) { return [w, b]; });
    })).catch(function (e) { fonts = null; throw e; });
    return Promise.all([libs, fonts]).then(function (x) { return x[1]; });
  }

  /* ── 1. 틀에 기사를 띄운다 ── */
  function stage(route, power) {
    var f = document.createElement("iframe");
    f.name = "mp-pdf"; f.title = "PDF 준비"; f.tabIndex = -1; f.setAttribute("aria-hidden", "true");
    f.style.cssText = "position:fixed;left:0;top:0;width:900px;height:1200px;border:0;opacity:0;pointer-events:none;z-index:-1";
    f.src = location.pathname + "?pdf" + (WHO ? "" : "#" + route);
    document.body.appendChild(f);
    var t0 = Date.now(), ready = function () {
      var d = f.contentDocument, a = d && d.querySelector(WHO ? "article#text" : "article.story");
      if (WHO && a && d.querySelector(".hero h1") && d.getElementById("source")) return a;
      if (a && a.querySelector(".copy") && a.querySelector("h1") && f.contentWindow.location.hash === "#" + route && (!power || a.querySelector(".mp-power svg") || Date.now() - t0 > 12e3)) return a;
      if (Date.now() - t0 > 25e3) throw Error("기사를 띄우지 못했다");
      return wait(120).then(ready);
    };
    return Promise.resolve().then(ready).then(function () { return wait(350); }).then(function () { return f; }, function (e) { f.remove(); throw e; });
  }

  /* ── 2. 인쇄용으로 손질한다 ── */
  function kst(iso) { var d = new Date(Date.parse(iso) + 324e5), p = function (n) { return String(n).padStart(2, "0"); }; return { day: d.getUTCFullYear() + ". " + (d.getUTCMonth() + 1) + ". " + d.getUTCDate() + ".", at: p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) }; }
  /* 인물 글을 기사와 같은 뼈대(머리, .copy, 뒤에 붙는 자료)로 옮겨 담는다. 다른 글로 건너가는 카드는 뺀다 */
  function person(d, el) {
    var a = el("article", "story mp-pdf-who"), hero = d.querySelector(".hero").cloneNode(true), text = d.getElementById("text").cloneNode(true), copy = el("div", "copy"), life = text.querySelector("#life"), src = text.querySelector("#source");
    hero.querySelectorAll(".mini,button").forEach(function (n) { n.remove(); });
    hero.querySelectorAll("small").forEach(function (n) { n.textContent = n.textContent.split("·").map(function (x) { return x.trim(); }).filter(function (x) { return !/^읽는 데|기준$/.test(x); }).join(" · "); });
    text.querySelectorAll("a.ref,button").forEach(function (n) { n.remove(); });
    text.querySelectorAll("details").forEach(function (n) { n.open = true; });
    src.querySelectorAll("li a[href^=http]").forEach(function (n) { n.after(" "); n.parentNode.append(" · ", el("span", "mp-pdf-host", n.hostname.replace(/^www\./, ""))); });
    life.className = "mp-pdf-life"; src.className = "mp-pdf-src"; life.remove(); src.remove();
    while (text.firstChild) copy.append(text.firstChild);
    a.append(hero, copy, life, src); return a;
  }
  function dress(f, faces, info) {
    var w = f.contentWindow, d = w.document, el = function (t, c, x) { var n = d.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
    if (WHO) { info.right = "© " + info.date.slice(0, 4) + " MetaPolitics · 무단 전재·복제·배포·방송·전송 금지"; return finish(f, faces, info, person(d, el), d.getElementById("text"), el); }
    var live = d.querySelector("article.story"), old = live.querySelector(".mp-power"), a = live.cloneNode(true);
    /* 권력지도는 단추로 바꿔 보던 두 상태를 나란히 싣는다 */
    var pow = a.querySelector(".mp-power");
    if (pow && old) {
      var body = pow.querySelector(".pm-body"), tabs = [].slice.call(old.querySelectorAll(".pm-modes button"));
      if (tabs.length > 1 && body) {
        var put = tabs.map(function (b) {
          b.click();
          var c = old.querySelector(".pm-body").cloneNode(true); c.insertBefore(el("h4", "mp-pdf-mode", b.textContent), c.firstChild); return c;
        });
        put.forEach(function (c, i) { if (i < put.length - 1) c.querySelectorAll(".pm-key").forEach(function (k) { k.remove(); }); body.before(c); });
        body.remove();
      }
    }
    a.querySelectorAll("[hidden],dialog,script,input,.mp-kit,.mp-navigator,.mp-quote,.mp-pdf-send,.mp-story-send,.next,.mp-trail,.mp-visual-open,.mp-play,.pm-grow,.pm-modes,.pm-hint,.pm-turn,.pm-src,.mp-fixes>summary,.mp-more a>svg,.mp-refs a>svg,summary svg,.mp-ai-by svg,.mp-ai-badge").forEach(function (n) { n.remove(); });
    a.querySelectorAll("details").forEach(function (n) { n.open = true; });
    /* '어제'처럼 읽는 날에 따라 달라지는 시각은 날짜로 적는다 */
    var last = "";
    a.querySelectorAll(".by time[datetime]").forEach(function (t) {
      var k = kst(t.getAttribute("datetime")), what = (/^\s*(\S+)/.exec(t.textContent) || [, ""])[1];
      t.textContent = what + " " + (k.day === last ? "" : k.day.replace(/^\d+\. /, last ? "" : "$&") + " ") + k.at; last = k.day;
    });
    a.querySelectorAll(".by>span:not(.mp-ho)").forEach(function (n) { if (/^\s*\d+분\s*$/.test(n.textContent)) n.remove(); });
    var ho = a.querySelector(".mp-ho"); if (ho && last) { var b = ho.querySelector("b"); ho.textContent = b ? b.textContent : ""; if (!b) ho.remove(); }
    /* 출처: 종이에서도 어디 자료인지 알 수 있게 주소의 앞부분을 적는다 */
    a.querySelectorAll(".mp-refs a").forEach(function (n) {
      n.querySelectorAll("small").forEach(function (s) { if (/^\s*주요 경과\s*·/.test(s.textContent)) s.remove(); });
      if (!/^http/.test(n.href) || n.host === location.host) return;
      var h = el("span", "mp-pdf-host", n.hostname.replace(/^www\./, "")), s = n.querySelector("small"); s ? s.append(" · ", h) : n.parentElement.tagName === "SECTION" && n.querySelector(":scope>span") ? n.querySelector(":scope>span").append(" ", h) : n.append(" ", h);
    });
    /* 용어: 화면에서는 눌러 보던 풀이를 글 뒤에 모은다 */
    var used = [].map.call(a.querySelectorAll("button.mp-term"), function (n) { return n.textContent.trim(); });
    var terms = (info.terms || []).filter(function (t) { return used.some(function (u) { return u.indexOf(t[0]) === 0 || t[0].indexOf(u) === 0; }); });
    if (terms.length) {
      var box = el("section", "mp-pdf-terms"); box.append(el("h3", "", "용어"));
      terms.forEach(function (t) { var p = el("p"); p.append(el("b", "", t[0]), " " + t[1]); box.append(p); });
      var at = a.querySelector(".mp-events,.mp-limits,.mp-more,.mp-refs"); at ? at.before(box) : a.append(box);
    }
    /* 저작권 표시는 쪽마다 발에 적는다. 끝에 두면 그 한 줄 때문에 빈 쪽이 하나 더 생긴다 */
    var note = a.querySelector(".mp-rights-note"); if (note) { info.right = [].map.call(note.children, function (n) { return n.textContent.trim(); }).join(" · "); note.remove(); }
    return finish(f, faces, info, a, live, el);
  }
  function finish(f, faces, info, a, live, el) {
    var w = f.contentWindow, d = w.document;
    /* 첫 쪽 머리 */
    var head = el("header", "mp-pdf-head"), logo = el("img"); logo.src = new URL("../brand/metapolitics-c.svg", BASE).href; logo.alt = "MetaPolitics"; logo.width = 206; logo.height = 31;
    if (WHO) { var name = el("span", "mp-pdf-brand"); name.append(logo, el("b", "", "PROFILE")); logo = name; }
    head.append(logo, el("span", "", info.day)); a.insertBefore(head, a.firstChild);

    /* 화면의 바깥 칸은 남겨 본지의 모양새(CSS)를 그대로 받고, 나머지는 비운다 */
    var top = a; for (var p = live.parentElement; p && p !== d.body; p = p.parentElement) { var c = p.cloneNode(false); c.append(top); top = c; }
    d.documentElement.classList.remove("mp-night"); d.documentElement.dataset.theme = "light"; d.documentElement.classList.add("mp-pdf-page");
    var css = el("link"); css.rel = "stylesheet"; css.href = BASE + "print.css" + VER;
    var seen = new Promise(function (ok, no) { css.onload = ok; css.onerror = function () { no(Error("print.css")); }; }); d.head.append(css);
    faces.forEach(function (x) { d.fonts.add(new w.FontFace("MP PDF", x[1], { weight: x[0] })); });
    d.body.replaceChildren(top);
    a.querySelectorAll("img").forEach(function (i) { i.loading = "eager"; i.removeAttribute("srcset"); if (!i.closest(".pr-media") && /\/small\//.test(i.src)) i.src = i.src.replace("/small/", "/photo/"); });
    var pics = [].map.call(a.querySelectorAll("img"), function (i) {
      return i.decode().catch(function () { return wait(600).then(function () { return i.decode(); }); }).catch(function () { var g = i.closest("figure"); (g || i).remove(); });
    });
    return Promise.all([seen].concat(pics, [400, 500, 600, 700].map(function (x) { return d.fonts.load(x + " 16px 'MP PDF'", "가A"); }))).then(function () { return wait(60); }).then(function () { solid(a); w.scrollTo(0, 0); return a; });
  }
  /* ::before와 ::after로 그린 것을 진짜 요소로 바꾼다. 자리를 잴 수 있게 하려는 것이다 */
  function solid(a) {
    var w = a.ownerDocument.defaultView, todo = [];
    a.querySelectorAll("*").forEach(function (e) {
      if (e.closest("svg") || e.matches(".rating,.rating *")) return;
      ["::before", "::after"].forEach(function (q) {
        var c = w.getComputedStyle(e, q), m = /^"([\s\S]*)"$/.exec(c.content);
        if (!m || c.display === "none" || c.visibility === "hidden") return;
        var s = "", i, t = m[1].replace(/\\a ?/g, "\n");
        for (i = 0; i < c.length; i++) s += c[i] + ":" + c.getPropertyValue(c[i]) + ";";
        todo.push([e, q, s, t]);
      });
      if (e.tagName === "LI" && w.getComputedStyle(e).listStyleType !== "none") todo.push([e, "::before", "position:absolute;left:-13px;color:inherit", "•", 1]);
    });
    todo.forEach(function (x) {
      var n = a.ownerDocument.createElement("span"); n.style.cssText = x[2]; n.textContent = x[3];
      if (x[4]) { x[0].style.listStyle = "none"; x[0].style.position = "relative"; } else x[0].classList.add(x[1] === "::before" ? "mp-pdf-nob" : "mp-pdf-noa");
      x[1] === "::before" ? x[0].prepend(n) : x[0].append(n);
    });
  }

  /* ── 3. 재기 ── */
  var rgba = function (c) { var m = /rgba?\(([^)]+)\)/.exec(c || ""); if (!m) { m = /color\(srgb ([^)]+)\)/.exec(c || ""); if (!m) return null; var q = m[1].split(/[\s\/]+/).map(Number); return { c: q.slice(0, 3), a: q[3] == null ? 1 : q[3] }; } var p = m[1].split(/[\s,\/]+/).map(parseFloat); return { c: [p[0] / 255, p[1] / 255, p[2] / 255], a: p[3] == null ? 1 : p[3] }; };
  var seenColor = function (x) { return x && x.a > 0.01; };
  function measure(root) {
    var w = root.ownerDocument.defaultView, d = w.document, items = [], range = d.createRange(), cv = d.createElement("canvas").getContext("2d"), asc = {};
    var ascent = function (cs) { var k = face(cs.fontWeight); if (!asc[k]) { cv.font = k + " 100px 'MP PDF'"; var m = cv.measureText("가"); asc[k] = m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent); } return asc[k]; };
    function text(node, cs, op) {
      var s = node.data, fs = parseFloat(cs.fontSize), col = rgba(cs.color), run = null, i = 0, ch, step;
      if (!s.trim() || !seenColor(col)) return;
      var end = function () { if (run) { items.push(run); run = null; } };
      for (; i < s.length; i += step) {
        ch = String.fromCodePoint(s.codePointAt(i)); step = ch.length;
        if (/\s/.test(ch)) { if (run) { run.t += " "; end(); } continue; }
        range.setStart(node, i); range.setEnd(node, i + step);
        var all = range.getClientRects(), r = all[all.length - 1];
        if (!r || !r.width && !r.height) continue;
        if (run && (Math.abs(r.top - run.top) > 2 || r.left < run.x1 - 3 || r.left > run.x1 + fs)) end();
        if (!run) run = { k: "t", t: "", n: 0, x: r.left, x1: r.right, last: r.left, top: r.top, y: r.top + r.height * ascent(cs), cy: r.top + r.height / 2, fs: fs, w: face(cs.fontWeight), col: col, op: op };
        run.t += ch; run.n++; run.last = r.left; run.x1 = r.right;
      }
      end();
    }
    function box(e, cs, op) {
      var bg = rgba(cs.backgroundColor), rs = cs.display === "inline" ? e.getClientRects() : [e.getBoundingClientRect()], rad = parseFloat(cs.borderTopLeftRadius) || 0;
      var pct = /%$/.test(cs.borderTopLeftRadius);
      [].forEach.call(rs, function (r) {
        if (!r.width || !r.height) return;
        if (pct) rad = Math.min(r.width, r.height) / 2;
        if (e.tagName === "MARK") items.push({ k: "r", x: r.left, y: r.top + r.height * .55, w: r.width, h: r.height * .4, col: { c: [.831, .937, 1], a: 1 }, op: op, cy: r.top + r.height / 2 });
        else if (seenColor(bg)) items.push({ k: "r", x: r.left, y: r.top, w: r.width, h: r.height, col: bg, op: op, rad: Math.min(rad, r.height / 2, r.width / 2), cy: r.top + r.height / 2 });
        var side = ["Top", "Right", "Bottom", "Left"].map(function (n) { var b = parseFloat(cs["border" + n + "Width"]), st = cs["border" + n + "Style"], c = rgba(cs["border" + n + "Color"]); return b && st !== "none" && st !== "hidden" && seenColor(c) ? { b: b, c: c, st: st } : null; });
        if (side.every(Boolean) && rad) { items.push({ k: "r", x: r.left + side[0].b / 2, y: r.top + side[0].b / 2, w: r.width - side[0].b, h: r.height - side[0].b, line: side[0], op: op, rad: Math.min(rad, r.height / 2), cy: r.top + r.height / 2 }); return; }
        var L = [[r.left, r.top, r.right, r.top], [r.right, r.top, r.right, r.bottom], [r.left, r.bottom, r.right, r.bottom], [r.left, r.top, r.left, r.bottom]], off = [[0, 1], [-1, 0], [0, -1], [1, 0]];
        side.forEach(function (b, i) { if (!b) return; var q = L[i], ox = off[i][0] * b.b / 2, oy = off[i][1] * b.b / 2; items.push({ k: "l", p: [q[0] + ox, q[1] + oy, q[2] + ox, q[3] + oy], line: b, op: op, cy: (q[1] + q[3]) / 2 + oy }); });
      });
    }
    function draw(svg, cs0, op0) {
      var vp = svg.getBoundingClientRect(), out = { k: "s", x: vp.left, y: vp.top, w: vp.width, h: vp.height, cy: vp.top + vp.height / 2, parts: [], op: op0 };
      if (!vp.width || !vp.height) return;
      [].slice.call(svg.querySelectorAll("text,tspan")).forEach(function (t) { if (t.children.length) [].slice.call(t.childNodes).forEach(function (n) { if (n.nodeType === 3 && n.data.trim()) { var s = d.createElementNS(svg.namespaceURI, "tspan"); n.replaceWith(s); s.append(n); } }); });
      (function walk(e, op, clip) {
        var cs = w.getComputedStyle(e), n = e.tagName.toLowerCase();
        if (cs.display === "none" || /^(defs|title|desc|clippath|symbol|marker|style)$/.test(n)) return;
        op *= +cs.opacity;
        var cp = /url\(["']?[^"')]*#([^"')]+)/.exec(cs.clipPath || ""), src = cp && svg.querySelector("#" + CSS.escape(cp[1])), kid = src && src.firstElementChild;
        var M = e.getScreenCTM && e.getScreenCTM(), mat = M && [M.a, M.b, M.c, M.d, M.e, M.f];
        if (kid && shape(kid)) clip = { d: shape(kid), m: mat };
        var sw = parseFloat(cs.strokeWidth) || 0, paint = { fill: rgba(cs.fill), stroke: sw ? rgba(cs.stroke) : null, sw: sw, dash: cs.strokeDasharray === "none" ? null : cs.strokeDasharray.split(/[,\s]+/).map(parseFloat), cap: cs.strokeLinecap, join: cs.strokeLinejoin, fo: +cs.fillOpacity, so: +cs.strokeOpacity, eo: cs.fillRule === "evenodd" };
        if (/%/.test(cs.strokeWidth)) paint.sw = 1;
        if (cs.vectorEffect === "non-scaling-stroke" && mat) paint.sw = sw / Math.sqrt(Math.abs(mat[0] * mat[3] - mat[1] * mat[2]));
        if (cs.visibility !== "hidden" && op > .01) {
          var s = shape(e);
          if (s) out.parts.push({ k: "p", d: s, m: mat, paint: paint, op: op, clip: clip });
          else if (n === "image") out.parts.push({ k: "i", e: e, href: e.href.baseVal, m: mat, x: e.x.baseVal.value, y: e.y.baseVal.value, w: e.width.baseVal.value, h: e.height.baseVal.value, op: op, clip: clip });
          else if ((n === "text" || n === "tspan") && !e.children.length && e.textContent.trim()) {
            var tx = e.textContent.replace(/\s+/g, " ").trim(), p0 = null; try { p0 = e.getStartPositionOfChar(0); } catch (x) {}
            if (p0) out.parts.push({ k: "t", t: tx, x: p0.x, y: p0.y, len: e.getComputedTextLength(), rot: e.getRotationOfChar(0), fs: parseFloat(cs.fontSize), w: face(cs.fontWeight), m: mat, paint: paint, op: op, halo: /^stroke/.test(cs.paintOrder), clip: clip });
          }
        }
        if (n !== "image") [].forEach.call(e.children, function (c) { walk(c, op, clip); });
      })(svg, op0, null);
      if (cs0.overflow !== "visible") out.cut = 1;
      items.push(out);
    }
    (function walk(e, op, inline) {
      var cs = w.getComputedStyle(e), n = e.tagName.toLowerCase();
      if (cs.display === "none") return;
      op *= +cs.opacity; if (op < .01) return;
      var show = cs.visibility !== "hidden";
      if (n === "svg") { if (show) draw(e, cs, op); return; }
      if (show && cs.display !== "contents") box(e, cs, op);
      if (n === "a" && e.href) [].forEach.call(e.getClientRects(), function (r) { if (r.width && r.height) items.push({ k: "a", href: e.href, x: r.left, y: r.top, w: r.width, h: r.height, cy: r.top + r.height / 2 }); });
      if (n === "img") { var r = e.getBoundingClientRect(); if (show && r.width) items.push({ k: "i", e: e, x: r.left, y: r.top, w: r.width, h: r.height, fit: cs.objectFit, pos: cs.objectPosition, op: op, cy: r.top + r.height / 2 }); return; }
      [].forEach.call(e.childNodes, function (c) { if (c.nodeType === 3) { if (show) text(c, cs, op); } else if (c.nodeType === 1) walk(c, op); });
    })(root, 1);
    return items;
  }
  function shape(e) {
    var g = function (k) { return e[k].baseVal.value; }, el = function (cx, cy, rx, ry) { return rx > 0 && ry > 0 ? "M" + (cx - rx) + " " + cy + "A" + rx + " " + ry + " 0 1 0 " + (cx + rx) + " " + cy + "A" + rx + " " + ry + " 0 1 0 " + (cx - rx) + " " + cy + "Z" : ""; };
    switch (e.tagName.toLowerCase()) {
      case "path": return e.getAttribute("d") || "";
      case "line": return "M" + g("x1") + " " + g("y1") + "L" + g("x2") + " " + g("y2");
      case "circle": return el(g("cx"), g("cy"), g("r"), g("r"));
      case "ellipse": return el(g("cx"), g("cy"), g("rx"), g("ry"));
      case "polyline": case "polygon": var p = [].map.call(e.points, function (q) { return q.x + " " + q.y; }); return p.length ? "M" + p.join("L") + (e.tagName.toLowerCase() === "polygon" ? "Z" : "") : "";
      case "rect": var cs = e.ownerDocument.defaultView.getComputedStyle(e), rx = parseFloat(cs.rx), ry = parseFloat(cs.ry); return round(g("x"), g("y"), g("width"), g("height"), Math.min(rx || ry || 0, g("width") / 2, g("height") / 2));
    }
    return "";
  }
  function round(x, y, w, h, r) {
    if (!(w > 0 && h > 0)) return "";
    if (!r) return "M" + x + " " + y + "h" + w + "v" + h + "h" + -w + "Z";
    var a = "a" + r + " " + r + " 0 0 1 ";
    return "M" + (x + r) + " " + y + "h" + (w - 2 * r) + a + r + " " + r + "v" + (h - 2 * r) + a + -r + " " + r + "h" + (2 * r - w) + a + -r + " " + -r + "v" + (2 * r - h) + a + r + " " + -r + "Z";
  }

  /* ── 4. 쪽 나누기. 단위는 모두 px ── */
  function blocks(art) {
    var list = [], rect = function (e) { var r = e.getBoundingClientRect(); return { y0: r.top, y1: r.bottom }; };
    var lines = function (e) {   // 문단은 줄마다 끊을 수 있다
      var r = rect(e), lh = parseFloat(e.ownerDocument.defaultView.getComputedStyle(e).lineHeight), n = Math.max(1, Math.round((r.y1 - r.y0) / lh)), h = (r.y1 - r.y0) / n, u = [];
      for (var i = 0; i < n; i++) u.push({ y0: r.y0 + i * h, y1: r.y0 + (i + 1) * h, line: 1 }); return u;
    };
    var rows = function (e, pick) {   // 목록은 항목마다 끊을 수 있다. 나란히 놓인 항목은 한 줄로 친다
      var r = rect(e), g = []; [].forEach.call(e.querySelectorAll(pick), function (c) { var q = rect(c); if (q.y1 - q.y0 < 1) return; var l = g.filter(function (x) { return q.y0 < x.b - 2 && q.y1 > x.y0 + 2; })[0]; if (l) { l.y0 = Math.min(l.y0, q.y0); l.b = Math.max(l.b, q.y1); l.keep = l.keep || /^(H\d|SUMMARY)$/.test(c.tagName); } else g.push({ y0: q.y0, b: q.y1, keep: /^(H\d|SUMMARY)$/.test(c.tagName) }); });
      g.sort(function (a, b) { return a.y0 - b.y0; }); if (!g.length) return [r];
      return g.map(function (x, i) { return { y0: i ? x.y0 : r.y0, y1: i < g.length - 1 ? g[i + 1].y0 : r.y1, fit: i < g.length - 1 ? x.b : r.y1, keep: x.keep }; });
    };
    var add = function (e, units, o) { var b = Object.assign({ e: e, units: units }, o); if (rect(e).y1 - rect(e).y0 > .5) list.push(b); };
    [].forEach.call(art.children, function (e) {
      if (e.matches(".copy")) [].forEach.call(e.children, function (c) {
        if (c.tagName === "P") add(c, lines(c), { p: 1 });
        else if (/^H\d$/.test(c.tagName)) add(c, [Object.assign(rect(c), { keep: 1 })], { head: 1 });
        // PRISM은 사진과 설명을 한 덩어리로, 원고에 놓인 순서대로 넘긴다.
        else if (c.matches(".pr-report .pr-media")) add(c, [rect(c)]);
        else if (c.matches(".pr-sources ol, .pr-section ul")) add(c, rows(c, "li"));
        else if (c.matches(".pr-bars,.pr-market,.pr-agenda,.pr-report .prism-table") && rect(c).y1 - rect(c).y0 > 950) add(c, rows(c, "li,thead,tbody tr"));
        else if (c.matches("ol.pred")) add(c, rows(c, "li"));
        else if (c.querySelector(".cases,.bars") && rect(c).y1 - rect(c).y0 > 560) add(c, rows(c, "li,figcaption"));   // 긴 표는 줄 사이에서 끊는다
        else if (c.querySelectorAll(".mp-power .pm-body").length === 2) {   // 권력지도의 두 상태는 따로 놓을 수 있다
          var q = rect(c), m = rect(c.querySelectorAll(".pm-body")[1]).y0; add(c, [{ y0: q.y0, y1: m }], { float: 1 }); add(c, [{ y0: m, y1: q.y1 }], { float: 1 });
        } else add(c, [rect(c)], { float: c.matches("figure,.mp-visual-unit,.mp-power-slot"), pic: !!c.querySelector("img") && !c.querySelector("svg") });
      });
      else if (e.matches(".mp-pdf-life")) add(e, rows(e, "h2,dl>div"), { tail: 1 });
      else if (e.matches(".mp-pdf-src")) add(e, rows(e, "summary,li,p"), { tail: 1 });
      else if (e.matches(".mp-events")) add(e, rows(e, "summary,li"), { tail: 1 });
      else if (e.matches(".mp-limits")) add(e, rows(e, "h2,li"), { tail: 1 });
      else if (e.matches(".mp-more,.mp-pdf-terms")) add(e, rows(e, "h3,a,p"), { tail: 1 });
      else if (e.matches(".mp-refs")) add(e, rows(e, "summary,h4,section>a,section>p,.mp-cite-chart"), { tail: 1 });
      else add(e, [rect(e)], { tail: 1 });
    });
    return list;
  }
  /* 마지막 쪽에 몇 줄만 남으면 아래 여백을 조금 줄여 앞쪽에 담아 본다 */
  function plan(list) {
    var a = lay(list, 0), tail = a[a.length - 1].reduce(function (m, f) { return Math.max(m, f.at + (f.y1 - f.y0) * f.k); }, 0);
    for (var more = 4; a.length > 1 && tail < 260 && more <= 12; more += 4) { var b = lay(list, more); if (b.length < a.length) return b; }
    return a;
  }
  function lay(list, more) {
    var H1 = (A4[1] - TOP1 - BOTTOM + more) / S, H = (A4[1] - TOP - BOTTOM + more) / S, pages = [[]], y = 0, held = [], prev = null;
    var room = function () { return pages.length > 1 ? H : H1; }, page = function () { return pages[pages.length - 1]; };
    var GAP = 30, last = function () { return y; };
    var set = function (b, u0, u1, k) { page().push({ e: b.e, y0: u0.y0, y1: u1.y1, at: y, k: k || 1 }); y += (u1.y1 - u0.y0) * (k || 1); };
    var turn = function () { pages.push([]); y = 0; prev = null; flush(); };
    var flush = function () { while (held.length) { var b = held[0], u = b.units[0], h = u.y1 - u.y0, g = y ? GAP : 0, k = Math.min(1, room() / h); if (y && y + g + h > room()) return; held.shift(); y += g; set(b, u, u, k); prev = { float: 1 }; } };
    var gap = function (b) { if (!y) return 0; if (!prev || prev.float || !prev.y1 || prev.y1 > b.units[0].y0) return GAP; var v = Math.max(0, b.units[0].y0 - prev.y1); v = v > 60 ? b.head ? 34 : 22 : v; return more && b.tail ? v * .7 : v; };
    list.forEach(function (b, n) {
      var U = b.units, i = 0, g = gap(b), next = list[n + 1];
      if (b.tail && held.length) { while (held.length) turn(); g = gap(b); }
      if (b.float) {
        var h = U[0].y1 - U[0].y0, left = room() - y - g, k = 1;
        if (!held.length && b.pic && h > left && h * .84 <= left) k = left / h;
        if (held.length || h * k > left + .5) { held.push(b); return; }
        y += g; set(b, U[0], U[0], k); prev = { y1: U[0].y1 }; return;
      }
      if (b.p) {
        while (i < U.length) {
          var lh = U[0].y1 - U[0].y0, fit = Math.floor((room() - y - g + .5) / lh), rest = U.length - i;
          if (fit < rest) { if (rest - fit < 2) fit = rest - 2; if (fit < 2) fit = 0; }
          if (fit >= rest) fit = rest;
          if (!fit) { if (!y) fit = Math.min(rest, 2); else { turn(); g = y ? GAP : 0; continue; } }
          y += g; set(b, U[i], U[i + fit - 1]); i += fit; g = 0;
          if (i < U.length) { turn(); g = y ? GAP : 0; }
        }
        prev = { y1: U[U.length - 1].y1 }; return;
      }
      while (i < U.length) {
        var j = i; while (U[j].keep && j < U.length - 1) j++;   // 제목은 다음 항목과 붙여 둔다
        var need = (U[j].fit || U[j].y1) - U[i].y0;
        if (U[j].keep && next) need += Math.max(0, next.units[0].y0 - U[j].y1) + (next.p ? Math.min(2, next.units.length) * (next.units[0].y1 - next.units[0].y0) : next.float ? 0 : Math.min(300, next.units[0].y1 - next.units[0].y0));
        if (b.head && next && next.e.matches(".pr-report .pr-media")) need = next.units[0].y1 - U[i].y0;
        // 보고서의 절 이름과 기사 제목이 이어지면 첫 두 줄까지 같은 쪽에 둔다.
        if (b.head && next && next.head && b.e.matches(".pr-section h2") && list[n + 2]) {
          var after = list[n + 2].units;
          need = after[Math.min(after.length - 1, 1)].y1 - U[i].y0;
        }
        if (y && y + g + need > room()) { turn(); g = y ? GAP : 0; }
        y += g; g = 0;
        var tall = U[j].y1 - U[i].y0, m = tall > room() ? room() / tall : 1;
        set(b, U[i], U[j], m); i = j + 1;
      }
      prev = { y1: U[U.length - 1].y1 };
    });
    while (held.length) turn();
    return pages.filter(function (p) { return p.length; });
  }

  /* ── 5. PDF로 옮기기 ── */
  function write(art, pages, faces, info, tell) {
    var P = window.PDFLib, doc, font = {}, cmap = {}, pics = new Map(), n = function (v) { return P.PDFNumber.of(Math.round(v * 1000) / 1000); };
    var op = function (name, args) { return P.PDFOperator.of(name, args); };
    var items = new Map(), at = function (e) { if (!items.has(e)) items.set(e, measure(e)); return items.get(e); };
    /* 그림: 인쇄에 넉넉한 230dpi로 줄여 넣는다 */
    function picture(it, wpt) {
      var key = (it.e.currentSrc || it.e.src || it.href) + "|" + Math.round(wpt);
      if (pics.has(key)) return pics.get(key);
      var d = it.e.ownerDocument, job = (it.href ? new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = new URL(it.href, d.baseURI).href; }) : Promise.resolve(it.e)).then(function (im) {
        var svg = /\.svg(\?|$)/.test(im.src), iw = im.naturalWidth, ih = im.naturalHeight, max = Math.ceil(wpt / 72 * (svg ? 600 : 230)), k = svg ? max / iw : Math.min(1, max / iw), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k));
        var x = c.getContext("2d"); x.imageSmoothingQuality = "high"; if (!svg) { x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); } x.drawImage(im, 0, 0, c.width, c.height);
        return new Promise(function (ok, no) { c.toBlob(function (b) { b ? ok(b.arrayBuffer()) : no(Error("그림")); }, svg ? "image/png" : "image/jpeg", .88); }).then(function (b) { return svg ? doc.embedPng(b) : doc.embedJpg(b); }).then(function (x) { return { x: x, r: iw / ih }; });
      });
      pics.set(key, job); return job;
    }
    var state = function (page, a) { if (a > .995) return []; var k = "GA" + Math.round(a * 100); page.node.setExtGState(P.PDFName.of(k), doc.context.obj({ Type: "ExtGState", ca: a, CA: a })); return [op("gs", ["/" + k])]; };
    var fill = function (c) { return op("rg", c.c.map(n)); }, pen = function (c) { return op("RG", c.c.map(n)); }, cm = function (m) { return op("cm", m.map(n)); };
    /* SVG 경로를 PDF 경로로. 호는 곡선으로 바꾼다 */
    function trace(dd) {
      var t = dd.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [], out = [], i = 0, c = "", x = 0, y = 0, sx = 0, sy = 0, px, py, was = "";
      var num = function () { return +t[i++]; }, flag = function () { var v = t[i]; if (v.length > 1 && /^[01]/.test(v)) { t[i] = v.slice(1); return +v[0]; } i++; return +v; };
      var L = function (a, b) { x = a; y = b; out.push(op("l", [n(a), n(b)])); }, C = function (a, b, e, f, g, h) { out.push(op("c", [a, b, e, f, g, h].map(n))); px = e; py = f; x = g; y = h; };
      while (i < t.length) {
        if (/[a-z]/i.test(t[i])) c = t[i++]; else if (c === "M") c = "L"; else if (c === "m") c = "l"; else if (/z/i.test(c)) break;
        var r = c === c.toLowerCase(), ox = r ? x : 0, oy = r ? y : 0, a, b, e, f, g, h, q;
        switch (c.toUpperCase()) {
          case "M": x = ox + num(); y = oy + num(); sx = x; sy = y; out.push(op("m", [n(x), n(y)])); break;
          case "L": a = ox + num(); L(a, oy + num()); break;
          case "H": L(ox + num(), y); break;
          case "V": L(x, oy + num()); break;
          case "C": a = ox + num(); b = oy + num(); e = ox + num(); f = oy + num(); g = ox + num(); C(a, b, e, f, g, oy + num()); break;
          case "S": q = /[cs]/i.test(was); a = q ? 2 * x - px : x; b = q ? 2 * y - py : y; e = ox + num(); f = oy + num(); g = ox + num(); C(a, b, e, f, g, oy + num()); break;
          case "Q": case "T": q = /[qt]/i.test(was); if (c.toUpperCase() === "Q") { a = ox + num(); b = oy + num(); } else { a = q ? 2 * x - px : x; b = q ? 2 * y - py : y; } g = ox + num(); h = oy + num(); C(x + 2 / 3 * (a - x), y + 2 / 3 * (b - y), g + 2 / 3 * (a - g), h + 2 / 3 * (b - h), g, h); px = a; py = b; break;
          case "A": a = Math.abs(num()); b = Math.abs(num()); e = num() * Math.PI / 180; f = flag(); g = flag(); h = ox + num(); q = oy + num(); arc(a, b, e, f, g, h, q); break;
          case "Z": out.push(op("h")); x = sx; y = sy; break;
          default: return out;
        }
        was = c;
      }
      function arc(rx, ry, ph, big, sweep, ex, ey) {
        if (!rx || !ry || (ex === x && ey === y)) { L(ex, ey); return; }
        var co = Math.cos(ph), si = Math.sin(ph), dx = (x - ex) / 2, dy = (y - ey) / 2, u = co * dx + si * dy, v = -si * dx + co * dy, z = u * u / (rx * rx) + v * v / (ry * ry); if (z > 1) { rx *= Math.sqrt(z); ry *= Math.sqrt(z); }
        var k = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * v * v - ry * ry * u * u) / (rx * rx * v * v + ry * ry * u * u))) * (big === sweep ? -1 : 1), cu = k * rx * v / ry, cv = -k * ry * u / rx, cx = co * cu - si * cv + (x + ex) / 2, cy = si * cu + co * cv + (y + ey) / 2;
        var t0 = Math.atan2((v - cv) / ry, (u - cu) / rx), t1 = Math.atan2((-v - cv) / ry, (-u - cu) / rx), dt = t1 - t0; if (sweep && dt < 0) dt += 2 * Math.PI; if (!sweep && dt > 0) dt -= 2 * Math.PI;
        var m = Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-6), s = dt / m, l = 4 / 3 * Math.tan(s / 4), pt = function (w, o) { var p = Math.cos(w) - o * Math.sin(w), q = Math.sin(w) + o * Math.cos(w); return [co * rx * p - si * ry * q + cx, si * rx * p + co * ry * q + cy]; };
        for (var j = 0; j < m; j++) { var w0 = t0 + j * s, w1 = w0 + s, p1 = pt(w0, l), p2 = pt(w1, -l), p3 = j === m - 1 ? [ex, ey] : pt(w1, 0); C(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]); }
      }
      return out;
    }
    var line = function (b) { return [pen(b.c), op("w", [n(b.b)])].concat(b.st === "dotted" ? [op("d", [doc.context.obj([b.b, b.b * 1.6]), n(0)])] : b.st === "dashed" ? [op("d", [doc.context.obj([b.b * 3, b.b * 2.4]), n(0)])] : []); };
    /* 글자. m은 px 좌표를 쪽의 좌표로 옮기는 행렬이다(아래로 갈수록 커지는 좌표라 글자는 다시 뒤집는다) */
    var CB = new Map(), natural = function (t, w, fs) { return font[w].widthOfTextAtSize(t, fs); };
    function letters(page, t, x, y, fs, w, tc, paint) {
      var ok = [].every.call(Array.from(t), function (c) { return c === " " || cmap[w](c.codePointAt(0)); });
      if (!ok) return null;
      var book = CB.get(page) || {}; CB.set(page, book); var key = book[w] = book[w] || page.node.newFontDictionary("F" + w, font[w].ref);
      return paint.concat([op("BT"), op("Tf", [key, n(fs)]), op("Tc", [n(tc)]), op("Tm", [1, 0, 0, -1, x, y].map(n)), op("Tj", [font[w].encodeText(t)]), op("ET")]);
    }
    /* 글꼴에 없는 글자(한자, 다른 나라 글자)는 그 낱말만 또렷한 그림으로 넣는다 */
    function stamp(t, fs, w, col) {
      var k = 6, c = document.createElement("canvas"), x = c.getContext("2d"), f = w + " " + fs * k + "px 'Pretendard Variable','Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif"; x.font = f;
      c.width = Math.ceil(x.measureText(t).width) + 2 * k; c.height = Math.ceil(fs * k * 1.6); x.font = f; x.fillStyle = "rgb(" + col.c.map(function (v) { return Math.round(v * 255); }) + ")"; x.fillText(t, k, fs * k * 1.15);
      return new Promise(function (ok) { c.toBlob(function (b) { ok(b.arrayBuffer()); }, "image/png"); }).then(function (b) { return doc.embedPng(b); }).then(function (p) { return { p: p, w: c.width / k, h: c.height / k, dx: -1, dy: -fs * 1.15 }; });
    }
    var place = function (page, img, x, y, w, h) { var key = page.node.newXObject("I", img.ref); return [op("q"), cm([w, 0, 0, -h, x, y + h]), op("Do", [key]), op("Q")]; };
    async function part(page, it, clipTo) {
      var o = [op("q")].concat(state(page, it.op == null ? 1 : it.op * (it.col ? it.col.a : it.line ? it.line.c.a : 1)));
      if (it.k === "r") o = o.concat(it.line ? line(it.line) : [fill(it.col)], trace(round(it.x, it.y, it.w, it.h, it.rad || 0)), [op(it.line ? "S" : "f")]);
      else if (it.k === "l") o = o.concat(line(it.line), [op("m", [n(it.p[0]), n(it.p[1])]), op("l", [n(it.p[2]), n(it.p[3])]), op("S")]);
      else if (it.k === "t") {
        var bare = it.t.trimEnd(), a = Array.from(bare), tc = a.length > 1 ? (it.last - it.x - natural(a.slice(0, -1).join(""), it.w, it.fs)) / (a.length - 1) : 0, L = letters(page, it.t, it.x, it.y, it.fs, it.w, tc, [fill(it.col)]);
        if (L) o = o.concat(L); else { var s = await stamp(bare, it.fs, it.w, it.col), kk = (it.x1 - it.x) / (s.w - 2); o = o.concat(place(page, s.p, it.x + s.dx, it.y + s.dy, s.w * kk, s.h)); }
      } else if (it.k === "i") {
        var im = await picture(it, it.w * S), bw = it.w, bh = it.h, w = bw, h = bh, x = it.x, y = it.y, wide = im.r > bw / bh, pos = (it.pos || "50% 50%").split(" ").map(function (v) { return /%/.test(v) ? parseFloat(v) / 100 : .5; });
        if (it.fit === "cover" ? wide : it.fit === "contain" ? !wide : 0) w = bh * im.r; else if (it.fit === "cover" || it.fit === "contain") h = bw / im.r;
        x += (bw - w) * pos[0]; y += (bh - h) * (pos[1] == null ? .5 : pos[1]);
        o = o.concat(trace(round(it.x, it.y, bw, bh, 0)), [op("W"), op("n")], place(page, im.x, x, y, w, h));
      } else if (it.k === "s") {
        if (it.cut) o = o.concat(trace(round(it.x, it.y, it.w, it.h, 0)), [op("W"), op("n")]);
        for (var q of it.parts) {
          o.push(op("q")); if (q.clip) { var back = invert(q.clip.m); o = o.concat([cm(q.clip.m)], trace(q.clip.d), [op("W"), op("n"), cm(back)]); }
          o.push(cm(q.m)); var pt = q.paint || {}, f = seenColor(pt.fill), st = seenColor(pt.stroke), pre = f ? [fill(pt.fill)] : [];
          if (st) pre = pre.concat([pen(pt.stroke), op("w", [n(pt.sw)]), op("J", [n({ round: 1, square: 2 }[pt.cap] || 0)]), op("j", [n({ round: 1, bevel: 2 }[pt.join] || 0)])], pt.dash && pt.dash.some(function (v) { return v > 0; }) ? [op("d", [doc.context.obj(pt.dash), n(0)])] : []);
          var fa = q.op * (f ? pt.fill.a * pt.fo : 1), sa = q.op * (st ? pt.stroke.a * pt.so : 1);
          if (q.k === "p" && (f || st)) {
            var path = trace(q.d);
            if (f) o = o.concat([op("q")], state(page, fa), pre, path, [op(pt.eo ? "f*" : "f"), op("Q")]);
            if (st) o = o.concat([op("q")], state(page, sa), pre, path, [op("S"), op("Q")]);
          } else if (q.k === "i") { var g = await picture(q, 120); var r = Math.min(q.w / g.r, q.h) , gw = r * g.r; o = o.concat(state(page, q.op), place(page, g.x, q.x + (q.w - gw) / 2, q.y + (q.h - r) / 2, gw, r)); }
          else if (q.k === "t" && (f || st)) {
            var cnt = Array.from(q.t).length, c2 = cnt > 1 ? (q.len - natural(q.t, q.w, q.fs)) / cnt : 0, turn = q.rot * Math.PI / 180;
            if (q.rot) o.push(cm([1, 0, 0, 1, q.x, q.y]), cm([Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn), 0, 0]), cm([1, 0, 0, 1, -q.x, -q.y]));
            o = o.concat(state(page, fa));
            var one = function (mode) { return letters(page, q.t, q.x, q.y, q.fs, q.w, c2, pre.concat([op("Tr", [n(mode)])])); }, a1 = one(st ? 1 : 0);
            if (!a1) { var sm = await stamp(q.t, q.fs, q.w, pt.fill || pt.stroke); o = o.concat(place(page, sm.p, q.x + sm.dx, q.y + sm.dy, sm.w * q.len / (sm.w - 2), sm.h)); }
            else if (st && f) o = o.concat(q.halo ? a1 : one(0), q.halo ? one(0) : a1); else o = o.concat(a1);
          }
          o.push(op("Q"));
        }
      }
      o.push(op("Q")); page.pushOperators.apply(page, o);
    }
    function invert(m) { var k = m[0] * m[3] - m[1] * m[2]; return [m[3] / k, -m[1] / k, -m[2] / k, m[0] / k, (m[2] * m[5] - m[3] * m[4]) / k, (m[1] * m[4] - m[0] * m[5]) / k]; }
    function plain(page, t, x, y, fs, w, c, right) {   // 쪽 머리와 발
      var ks = Array.from(t).filter(function (ch) { return ch === " " || cmap[w](ch.codePointAt(0)); }).join(""), wd = natural(ks, w, fs); if (right) x -= wd;
      page.pushOperators.apply(page, [op("q"), cm([1, 0, 0, -1, 0, 2 * y])].concat(letters(page, ks, x, y, fs, w, 0, [fill({ c: c })]), [op("Q")])); return wd;
    }
    function link(page, href, x0, y0, x1, y1) {
      page.node.addAnnot(doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [x0, y0, x1, y1], Border: [0, 0, 0], F: 4, A: { Type: "Action", S: "URI", URI: P.PDFString.of(encodeURI(decodeURI(href))) } })));
    }
    return (async function () {
      doc = await P.PDFDocument.create(); doc.registerFontkit(window.fontkit);
      for (var x of faces) { font[x[0]] = await doc.embedFont(x[1], { subset: true, features: { kern: false, liga: false, calt: false } }); (function (k, set) { cmap[k] = function (c) { return set.has(c); }; })(x[0], new Set(font[x[0]].getCharacterSet())); }
      doc.setTitle(info.title, { showInWindowTitleBar: true }); doc.setAuthor("MetaPolitics"); doc.setCreator("MetaPolitics"); doc.setProducer("MetaPolitics"); doc.setLanguage("ko-KR"); doc.setSubject(info.topic || "");
      var L = art.getBoundingClientRect().left, GRAY = [.42, .46, .5], INK = [.09, .11, .13];
      for (var p = 0; p < pages.length; p++) {
        var page = doc.addPage(A4), top = p ? TOP : TOP1;
        for (var fr of pages[p]) {
          var k = S * fr.k, x0 = SIDE + (A4[0] - SIDE * 2) * (1 - fr.k) / 2, yy = A4[1] - top - fr.at * S, whole = at(fr.e).filter(function (it) { return it.cy >= fr.y0 - .5 && it.cy < fr.y1 + .5; });
          page.pushOperators(op("q"), cm([k, 0, 0, -k, x0 - L * k, yy + fr.y0 * k]));
          for (var it of whole) if (it.k !== "a" && !(p && !fr.at && it.k === "l" && it.p[1] === it.p[3] && it.cy < fr.y0 + 3 && !fr.e.matches(".mp-visual-unit,.mp-power-slot"))) await part(page, it);   // 쪽 맨 위에서는 단락을 가르는 선이 머리 선과 겹친다
          page.pushOperators(op("Q"));
          for (var ln of whole) if (ln.k === "a" && /^https?:/.test(ln.href)) { try { link(page, ln.href.replace(/\?pdf#/, "#"), x0 + (ln.x - L) * k, yy - (ln.y + ln.h - fr.y0) * k, x0 + (ln.x + ln.w - L) * k, yy - (ln.y - fr.y0) * k); } catch (e) {} }
        }
        if (p) {
          var bw = plain(page, WHO ? "MetaPolitics PROFILE" : "MetaPolitics", SIDE, A4[1] - 44, 8.5, 700, INK); bw += 9 + plain(page, info.day, SIDE + bw + 9, A4[1] - 44, 8, 400, GRAY); var max = A4[0] - SIDE * 2 - bw - 24, t = info.title;
          if (natural(safe(t), 400, 8) > max) { while (t && natural(safe(t) + "…", 400, 8) > max) t = t.slice(0, -1); t = t.trimEnd() + "…"; }
          plain(page, t, A4[0] - SIDE, A4[1] - 44, 8, 400, GRAY, true);
          page.pushOperators(op("q"), op("RG", [.80, .83, .86].map(n)), op("w", [n(.5)]), op("m", [n(SIDE), n(A4[1] - 52)]), op("l", [n(A4[0] - SIDE), n(A4[1] - 52)]), op("S"), op("Q"));
        }
        var fx = SIDE + 12 + plain(page, info.right || "MetaPolitics", SIDE, FOOT, 7.6, 400, GRAY);
        if (p === pages.length - 1) link(page, info.url, fx, FOOT - 3, fx + plain(page, info.url.replace(/^https?:\/\//, ""), fx, FOOT, 7.6, 400, GRAY), FOOT + 9);
        plain(page, (p + 1) + " / " + pages.length, A4[0] - SIDE, FOOT, 8, 500, INK, true);
        tell(.35 + .6 * (p + 1) / pages.length); await wait(0);
      }
      return doc.save();
    })();
    function safe(t) { return Array.from(t).filter(function (ch) { return ch === " " || cmap[400](ch.codePointAt(0)); }).join(""); }
  }

  async function press(art, faces, info, tell, name) {
    var pages = plan(blocks(art)); tell(.35);
    var bytes = await write(art, pages, faces, info, tell); tell(1);
    return { file: new File([bytes], name.replace(/[\\/:*?"<>|#&{}~]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 84) + ".pdf", { type: "application/pdf" }), pages: pages.length };
  }
  /* route: "article/2026-12-30/1" 꼴. 인물 글에서는 쓰지 않는다. tell: 0에서 1까지 진행을 알린다 */
  window.MP_PDF = async function (route, tell) {
    tell = tell || function () {};
    if (WHO) {
      var fr = null;
      try {
        var g = await Promise.all([load(), stage(route)]); fr = g[1]; tell(.25);
        var q = fr.contentDocument, name = q.querySelector(".hero .who").textContent.trim(), at = q.querySelector(".hero small").textContent, m = /(\d{4})년 (\d+)월 (\d+)일/.exec(at), link = q.querySelector("link[rel=canonical]");
        var inf = { title: q.querySelector(".hero h1").textContent.trim(), topic: name, day: m ? m[0] + " 기준" : "", date: m ? m[1] : String(new Date().getFullYear()), url: link ? link.href : location.origin + location.pathname };
        return await press(await dress(fr, g[0], inf), g[0], inf, tell, "MetaPolitics PROFILE " + name.split("·")[0].trim() + " " + inf.title);
      } finally { if (fr) fr.remove(); }
    }
    var date = (/20\d\d-\d\d-\d\d/.exec(route) || [""])[0], seat = route.split("/"), here = document.querySelector("article.story"), frame = null;
    var prism = seat[0] === "prism";
    var data = prism ? Promise.resolve(null) : fetch("data/" + date + ".json", {}).then(function (r) { return r.json(); }).then(function (j) {
      return seat[0] === "article" ? j.issue.stories[seat[2] - 1] : seat[0] === "wire" ? [].concat(j.wire.items, j.wire.older || []).filter(function (s) { return s.id === seat[2]; })[0] : null;
    }).catch(function () { return null; });
    try {
      var got = await Promise.all([load(), stage(route, here && here.querySelector(".mp-power")), data]); frame = got[1]; tell(.25);
      var D = date.split("-"), d = frame.contentDocument, h1 = d.querySelector("article.story h1"), kick = d.querySelector("article.story .kicker span");
      var info = { title: h1.textContent.replace(/\s+/g, " ").trim(), topic: kick ? kick.textContent : "", day: D[0] + "년 " + +D[1] + "월 " + +D[2] + "일 " + "일월화수목금토"[new Date(date + "T00:00:00Z").getUTCDay()] + "요일", terms: got[2] && got[2].terms, url: location.origin + location.pathname + "#" + route };
      if (prism) {
        info.topic = "PRISM";
        info.url = "https://yonseij.github.io/metapolitics/" + route + "/";
      }
      return await press(await dress(frame, got[0], info), got[0], info, tell, "MetaPolitics " + date + " " + info.title);
    } finally { if (frame) frame.remove(); }
  };
})();
