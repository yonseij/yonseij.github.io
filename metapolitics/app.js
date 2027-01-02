/* 홈 화면에 설치한 앱에서만 하는 일: 저장 담당(/sw.js)을 켜고, 최근 기사와 작은 그림을 미리 받고, 연결이 끊기면 알린다.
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
})();
