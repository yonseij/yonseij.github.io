/* 메뉴 창의 'AI 발전속도지수'를 누르면 FPI 카드가 뜬다. 프리즘 두 개가 도는데 왼쪽은 기준 속도, 오른쪽은 이번 달 속도다.
   값은 지표 저장소가 매월 21일(잠정)과 말일(확정)에 적는 /indicators/fpi.json에서 읽는다. 이 파일을 지우고 index.html의 script 한 줄을 빼면 기능이 통째로 사라진다. */
(function () {
  "use strict";
  var d = document, busy = false, BASE = 2.6;
  var COUNT = ["", "", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];
  function chance(p) {
    if (p > .4) return "속도가 그대로였더라도 흔히 나오는 값입니다.";
    var k = Math.round(1 / p), w = COUNT[k] || k;
    return p > .1 ? "속도가 그대로였더라도 " + w + " 번에 한 번은 나올 수 있는 값입니다." : "속도가 그대로였다면 " + w + " 번에 한 번쯤 나오는 드문 값입니다.";
  }
  /* 새로고침 때 도는 프리즘을 그대로 빌린다. 색과 움직임은 home.css에 있다 */
  function prism(tag, sec) {
    var from = d.querySelector("svg.mpb-refresh");
    if (!from) return "";
    var s = from.cloneNode(true);
    s.setAttribute("class", "mpb-refresh");
    s.innerHTML = s.innerHTML.replace(/mpb-refresh-(air|cone|reflection|rim)\b/g, "mpf-" + tag + "-$1");
    [1.1882, .3211, .754].forEach(function (t, i) {
      var g = s.querySelector(".mpb-refresh-p" + i);
      if (g) { g.style.animationDuration = sec + "s"; g.style.animationDelay = -t * sec / 1.3 + "s"; }
    });
    return s.outerHTML;
  }
  var CSS = ".mp-fpi .mp-definition{padding-top:24px}.mp-fpi h2{margin:0 44px 0 0;font-size:.92rem;font-weight:600;line-height:1.5;letter-spacing:-.02em}.mp-fpi h2 span{margin-left:8px;color:var(--gray);font-weight:400}" +
    ".mp-fpi-two{display:flex;align-items:flex-end;gap:34px;margin:20px 0 18px}.mp-fpi-two>div{display:grid;gap:7px;justify-items:start}.mp-fpi-two>div:first-child{opacity:.55}.mp-fpi-two small{color:var(--gray);font-size:.78rem;line-height:1.3}" +
    ".mp-fpi-two b{font-size:1.25rem;font-weight:500;line-height:1;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.mp-fpi-two>div:last-child b{font-size:2.9rem;font-weight:600;letter-spacing:-.045em}.mp-fpi-two .mpb-refresh{margin-left:-3px}.mp-fpi-two>div:last-child .mpb-refresh{width:64px;height:64px;margin-left:-5px}.mp-fpi-two>div:last-child b{margin-left:-4px}.mp-fpi-two>div:first-child b{margin-left:-2px}" +
    ".mp-fpi p{margin:0 0 6px;font-size:.98rem;line-height:1.68}.mp-fpi-line{position:relative;height:46px;margin:22px 6px 6px}.mp-fpi-line:before{content:'';position:absolute;left:0;right:0;top:9px;height:1px;background:var(--line)}" +
    ".mp-fpi-line i{position:absolute;top:4px;width:1px;height:11px;background:var(--gray)}.mp-fpi-line span{position:absolute;top:21px;transform:translateX(-50%);color:var(--gray);font-size:.78rem;line-height:1.3;white-space:nowrap}" +
    ".mp-fpi-line em{position:absolute;top:4px;width:11px;height:11px;margin-left:-5.5px;border-radius:50%;background:var(--red)}.mp-fpi .mp-fpi-sub{color:var(--mp-sub,var(--gray));font-size:.86rem;line-height:1.62}.mp-fpi .mp-fpi-src{margin:14px 0 0;color:var(--gray);font-size:.78rem}.mp-fpi .mp-definition button{color:var(--ink)}";
  function show(x) {
    var v = x.v, D = x.d.split("-"), max = Math.max(5.6, v * 1.08), pos = function (a) { return (Math.max(0, a) / max * 100).toFixed(2) + "%"; };
    if (!d.getElementById("mp-fpi-css")) { var c = d.createElement("style"); c.id = "mp-fpi-css"; c.textContent = CSS; d.head.appendChild(c); }
    var box = d.createElement("dialog");
    box.className = "mp-explain mp-fpi";
    box.setAttribute("aria-labelledby", "mp-fpi-name");
    box.innerHTML = '<div class="mp-definition"><h2 id="mp-fpi-name">AI 발전속도지수<span>실험 지표</span></h2>' +
      '<button type="button" aria-label="닫기"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<div class="mp-fpi-two"><div>' + prism("a", BASE) + '<b>1.00</b><small>기준 속도</small></div><div>' + prism("b", BASE / Math.min(12, Math.max(.2, v))) + "<b>" + v.toFixed(2) + "</b><small>최근 1년</small></div></div>" +
      "<p>2024년 9월부터 2025년 12월까지의 속도를 1로 놓았을 때, 최근 1년 동안 공개된 AI가 나아간 빠르기입니다. " + chance(x.p) + "</p>" +
      '<div class="mp-fpi-line" aria-hidden="true">' + [1, 2, 5].map(function (a) { return '<i style="left:' + pos(a) + '"></i><span style="left:' + pos(a) + '">' + a + "</span>"; }).join("") + '<em style="left:' + pos(v) + '"></em></div>' +
      '<p class="mp-fpi-sub">2와 5는 주요 AI 기업이 위험한 연구 가속을 가려내려고 정해 둔 배수입니다. AGI나 특이점이 오는 선은 아니며, 그 시점은 이 지수로 알 수 없습니다.</p>' +
      '<p class="mp-fpi-src">' + +D[0] + "년 " + +D[1] + "월 " + +D[2] + "일 " + (x.final ? "확정" : "잠정") + " · 자료 Epoch AI · 계산 메타폴리틱스</p></div>";
    box.addEventListener("click", function (e) { if (e.target === box || e.target.closest("button")) box.close(); });
    box.addEventListener("close", function () { box.remove(); });
    d.body.appendChild(box); box.showModal();
  }
  /* 값을 받은 다음 메뉴를 닫고 카드를 연다. 못 받으면 메뉴를 그대로 두고 알린다 */
  function load(b) {
    if (busy) return;
    busy = true;
    fetch("/indicators/fpi.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) {
      if (!x || !(x.v > 0) || !(x.p > 0) || !/^\d{4}-\d\d-\d\d$/.test(x.d)) throw 0;
      var shut = d.querySelector("#root .sheet.is-menu .shead button");
      if (shut) shut.click();
      show(x);
    }).catch(function () { if (b.firstChild) b.firstChild.nodeValue = "AI 발전속도지수를 불러오지 못했습니다"; }).then(function () { busy = false; });
  }
  /* 메뉴 창의 INDEX 뒤(소개 앞)에 둔다. 메뉴를 열 때마다 새로 그려지므로 그때마다 넣는다 */
  function menu() {
    var root = d.getElementById("root"), box = root && root.querySelector(".mp-menu");
    if (!box || box.querySelector(".mp-fpi-go")) return;
    var go = [].filter.call(box.querySelectorAll(".mp-menu-go"), function (e) { return e.tagName === "BUTTON"; })[0];
    if (!go) return;
    var b = d.createElement("button"), v = go.querySelector("svg");
    b.type = "button"; b.className = "mp-menu-go mp-fpi-go"; b.textContent = "AI 발전속도지수";
    if (v) b.appendChild(v.cloneNode(true));
    b.addEventListener("click", function () { load(b); });
    go.before(b);
  }
  new MutationObserver(menu).observe(d.getElementById("root"), { childList: true, subtree: true }); menu();
})();
