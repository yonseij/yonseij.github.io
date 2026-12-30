/* 메뉴 창의 'AWI'(AI Work Index, AI 일손지수)를 누르면 카드가 뜬다. 사람이 온라인 프리랜서에게 맡기는 일감을 100으로 놓고 가장 앞선 AI가 끝낼 수 있는 몫이다.
   값은 지표 저장소가 매월 21일(잠정)과 말일(확정)에 적는 /indicators/work.json에서 읽는다. 이 파일을 지우고 index.html의 script 한 줄을 빼면 기능이 통째로 사라진다. */
(function () {
  "use strict";
  var d = document, busy = false, NAME = "AWI";
  var CSS = ".mp-work .mp-definition{padding-top:24px}.mp-work h2{margin:0 44px 0 0;font-size:1.06rem;font-weight:650;line-height:1.5;letter-spacing:.01em}.mp-work h2 span{margin-left:9px;color:var(--gray);font-size:.86rem;font-weight:400;letter-spacing:-.02em}" +
    ".mp-work-now{margin:20px 0 16px}.mp-work-now b{display:block;margin-left:-2px;font-size:3.1rem;font-weight:600;line-height:1.1;letter-spacing:-.05em;font-variant-numeric:tabular-nums}.mp-work-now small{display:block;margin-top:7px;color:var(--gray);font-size:.86rem;line-height:1.5}" +
    ".mp-work p{margin:0 0 6px;font-size:.98rem;line-height:1.68}.mp-work-graph{margin:20px 0 12px}.mp-work .mp-work-read{margin:0 0 4px;color:var(--gray);font-size:.8rem;line-height:1.5;font-variant-numeric:tabular-nums}.mp-work-read b{color:var(--ink);font-weight:600}" +
    ".mp-work-graph svg{display:block;width:100%;touch-action:pan-y;cursor:crosshair;-webkit-user-select:none;user-select:none}.mp-work-graph text{font-size:11.5px;fill:var(--gray);font-variant-numeric:tabular-nums;letter-spacing:-.01em}" +
    ".mp-work .mp-work-sub{color:var(--mp-sub,var(--gray));font-size:.86rem;line-height:1.62}.mp-work .mp-work-src{margin:14px 0 0;color:var(--gray);font-size:.78rem}.mp-work .mp-definition button{color:var(--ink)}" +
    ".mp-work-how{margin:16px 0 0;border-top:1px solid var(--line)}.mp-work-how summary{display:flex;align-items:center;min-height:50px;font-size:.92rem;font-weight:600;cursor:pointer;list-style:none}.mp-work-how summary::-webkit-details-marker{display:none}.mp-work-how summary svg{margin-left:auto;color:var(--gray)}.mp-work-how[open] summary svg{transform:rotate(180deg)}" +
    ".mp-work-how h3{margin:18px 0 5px;font-size:.88rem;font-weight:650;line-height:1.5}.mp-work-how summary+h3{margin-top:4px}.mp-work .mp-work-how p{margin:0 0 8px;color:var(--mp-sub,var(--gray));font-size:.86rem;line-height:1.66}.mp-work .mp-work-how .mp-work-eq{margin:10px 0;color:var(--ink);font-variant-numeric:tabular-nums}.mp-work-eq sup{font-size:.78em;line-height:0}";
  var ym = function (k) { var a = k.split("-"); return +a[0] + "년 " + +a[1] + "월"; };
  var pt = function (v) { return v < 1 ? "1 미만" : String(Math.round(v)); };
  var SO = function (n) { return (/[2459]$/.test(n) ? "였" : "이었") + "습니다."; };   // 이, 사, 오, 구로 끝나면 받침이 없다
  /* 접어 둔 계산 방식. 점수와 난이도는 자료에서 읽어 달이 바뀌어도 설명과 숫자가 어긋나지 않는다. Opus 5.6과 맞춰 본 값은 2026년 12월 30일의 것이다 */
  function how(x) {
    if (!(x.eci > 0) || !(x.mid > 0) || !(x.k > 0)) return "";
    var m = x.mid.toFixed(1);
    return '<details class="mp-work-how"><summary>계산 방식<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>' +
      "<h3>어떻게 계산하나</h3><p>연구기관 Epoch AI는 여러 시험 결과를 묶어 AI 모델마다 능력 점수를 매깁니다. 매월 21일까지 나온 모델 가운데 가장 높은 점수를 씁니다. 이번 값에 쓴 점수는 " + x.eci.toFixed(1) + "점입니다.</p>" +
      "<p>이 점수를 원격노동지수(RLI)의 난이도에 맞춰 바꿉니다. RLI는 실제 프리랜서 일감을 AI에게 맡기고, 결과물이 의뢰인이 받아 줄 만한지 사람이 판정하는 시험입니다. " + m + "점이면 일감의 절반을 해낼 것으로 추정합니다.</p>" +
      '<p class="mp-work-eq">' + NAME + " = 100 ÷ (1 + e<sup>−" + x.k.toFixed(3) + " × (능력 점수 − " + m + ")</sup>)</p>" +
      "<h3>얼마나 맞나</h3><p>직접 시험한 값이 아니라 추정값입니다. 2026년 12월에 맞춰 보니 Opus 5.6은 이 방식으로 46이 나왔고, 실제 시험 결과는 53이었습니다. 큰 숫자 밑의 범위는 실제 값이 그 안에 있을 가능성을 90%로 본 것입니다.</p>" +
      "<h3>언제 바뀌나</h3><p>매월 21일에 잠정값을 내고 말일에 확정합니다. 그래프의 지난 값은 Epoch AI가 점수를 고치면 함께 달라질 수 있습니다.</p></details>";
  }
  function show(x) {
    var ago = Array.isArray(x.h) && x.h[x.h.length - 13], D = x.d.split("-"), lo = Math.round(x.lo), hi = Math.round(x.hi);
    if (!d.getElementById("mp-work-css")) { var c = d.createElement("style"); c.id = "mp-work-css"; c.textContent = CSS; d.head.appendChild(c); }
    var box = d.createElement("dialog");
    box.className = "mp-explain mp-work";
    box.setAttribute("aria-labelledby", "mp-work-name");
    box.innerHTML = '<div class="mp-definition"><h2 id="mp-work-name">' + NAME + "<span>AI 일손지수 · 실험 지표</span></h2>" +
      '<button type="button" aria-label="닫기"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<div class="mp-work-now"><b>' + pt(x.v) + "</b><small>" + lo + "~" + hi + " 사이로 추정</small></div>" +
      "<p>사람이 온라인 프리랜서에게 맡기는 일감이 100이라면, 지금 가장 앞선 AI가 의뢰인이 받아 줄 만한 수준으로 끝낼 수 있는 몫입니다." + (ago ? " 1년 전에는 " + (ago[1] < 1 ? "1도 되지 않았습니다." : pt(ago[1]) + SO(Math.round(ago[1]))) : "") + "</p>" +
      (Array.isArray(x.h) && x.h.length > 2 ? '<div class="mp-work-graph"><p class="mp-work-read" role="status"></p><div></div></div>' : "") +
      '<p class="mp-work-sub">컴퓨터로 하는 일감만 잰 값이라 100이 되어도 AGI나 특이점이 왔다는 뜻은 아닙니다. 어려운 일감이 남을수록 오르는 속도는 더뎌질 수 있습니다.</p>' +
      '<p class="mp-work-src">' + +D[0] + "년 " + +D[1] + "월 " + +D[2] + "일 " + (x.final ? "확정" : "잠정") + " · 자료 Epoch AI·RLI · 계산 메타폴리틱스</p>" + how(x) + "</div>";
    box.addEventListener("click", function (e) { if (e.target === box || e.target.closest("button")) box.close(); });
    box.addEventListener("close", function () { box.remove(); });
    d.body.appendChild(box); box.showModal();
    if (box.querySelector(".mp-work-graph")) graph(box, x.h);
  }
  /* 달마다의 지수. 누르거나 훑으면 그달 값을 읽어 준다 */
  function graph(box, h) {
    var read = box.querySelector(".mp-work-read"), put = box.querySelector(".mp-work-graph>div"), last = h.length - 1, at = -1, H = 168, T = 10, B = 144, X, Y;
    var idle = "매월 21일 기준. 그래프를 누르면 그달 값이 보입니다.";
    function draw() {
      var W = Math.round(put.clientWidth), R = W - 28, top = 100, step = 25, s = "";
      if (W < 100) return;
      X = function (i) { return 1 + (R - 8) * i / last; }; Y = function (v) { return B - (B - T) * v / top; };
      for (var g = 0; g <= top; g += step) s += '<line x1="0" x2="' + R + '" y1="' + Y(g).toFixed(1) + '" y2="' + Y(g).toFixed(1) + '" stroke="var(--line)"/><text x="' + W + '" y="' + (Y(g) + 4).toFixed(1) + '" text-anchor="end">' + g + "</text>";
      h.forEach(function (p, i) { if (/-01$/.test(p[0]) && (last < 80 || i % 24 < 12)) s += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="' + (X(i) > 18 ? "middle" : "start") + '">' + p[0].slice(0, 4) + "</text>"; });
      s += '<polyline fill="none" stroke="var(--red)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="' + h.map(function (p, i) { return X(i).toFixed(1) + "," + Y(p[1]).toFixed(1); }).join(" ") + '"/><line class="v" y1="' + T + '" y2="' + B + '" stroke="var(--gray)" visibility="hidden"/><circle r="4.5" fill="var(--red)" stroke="var(--paper)" stroke-width="2"/>';
      put.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" height="' + H + '" role="img" aria-label="' + ym(h[0][0]) + " " + pt(h[0][1]) + "에서 " + ym(h[last][0]) + " " + pt(h[last][1]) + '까지의 AI 일손지수">' + s + "</svg>";
      mark(at);
    }
    function mark(i) {
      at = i;
      var k = i < 0 ? last : i, l = put.querySelector(".v"), c = put.querySelector("circle");
      if (!c) return;
      c.setAttribute("cx", X(k)); c.setAttribute("cy", Y(h[k][1])); l.setAttribute("x1", X(k)); l.setAttribute("x2", X(k)); l.setAttribute("visibility", i < 0 ? "hidden" : "visible");
      if (i < 0) read.textContent = idle; else read.innerHTML = ym(h[k][0]) + " <b>" + pt(h[k][1]) + "</b>";
    }
    function pick(e) { var r = put.getBoundingClientRect(); mark(Math.max(0, Math.min(last, Math.round((e.clientX - r.left - 1) / (X(last) - 1) * last)))); }
    put.addEventListener("pointerdown", pick);
    put.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse" || e.buttons) pick(e); });
    put.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") mark(-1); });
    var again = function () { if (box.isConnected) draw(); else removeEventListener("resize", again); };
    addEventListener("resize", again); draw();
  }
  /* 값을 받은 다음 메뉴를 닫고 카드를 연다. 못 받으면 메뉴를 그대로 두고 알린다 */
  function load(b) {
    if (busy) return;
    busy = true;
    fetch("/indicators/work.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) {
      if (!x || !(x.v > 0) || !(x.hi >= x.lo) || !/^\d{4}-\d\d-\d\d$/.test(x.d)) throw 0;
      var shut = d.querySelector("#root .sheet.is-menu .shead button");
      if (shut) shut.click();
      show(x);
    }).catch(function () { if (b.firstChild) b.firstChild.nodeValue = NAME + " 값을 불러오지 못했습니다"; }).then(function () { busy = false; });
  }
  /* 메뉴 창의 INDEX 뒤(소개 앞)에 둔다. 메뉴를 열 때마다 새로 그려지므로 그때마다 넣는다 */
  function menu() {
    var root = d.getElementById("root"), box = root && root.querySelector(".mp-menu");
    if (!box || box.querySelector(".mp-work-go")) return;
    var go = [].filter.call(box.querySelectorAll(".mp-menu-go"), function (e) { return e.tagName === "BUTTON"; })[0];
    if (!go) return;
    var b = d.createElement("button"), v = go.querySelector("svg");
    b.type = "button"; b.className = "mp-menu-go mp-work-go"; b.textContent = NAME; b.setAttribute("aria-label", NAME + ", AI 일손지수");
    if (v) b.appendChild(v.cloneNode(true));
    b.addEventListener("click", function () { load(b); });
    go.before(b);
  }
  /* 저장된 파일로 바로 돌면 아직 본문이 없을 수 있다. 그때는 본문이 생긴 다음에 지켜본다 */
  function start() { new MutationObserver(menu).observe(d.getElementById("root"), { childList: true, subtree: true }); menu(); }
  d.getElementById("root") ? start() : d.addEventListener("DOMContentLoaded", start);
})();
