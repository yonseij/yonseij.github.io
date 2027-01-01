/* 권력지도(POWER MAP). 기사 본문 사이에 끼우는 인터랙티브 시각자료의 공통 화면.
   - 지도 내용은 기사 자료(data/<날짜>.json)의 그 기사 power 칸에 있다. 원고와 함께 접수, 대조, 발행된다. 양식과 검사는 편집국 도구 desk.mjs에 있다.
   - 도구가 생기기 전에 만든 첫 지도만 power/index.json의 maps가 가리키는 파일에 있다.
   - 전체 끄기: power/index.json의 off를 true로.
   - 자료를 받지 못하거나 문단을 찾지 못하면 아무것도 넣지 않는다. 본문은 그대로 읽힌다.
   - 행위자는 여섯 자리(결정, 견제, 열쇠, 배경, 집행, 상대)에 놓고, 선은 허용된 짝 사이에만 긋는다. 좌표는 plan()이 정한다. 짝과 글자 수 한도를 바꾸면 도구의 검사도 함께 고친다. */
(function () {
  "use strict";
  var me = document.currentScript, base = me ? me.src.replace(/power\.js.*$/, "") : "/metapolitics/power/", ver = me && /\?.*/.exec(me.src) || "";
  var NS = "http://www.w3.org/2000/svg", root = base.replace(/power\/$/, ""), list = null, days = null, cache = {}, busy = "", seq = 0;

  function el(tag, attr, kids) {
    var n = document.createElement(tag);
    for (var k in attr || {}) k === "on" ? Object.keys(attr.on).forEach(function (e) { n.addEventListener(e, attr.on[e]); }) : attr[k] != null && attr[k] !== false && n.setAttribute(k, attr[k] === true ? "" : attr[k]);
    [].concat(kids == null ? [] : kids).forEach(function (c) { c != null && c !== false && n.append(c); });
    return n;
  }
  function sv(tag, attr, kids) {
    var n = document.createElementNS(NS, tag);
    for (var k in attr || {}) attr[k] != null && n.setAttribute(k, attr[k]);
    [].concat(kids == null ? [] : kids).forEach(function (c) { c != null && n.append(c); });
    return n;
  }
  function get(url, fresh) { return fetch(url, fresh ? { cache: "no-cache" } : {}).then(function (r) { if (!r.ok) throw Error(r.status); return r.json(); }); }

  /* 자리와 선의 좌표. 넓은 화면은 두 줄 세 칸, 좁은 화면은 위에서 아래로 놓는다 */
  function plan(D, wide) {
    var ids = {}, P = {}, has = function (k) { return !!P[k]; }, pk = function (by) { return ["결정", "견제", "열쇠", "배경", "집행", "상대"].filter(function (s) { return by.indexOf(s) >= 0; }).join(""); };
    var add = function (L) { Object.keys(L || {}).forEach(function (k) { var by = L[k].by; if (!by || ids[k]) return; ids[k] = by; (P[pk(by)] = P[pk(by)] || []).push(k); }); };
    ["formal", "actual"].forEach(function (m) { add(D[m].lines); (D.times || []).concat(D.ifs || []).forEach(function (s) { add(s[m] && s[m].lines); }); });
    var N = D.nodes, low = N["열쇠"] || N["배경"], right = N["집행"] || N["상대"], cK = has("결정열쇠"), cB = has("결정배경"), cS = has("결정상대"), nodes, size, out = {};
    var a = cB ? 44 : 1, b = cK ? 286 : 329, up = wide || low ? 0 : 111;
    if (wide) { nodes = { "견제": [1, 1, 150, 176], "결정": [250, 1, 150, 176], "집행": [499, 1, 150, 176], "열쇠": [1, 256, 150, 60], "배경": [250, 256, 150, 60], "상대": [499, 256, 150, 60] }; size = [right ? 0 : -125, 0, 650, low || N["상대"] ? 318 : 179]; }
    else { nodes = { "배경": [1, 1, 118, 56], "열쇠": [185, 1, 144, 56], "견제": [a, 112, b - a, 56], "결정": [1, 270, 328, 92], "집행": [1, 423, 132, 56], "상대": [197, 423, 132, 56] }; size = [0, up, 330, (right ? 480 : 364) - up]; }
    var ys = [[89], [58, 122], [32, 91, 150]];
    Object.keys(ids).forEach(function (k) {
      var by = ids[k], p = pk(by), n = P[p].length, i = P[p].indexOf(k), d, at, q;   /* at: [x, y, 정렬, 꼴]. mid 가운데 y에 두 줄, split 선 위아래, join 한 줄, up 선 위 */
      if (wide) switch (p) {
        case "결정견제": q = ys[n - 1][i]; d = [[151, q], [250, q]]; at = [200, q, "middle", "split"]; if (by[0] === "결정") d.reverse(); break;
        case "결정집행": q = ys[n - 1][i]; d = [[400, q], [499, q]]; at = [449, q, "middle", "split"]; if (by[0] === "집행") d.reverse(); break;
        case "집행상대": d = [[545, 177], [545, 256]]; at = [556, 221, "start", "mid"]; if (by[0] === "상대") d.reverse(); break;
        case "견제열쇠": d = [[50, 256], [50, 177]]; at = [61, cK ? 207 : 221, "start", cK ? "mid" : "join"]; if (by[0] === "견제") d.reverse(); break;
        case "열쇠배경": d = [[250, 286], [151, 286]]; at = [200, 286, "middle", "split"]; if (by[0] === "열쇠") d.reverse(); break;
        case "결정상대": d = [[515, 256], [515, 236], [375, 236], [375, 177]]; at = [445, 226, "middle", "up"]; if (by[0] === "결정") d.reverse(); break;
        case "결정열쇠": d = [[125, 256], [125, 236], [272, 236], [272, 177]]; at = [199, 226, "middle", "up"]; if (by[0] === "결정") d.reverse(); break;
        case "결정배경": d = [[325, 256], [325, 177]]; at = cS ? [314, 217, "end", "mid"] : [336, 217, "start", "mid"]; if (by[0] === "결정") d.reverse(); break;
      } else switch (p) {
        case "결정견제": q = a + 17 + i * (b - a) / n; d = [[q, 168], [q, 270]]; at = [q + 11, 218, "start", "mid"]; if (by[0] === "결정") d.reverse(); break;
        case "결정집행": q = n > 1 ? [20, 112][i] : 44; d = [[q, 362], [q, 423]]; at = [q + 12, 392, "start", "mid"]; if (by[0] === "집행") d.reverse(); break;
        case "집행상대": d = [[133, 451], [197, 451]]; at = [165, 451, "middle", "split"]; if (by[0] === "상대") d.reverse(); break;
        case "견제열쇠": q = cK ? 205 : 300; d = [[q, 57], [q, 112]]; at = [q - 11, cK || cB ? 84 : 89, "end", cK || cB ? "mid" : "join"]; if (by[0] === "견제") d.reverse(); break;
        case "열쇠배경": d = [[185, 29], [119, 29]].reverse(); at = [152, 29, "middle", "split"]; if (by[0] === "열쇠") d.reverse(); break;
        case "결정상대": d = [[296, 423], [296, 362]]; at = [285, 392, "end", "mid"]; if (by[0] === "결정") d.reverse(); break;
        case "결정열쇠": d = [[312, 57], [312, 270]]; at = [302, 84, "end", "mid"]; if (by[0] === "결정") d.reverse(); break;
        case "결정배경": d = [[20, 57], [20, 270]]; at = [31, 84, "start", "mid"]; if (by[0] === "결정") d.reverse(); break;
      }
      if (d) out[k] = { d: d, at: at };
    });
    return { size: size, nodes: nodes, lines: out };
  }
  function rows(t, at) {
    var y = at[1];
    if (at[3] === "join") return [[t.join(" "), y]];
    if (at[3] === "split") return t.map(function (s, i) { return [s, i ? y + 21 : y - 9]; });
    if (at[3] === "up") return t.map(function (s, i) { return [s, y - (t.length - 1 - i) * 16]; });
    return t.map(function (s, i) { return [s, y + 4 + (i - (t.length - 1) / 2) * 16]; });
  }

  /* 선 하나. 끝 모양: go 화살촉, stop 막힌 끝. cut이면 가운데를 끊는다 */
  function draw(d, o) {
    var p = d.map(function (q) { return q.slice(); }), n = p.length, a = p[n - 2], b = p[n - 1], w = o.w || 2, g = sv("g", {});
    var L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, r = 4.5 + w * 1.1, tip = [b[0] - ux * 2, b[1] - uy * 2];
    p[n - 1] = o.end === "go" ? [tip[0] - ux * r * 1.3, tip[1] - uy * r * 1.3] : [b[0] - ux * 5, b[1] - uy * 5];
    var paths = [p];
    if (o.cut) {
      var j = p.slice(1).map(function (q, i) { return Math.hypot(q[0] - p[i][0], q[1] - p[i][1]); }).reduce(function (m, v, i, z) { return v > z[m] ? i : m; }, 0), A = p[j], B = p[j + 1], m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], l = Math.hypot(B[0] - A[0], B[1] - A[1]), x = (B[0] - A[0]) / l * 9, y = (B[1] - A[1]) / l * 9;
      paths = [p.slice(0, j + 1).concat([[m[0] - x, m[1] - y]]), [[m[0] + x, m[1] + y]].concat(p.slice(j + 1))];
      [-1, 1].forEach(function (s) {   /* 끊긴 자리의 빗금 */
        var c = [m[0] + s * x, m[1] + s * y], k = l && Math.abs(x) > Math.abs(y);
        g.append(sv("path", { d: k ? "M" + (c[0] - 3) + " " + (c[1] + 6) + "L" + (c[0] + 3) + " " + (c[1] - 6) : "M" + (c[0] - 6) + " " + (c[1] + 3) + "L" + (c[0] + 6) + " " + (c[1] - 3), "stroke-width": 1.6, "class": "pm-ln" }));
      });
    }
    paths.forEach(function (q) { g.append(sv("path", { d: "M" + q.map(function (c) { return c.join(" "); }).join("L"), "stroke-width": w, "stroke-dasharray": o.dot ? "1 " + (w + 4) : null, "stroke-linecap": o.dot ? "round" : "butt", "stroke-linejoin": "round", "class": "pm-ln" })); });
    if (o.end === "go") g.append(sv("path", { d: "M" + tip.join(" ") + "L" + [tip[0] - ux * r * 1.5 - uy * r * .8, tip[1] - uy * r * 1.5 + ux * r * .8].join(" ") + "L" + [tip[0] - ux * r * 1.5 + uy * r * .8, tip[1] - uy * r * 1.5 - ux * r * .8].join(" ") + "z", "class": "pm-hd" }));
    else { var h = 8 + w * .6, e = [b[0] - ux * 5, b[1] - uy * 5]; g.append(sv("path", { d: "M" + (e[0] - uy * h) + " " + (e[1] + ux * h) + "L" + (e[0] + uy * h) + " " + (e[1] - ux * h), "stroke-width": 3 + w * .3, "class": "pm-ln" })); }
    return g;
  }
  function sample(o) { return sv("svg", { viewBox: "0 0 44 20", width: 44, height: 20, "aria-hidden": "true" }, draw([[1, 10], [43, 10]], o)); }

  function build(D, story) {
    var S = { mode: "formal", at: "now", node: null, big: false }, uid = "pm" + ++seq, home, back, was;
    var states = {}, T = D.times || [], F = D.ifs || [], asof = when(D.asof), facts = D.facts.map(function (f) { var s = story && story.sources[f[1] - 1]; return s ? [f[0], s[0], s[2]] : f; });
    T.forEach(function (t, i) { states["t" + i] = Object.assign({ tag: t.when }, t); }); F.forEach(function (t, i) { states["f" + i] = Object.assign({ tag: "가정한 상황", name: t.tab, guess: true }, t); });
    var bar = T.map(function (t, i) { return { id: "t" + i, tab: t.tab, next: t.when === "예정" }; }), at0 = bar.filter(function (t) { return !t.next; }).length; bar.splice(at0, 0, { id: "now", tab: "지금" });
    var tag = el("p", { "class": "pm-tag" }, [el("b", { lang: "en" }, "POWER MAP"), " 권력지도"]);
    var grow = el("button", { type: "button", "class": "pm-grow", on: { click: function () { S.big ? close() : open(); } } }, "크게 보기");
    var title = el("figcaption", { id: uid + "t" }, D.title), lead = el("p", { "class": "pm-lead" }, D.lead);
    var modes = el("div", { "class": "pm-modes", role: "group", "aria-label": "보기 방식" }, ["formal", "actual"].map(function (m) {
      return el("button", { type: "button", "data-m": m, on: { click: function () { S.mode = m; paint(); } } }, m === "formal" ? "공식 권력" : "실질 권력");
    }));
    var flag = el("div", { "class": "pm-flag", hidden: true }), map = el("div", { "class": "pm-map" }), side = el("div", { "class": "pm-side" }), say = el("div", { "class": "pm-say", "aria-live": "polite" });
    var key = el("ul", { "class": "pm-key", "aria-label": "선 읽는 법" }, [[{ end: "go", w: 3 }, "시키거나 움직임"], [{ end: "stop", w: 2 }, "막거나 되돌림"], [{ end: "stop", w: 2, cut: true }, "다투거나 듣지 않음"], [{ end: "go", w: 2.5, dot: true }, "법에 없는 영향"]].map(function (k) { return el("li", {}, [sample(k[0]), k[1]]); }));
    var pick = function (id) { return function () { S.at = S.at === id && id !== "now" ? "now" : id; S.node = null; paint(); if (S.at !== "now") show(flag, 0); }; };
    var tbar = el("div", { "class": "pm-times", role: "group", "aria-label": "시점" }, bar.map(function (t) { return el("button", { type: "button", "data-s": t.id, on: { click: pick(t.id) } }, t.tab); }));
    var ibar = el("div", { "class": "pm-ifs", role: "group", "aria-label": "가정" }, F.map(function (t, i) { return el("button", { type: "button", "data-s": "f" + i, on: { click: pick("f" + i) } }, t.tab); }));
    var out = el("div", { "class": "pm-out", "aria-live": "polite" });
    var turn = el("section", { "class": "pm-turn" }, [T.length ? el("h4", {}, "언제를 볼까") : null, T.length ? tbar : null, F.length ? el("h4", {}, "조건이 바뀐다면") : null, F.length ? ibar : null]);
    var src = el("details", { "class": "pm-src" }, [el("summary", {}, "근거 보기"), el("h5", {}, "확인한 사실"), el("ul", {}, facts.map(function (f) { return el("li", {}, [f[0], f[2] ? " " : null, f[2] ? el("a", { href: f[2], target: "_blank", rel: "noopener noreferrer" }, f[1]) : null]); })), (D.reads || []).length ? el("h5", {}, "MP의 해석") : null, el("ul", {}, (D.reads || []).map(function (t) { return el("li", {}, t); }))]);
    var foot = el("p", { "class": "pm-asof" }, asof + " 기준");
    var fix = (D.fixed || []).map(function (f) { return el("p", { "class": "pm-asof" }, "고침 " + f[0] + ": " + f[1]); });
    var fig = el("figure", { "class": "mp-power", "aria-labelledby": uid + "t" }, [el("div", { "class": "pm-top" }, [tag, grow]), title, lead, modes, flag, el("div", { "class": "pm-body" }, [el("div", { "class": "pm-main" }, [map, key]), side]), src, foot].concat(fix));
    side.append(say, out); if (T.length || F.length) side.append(turn);
    tbar.style.gridTemplateColumns = "repeat(" + bar.length + ",1fr)";

    /* 지금 고른 보기의 선, 행위자 */
    function view() {
      var b = D[S.mode], s = S.at === "now" ? null : states[S.at], x = s && s[S.mode] || {}, lines = {};
      Object.keys(Object.assign({}, b.lines, x.lines)).forEach(function (k) { if ((x.drop || []).indexOf(k) < 0) lines[k] = Object.assign({}, b.lines[k], x.lines && x.lines[k]); });
      return { text: b.text, why: b.why, key: x.key || b.key, quiet: b.quiet || [], hide: s && s.hide || [], lines: lines, state: s, node: function (id) {
        return Object.assign({}, D.nodes[id], s && s.nodes && s.nodes[id]);
      } };
    }
    function choose(id) { S.node = S.node === id ? null : id; paint(id); if (S.node) show(say, 1); }
    /* 바뀐 곳이 화면 밖이면 거기까지만 움직인다. low: 아래쪽이 가렸을 때, 아니면 위쪽이 가렸을 때 */
    function show(n, low) {
      var box = S.big ? back : null, y = n.getBoundingClientRect().top, bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--mp-bar")) || 56, by = low ? y - (innerHeight - 250) : y - (S.big ? 50 : bar + (innerWidth < 1024 ? 60 : 14));
      if (low ? by > 0 : by < 0) (box || window).scrollBy({ top: by, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }

    function chart(V) {
      var wide = map.clientWidth >= 560, G = plan(D, wide), svg = sv("svg", { viewBox: G.size.join(" "), role: "group", "aria-labelledby": uid + "t" });
      var near = {}; if (S.node) { near[S.node] = 1; Object.keys(V.lines).forEach(function (k) { var by = V.lines[k].by; if (by.indexOf(S.node) >= 0) near[by[0]] = near[by[1]] = 1; }); }
      var gl = sv("g", { "class": "pm-lines" }); svg.append(gl);
      Object.keys(V.lines).forEach(function (k) {
        var o = V.lines[k], g = G.lines[k]; if (!g) return;
        var at = g.at;
        var c = "pm-line" + (o.hot ? " hot" : "") + (S.node && o.by.indexOf(S.node) < 0 ? " dim" : "");
        gl.append(sv("g", { "class": c, "data-k": k }, [draw(g.d, o)].concat(rows(o.t || [], at).map(function (r) { var n = sv("text", { x: at[0], y: r[1], "text-anchor": at[2] }); n.textContent = r[0]; return n; }))));
      });
      Object.keys(G.nodes).forEach(function (id) {
        if (!D.nodes[id] || V.hide.indexOf(id) >= 0) return;
        var q = G.nodes[id], n = V.node(id), x = q[0], y = q[1], w = q[2], h = q[3], star = V.key.indexOf(id) >= 0, note = n.note[S.mode === "formal" ? 0 : 1], cx = x + w / 2, cy = y + h / 2;
        var g = sv("g", { "class": "pm-node" + (star ? " key" : "") + (V.quiet.indexOf(id) >= 0 ? " quiet" : "") + (S.node === id ? " on" : "") + (S.node && !near[id] ? " dim" : ""), tabindex: 0, role: "button", "aria-pressed": S.node === id ? "true" : "false", "aria-label": n.name + ", " + note + (star ? ", 결정적인 행위자" : "") + ". 누르면 설명을 봅니다", "data-id": id });
        g.append(sv("rect", { x: x, y: y, width: w, height: h, rx: 6 }));
        var tx = cx, anchor = "middle", ty = cy;
        if (n.who && id === "결정") {
          var r = wide ? 42 : 33, ix = wide ? cx : x + 24 + r, iy = wide ? y + 18 + r : cy, cid = uid + "c" + (wide ? "w" : "n");
          svg.prepend(sv("defs", {}, sv("clipPath", { id: cid }, sv("circle", { cx: ix, cy: iy, r: r }))));
          g.append(sv("image", { href: "/profile/img/" + n.who + ".webp", x: ix - r - 120 * r / 280, y: iy - r - 40 * r / 280, width: 800 * r / 280, height: 1000 * r / 280, "clip-path": "url(#" + cid + ")" }));
          if (wide) ty = y + h - 36; else { tx = ix + r + 18; anchor = "start"; }
        }
        var a = sv("text", { x: tx, y: ty - 3, "text-anchor": anchor, "class": "pm-nm" }), b = sv("text", { x: tx, y: ty + 16, "text-anchor": anchor, "class": "pm-nt" }); a.textContent = n.name; b.textContent = note; g.append(a, b);
        g.addEventListener("click", function () { choose(id); });
        g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(id); } });
        svg.append(g);
      });
      map.replaceChildren(svg); map.dataset.w = wide ? "wide" : "narrow";
    }

    function paint(focus) {
      var V = view(), s = V.state;
      modes.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.m === S.mode)); });
      turn.querySelectorAll("button[data-s]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.s === S.at)); });
      flag.hidden = !s; flag.className = "pm-flag" + (s && s.guess ? " guess" : "");
      s ? flag.replaceChildren(el("span", {}, [el("b", {}, s.tag), " " + s.name]), el("button", { type: "button", on: { click: pick("now") } }, "현재로 돌아가기")) : flag.replaceChildren();
      chart(V);
      if (S.node) {
        var L, n = V.node(S.node), own = !(s && s.nodes && s.nodes[S.node] && s.nodes[S.node].name);
        say.replaceChildren(el("div", { "class": "pm-card" }, [
          el("div", { "class": "pm-hd2" }, [el("strong", {}, n.name), el("button", { type: "button", on: { click: function () { S.node = null; paint(); } } }, "닫기")])].concat(own ? [
          el("p", {}, [el("b", {}, "공식 권한"), n.formal]), el("p", {}, [el("b", {}, "실제로는"), n.actual]), el("p", {}, [el("b", {}, "지켜볼 것"), n.watch + "."]),
          s ? el("p", { "class": "pm-hint" }, asof + "을 기준으로 쓴 설명이다.") : null, (L = (n.who ? [[n.name.replace(/ (대통령|총리|주석|총재|대표|의원|대법원장|장관|시장)$/, "") + " 인물 분석", "/profile/" + n.who + ".html"]] : []).concat(n.links || [])).length ? el("p", { "class": "pm-go" }, L.map(function (l) { return el("a", { href: l[1], on: { click: function () { S.big && close(true); } } }, l[0]); })) : null] : [el("p", {}, s.change)])));
      } else say.replaceChildren(el("p", { "class": "pm-text" }, V.text), el("p", { "class": "pm-why" }, [el("b", {}, "지금 결정적인 행위자 "), D[S.mode].key.map(function (k) { return D.nodes[k].name; }).join(", ") + ". " + V.why]), el("p", { "class": "pm-hint" }, "지도에서 행위자를 누르면 권한과 한계를 볼 수 있다."));
      say.hidden = !!s && !S.node;
      out.hidden = !s || !!S.node; s ? out.replaceChildren(el("p", { "class": "pm-st" }, s.tag + ": " + s.name), el("p", {}, [el("b", {}, "달라지는 것"), s.change]), el("p", {}, [el("b", {}, "그대로인 것"), s.same]), el("p", {}, [el("b", {}, "결정적인 행위자"), V.key.map(function (k) { return V.node(k).name; }).join(", ")])) : out.replaceChildren();
      if (typeof focus === "string") { var f = map.querySelector('[data-id="' + focus + '"]'); f && f.focus({ preventScroll: true }); }
    }

    /* 크게 보기. 닫으면 읽던 자리로 돌아온다. 휴대전화의 뒤로 가기로도 닫힌다 */
    function open() {
      if (S.big) return; S.big = true; was = scrollY; home = fig.parentNode; home.style.minHeight = home.offsetHeight + "px";
      back = el("div", { "class": "mp-power-full", role: "dialog", "aria-modal": "true", "aria-labelledby": uid + "t" }, fig); document.body.append(back);
      document.documentElement.classList.add("mp-power-lock"); grow.textContent = "닫기"; history.pushState({ mpPower: 1 }, ""); grow.focus({ preventScroll: true }); paint();
    }
    function shut() {
      if (!S.big) return; S.big = false; home.append(fig); home.style.minHeight = ""; back.remove(); document.documentElement.classList.remove("mp-power-lock"); grow.textContent = "크게 보기"; paint();
      scrollTo({ top: was, behavior: "instant" }); grow.focus({ preventScroll: true });
    }
    function close(gone) { if (gone) { shut(); return; } shut(); history.state && history.state.mpPower && history.back(); }
    addEventListener("popstate", function (e) { if (S.big) { e.stopImmediatePropagation(); shut(); } else if (skip) { skip = false; e.stopImmediatePropagation(); } }, true);
    var skip = false, close0 = close; close = function (g) { skip = !g && !!(history.state && history.state.mpPower); close0(g); };
    addEventListener("keydown", function (e) {
      if (e.key === "Escape" && (S.big || S.node && fig.contains(document.activeElement))) { e.stopImmediatePropagation(); if (S.node) { var id = S.node; S.node = null; paint(id); } else close(); }
      if (e.key === "Tab" && S.big) { var f = [].filter.call(back.querySelectorAll("button,a[href],summary,[tabindex='0']"), function (n) { return n.getClientRects().length; }), i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    }, true);
    if (window.ResizeObserver) new ResizeObserver(function () { var w = map.clientWidth >= 560 ? "wide" : "narrow"; if (map.clientWidth && w !== map.dataset.w) chart(view()); }).observe(map);
    return { fig: fig, paint: paint };
  }

  function style() {
    return document.querySelector("link[data-mp-power]") ? Promise.resolve() : new Promise(function (ok, no) { var l = el("link", { rel: "stylesheet", href: base + "power.css" + ver, "data-mp-power": true }); l.onload = ok; l.onerror = no; document.head.append(l); });
  }
  function when(t) { var m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?/.exec(t || ""); return m ? +m[1] + "년 " + +m[2] + "월 " + +m[3] + "일" + (m[4] ? " " + +m[4] + "시" + (+m[5] ? " " + +m[5] + "분" : "") : "") : ""; }
  /* 이 기사의 지도 자료. 없으면 null */
  function load(a) {
    if (cache[a]) return cache[a];
    var m = (list.maps || []).filter(function (x) { return x.article === a; })[0], q = a.split("/");
    return cache[a] = (m ? get(base + m.file, true).then(function (d) { return { power: d }; }) : (days = days || get(root + "data/index.json", true)).then(function (j) {
      var d = j.days.filter(function (x) { return x.date === q[0]; })[0]; if (!d) return null;
      return get(root + "data/" + d.date + ".json" + (d.v ? "?v=" + d.v : "")).then(function (r) { var s = r.issue && r.issue.stories[q[1] - 1]; return s && s.power ? s : null; });
    })).then(function (s) {   /* 인물면에 없는 초상은 빼고 이름만 쓴다 */
      if (!s) return s;
      return Promise.all(Object.keys(s.power.nodes).map(function (k) { var n = s.power.nodes[k]; return n.who && new Promise(function (ok) { var i = new Image(); i.onload = ok; i.onerror = function () { delete n.who; ok(); }; i.src = "/profile/img/" + n.who + ".webp"; }); })).then(function () { return s; });
    }).catch(function () { delete cache[a]; days = null; return null; });
  }
  function place() {
    if (!list || list.off) return;
    var a = decodeURIComponent(location.hash).replace(/^#article\//, "");
    if (!/^\d{4}-\d\d-\d\d\/\d+$/.test(a) || busy === a || document.querySelector(".mp-power-slot") || !document.querySelector(".story .copy>p")) return;
    busy = a;
    load(a).then(function (s) {
      if (!s) return;   /* 지도가 없는 기사. busy를 그대로 두어 다시 묻지 않는다 */
      return style().then(function () {
        busy = ""; if (decodeURIComponent(location.hash) !== "#article/" + a) return place();
        var p = document.querySelectorAll(".story .copy>:is(p,h2)")[s.power.after - 1];
        if (!p || p.tagName !== "P" || document.querySelector(".mp-power-slot")) return;
        var slot = el("div", { "class": "mp-power-slot" }), M = build(s.power, s.sources ? s : null);
        slot.append(M.fig); p.after(slot); M.paint();
      });
    }).catch(function () { list = null; });
  }
  get(base + "index.json", true).then(function (j) {
    list = j; if (j.off) return;
    var t; new MutationObserver(function () { clearTimeout(t); t = setTimeout(place, 60); }).observe(document.getElementById("root") || document.body, { childList: true, subtree: true });
    addEventListener("hashchange", function () { busy = ""; place(); }); place();
  }).catch(function () {});
})();
