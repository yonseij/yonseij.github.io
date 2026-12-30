/* 홈 맨 위의 고정 안내문. 2026-12-31 발행인 지시. UNTIL이 지나면 스스로 사라진다.
   이 파일을 지우고 index.html의 script 한 줄을 빼면 통째로 없어진다. */
(function () {
  "use strict";
  var d = document, UNTIL = Date.parse("2027-01-02T06:00:00+09:00");
  if (Date.now() >= UNTIL) return;
  var CSS = ".mp-pause{margin:18px 0 22px;padding:16px 0 17px;border-top:2px solid var(--ink);border-bottom:1px solid var(--line);color:var(--ink);word-break:keep-all}" +
    ".mp-pause h2{margin:0 0 8px;font-size:1.12rem;font-weight:700;line-height:1.45;letter-spacing:-.02em}" +
    ".mp-pause p{margin:0;max-width:46em;font-size:.95rem;line-height:1.7}.mp-pause p+p{margin-top:4px;color:var(--mp-sub,var(--gray))}";
  var box = d.createElement("section");
  box.className = "mp-pause"; box.setAttribute("aria-label", "발행 중단 안내");
  box.innerHTML = "<h2>1월 2일(토) 오전 5시까지 발행을 쉽니다</h2>" +
    "<p>제작 시스템의 사용 한도가 초기화되는 1월 2일(토) 오전 5시까지 사이트 운영과 기사 발행을 잠정 중단합니다. 이 기간에는 정규 기사와 속보, 호외가 나오지 않습니다.</p>" +
    "<p>이미 실린 기사는 그대로 읽으실 수 있습니다. 발행은 토요일 오전부터 차례로 재개합니다.</p>";
  function put() {
    var front = Date.now() < UNTIL && d.querySelector("#root main .mp-front"), main = front && front.closest("main");
    if (!main) { if (box.parentNode) box.remove(); return; }
    if (box.parentNode !== main || main.firstElementChild !== box) main.insertBefore(box, main.firstChild);
  }
  function start() {
    var s = d.createElement("style"); s.textContent = CSS; d.head.appendChild(s);
    new MutationObserver(put).observe(d.getElementById("root"), { childList: true, subtree: true }); put();
  }
  d.getElementById("root") ? start() : d.addEventListener("DOMContentLoaded", start);
})();
