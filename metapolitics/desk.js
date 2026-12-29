// 편집국. CODEX 편집국의 차례(소유자 확인 → 마스터 로그인 → 메뉴)와 화면을 옮겼다.
// 바닥글의 ‘매체’, 주소 끝의 #desk, 편집국 페이지({view:"desk"})로 들어온다.
// 원고를 싣고 고치는 계산은 home.js가 내놓은 window.MPDesk를 쓴다.
{
const D = window.MPDesk, root = document.getElementById("desk");
const START = "2026-12-23", MIN = 60000, STAY = 30 * MIN, REST = 30 * MIN, TRIES = 5, ROUNDS = 400000;
const use = name => window.claude?.use ? window.claude.use(name).catch(() => null) : Promise.resolve(null);
const store = {get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch {} }};

/* ── 도구 ── */
// h("p.sub", "글") 꼴로 요소를 만든다. 글은 모두 텍스트로만 들어간다.
function h(tag, ...kids) {
  const [name, ...cls] = tag.split("."), el = document.createElement(name), first = kids[0];
  if (cls.length) el.className = cls.join(" ");
  if (first && typeof first === "object" && !Array.isArray(first) && !(first instanceof Node)) {
    kids.shift();
    for (const [k, v] of Object.entries(first)) {
      if (v === undefined || v === null) continue;
      k.startsWith("on") ? el.addEventListener(k.slice(2), v) : k in el && typeof v !== "string" ? el[k] = v : el.setAttribute(k, v);
    }
  }
  el.append(...kids.flat(3).filter(x => x !== null && x !== undefined && x !== false && x !== ""));
  return el;
}
const ICON = {
  lock: "M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z", key: "M15 9a4 4 0 1 1-4-4 4 4 0 0 1 4 4zm-1 3 7 7m-3-3-2 2", out: "M9 21H4V3h5M16 17l5-5-5-5M21 12H9",
  left: "m15 18-6-6 6-6", right: "m9 18 6-6-6-6", again: "M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5", ok: "M22 12A10 10 0 1 1 12 2a10 10 0 0 1 10 10zM8 12l3 3 5-6", clock: "M22 12A10 10 0 1 1 12 2a10 10 0 0 1 10 10zM12 6v6l4 2"};
function icon(name, size = 18) {
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
  for (const [k, v] of Object.entries({viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true"})) s.setAttribute(k, v);
  p.setAttribute("d", ICON[name]); s.append(p);
  return s;
}
const now = () => Date.now(), iso = () => new Date().toISOString();
const kst = at => new Date(new Date(at).getTime() + 324e5).toISOString();
const today = () => kst(now()).slice(0, 10), clock = at => kst(at).slice(11, 16);
const shift = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const md = d => Number(d.slice(5, 7)) + "월 " + Number(d.slice(8, 10)) + "일";
const when = (at, ref = ui.day) => at ? (kst(at).slice(0, 10) === ref ? "" : kst(at).slice(5, 10).replace("-", ".") + " ") + clock(at) : "기록 없음";
const link = (url, text) => /^https:\/\//.test(url || "") ? h("a", {href: url, target: "_blank", rel: "noopener noreferrer"}, text) : text;
const row = (label, ...value) => h("div.ed-row", h("span", label), h("strong", ...value));
const more = (title, ...kids) => h("details", h("summary", title), h("div", ...kids));
// 기사 한 건을 한 줄로 접는다. 접힌 채로도 제목과 살필 점이 보인다.
const fold = (title, meta, warn, ...kids) => h("details.ed-item", h("summary", h("span", h("b", title), h("small", meta), warn && h("em", warn))), h("div", ...kids));
const size = n => n < 1000 ? n + "B" : n < 1e6 ? Math.round(n / 1000) + "KB" : (n / 1e6).toFixed(1) + "MB";
const grades = ["", "MINOR", "NOTABLE", "MAJOR", "PIVOTAL", "HISTORIC", "EXTRA"];

/* ── 상태 ── */
let db, master, stops = [], stopRevs = null, shell = null, lockTimer = 0, bye = 0;
let sid = store.get("mp:desk");
const data = {queue: null, issues: null, papers: [], settings: null, last: null, tasks: null, ind: null, runs: [], watch: null, revs: null};
const ui = {tab: 0, day: today(), key: "", old: "", fresh: "", days: 7, view: "", note: ""};
const forms = new Map();   // 칸마다 열린 단추와 쓰던 글. 다시 로그인해도 남는다
const nodes = new Map();   // 내용이 그대로인 칸은 다시 그리지 않는다
const uiOf = key => forms.get(key) || forms.set(key, {mode: "", text: "", busy: false, error: ""}).get(key);

function keep(key, sig, make) {
  const u = uiOf(key), old = nodes.get(key), s = JSON.stringify([sig, u.mode, u.busy, u.error]);
  if (old?.s === s) return old.el;
  const folds = x => [x, ...x.querySelectorAll("details")].filter(d => d.localName === "details"), open = old ? folds(old.el).map(d => d.open) : [];
  const el = make(u);
  folds(el).forEach((d, i) => d.open = !!open[i]);
  nodes.set(key, {s, el});
  return el;
}
async function run(key, job) {
  const u = uiOf(key);
  u.busy = true; u.error = ""; draw();
  try { await job(); forms.set(key, {mode: "", text: "", busy: false, error: ""}); }
  catch (e) { u.busy = false; u.error = /[가-힣]/.test(e?.message) ? e.message : "저장하지 못했습니다. 다시 눌러 주세요."; }
  draw();
}
const set = (path, value) => db.doc(path).set(D.plain(value));
const change = (date, f) => D.change(db, date, f);
const settings = async f => { const old = await D.read(db, "desk/settings") || {auto: false}; await set("desk/settings", {...old, ...f(old)}); };
const fail = u => u.error && h("p", {role: "alert"}, u.error);

// 단추 줄. 누르면 바로 하지 않고, 필요한 말을 받거나 한 번 더 확인한다.
function buttons(key, u, idle, acts) {
  const go = mode => () => { u.mode = mode; u.error = ""; draw(); if (acts[mode]?.ask) document.getElementById("t-" + key)?.focus(); };
  const f = acts[u.mode];
  if (!f) return h("div.ed-buttons", idle.filter(Boolean).map(([text, mode, main, off]) => h(main ? "button.ed-main" : "button", {type: "button", onclick: typeof mode === "function" ? mode : go(mode), disabled: u.busy || !!off}, text)));
  const ok = h("button.ed-main", {type: "button", disabled: u.busy || !!f.ask && !f.free && !u.text.trim() || !!f.form && !f.ready(), onclick: () => run(key, f.job)}, u.busy ? "저장하는 중" : f.yes);
  return h("div.ed-reset",
    f.say && h("p", f.say),
    f.form?.(() => { ok.disabled = u.busy || !f.ready(); }),
    f.ask && h("label", f.ask, h("textarea", {id: "t-" + key, rows: 4, maxLength: 1200, value: u.text, oninput: e => { u.text = e.target.value; ok.disabled = !f.free && !u.text.trim(); }})),
    h("div.ed-buttons", ok, h("button", {type: "button", onclick: go(""), disabled: u.busy}, "취소")));
}
function select(id, label, value, options, set) {
  return h("label.ed-select", h("span", label), h("select", {id, onchange: e => { set(e.target.value); draw(); }}, options.map(([v, t]) => h("option", {value: v, selected: v === value}, t))));
}

/* ── 접속 ── */
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const seed = n => hex(crypto.getRandomValues(new Uint8Array(n)));
async function derive(pass, salt, rounds) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({name: "PBKDF2", hash: "SHA-256", salt: Uint8Array.from(salt.match(/../g), x => parseInt(x, 16)), iterations: rounds}, k, 256));
}
const seal = async pass => { const salt = seed(16); return {salt, rounds: ROUNDS, hash: await derive(pass, salt, ROUNDS)}; };
const event = (m, what) => [...(m?.events || []), {at: iso(), what}].slice(-30);
const lockEnd = m => m?.locked ? Date.parse(m.locked) + REST : 0;
const mine = m => !!sid && m?.session?.key === sid && m.session.until > now();
const session = () => { sid = seed(16); store.set("mp:desk", sid); return {key: sid, until: now() + STAY}; };

async function access(op, f) {
  const m = await D.read(db, "desk/master");
  if (op === "first") {
    if (m) throw Error("이미 마스터 계정이 있습니다. 로그인해 주세요.");
    return set("desk/master", {id: f.id.trim(), ...await seal(f.next), fails: 0, changed: iso(), session: session(), events: event(null, "마스터 계정 만듦")});
  }
  if (!m) throw Error("마스터 계정이 없습니다. 화면을 다시 열어 주세요.");
  if (op === "logout") { sid = null; store.set("mp:desk", ""); const {session: _, ...rest} = m; return set("desk/master", {...rest, events: event(m, "로그아웃")}); }
  if (lockEnd(m) > now()) throw Error("편집국이 잠겨 있습니다.");
  const {locked, ...open} = m, fails = locked ? 0 : m.fails || 0;
  const right = await derive(f.password, m.salt, m.rounds) === m.hash && (op !== "login" || f.id.trim() === m.id);
  if (!right) {
    const n = fails + 1, shut = n >= TRIES, {session: _, ...rest} = open;
    await set("desk/master", {...(shut ? rest : open), fails: n, ...(shut ? {locked: iso()} : {}), events: event(m, shut ? "5회 연속 틀려 잠김" : op === "login" ? "로그인 실패" : "현재 비밀번호 틀림")});
    throw Error(shut ? "" : (op === "login" ? "아이디나 비밀번호가 맞지 않습니다. " : "현재 비밀번호가 맞지 않습니다. ") + (TRIES - n) + "번 더 틀리면 잠깁니다.");
  }
  if (op === "login") return set("desk/master", {...open, fails: 0, session: session(), events: event(m, "로그인")});
  // 비밀번호를 바꾸면 모든 화면이 닫히고 새 비밀번호로 다시 들어온다.
  const {session: _, ...rest} = open;
  await set("desk/master", {...rest, ...await seal(f.next), fails: 0, changed: iso(), events: event(m, "비밀번호 변경")});
  sid = null; store.set("mp:desk", "");
}
// 쓰는 동안에는 닫히지 않게 남은 시간이 20분 아래면 다시 30분으로 늘린다.
let renewing = false;
async function renew() {
  if (renewing || !mine(master) || master.session.until - now() > 20 * MIN) return;
  renewing = true;
  try { const m = await D.read(db, "desk/master"); if (mine(m)) await set("desk/master", {...m, session: {key: sid, until: now() + STAY}}); } catch {}
  renewing = false;
}

const brand = () => h("a.brand", {href: "https://yonseij.github.io/metapolitics/", target: "_blank", rel: "noopener", "aria-label": "MetaPolitics 독자판"}, h("picture", h("img", {src: "brand/metapolitics-mobile-c.svg", alt: "MetaPolitics"})));
const back = () => h("a.mg-back", {href: "https://yonseij.github.io/metapolitics/", target: "_blank", rel: "noopener"}, "독자판 보기");
function gate(mode, message = "") {
  clearTimeout(lockTimer);
  const first = mode === "first", edit = mode === "change", locked = mode === "locked";
  if (locked) lockTimer = setTimeout(route, Math.max(500, lockEnd(master) - now() + 500));
  ui.view = "gate-" + mode; shell = null; nodes.clear();
  const say = h("p.mg-message", {role: "status"}, message), ok = h("button.mg-primary", {type: "submit"}, first ? "만들고 들어가기" : edit ? "변경하기" : "로그인");
  const field = (name, label, auto, extra = {}) => h("label", label, h("input", {name, id: "mg-" + name, type: name === "id" ? "text" : "password", autocomplete: auto, required: true, maxLength: 160, ...(name === "id" ? {autocapitalize: "none", spellcheck: "false"} : {}), ...extra}));
  const form = h("form", {onsubmit: async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    if ((first || edit) && f.next !== f.confirm) { say.textContent = "새 비밀번호가 서로 다릅니다."; return; }
    ok.disabled = true; say.textContent = "확인하고 있습니다.";
    if (edit) ui.note = "비밀번호를 변경했습니다. 새 비밀번호로 로그인해 주세요.";
    try { await access(first ? "first" : edit ? "change" : "login", f); }
    catch (x) { ui.note = ""; say.textContent = /[가-힣]/.test(x?.message) ? x.message : x?.message === "" ? "" : "연결 상태를 확인한 뒤 다시 시도해 주세요."; }
    ok.disabled = false;
  }},
    !edit && field("id", "아이디", "username"),
    edit && field("password", "현재 비밀번호", "current-password"),
    !edit && !first && field("password", "비밀번호", "current-password"),
    (first || edit) && [field("next", "새 비밀번호 (8자 이상)", "new-password", {minLength: 8}), field("confirm", "새 비밀번호 확인", "new-password", {minLength: 8})],
    ok);
  root.replaceChildren(h("div.paper.mg-shell",
    h("div.mg-top", brand(), h("span", icon("lock", 15), "편집국")),
    h("section.mg-card", h("span.mg-kicker", "METAPOLITICS　/　DESK"),
      h("h1", locked ? "편집국이 잠겼습니다" : first ? "마스터 계정 만들기" : edit ? "비밀번호 변경" : "마스터 로그인"),
      h("p", locked ? "비밀번호를 5회 연속 잘못 입력했습니다. " + clock(lockEnd(master)) + "에 다시 열립니다. 비밀번호를 잊었다면 클로드 대화에서 초기화를 요청하세요."
        : first ? "편집국에 들어올 때 쓸 아이디와 비밀번호를 정해 주세요." : edit ? "저장하면 모든 편집국 화면이 닫힙니다." : "사이트 소유자만 이용할 수 있습니다."),
      !locked && form, say,
      edit ? h("button.mg-back", {type: "button", onclick: () => { ui.view = ""; route(); }}, "편집국으로 돌아가기") : back())));
}
const plate = text => { shell = null; ui.view = "plate"; root.replaceChildren(h("div.paper.mg-shell", h("div.mg-top", brand(), h("span", icon("lock", 15), "편집국")), h("section.mg-card", h("p", {role: "status"}, text), back()))); };

// 계정 문서가 바뀔 때마다 어느 화면을 보일지 정한다.
function route() {
  if (master === undefined) return;
  if (mine(master)) {
    clearTimeout(bye); bye = setTimeout(() => { ui.note = "로그인이 만료됐습니다. 다시 로그인해 주세요."; close(); route(); }, Math.max(1, master.session.until - now()));
    if (ui.view === "gate-change") return;
    if (ui.view !== "desk") open();
    return draw();
  }
  if (ui.view === "desk" || ui.view === "gate-change") { ui.note ||= "로그인이 끝나 화면을 닫았습니다. 다시 로그인해 주세요."; close(); }
  const mode = !master ? "first" : lockEnd(master) > now() ? "locked" : "login";
  if (ui.view !== "gate-" + mode) { gate(mode, ui.note); ui.note = ""; }
}
function close() {
  clearTimeout(bye); stops.forEach(f => f()); stops = []; stopRevs?.(); stopRevs = null;
  Object.assign(data, {queue: null, issues: null, papers: [], revs: null, runs: []}); nodes.clear(); shell = null; ui.view = "";
}
function open() {
  ui.view = "desk"; ui.note = "";
  const docs = s => s.docs.map(x => D.plain(x.data())), doc = s => s.exists ? D.plain(s.data()) : null, broken = () => { if (shell && !data.issues) shell.box.replaceChildren(h("p", {role: "alert"}, "편집 기록을 불러오지 못했습니다. 새로고침을 눌러 주세요.")); };
  // 하루치가 커서 최근 한 달만 받는다. 더 오래된 날을 고르면 그날부터 다시 받는다.
  data.from = [shift(today(), -31), ui.day].sort()[0];
  const recent = c => db.collection(c).where("date", ">=", data.from);
  frame();
  stops = [
    recent("queue").onSnapshot(s => {
      const by = new Map(); for (const x of docs(s)) by.set(x.date, [...(by.get(x.date) || []), x]);
      data.queue = [...by.values()].map(D.join); draw();
    }, broken),
    db.doc("desk/watch").onSnapshot(s => { data.watch = doc(s); draw(); }, () => {}),
    recent("issues").onSnapshot(s => { const all = D.days(docs(s)); data.issues = all.filter(x => x.issue); data.papers = all; draw(); }, broken),
    recent("desk/runs/days").onSnapshot(s => { data.runs = docs(s); draw(); }, () => {}),
    db.doc("desk/settings").onSnapshot(s => { data.settings = doc(s) || {}; draw(); }, () => {}),
    db.doc("desk/last").onSnapshot(s => { data.last = doc(s); draw(); }, () => {}),
    db.doc("desk/tasks").onSnapshot(s => { data.tasks = doc(s); draw(); }, () => {}),
    db.doc("desk/indicators").onSnapshot(s => { data.ind = doc(s); draw(); }, () => {})];
  revisions();
}
function revisions() {
  stopRevs?.(); data.revs = null;
  stopRevs = db.collection("desk/history/revs").where("date", "==", ui.day).onSnapshot(s => { data.revs = s.docs.map(x => D.plain(x.data())); draw(); }, () => { data.revs = []; draw(); });
}

/* ── 원고 카드 ── */
const slotName = e => Number(D.slotOf(e)) + "시 판";
function stateOf(e) {
  if (e.withdrawn) return ["지면에서 내린 기사", 1];
  if (e.returned) return ["다시 고치는 중", 1];
  if (D.checks(e).length) return ["고칠 점이 있음", 1];
  if (e.review?.verdict === "hold") return ["대조에서 보류", 1];
  if (e.review?.verdict === "pass") return [data.settings?.auto ? "대조 통과, 곧 실림" : "발행 승인 대기", 0];
  return ["대조 대기", 0];
}
const picture = a => a.photo ? {src: a.photo.src || "art/launch.webp", alt: a.photo.alt || a.photo.caption || ""}
  : a.art && a.art !== "data" ? {src: "art/" + (a.art === "economy" ? "work" : a.art) + ".webp", alt: "AI 일러스트"} : null;
const places = a => ["제목과 소개", ...a.body.filter(x => !x.startsWith("## ")).map((_, i) => i + 1 + "번째 문단")];
const reading = a => h("div.ed-body", a.body.flatMap((x, i) => [
  x.startsWith("## ") ? h("h4", x.slice(3)) : h("p", x),
  ...(a.visuals || []).filter(v => v.after === i + 1).map(v => h("div.ed-fig", h("b", v.title), v.goal && h("div", h("span", v.goal[0]), h("span", v.goal[1])), v.items.map(([l, ...t]) => h("div", h("span", l), h("span", t.map((x, k) => (v.series?.[k] ? v.series[k] + " " : "") + x).join(" · ")))), v.note && h("p.ed-small", v.note))),
  ...(a.photos || []).filter(v => v.after === i + 1).map(v => h("div.ed-fig", h("img", {src: v.src, alt: v.alt || "", loading: "lazy"}), h("p.ed-small", [v.caption, v.credit].filter(Boolean).join(" · "))))]));

function draft(date, e) {
  const key = date + "-" + e.key;
  return keep(key, [e, data.settings?.auto, ui.day], u => {
    const a = e.article, [state, bad] = stateOf(e), pic = picture(a), checks = e.withdrawn ? [] : D.checks(e), place = places(a);
    const at = f => change(date, q => f(q, {key: e.key, rev: e.rev, version: q.version, note: u.text}));
    return h("article.ed-card",
      h(bad ? "p.ed-state.bad" : "p.ed-state", state),
      h("p.ed-small", [md(date) + " 지면", when(e.at) + " 접수", e.rev + "차", slotName(e), e.wire && (a.kind === "side" ? "동향 사이드" : "동향 단신"), e.fix && "정정", "중요도 " + a.grade].filter(Boolean).join(" · ")),
      pic && h("img", {src: pic.src, alt: pic.alt, loading: "lazy"}),
      a.photo && h("p.ed-small", [a.photo.caption, a.photo.credit].filter(Boolean).join(" · ")),
      h("h3", a.title), h("p", a.deck),
      e.returned && h("p.ed-warn", "편집인 요청: " + e.returned),
      checks.map(c => h("p.ed-warn", c)),
      tips(a),
      e.review && h("p.ed-small", (e.review.verdict === "pass" ? "대조 통과. " : "대조에서 보류. ") + e.review.note),
      more("본문", reading(a)),
      more("근거 " + e.proofs.length + "개 · 출처 " + a.sources.length + "곳", proofs(e, place)),
      !!a.limits?.length && more("확인하지 못한 점 " + a.limits.length + "가지", h("ul", a.limits.map(x => h("li", x)))),
      choice(e, u),
      buttons(key, u, e.withdrawn ? [["다시 올리기 준비", () => run(key, () => at(D.restore))], ["버리기", "drop"]]
        : [["발행", "go", 1, checks.length || e.returned], ["고쳐 달라고 하기", "back"], ...(shots(e) || []), !e.live && ["버리기", "drop"]], {
        ...shotActs(date, e, u),
        go: {yes: "지금 지면에 싣기", job: () => D.publish(db, date, e.key, e.rev)},
        back: {yes: "돌려보내기", ask: "무엇을 고칠까요?", job: () => at(D.back)},
        drop: {yes: "버리기", ask: "이유 (비워도 됩니다)", free: true, job: () => at(D.drop)}}),
      fail(u));
  });
}
// 발행인이 고른 사진을 넣는다. 자동 작업이 싣지 않는 인물, 캐릭터, 로고, 홍보물도 여기서는 발행인이 정한다.
const SHOT = [["caption", "사진 설명", "2023년 12월 대법원에서 취임사를 하는 조희대 대법원장", "text"], ["taken", "찍은 날", "", "date"], ["credit", "찍은 사람이나 기관", "대법원", "text"], ["url", "사진이 있는 페이지 주소", "https://", "url"], ["license", "이용 조건", "저작권법 제24조의2 자유이용, 출처 표시", "text"], ["licenseUrl", "이용 조건이 적힌 주소 (비우면 위 주소)", "https://", "url"]];
async function shrink(file) {
  const img = await createImageBitmap(file).catch(() => { throw Error("이 사진을 열지 못했습니다. JPG나 PNG로 바꿔 주세요."); }), r = Math.min(1, 1365 / img.width), c = document.createElement("canvas");
  c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  for (const q of [.86, .74, .6]) { const b = await new Promise(f => c.toBlob(f, "image/jpeg", q)); if (b && b.size < 9e5) return b; }
  throw Error("사진이 너무 큽니다. 작은 것으로 골라 주세요.");
}
function shot(date, e, u) {
  const v = u.shot ||= {}, a = e.article, spots = a.body.flatMap((x, i) => x.startsWith("## ") || [...(a.visuals || []), ...(a.photos || [])].some(p => p.after === i + 1) ? [] : [[i + 1, a.body.slice(0, i + 1).filter(p => !p.startsWith("## ")).length + "번째 문단 뒤"]]);
  return {yes: "넣기", ready: () => !!v.file && ["caption", "taken", "credit", "url", "license"].every(k => (v[k] || "").trim()),
    form: check => h("div", h("label", "사진 파일", h("input", {type: "file", accept: "image/*", onchange: x => { v.file = x.target.files[0]; check(); }})), v.file && h("p.ed-small", v.file.name),
      SHOT.map(([k, name, hint, type]) => h("label", name, h("input", {type, value: v[k] || "", placeholder: hint, maxLength: k.endsWith("rl") ? 2000 : k === "caption" ? 260 : 100, oninput: x => { v[k] = x.target.value; check(); }}))),
      h("label", "넣을 자리", h("select", {onchange: x => { v.after = Number(x.target.value); }}, [[0, "대표 사진"], ...spots].map(([n, t]) => h("option", {value: String(n), selected: n === (v.after || 0)}, t))))),
    job: async () => {
      const assets = await use("assets"); if (!assets) throw Error("이 화면에서는 사진을 올릴 수 없습니다. 클로드에서 연 편집국에서 해 주세요.");
      const blob = await shrink(v.file), id = hex(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer())), up = await assets.upload(blob), t = k => (v[k] || "").trim();
      await D.photo(db, date, e.key, {id, src: "/_blob/" + up.id, caption: t("caption"), alt: t("caption"), taken: t("taken"), credit: t("credit"), url: t("url"), license: t("license"), licenseUrl: t("licenseUrl") || t("url")}, v.after || undefined);
      u.shot = null;
    }};
}
const choice = (e, u) => !!e?.picks?.length && more("사진 후보 " + e.picks.length + "장", e.picks.map(p => h("div.ed-log", h("b", p.what), h("p.ed-small", [p.who, p.date, p.license].join(" · ")), p.note && h("p.ed-small", p.note), h("p.ed-small", link(p.url, "사진 보러 가기")),
  h("div.ed-buttons", h("button", {type: "button", onclick: () => { u.shot = {caption: p.what, credit: p.who, taken: /^20\d\d-\d\d-\d\d$/.test(p.date) ? p.date : "", url: p.url, license: p.license}; u.mode = "shot"; u.error = ""; draw(); }}, "이 사진 넣기")))));
const shots = e => !!e && !e.withdrawn && [["사진 넣기", "shot"], e.article.photo?.owner && ["넣은 사진 빼기", "unshot"]];
// 기사에 남기는 말. 다음 기사 쓰기가 ‘편집인의말’로 읽는다. 본지의 독자 화면에 있던 칸을 옮겼다.
const word = (date, title, key, u) => ({yes: "남기기", say: "다음 기사부터 반영합니다. 독자에게는 보이지 않습니다.", ask: "이 기사에 한마디", job: () => D.remark(date, title, u.text.trim())});
const shotActs = (date, e, u) => e ? {shot: shot(date, e, u), unshot: {yes: "빼기", say: "앞서 있던 그림으로 돌아갑니다.", job: () => D.unphoto(db, date, e.key)}} : {};

// 교열 도구가 짚은 자리. 고치라는 뜻이 아니라 다시 읽어 볼 곳이다.
const tips = a => { const x = D.hints(a); return !!x.length && more("다시 볼 곳 " + x.length + "곳", x.map(t => h("p.ed-small", spot(t.at, a) + " · " + t.check))); };
const spot = (at, a) => (at.match(/body\[\d+\]/g) || []).length > 4 ? "문단 " + at.match(/body\[\d+\]/g).length + "곳" : at.replace(/\bbody\b(?!\[)/g, "본문 전체").replace(/body\[(\d+)\]/g, (_, n) => a.body.slice(0, n).filter(p => !p.startsWith("## ")).length + "번째 문단").replace(/sources\[(\d+)\]/g, "$1번 출처").replace("sources", "출처").replace("watch", "다음 쟁점").replace(/corrections\[(\d+)\]/, "정정 $1");
const proofs = (e, place) => [e.proofs.map((p, i) => {
  const s = e.article.sources[p.source - 1], seen = e.review && (e.review.checks?.find(c => c.proof === i + 1) || e.carry?.checks?.find(c => c.proof === i + 1));
  return h("div.ed-proof", h("p", p.claim), h("p.ed-small", "‘" + p.excerpt + "’ ", link(s?.[2], s?.[0] || "")),
    h("p.ed-small", [(p.at || []).map(n => place[n]).join(", "), seen && (seen.ok ? "대조함" : "맞지 않음"), e.seen.find(x => x.source === p.source)?.result !== "matched" && "원문을 열지 못함"].filter(Boolean).join(" · ")));
}), !!e.views?.length && h("p.ed-small", "해석으로 쓴 곳: " + e.views.map(n => place[n]).join(", "))];

const evidence = (e, n) => (e.fix ? "정정에 쓴 근거 " : "근거 ") + e.proofs.length + "개 · 출처 " + n + "곳";
const photos = e => e?.picks?.length ? "사진 후보 " + e.picks.length + "장" : "";
function published(date, solo, s, no) {
  const key = "p" + date + "-" + no, q = data.queue.find(q => q.date === date), e = q?.entries.find(e => e.no === no), ask = q?.asks?.find(x => x.no === no);
  const fixes = (data.issues.find(i => i.date === date)?.issue.corrections || []).filter(c => c.no === no).length, how = solo && (e?.approved ? "편집인이 승인해 실음" : e?.review?.verdict === "pass" ? "대조를 통과해 자동으로 실음" : "");
  return keep(key, [s, e?.approved, e?.review, e?.picks, e?.proofs.length, ask, fixes], u => fold(s.title,
    [solo && e && slotName(e), s.scope, "중요도 " + s.grade, fixes && "정정 " + fixes + "번", photos(e)].filter(Boolean).join(" · "), ask && !ask.answer && "정정 요청 중",
    h("p.ed-small", [how, (e?.rev || s.revision) && (e?.rev || s.revision) + "차 원고"].filter(Boolean).join(" · ")),
    ask && h("p.ed-warn", "정정 요청: " + ask.note),
    ask && h("p.ed-small", ask.answer ? "답: " + ask.answer : "다음 작업이 확인합니다."),
    more("본문", h("p", s.deck), reading(s)),
    e && more(evidence(e, e.article.sources.length), e.review && h("p.ed-small", e.review.note), proofs(e, places(e.article))),
    choice(e, u),
    buttons(key, u, [...(shots(e) || []), ask ? ["요청 지우기", () => run(key, () => change(date, q => D.unask(q, no)))] : ["정정 요청", "ask"], ["한마디", "word"], solo && ["내리기", "down"], e && ["변경 이력", () => { ui.key = e.key; go(1); }]], {
      ...shotActs(date, e, u),
      word: word(date, s.title, key, u),
      ask: {yes: "요청하기", ask: "무엇이 틀렸나요?", job: () => change(date, q => D.ask(q, {date, no, title: s.title, note: u.text}, iso()))},
      down: {yes: "지면에서 내리기", say: "독자판에서는 한 시간 안에 사라집니다. 원고는 남습니다.", job: () => D.withdraw(db, date, no)}}),
    fail(u)));
}

function dispatches(date, wire, q) {
  const mine = [...wire.items, ...wire.older].filter(d => kst(d.published || d.updated).slice(0, 10) === date);
  if (!mine.length) return [];
  return [h("section", h("div.ed-heading", h("h2", "실린 동향"), h("small", mine.length + "건")), mine.map(d => { const e = q?.entries.find(e => e.key === d.id); return keep("w" + date + d.id, [d, e?.review, e?.picks], u => fold(d.title,
    [e && slotName(e), d.form, "중요도 " + d.grade, clock(d.published || d.updated) + " 실림", photos(e)].filter(Boolean).join(" · "), "",
    more("본문", reading(d)), e && more(evidence(e, d.sources.length), e.review && h("p.ed-small", e.review.note), proofs(e, places(e.article))),
    choice(e, u),
    e && buttons("w" + date + d.id, u, [...(shots(e) || []), ["한마디", "word"], ["내리기", "down"], ["변경 이력", () => { ui.key = e.key; go(1); }]], {...shotActs(date, e, u), word: word(date, d.title, "w" + date + d.id, u), down: {yes: "지면에서 내리기", say: "독자판에서는 한 시간 안에 사라집니다. 원고는 남습니다.", job: () => D.withdraw(db, date, d.id)}}), fail(u))); }))];
}

/* ── 호외와 특별보고서 ── */
function bulletins() {
  const wait = data.queue.flatMap(q => (q.bulletins || []).filter(b => !b.live).map(b => ({date: q.date, id: b.id, x: b.item, b}))), out = (data.papers.find(p => p.date === ui.day)?.notices || []).map(n => ({date: ui.day, id: n.id, x: n}));
  const all = [...wait, ...out];
  if (!all.length) return [];
  return [h("section", h("h2", "호외와 특별보고서"), all.map(({date, id, x, b}) => keep("b" + (b ? "w" : "l") + date + id, [x, b], u => h("div.ed-log",
    h("small", [md(date), x.kind, "중요도 " + x.grade, b ? (b.held ? "보류" : "대조 대기") : x.withdrawn ? "철회" : "실림"].join(" · ")), h("b", x.title), b?.held && h("p.ed-warn", b.held),
    more("본문", reading(x), h("ul", x.sources.map(s => h("li", link(s[2], s[0])))) ),
    buttons("b" + (b ? "w" : "l") + date + id, u, b ? [["발행", "go", 1], ["버리기", "no"]] : [["내리기", "no"]], {go: {yes: "지금 지면에 싣기", job: () => D.bulletin(db, date, id, true)}, no: {yes: b ? "버리기" : "지면에서 내리기", job: () => D.bulletin(db, date, id, false)}}), fail(u)))))];
}

/* ── 판단 기록 ── */
// 고르지 않은 후보와 기사에서 내다본 일. 독자 지면에는 나가지 않는다.
function ledger(q) {
  const passed = q?.passed || [], outs = q?.outlooks || [], due = data.queue.flatMap(x => (x.outlooks || []).filter(o => x.date !== ui.day && o.check <= today() && !o.results?.length)).length;
  if (!passed.length && !outs.length && !due) return [];
  return [keep("ledger", [ui.day, passed, outs, due], () => h("section", h("h2", "판단 기록"),
    due > 0 && row("결과를 확인할 지난 전망", due + "건"),
    !!outs.length && more("내다본 일 " + outs.length + "건", outs.map(o => h("div.ed-log", h("small", md(o.check) + " 확인" + (o.results?.length ? " · " + o.results.at(-1).verdict : "")), h("b", o.claim), h("p", "틀린 것으로 볼 조건: " + o.flip), (o.results || []).map(v => h("p.ed-small", when(v.at) + " " + v.verdict + ". " + v.result))))),
    !!passed.length && more("고르지 않은 후보 " + passed.length + "건", passed.map(c => h("div.ed-log", h("b", c.title), h("p", c.why), c.when && h("p.ed-small", "다시 볼 조건: " + c.when))))))];
}
// 대조를 통과한 원고와 독자 지면의 글이 같은지 맞춰 본다.
function agree(x, q) {
  const es = (q?.entries || []).filter(e => e.live === e.rev && !e.withdrawn && x.issue.stories[e.no - 1]);
  if (!es.length) return "";
  const pick = a => JSON.stringify([a.title, a.deck, a.body, a.sources.map(s => s[2]), a.grade].map(v => typeof v === "string" ? v.trim() : v));
  return es.every(e => pick(e.article) === pick(x.issue.stories[e.no - 1])) ? "원고와 지면이 같음" : "원고와 지면이 다름";
}

/* ── 운영 현황 ── */
const TASKS = ["write", "check", "late", "watch", "draw", "vault"];
const task = k => data.tasks?.[k];
const at = (d, hm) => Date.parse(d + "T" + hm + ":00+09:00");
const HOUR = 60 * MIN, times = k => task(k)?.times || (task(k)?.time ? [task(k).time] : []);
// 예정 시각에서 70분이 지나도 기록이 없으면 확인할 일로 본다. 기록을 남기기 시작한 날부터만 따진다.
// 한 차례의 기록은 그 시각부터 같은 작업의 다음 차례 앞까지에서만 찾는다. 뒤 차례의 기록을 앞 차례의 완료로 세지 않는다.
// 어느 차례에도 들지 않는 기록(따로 돌린 것, 일정을 바꾸기 전의 것)은 extra로 돌려준다.
function missions(day, k) {
  const runs = data.runs.filter(r => r.date === day && r.task === k).sort((a, b) => a.at.localeCompare(b.at)), used = new Set(), from = Date.parse(task(k)?.from || data.tasks.from || 0);
  const starts = day < data.tasks.since ? [] : times(k).map(hm => ({hm, t: at(day, hm)})).filter(x => x.t >= from).sort((a, b) => a.t - b.t);
  const slots = starts.map(({hm, t}, i) => {
    const end = Math.min(starts[i + 1]?.t ?? Infinity, t + 6 * HOUR) - 5 * MIN, run = runs.find(r => !used.has(r) && Date.parse(r.at) >= t - 5 * MIN && Date.parse(r.at) < end), gap = now() - t;
    if (run) { used.add(run); return {hm, state: "완료", at: run.at, note: run.note}; }
    return gap < 0 ? {hm, state: "예정"} : gap < 70 * MIN ? {hm, state: "진행 중"} : {hm, state: "미확인", bad: true};
  });
  return {slots, extra: runs.filter(r => !used.has(r))};
}
// 매시간 확인은 하루 한 장에 시각만 쌓인다.
const watched = () => data.watch?.date === ui.day ? data.watch : null;
const watchLost = () => ui.day === today() && data.watch && now() - Date.parse(data.watch.at) > 130 * MIN;
function next() {
  const list = TASKS.filter(task).flatMap(k => times(k).flatMap(hm => [0, 1].map(n => ({k, t: at(shift(today(), n), hm)})))).filter(x => x.t > now()).sort((a, b) => a.t - b.t);
  return list[0] ? (kst(list[0].t).slice(0, 10) === today() ? "" : "내일 ") + clock(list[0].t) + "　" + task(list[0].k).name : "";
}
const mark = es => es.some(e => e.live) ? "실림" : es.length ? "원고" : "없음";
// 네 판이 어디까지 왔는지. 옛 호(정규 다섯 편)에는 쓰지 않는다.
function editions(day, q, x) {
  if (x && x.issue.flow !== "solo" || day < (data.tasks?.editions || "9")) return null;
  return h("div.ed-editions", D.slotsOf(data.settings?.plan).map(s => {
    const es = (q?.entries || []).filter(e => D.slotOf(e) === s.id && !e.withdrawn), deep = es.filter(e => !e.wire), wire = es.filter(e => e.wire), w = D.needOf(data.settings?.plan, s.id), goal = Object.values(w).reduce((a, b) => a + b, 0), done = es.filter(e => e.live).length;
    const end = at(day, s.id === "24" ? "23:59" : s.id + ":00"), begin = at(day, String(s.from).padStart(2, "0") + ":00");
    const state = !goal ? "쉼" : done >= goal ? "발행 완료" : now() < begin ? "예정" : now() < end ? (es.length ? "편집 중" : "취재 중") : now() < at(day, "00:00") + s.to * HOUR ? "늦어짐" : done ? "일부 발행" : "결호";
    return h(/늦|결호|일부/.test(state) ? "div.late" : done >= goal ? "div.complete" : "div", h("b", Number(s.id) + "시"), h("span", state), state === "예정" && !es.length ? h("small", [["국내", "국제"].filter(n => w[n]).length > 0 && "심층 " + ["국내", "국제"].filter(n => w[n]).join("·"), w.자유 && "심층 한 편", w.동향 && "동향 " + w.동향 + "건"].filter(Boolean).join(" · ")) : deep.length + (w.국내 || 0) + (w.국제 || 0) + (w.자유 || 0) > 0 && h("small", [...["국내", "국제"].filter(n => w[n]).map(n => n + " " + mark(deep.filter(e => e.article.scope === n))), w.자유 && "심층 " + mark(deep)].filter(Boolean).join(" · ")),
      !(state === "예정" && !es.length) && (w.동향 > 0 || wire.length > 0) && h("small", "동향 " + wire.filter(e => e.live).length + "/" + (w.동향 || 0)));
  }));
}
// 편집인이 지금 알아야 할 일. 맨 위에 모은다.
const alerts = day => !data.tasks ? [] : [
  watchLost() && ["호외 감시가 멈춰 있음", "마지막 확인이 " + when(data.watch.at) + "입니다. 사용량 한도에 걸렸을 수 있습니다."],
  ...TASKS.filter(task).flatMap(k => missions(day, k).slots.filter(m => m.bad).map(m => [m.hm + " " + task(k).name + " · 기록 없음", day === today() ? "예정 시각에서 70분이 지났지만 마쳤다는 기록이 없습니다." : "지금 일정표와 견준 결과입니다. 그날 일정이 달랐다면 빠진 것이 아닐 수 있습니다."])),
  ...(day === today() ? gaugeNotes() : [])].filter(Boolean);
function status() {
  const day = ui.day, x = data.issues.find(i => i.date === day), paper = data.papers.find(i => i.date === day), q = data.queue.find(q => q.date === day), live = !!x, es = (q?.entries || []).filter(e => !e.withdrawn);
  const late = !live && now() >= at(day, "06:00"), waiting = data.queue.flatMap(q => q.entries.filter(e => e.live !== e.rev).map(e => ({date: q.date, e}))).sort((a, b) => (b.date === day) - (a.date === day) || b.date.localeCompare(a.date) || a.e.at.localeCompare(b.e.at));
  const wired = [...(paper?.wire?.items || []), ...(paper?.wire?.older || [])].filter(d => kst(d.published || d.updated).slice(0, 10) === day).length;
  const label = live ? "심층 " + x.issue.stories.length + "편" + (wired ? ", 동향 " + wired + "건" : "") + " 발행" : wired ? "동향 " + wired + "건 발행" : late ? "첫 판 발행 지연" : es.length ? "편집 중" : "취재 대기";
  const sum = f => es.reduce((n, e) => n + f(e), 0), all = sum(e => e.proofs.length);
  const stages = es.length > 0 && [["원고", es.length, es.length], ["원문 확인", sum(e => e.proofs.filter(p => e.seen.find(s => s.source === p.source)?.result === "matched").length), all], ["대조", sum(e => new Set([...(e.review ? e.carry?.checks || [] : []), ...(e.review?.checks || [])].filter(c => c.ok).map(c => c.proof)).size), all], ["발행", es.filter(e => e.live === e.rev).length, es.length]];
  const log = [...(q?.log || []), ...data.runs.filter(r => r.date === day).map(r => ({at: r.at, by: task(r.task)?.name || r.task, what: "마침", title: "", note: r.note}))].sort((a, b) => b.at.localeCompare(a.at));
  const warn = alerts(day), last = [...data.runs].sort((a, b) => b.at.localeCompare(a.at))[0] || data.last, w = watched();
  return [
    keep("status", [day, x?.issue.updated, paper?.wire?.version, es.map(e => [e.key, e.rev, e.live, e.review?.at]), late, wired, w?.at, warn, next(), data.tasks?.editions, data.settings?.plan, Math.floor(now() / (10 * MIN))], () => h("section",
      h(late ? "div.ed-stage.late" : "div.ed-stage", icon(live ? "ok" : "clock", 21), h("h2", label)),
      late && h("p.ed-small", "독자 화면은 직전 지면을 유지합니다."),
      warn.map(([t, p]) => h("aside", h("b", t), h("p", p))),
      day === today() && next() && row("다음 작업", next()),
      editions(day, q, x),
      stages && h("ol.ed-progress", stages.map(([t, n, all]) => h(n >= all && all ? "li.complete" : "li", t, h("b", String(n), h("span", " / " + all))))),
      live && row("첫 발행", when(x.issue.ready)),
      live && row("최근 갱신", when([x.issue.updated, paper?.wire?.updated || ""].sort().at(-1))),
      w && row("호외 감시", w.count + "번 · 마지막 " + when(w.at)),
      live && agree(x, q) && row("원고와 지면", agree(x, q).replace("원고와 지면이 ", "")),
      live && row("심층에 쓴 출처", new Set(x.issue.stories.flatMap(s => s.sources.map(v => v[2]))).size + "건"))),
    ...(waiting.length ? [h("section", h("div.ed-heading", h("h2", "원고"), h("small", waiting.length + "건")), waiting.map(w => draft(w.date, w.e)))] : []),
    ...(live ? [h("section", h("div.ed-heading", h("h2", "실린 심층"), h("small", x.issue.stories.length + "편")), x.issue.stories.map((s, i) => published(day, x.issue.flow === "solo", s, i + 1)))] : []),
    ...(paper?.wire ? dispatches(day, paper.wire, q) : []),
    ...bulletins(), ...prism(q), ...ledger(q),
    keep("oplog", [day, log, last?.at, data.tasks], () => h("section", h("div.ed-heading", h("h2", "운영 기록"), h("small", "한국 시각")),
      last && row("최근 작업", [task(last.task)?.name, when(last.at)].filter(Boolean).join(" · ")),
      last && h("p.ed-small", last.note),
      more("작업 내역 · " + log.length + "건", log.length ? log.map(l => h("div.ed-log", h("b", when(l.at) + "　" + (l.by === "대화 담당" ? "Claude 대화(대화 담당)" : l.by) + " · " + l.what), (l.title || l.rev) && h("p", [l.title, l.rev && l.rev + "차"].filter(Boolean).join(" · ")), l.note && h("p.ed-small", l.note))) : h("p.ed-small", "이날 기록된 작업이 없습니다.")),
      data.tasks && more("정기 일정", schedule())))];
}
// 실행 기록을 편집국에 남기지 않는 작업. 일정이나 하는 일이 바뀌면 여기도 고친다.
const QUIET = [{name: "호외 감시 (26분)", unit: "속보감시실", when: "매시 26분", log: "기록은 호외 감시에 함께 남김", does: "56분 감시와 번갈아 새로 터진 큰일을 살피고 세계지도 GLOBE를 고칩니다. 이미 나간 사건의 추적은 56분 감시가 맡습니다."},
  {name: "인물", unit: "보도국", when: "매일 13:22", does: "인물 지면의 화제 순위와 명단, 초상과 사진, 예측 결과를 돌봅니다. 수요일과 일요일에는 새 인물 글을 한 편 쓰고, 화요일과 토요일에는 다음에 쓸 사람의 언론 조사를 맡깁니다."},
  {name: "인물 대조", unit: "편집감사실", when: "수·일 18:43", does: "새 인물 글과 먼저 실린 인물 글 두 편의 출처를 새로 열어 틀린 사실을 바로잡습니다."},
  {name: "인물 초상 받기", when: "매일 4번", does: "09:52, 15:52, 17:52, 21:52에 새로 온 초상을 보고, 지금 것보다 덜 닮지 않았으면 바꿔 붙입니다."},
  {name: "늦는 지표 옮기기", when: "월~토 2번", does: "07:49와 15:49에 코스피 종가, 유가, 기준금리처럼 원자료가 늦는 값을 보도 두 곳에서 확인해 먼저 적습니다."},
  {name: "이코노미스트 발행일 알림", when: "토 08:47", does: "새 호가 나왔다고 발행인에게 알리고, 발행인이 올려 준 파일을 노트로 정리합니다."},
  {name: "독자 주소 올리기", when: "발행 직후와 매시 4분", does: "실린 기사와 사진, 바뀐 화면을 독자가 보는 주소에 올립니다. 지표 요약도 편집국으로 옮깁니다."},
  {name: "지지율·의석 갱신과 기념일 디자인", when: "월·목 15:17", does: "여론조사와 국회 의석을 새 값으로 맞춥니다. 목요일에는 기념일 디자인도 돌봅니다."},
  {name: "PRISM 훈련", when: "일 03:29", does: "과거 사례로 예측을 연습하고, 앞으로 30일과 90일의 예측을 봉인해 두었다가 채점합니다. 기록은 백업에 있고 독자에게는 보이지 않습니다."}];
const schedule = () => [...TASKS.filter(task).map(k => row(task(k).name, times(k).join("  "))), task("flash") && row(task("flash").name, "매시 " + task("flash").minute + "분"), ...QUIET.map(q => row(q.name, q.when))];
// 지표는 깃허브가 하루 다섯 번 받는다. 편집국은 '독자 주소 올리기'가 옮겨 적은 요약을 본다. 밤새 간격이 아홉 시간 반이고 깃허브가 한 번 건너뛰면 열세 시간이라, 열일곱 시간을 넘기면 멈춘 것으로 본다.
// 지지율 조사는 두 주마다 나온다. 스무이틀이 지나도록 새것이 없으면 두 번을 놓친 셈이다. 의석은 월요일과 목요일에 확인한다.
const idle = d => Math.floor((Date.parse(today()) - Date.parse(d)) / (24 * HOUR));
const gaugeNotes = () => { const x = data.ind; return !x ? [] : [
  now() - Date.parse(x.at) > 17 * HOUR && ["지표가 멈춰 있음", "마지막 갱신이 " + when(x.at, today()) + "입니다. 깃허브의 지표 수집이나 편집국으로 옮겨 적는 작업이 멈췄을 수 있습니다."],
  x.items.some(i => i.old) && ["묵은 지표", x.items.filter(i => i.old).map(i => i.n).join(", ") + "에 열흘 넘게 새 값이 없습니다."],
  x.poll && idle(x.poll.to) > 22 && ["새 여론조사 없음", "마지막 조사가 끝난 지 " + idle(x.poll.to) + "일이 지났습니다. 명절처럼 조사를 쉰 때가 아니면 놓친 조사가 있을 수 있습니다."],
  idle(x.seat) > 9 && ["의석 확인이 멈춰 있음", "국회 의석을 " + idle(x.seat) + "일째 확인하지 못했습니다. 월요일과 목요일 15:17 작업이 다시 확인합니다."],
  x.warn.length > 0 && ["받지 못한 지표", x.warn.join(" / ")]].filter(Boolean); };
const gaugeSig = () => [data.ind, gaugeNotes().length];
function gauge() {
  const x = data.ind, on = d => d.length === 6 ? Number(d.slice(4)) + "월분" : Number(d.slice(4, 6)) + "월 " + Number(d.slice(6)) + "일";
  return h("div.ed-job", h("p", h("b", "지표")), h("p.ed-small", "시장, 금리, 물가는 깃허브가 하루 다섯 번 받습니다. 의석은 월요일과 목요일, 지지율은 목요일 15:17 작업이 맞춥니다."),
    !x ? h("p", "아직 옮겨 적은 기록이 없습니다.") : [row("마지막 갱신", when(x.at, today())), gaugeNotes().map(([t, p]) => h("aside", h("b", t), h("p", p))), !gaugeNotes().length && row("상태", "이상 없음"),
      x.poll && row("최근 여론조사", md(x.poll.to) + " · 긍정 " + x.poll.yes + "%, 부정 " + x.poll.no + "%"), row("국회 의석", md(x.seat) + " 확인"),
      more("지표 " + x.items.length + "개의 값과 기준일", x.items.map(i => row(i.n + " · " + on(i.d), i.v.toLocaleString("ko-KR", {minimumFractionDigits: i.dp, maximumFractionDigits: i.dp}) + i.u)))]);
}
// 여덟 분야를 하루 한 번 살핀 판단. 특별보고서를 낼 만큼 쌓였는지 견주어 본다.
function prism(q) {
  const b = q?.prism; if (!b) return [];
  return [keep("prism", [ui.day, b], () => h("section", h("div.ed-heading", h("h2", "PRISM 점검"), h("small", when(b.at))), h("p", b.note), more("분야별 판단", b.areas.map(a => h("div.ed-log", h("b", a.name), a.moved && h("p.ed-warn", "변화 있음"), h("p.ed-small", a.note))))))];
}

/* ── 변경 이력 ── */
const PARTS = {title: "제목", deck: "부제", topic: "꼭지", grade: "중요도", body: "본문", watch: "다음 쟁점", homeDeck: "첫 화면 요약", series: "이어보기 이름", sources: "출처", art: "대표 그림", photo: "사진", visuals: "그래픽", events: "주요 경과", terms: "용어 풀이", further: "함께 읽을 글", highlights: "밑줄", limits: "확인하지 못한 점"};
function parts(a, k) {
  const x = a[k];
  if (x === undefined || x === null) return [];
  if (k === "photo") return [[x.caption, x.credit, x.license].filter(Boolean).join("\n")];
  if (k === "visuals") return x.map(v => [v.title, ...v.items.map(i => i.join(" · ")), v.note].filter(Boolean).join("\n"));
  return Array.isArray(x) ? x.map(v => Array.isArray(v) ? v.join(" · ") : String(v)) : [String(x)];
}
// 그대로인 문단을 먼저 맞춘다. 문단이 자리만 옮겨도 뒤가 모두 바뀐 것으로 보이지 않는다.
function compare(a, b) {
  const s = Array.from({length: a.length + 1}, () => new Uint16Array(b.length + 1)), out = [];
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) s[i][j] = a[i] === b[j] ? 1 + s[i + 1][j + 1] : Math.max(s[i + 1][j], s[i][j + 1]);
  for (let i = 0, j = 0; i < a.length || j < b.length;) {
    if (i < a.length && j < b.length && a[i] === b[j]) { i++; j++; }
    else if (i === a.length || j < b.length && s[i][j + 1] > s[i + 1][j]) out.push([b[j++], 0]);
    else out.push([a[i++], 1]);
  }
  return out;
}
function history() {
  if (!data.revs) return [h("p", {role: "status"}, "저장본을 확인하고 있습니다.")];
  const day = ui.day, q = data.queue.find(q => q.date === day), x = data.issues.find(i => i.date === day), entries = q?.entries || [], names = new Map();
  for (const r of [...data.revs].sort((a, b) => a.rev - b.rev)) names.set(r.key, r.entry.article.title + (entries.some(e => e.key === r.key) ? "" : " (버린 원고)"));
  for (const e of entries) names.set(e.key, slotName(e) + (e.wire ? " 동향 · " : " 심층 · ") + e.article.title);
  if (!entries.length) (x?.issue.stories || []).forEach((s, i) => names.set("no-" + (i + 1), s.title));
  if (!names.size) return [h("section", h("h2", "원고 비교와 복원"), h("p", "이날 저장된 원고가 없습니다."))];
  const key = names.has(ui.key) ? ui.key : (entries[0]?.key || [...names.keys()][0]), cur = entries.find(e => e.key === key);
  const list = [...(cur ? [{id: "current", e: cur}] : []), ...data.revs.filter(r => r.key === key).map(r => ({id: r.rev + "-" + r.entry.at, e: r.entry})).sort((a, b) => b.e.at.localeCompare(a.e.at))];
  const pick = select("h-key", "기사 선택", key, [...names], v => { ui.key = v; ui.old = ui.fresh = ""; });
  const cor = (x?.issue.corrections || []).filter(c => cur ? c.no === cur.no : "no-" + c.no === key);
  const fixed = !!cor.length && more("정정 기록 · " + cor.length + "건", cor.map(c => h("div.ed-diff", h("p.ed-before", h("b", "기존"), c.before), h("p.ed-after", h("b", "바로잡음"), c.after))));
  if (list.length < 2 && !(list.length && !cur)) return [h("section", h("h2", "원고 비교와 복원"), pick, h("p", day < shift(today(), -13) ? "2주가 지난 저장본은 백업으로 옮겼습니다. ‘MetaPolitics 백업’의 지난 이력에서 받을 수 있습니다." : "이 기사는 원고가 한 판뿐이라 비교할 것이 없습니다."), fixed)];
  const name = v => v.e.rev + "차 · " + when(v.e.at) + (v.id === "current" ? " 현행" : v.e.live === v.e.rev ? " 실렸던 판" : "");
  const newer = list.find(v => v.id === ui.fresh) || list[0], older = list.find(v => v.id === ui.old) || list.find(v => v !== newer) || newer;
  const diff = Object.keys(PARTS).map(k => [PARTS[k], compare(parts(older.e.article, k), parts(newer.e.article, k))]).filter(([, r]) => r.length);
  const src = older.id === "current" ? newer : older;
  return [h("section", h("h2", "원고 비교와 복원"), pick,
    h("div.ed-pair", select("h-old", "기준 원고", older.id, list.map(v => [v.id, name(v)]), v => { ui.old = v; ui.fresh = newer.id; }), select("h-new", "비교 원고", newer.id, list.map(v => [v.id, name(v)]), v => { ui.fresh = v; ui.old = older.id; })),
    keep("diff-" + key, [older.id, newer.id, older.e, newer.e], () => h("div", diff.length ? [h("p.ed-small", "달라진 부분만 표시합니다."), diff.map(([t, r]) => h("div.ed-diff", h("h3", t), r.map(([v, gone]) => h(gone ? "p.ed-before" : "p.ed-after", h("b", (gone ? older : newer).e.rev + "차"), v))))] : h("p", older === newer ? "남은 원고가 한 판뿐입니다." : "두 원고의 내용이 같습니다."))),
    src.id !== "current" && (diff.length || !cur) && restore(day, key, src.e, cur, Math.max(...list.map(v => v.e.rev)) + 1), fixed)];
}
function restore(day, key, e, cur, rev) {
  const k = "back-" + day + "-" + key + "-" + e.at;
  return keep(k, [e.rev, rev, cur?.live], u => {
    u.f ||= {fix: false, before: "", after: ""};
    const pass = e.review?.verdict === "pass" && !D.checks(e).length, up = !!cur?.live && !cur.withdrawn && pass;
    if (u.mode !== "open") return h("div", h("button.ed-action", {type: "button", onclick: () => { u.mode = "open"; draw(); }}, e.rev + "차 원고 복원"));
    const area = (n, t) => h("label", t, h("textarea", {id: "r-" + n, rows: 3, maxLength: 1600, value: u.f[n], oninput: x => { u.f[n] = x.target.value; }}));
    const fix = h("div", {hidden: !u.f.fix}, area("before", "기존 내용"), area("after", "바로잡은 내용"));
    return h("div.ed-reset", h("h3", "복원할 원고 확인"),
      h("p", up ? e.rev + "차의 글과 근거로 새 " + rev + "차를 만들어 싣습니다. 독자판에는 한 시간 안에 나옵니다. 지금 원고는 이력에 남습니다." : e.rev + "차를 새 " + rev + "차 원고로 되돌립니다. " + (pass ? "" : "대조를 통과한 판이 아니어서 다음 대조를 거쳐야 실립니다.")),
      up && h("label.ed-checkbox", h("input", {type: "checkbox", checked: u.f.fix, onchange: x => { u.f.fix = x.target.checked; fix.hidden = !u.f.fix; }}), "사실이 바뀌어 독자에게 정정문을 보입니다."), up && fix,
      h("div.ed-buttons", h("button.ed-main", {type: "button", disabled: u.busy, onclick: () => run(k, async () => {
        const p = up && u.f.fix ? {before: u.f.before.trim(), after: u.f.after.trim()} : {};
        if (up && u.f.fix && !(p.before && p.after)) throw Error("기존 내용과 바로잡은 내용을 적어 주세요.");
        await change(day, q => D.revive(q, {date: day, entry: e, rev, ...p}, iso()));
        if (up) await D.publish(db, day, key, rev);
        ui.old = ui.fresh = "";
      })}, u.busy ? "저장하는 중" : "새 차수로 복원"), h("button", {type: "button", disabled: u.busy, onclick: () => { u.mode = ""; draw(); }}, "취소")), fail(u));
  });
}

/* ── 조직·임무 ── */
const KO = ["", "한", "두", "세", "네", "다섯", "여섯"];
const HUE = {보도국: "#287BA9", 편집감사실: "#86B94B", 속보감시실: "#D56754", 운영관리실: "#E8AE4D"};
// 발행인이 준 조직도에 있는 로고.
const LOGO = {claude: "data:image/webp;base64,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", gpt: "data:image/webp;base64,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"};
// 조직도. 부서와 시각은 임무 기록에서 읽어 그리므로 일정이 바뀌면 그림도 따라 바뀐다. 폰 폭 350을 기준으로 그린다.
function chart(units) {
  const ns = "http://www.w3.org/2000/svg", els = [], X = 40, L = 258, G = 312;
  const add = (tag, o, text) => { const el = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(o)) el.setAttribute(k, v); if (text) el.textContent = text; els.push(el); };
  const say = (x, y, cls, t, anchor = "start") => add("text", {x, y, class: cls, "text-anchor": anchor}, t), path = (d, cls = "line") => add("path", {d, class: cls}), tip = (x, y, d) => path(`M${x} ${y}` + {up: "l-4 7h8z", down: "l-4-7h8z", left: "l7-4v8z"}[d], "tip");
  const wide = (t, size) => [...t].reduce((n, c) => n + (/[가-힣]/.test(c) ? .88 : c === " " ? .24 : .55), 0) * size, at = {};
  add("circle", {cx: 9, cy: 16, r: 6, class: "tip"}); say(24, 22, "t1", "발행인 겸 편집인"); say(24, 41, "t3", "매체의 방향, 일정, 권한, 공개 범위를 정한다");
  // 로고 색을 바꾸지 않으려고 어두운 화면에서도 흰 바탕에 둔다.
  const logo = (src, x, y, width, height) => { add("rect", {x: x - 3, y: y - 3, width: width + 6, height: height + 6, rx: 4, fill: "#fff"}); add("image", {href: src, x, y, width, height}); };
  path("M24 56H350M24 142H350M114 66V132", "thin"); path("M9 99H20"); logo(LOGO.claude, 26, 89.5, 80, 18.6);
  say(124, 76, "t4 strong", "대화"); say(124, 91, "t4", "발행인 지시에 따라 취재·검토·수정·발행"); say(124, 114, "t4 strong", "예약 작업"); say(124, 129, "t4", "아래 네 부서의 정기 업무 수행".replace("네", KO[units.length] || units.length + "개"));
  let y = 172;
  for (const {name, jobs} of units) {
    path(`M${X} ${y}H248`, "thin"); add("rect", {x: X, y: y - 2, width: 44, height: 4, fill: HUE[name] || "currentColor"});
    y += 25; path(`M9 ${y - 5}H22`); add("circle", {cx: 26, cy: y - 5, r: 3.5, class: "node"}); say(X, y, "t1", name); at[name] = {y: y - 5, x: X + wide(name, 16) + 9};
    for (const [job, often] of jobs) { y += 21; say(X, y, "t2", job); if (wide(job, 13) + wide(often, 12) > 190) y += 16; say(248, y, "t3", often, "end"); }
    y += 28;
  }
  const last = at[units.at(-1).name].y, news = at.보도국, flash = at.속보감시실, ops = at.운영관리실, end = y + 22;
  path(`M9 16V${last}`);
  if (news && ops && ops.y - news.y > 190) {
    const mid = (news.y + ops.y) / 2, a = mid - 82, b = mid + 78;
    add("rect", {x: 278, y: a, width: 68, height: 160, class: "dash"}); say(G, a + 16, "t4 strong", "외부 협력", "middle"); logo(LOGO.gpt, 283, a + 24, 58, 14.9); path(`M284 ${a + 47}H340M284 ${a + 115}H340`, "thin");
    ["일러스트", "사진 찾기", "자료 확인", "기념일 디자인"].forEach((t, i) => say(G, a + 61 + i * 15, "t4", t, "middle"));
    say(G, a + 128, "t5", "발행인 요청 시", "middle"); ["독자판", "검토·자문"].forEach((t, i) => say(G, a + 141 + i * 13, "t5 strong", t, "middle"));
    path(`M${news.x} ${news.y}H${G}V${a - 4}`, "dash"); tip(G, a, "down"); say(G - 6, news.y - 7, "t4 strong", "주문", "end");
    path(`M${ops.x + 4} ${ops.y}H${G}V${b + 4}`, "dash"); tip(G, b, "up"); tip(ops.x, ops.y, "left"); say(G - 3, ops.y - 8, "t4 strong", "주문·납품", "end");
  }
  if (flash) {
    const hop = ops && ops.y > flash.y ? `V${ops.y - 5}a5 5 0 0 1 0 10` : "";
    path(`M${flash.x} ${flash.y}H${L}${hop}V${end - 4}`); tip(L, end, "down"); say(L - 8, end - 9, "t4 strong", "호외는 확인 즉시 발행", "end");
  }
  path(`M0 ${end}H350M0 ${end + 50}H350`);
  [[30, "집필", "보도국"], [143, "대조와 발행", "편집감사실·운영관리실"], [L, "저장소", ""], [325, "독자판", ""]].forEach(([x, t, who]) => { say(x, end + 22, "t2", t, "middle"); say(x, end + 39, "t4", who, "middle"); });
  [68, 216, 288].forEach(x => { path(`M${x - 6} ${end + 18}h9`); path(`M${x + 7} ${end + 18}l-5-3v6z`, "tip"); });
  say(175, end + 73, "t2", "쓴 쪽은 자기 글을 통과시킬 수 없다", "middle");
  const svg = document.createElementNS(ns, "svg"); svg.setAttribute("viewBox", `-1 0 352 ${end + 80}`); svg.setAttribute("class", "ed-chart"); svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "조직도. 발행인 겸 편집인 아래에서 Claude가 대화와 예약 작업으로 운영합니다. 예약 작업의 부서는 " + units.map(u => u.name + "(" + u.jobs.map(j => j[0] + " " + j[1]).join(", ") + ")").join(", ") + "입니다. 외부 협력은 ChatGPT."); svg.append(...els);
  return svg;
}
function organization() {
  if (!data.tasks) return [h("section", h("h2", "조직·임무"), h("p", "임무 기록이 아직 없습니다."))];
  const list = TASKS.filter(task).map(k => ({...task(k), ...missions(ui.day, k)})), all = list.flatMap(t => t.slots), done = all.filter(m => m.state === "완료").length, bad = all.filter(m => m.bad).length, w = task("flash"), seen = watched();
  const units = [...new Set([...list.map(t => t.unit), w?.unit].filter(Boolean))].sort((a, b) => (a === "운영관리실") - (b === "운영관리실"));
  const rule = t => more("업무 지침", h("p.ed-guide", t.prompt), h("p.ed-small", md(data.tasks.copied) + "에 옮겨 적은 사본입니다. 고치려면 클로드 대화에서 말하세요."));
  const line = (left, right, warn, note) => { const x = [h("span", left), h(warn ? "strong.ed-warn" : "strong", right)]; return note ? h("details.ed-run", h("summary", h("span.ed-row", ...x)), h("p.ed-small", note)) : h("div.ed-row", ...x); };
  const job = t => { const n = t.slots.filter(m => m.state === "완료").length, off = t.slots.filter(m => m.bad).length; return h("div.ed-job", h("p", h("b", t.name)), h("p.ed-small", t.does),
    more(t.slots.length ? "완료 " + n + "/" + t.slots.length + (off ? " · 기록 없음 " + off : "") : t.extra.length ? "실행 " + t.extra.length + "번" : "이날 기록이 없음",
      t.slots.map(m => line(m.hm, m.state === "완료" ? clock(m.at) + " 마침" : m.state, m.bad, m.note)), t.slots.length > 0 && t.extra.length > 0 && h("p.ed-small", "정해진 차례 밖에서 돈 기록"), t.extra.map(r => line(clock(r.at), "마침", false, r.note))), rule(t)); };
  return [keep("org", [ui.day, list, seen, data.tasks, gaugeSig()], () => h("section", h("h2", "조직·임무"),
    h("p", "발행인 겸 편집인이 편집 방향과 조직, 일정, 권한, 공개 범위를 최종 결정합니다. 내부 운영은 Claude가 맡아, 발행인과의 대화와 " + (KO[units.length] || units.length + "개") + " 부서의 예약 작업으로 일합니다."),
    chart(units.map(n => ({name: n, jobs: [...(w?.unit === n ? [[w.name, "매시 " + w.minute + "분"]] : []), ...list.filter(t => t.unit === n).map(t => [t.name, "매일 " + times(TASKS.find(k => task(k)?.name === t.name)).length + "번"]), ...QUIET.filter(q => (q.unit || "운영관리실") === n).map(q => [q.name, q.when])]}))),
    h("div.ed-unit", h("h3", {style: "border-color:var(--ink)"}, "Claude · 내부 운영"),
      h("div.ed-job", h("p", h("b", "대화")), h("p.ed-small", "발행인의 직접 지시를 받아 특별 취재, 기사 작성, 검토, 수정, 발행, 편집 방향 개선, 시스템 개편을 합니다. 작업 기록에 ‘대화 담당’으로 남는 주체가 이것입니다. 따로 둔 부서가 아닙니다.")),
      h("div.ed-job", h("p", h("b", "예약 작업")), h("p.ed-small", "아래 부서들의 정규 업무를 정해진 시각에 합니다. 대화와 예약 작업은 같은 Claude가 일하는 두 가지 방식입니다."))),
    all.length > 0 && row(md(ui.day) + " 정해진 작업", "완료 " + done + "/" + all.length + (bad ? " · 기록 없음 " + bad : "")),
    units.map(n => h("div.ed-unit", h("h3", {style: "border-color:" + (HUE[n] || "var(--prism)")}, n),
      w?.unit === n && h("div.ed-job", h("p", h("b", w.name)), h("p.ed-small", w.does), row("매시 " + w.minute + "분", seen ? seen.count + "번 · 마지막 " + when(seen.at) : "이날 기록이 없음"), seen?.note && more("마지막 확인 내용", h("p.ed-small", seen.note)), rule(w)),
      list.filter(t => t.unit === n).map(job),
      QUIET.filter(q => (q.unit || "운영관리실") === n).map(q => h("div.ed-job", h("p", h("b", q.name)), h("p.ed-small", q.does), row(q.when, q.log || "실행 기록을 여기 남기지 않음"))), n === "운영관리실" && gauge())),
    h("div.ed-unit", h("h3", {style: "border-color:var(--gray)"}, "ChatGPT · 외부 협력"),
      h("div.ed-job", h("p", h("b", "정규 협력")), h("p.ed-small", "일러스트 제작, 실제 사진 탐색과 이용 조건 확인, Claude가 접근하지 못한 공개 자료 확인, 국내외 주요 언론의 사건 분석과 논조 조사, 기념일 디자인 제작을 합니다. 주문과 완성본은 구글 드라이브로 주고받습니다.")),
      h("div.ed-job", h("p", h("b", "발행인이 요청할 때")), h("p.ed-small", "독자판 평가와 감사보고서, 기사와 편집 품질 검토, 디자인과 운영 개선안 자문, 조직과 업무기록 분석을 합니다.")),
      h("p.ed-small", "부서를 지휘하거나 기사를 발행할 권한은 없습니다. 자문 결과를 받아들일지는 발행인이 정합니다.")))),
    data.tasks.guide && keep("guide", [data.tasks.guide], () => h("section", h("h2", "편집 지침"), h("p.ed-small", "기사를 쓰고 대조할 때 읽는 글입니다."),
      data.tasks.guide.split(/\n\n/).map(t => { const m = t.match(/^\[(.+?)\]\s*/); return more(m[1], h("p.ed-guide", t.slice(m[0].length))); }), more("원고 양식", h("p.ed-guide", data.tasks.format))))];
}
// 지난 기사에 쓴 출처와 근거를 함께 찾는다. 치는 동안 입력칸은 그대로 두고 결과만 바꾼다.
function research() {
  const all = data.queue.flatMap(q => q.entries.flatMap(e => e.article.sources.map((s, i) => ({date: q.date, title: e.article.title, s, p: e.proofs.filter(p => p.source === i + 1)})))).reverse();
  return keep("find", [data.queue.map(q => q.date + q.version)], u => {
    const out = h("div"), show = () => {
      const word = u.text.trim().toLowerCase(), hit = word.length > 1 ? all.filter(x => [x.title, ...x.s, ...x.p.flatMap(p => [p.claim, p.excerpt])].join(" ").toLowerCase().includes(word)) : [];
      out.replaceChildren(h("p.ed-small", word.length > 1 ? hit.length + "건" + (hit.length > 30 ? " 가운데 30건" : "") : "출처 " + all.length + "건에서 찾습니다."),
        ...hit.slice(0, 30).map(x => h("div.ed-log", h("small", md(x.date) + " · " + x.title), h("b", link(x.s[2], x.s[0])), h("p.ed-small", x.s[1]), x.p.length > 0 && more("근거 " + x.p.length + "개", x.p.map(p => h("p.ed-small", p.claim + " (‘" + p.excerpt + "’)"))))));
    };
    show();
    return h("section", h("h2", "취재자료 찾기"), h("div.ed-reset", h("label", "기사, 기관, 근거에 나온 말", h("input", {id: "find-text", type: "search", maxLength: 60, value: u.text, oninput: e => { u.text = e.target.value; show(); }}))), out);
  });
}

/* ── 지시·예약 ── */
function orders() {
  const list = data.settings?.orders || [], on = list.filter(o => !o.ended && (!o.day || o.day >= today())), off = list.filter(o => !on.includes(o)).reverse(), auto = data.settings?.auto === true;
  const asks = data.queue.flatMap(q => (q.asks || []).map(a => ({...a, date: q.date})));
  // 한 번만 쓸 지시는 아직 안 나온 가장 가까운 지면에 붙인다.
  const target = data.issues.some(i => i.date === today()) ? shift(today(), 1) : today();
  return [
    keep("order", [target], u => {
      u.f ||= {text: "", once: false};
      const ok = h("button.ed-action", {type: "button", disabled: u.busy || !u.f.text.trim(), onclick: () => run("order", () => settings(s => ({orders: [...(s.orders || []), {id: seed(4), at: iso(), text: u.f.text.trim(), ...(u.f.once ? {day: target} : {})}].slice(-60)})))}, u.busy ? "저장하는 중" : "지시 등록");
      return h("section", h("h2", "편집인 지시"), h("div.ed-reset", h("label", "지시 내용", h("textarea", {id: "order-text", rows: 4, maxLength: 1600, value: u.f.text, placeholder: "기사를 고르고 쓰고 대조할 때 읽습니다.", oninput: e => { u.f.text = e.target.value; ok.disabled = !u.f.text.trim(); }})),
        h("label.ed-checkbox", h("input", {type: "checkbox", checked: u.f.once, onchange: e => { u.f.once = e.target.checked; }}), md(target) + " 지면에만 적용"), ok, fail(u)));
    }),
    h("section", h("h2", "적용 중인 지시"), on.length ? on.map(o => keep("o" + o.id, o, u => h("div.ed-log", h("small", when(o.at) + " · " + (o.day ? md(o.day) + " 지면" : "계속 적용")), h("p", o.text),
      buttons("o" + o.id, u, [["지시 끝내기", () => run("o" + o.id, () => settings(s => ({orders: s.orders.map(x => x.id === o.id ? {...x, ended: iso()} : x)})))]], {}), fail(u)))) : h("p.ed-small", "적용 중인 지시가 없습니다."),
      !!off.length && more("끝난 지시 · " + off.length + "건", off.map(o => h("div.ed-log", h("small", when(o.at)), h("p", o.text))))),
    ...(asks.length ? [h("section", h("h2", "정정 요청"), asks.map(a => h("div.ed-log", h("small", md(a.date) + " · " + (a.answer ? "답함" : "대기")), h("b", a.title), h("p", a.note), a.answer && h("p.ed-small", "답: " + a.answer))))] : []),
    keep("auto", [auto, data.tasks, next()], u => h("section", h("h2", "예약과 발행"),
      next() && row("다음 작업", next()), data.tasks && more("작업별 시각", schedule()),
      row("자동 발행", auto ? "켜짐" : "꺼짐"),
      h("p.ed-small", auto ? "검사와 대조를 통과한 기사는 승인 없이 나갑니다." : "발행을 눌러야 기사가 나갑니다."),
      buttons("auto", u, [[auto ? "자동 발행 끄기" : "자동 발행 켜기", "set"]], {set: {yes: auto ? "승인받고 싣기" : "승인 없이 싣기", job: () => settings(() => ({auto: !auto, at: iso()}))}}), fail(u))),
    keep("plan", [data.settings?.plan, uiOf("plan").pick], u => { const id = data.settings?.plan || "A", pick = u.pick || id; return h("section", h("h2", "지면 구성"), row("지금 구성", D.PLANS[id]?.name || id), h("p.ed-small", D.PLANS[id]?.does || ""),
      more("다른 구성으로 바꾸기", h("div.ed-plans", {role: "radiogroup", "aria-label": "지면 구성"}, Object.entries(D.PLANS).map(([k, p]) => h("label", h("input", {type: "radio", name: "plan", value: k, checked: pick === k, disabled: u.busy, onchange: () => { u.pick = k; draw(); }}), h("span", h("b", p.name + (k === id ? " (지금)" : "")), h("small", p.does))))),
        h("p.ed-small", "바꾸면 다음 판부터 적용됩니다. 이미 실린 기사는 그대로 둡니다."),
        h("button.ed-action", {type: "button", disabled: u.busy || pick === id, onclick: () => run("plan", () => settings(() => ({plan: pick})))}, u.busy ? "저장하는 중" : pick === id ? "바꿀 구성을 고르세요" : "‘" + D.PLANS[pick].name + "’로 바꾸기")), fail(u)); })];
}

/* ── 교열 통계 ── */
const tally = list => [...list.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
const bars = list => { const max = Math.max(1, ...list.map(x => x[1])); return list.length ? h("div.ed-bars", list.map(([t, n]) => { const b = h("b"); b.style.width = 100 * n / max + "%"; return h("div", h("span", t), h("span", b), h("em", String(n))); })) : h("p.ed-small", "집계할 자료가 없습니다."); };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
function hints(a) {
  const ps = a.body.filter(p => !p.startsWith("## ")), all = ps.join("\n"), marks = a.highlights || [], out = [], ends = tally((all.match(/[가-힣]{2}[.?!](?=\s|$)/g) || []));
  if (a.title.length > 40) out.push("제목이 40자를 넘음");
  if (a.title.includes(a.topic) && a.deck.includes(a.topic) || a.deck.startsWith(a.title)) out.push("꼭지·제목·부제 반복");
  if ((all.match(/수 있다[.?!]/g) || []).length >= 5) out.push("‘수 있다’ 반복");
  if (ends[0]?.[1] >= 8) out.push("문장 끝 ‘" + ends[0][0] + "’ " + ends[0][1] + "번");
  if (marks.some(m => !all.includes(m))) out.push("본문에 없는 밑줄");
  if (new Set(marks.map(m => ps.findIndex(p => p.includes(m)))).size < marks.length) out.push("한 문단에 밑줄 집중");
  return out;
}
function statistics() {
  const from = shift(ui.day, 1 - ui.days) < START ? START : shift(ui.day, 1 - ui.days), xs = data.issues.filter(i => i.date >= from && i.date <= ui.day).sort((a, b) => b.date.localeCompare(a.date)), ss = xs.flatMap(i => i.issue.stories.map(s => ({...s, date: i.date})));
  const span = Math.round((Date.parse(ui.day) - Date.parse(from)) / 864e5) + 1, on = xs.filter(i => Date.parse(i.issue.ready) <= at(i.date, "06:00")).length, src = ss.flatMap(s => s.sources.map(v => host(v[2]))).filter(Boolean), hosts = tally(src);
  const es = data.queue.filter(q => q.date >= from && q.date <= ui.day).flatMap(q => q.entries), logs = data.queue.filter(q => q.date >= from && q.date <= ui.day).flatMap(q => q.log || []);
  const outs = data.queue.filter(q => q.date >= from && q.date <= ui.day).flatMap(q => q.outlooks || []), notes = logs.filter(l => l.by === "주간 교열");
  const pics = ss.map(s => s.photo?.id || (s.art !== "data" ? s.art : "")).filter(Boolean), kinds = {bars: "막대그래프", line: "선그래프", timeline: "연표", map: "지도", redsea: "항로도", compare: "비교표", dots: "점 그래프", goal: "기준선 그래프", share: "비율 띠", delta: "증감 그래프", pair: "전후 비교", draw: "직접 그린 그림"}, look = ss.map(s => [s, [...hints(s), ...D.hints(s).map(t => spot(t.at, s) + ": " + t.check)]]).filter(x => x[1].length);
  return [h("div.ed-period", [[1, "선택일"], [7, "최근 7일"], [30, "최근 30일"]].map(([n, t]) => h("button", {type: "button", "aria-pressed": String(ui.days === n), onclick: () => { ui.days = n; draw(); }}, t))),
    keep("stats", [from, ui.day, xs, es, logs, outs], () => h("div",
      h("section", h("p.ed-small", from + " — " + ui.day + " · " + span + "일"), h("h2", "발행과 정정"),
        row("발행", xs.length + "/" + span + "일"), row("06시 전 첫 발행", xs.length ? on + "/" + xs.length + "일" : "집계 전"), row("기사", ss.length + "건"), row("정정", xs.reduce((n, i) => n + (i.issue.corrections?.length || 0), 0) + "건"),
        row("대조 보류", logs.filter(l => l.what === "대조 보류").length + "번"), row("편집인이 돌려보냄", logs.filter(l => l.what === "고쳐 달라고 함").length + "번"), row("버린 원고", logs.filter(l => l.what === "버림").length + "번"),
        row("대조한 근거", es.reduce((n, e) => n + new Set([...(e.review ? e.carry?.checks || [] : []), ...(e.review?.checks || [])].filter(c => c.ok).map(c => c.proof)).size, 0) + "개")),
      h("section", h("h2", "보도 구성"), row("국내 / 국제", ss.filter(s => s.scope === "국내").length + " / " + ss.filter(s => s.scope === "국제").length + "건"),
        h("h3", "중요도"), bars([6, 5, 4, 3, 2, 1].map(n => [n + " " + grades[n], ss.filter(s => s.grade === n).length])), h("h3", "많이 다룬 사건"), bars(tally(ss.map(s => s.topic)).slice(0, 5))),
      h("section", h("h2", "출처와 시각자료"), row("인용", src.length + "건 · " + hosts.length + "곳"), hosts.length > 0 && row("가장 많이 인용한 곳의 비중", Math.round(100 * hosts[0][1] / src.length) + "%"), bars(hosts.slice(0, 6)),
        h("h3", "시각자료"), row("사진·일러스트 재사용", pics.length - new Set(pics).size + "번"), bars([["사진", ss.filter(s => s.photo && !s.photo.drawn).length], ["일러스트", ss.filter(s => s.photo?.drawn || !s.photo && s.art !== "data").length], ...tally(ss.flatMap(s => (s.visuals || []).map(v => kinds[v.type] || v.type)))])),
      h("section", h("h2", "전망과 교열 기록"), row("남긴 전망", outs.length + "건"), row("결과 확인", outs.filter(o => o.results?.length).length + "건"), bars(tally(outs.flatMap(o => o.results?.length ? [o.results.at(-1).verdict] : []))), notes.length ? [...notes].sort((a, b) => b.at.localeCompare(a.at)).map(l => more(md(kst(l.at)) + " " + clock(l.at) + " 교열 기록", h("p.ed-guide", l.note.replace(/ (?=\d\) )/g, "\n\n")))) : h("p.ed-small", "주간 교열 기록은 기사가 세 편 이상 쌓인 뒤부터 남습니다.")),
      h("section", h("h2", "교열할 후보"), h("p.ed-small", "기계가 짚은 곳이라 틀릴 수 있습니다. 제목을 누르면 이유가 나옵니다."), look.length ? look.map(([s, x]) => fold(s.title, md(s.date) + " · 살펴볼 점 " + x.length + "가지", "", h("ul", x.map(t => h("li", t))))) : h("p", "검토할 후보가 없습니다."))))];
}

/* ── 보안 ── */
function security() {
  const m = master, ev = [...(m.events || [])].reverse(), was = ev.find((e, i) => e.what === "로그인" && i > 0);
  return [keep("safe", [m.session?.until, ev, m.fails], u => h("section", h("h2", "보안"),
    row("지금 로그인", clock(m.session.until) + "까지"), was && row("직전 로그인", when(was.at)), row("연속 실패", (m.fails || 0) + " / " + TRIES + "회"), row("비밀번호 변경", when(m.changed)),
    h("p.ed-small", "쓰는 동안에는 자동으로 늘어나고, 30분 동안 쓰지 않으면 닫힙니다. 다른 기기에서 로그인하면 이 화면은 닫힙니다."),
    buttons("safe", u, [["비밀번호 변경", () => gate("change")], ["로그아웃", "end"]], {end: {yes: "로그아웃하기", job: () => { ui.note = "편집국에서 로그아웃했습니다."; return access("logout"); }}}), fail(u),
    more("접속 기록 · " + ev.length + "건", ev.map(e => row(when(e.at), e.what))),
    more("지키는 범위", h("p", "원고와 이력, 지시는 저장소가 소유자 계정에만 내줍니다. 독자판을 공유해도 다른 사람은 편집국 자료를 읽거나 바꿀 수 없습니다."), h("p", "마스터 비밀번호는 내 계정이 열린 기기를 남이 만질 때를 막는 두 번째 문입니다. 비밀번호 자체는 저장하지 않습니다."))))];
}

/* ── 보존 ── */
const SAFE = /^(?:(?:issues\/20\d\d-\d\d-\d\d(?:-(?:06|09|12|15|18|21)(?:-\d{1,2})?)?|queue\/20\d\d-\d\d-\d\d(?:-(?:09|12|15|18|21|24))?)|desk\/(?:history\/revs|runs\/days)\/[\w-]{1,120}|desk\/(?:settings|tasks|last|tool|texts))$/;
async function collect() {
  const docs = {};
  for (const c of ["issues", "queue", "desk/history/revs", "desk/runs/days"]) for (const d of (await db.collection(c).get()).docs) docs[c + "/" + d.id] = D.plain(d.data());
  for (const p of ["desk/settings", "desk/tasks", "desk/last", "desk/tool", "desk/texts"]) { const x = await D.read(db, p); if (x) docs[p] = x; }
  return docs;
}
let found = null;
function archive() {
  const last = data.settings?.exported;
  return [keep("save", [data.issues.length, last, data.queue.map(q => q.version)], u => h("section", h("h2", "전체 내보내기"),
      row("발행한 날", data.issues.length + "일"), row("마지막 내보내기", last ? when(last.at) + " · " + size(last.bytes) : "없음"),
      row("마지막 자동 사본", (b => b ? when(b.at) + " · " + b.note : "없음")(data.queue.flatMap(q => q.log || []).filter(l => l.by === "백업").sort((a, b) => a.at.localeCompare(b.at)).at(-1))),
      h("p.ed-small", "지면, 원고와 근거, 변경 이력, 지시, 작업 기록을 파일 하나로 받습니다. 사진 원본과 마스터 비밀번호는 들어가지 않습니다."),
      h("button.ed-action", {type: "button", disabled: u.busy, onclick: () => run("save", async () => {
        const dl = await use("downloads"); if (!dl) throw Error("이 화면에서는 파일을 받을 수 없습니다.");
        const text = JSON.stringify({app: "MetaPolitics", at: iso(), docs: await collect()});
        try { await dl.save({filename: "MetaPolitics-" + today() + ".json", data: text}); } catch { throw Error("파일을 받지 않았습니다."); }
        await settings(() => ({exported: {at: iso(), bytes: new Blob([text]).size}}));
      })}, u.busy ? "모으는 중" : "파일로 받기"), fail(u))),
    keep("load", [found?.name, found?.miss.length, found?.all], u => h("section", h("h2", "되살리기"),
      h("p.ed-small", "내보낸 파일에서 지금 없는 자료만 되살립니다. 있는 자료는 덮어쓰지 않습니다."),
      h("div.ed-reset", h("label", "내보낸 파일", h("input", {id: "load-file", type: "file", accept: ".json,application/json", onchange: async e => {
        const f = e.target.files[0]; if (!f) return;
        found = null; u.error = "";
        try {
          const x = JSON.parse(await f.text()); if (x.app !== "MetaPolitics" || !x.docs) throw 0;
          const have = await collect(), all = Object.keys(x.docs).filter(p => SAFE.test(p) && typeof x.docs[p] === "object");
          found = {name: f.name, docs: x.docs, all: all.length, miss: all.filter(p => !have[p])};
        } catch { u.error = "MetaPolitics에서 내보낸 파일이 아닙니다."; }
        draw();
      }}))),
      found && row("파일의 자료", found.all + "건"), found && row("지금 없는 자료", found.miss.length + "건"),
      !!found?.miss.length && buttons("load", u, [["없는 자료 되살리기", "go", 1]], {go: {yes: found.miss.length + "건 되살리기", job: async () => { for (const p of found.miss) await set(p, found.docs[p]); found = null; }}}), fail(u)))];
}

/* ── 틀 ── */
// 셋째 값은 폰에서 쓰는 짧은 이름. 일곱 칸이 한 화면에 다 보인다.
const TABS = [["운영 현황", status, "현황"], ["변경 이력", () => [...history(), research()], "이력"], ["조직·임무", organization, "조직"], ["지시·예약", orders, "지시"], ["교열 통계", statistics, "통계"], ["보안", security, "보안"], ["보존", archive, "보존"]];
function go(i) { ui.tab = i; draw(); if (shell && shell.nav.getBoundingClientRect().top <= 0) scrollTo(0, shell.nav.offsetTop); shell?.nav.children[i].scrollIntoView({block: "nearest", inline: "center"}); }
function choose(d) { if (d && d >= START && d <= today() && d !== ui.day) { ui.day = d; ui.key = ui.old = ui.fresh = ""; if (d < data.from) { close(); route(); } else { revisions(); draw(); } } }
function frame() {
  const input = h("input", {id: "ed-day", type: "date", "aria-label": "편집일", min: START, onchange: e => choose(e.target.value)});
  const step = (n, label, name) => h("button", {type: "button", "aria-label": label, onclick: () => choose(shift(ui.day, n))}, icon(name));
  shell = {input, prev: step(-1, "전날", "left"), next: step(1, "다음 날", "right"), box: h("div.ed-box"), stamp: h("p.ed-stamp"),
    nav: h("nav", {"aria-label": "편집국 메뉴"}, TABS.map(([t, , short], i) => h("button", {type: "button", "aria-label": t, onclick: () => go(i)}, h("span.ed-long", t), h("span.ed-short", short))))};
  shell.box.append(h("p", {role: "status"}, "편집 기록을 확인하고 있습니다."));
  root.replaceChildren(h("div.paper.ed-desk",
    h("header.ed-mast", brand(), h("span", icon("lock", 14), "편집국")),
    h("main", h("div.ed-date", shell.prev, input, shell.next, h("button", {type: "button", "aria-label": "새로고침", onclick: () => { close(); route(); }}, icon("again", 16))),
      shell.nav, shell.box, shell.stamp, h("a.ed-home", {href: "https://yonseij.github.io/metapolitics/", target: "_blank", rel: "noopener"}, "독자판 보기"),
      h("div.mg-tools", h("button", {type: "button", onclick: () => gate("change")}, icon("key", 15), "비밀번호 변경"), h("button", {type: "button", onclick: () => { ui.note = "편집국에서 로그아웃했습니다."; access("logout").catch(() => {}); }}, icon("out", 15), "로그아웃")))));
}
// 그대로인 칸은 자리에 두어 쓰던 글과 커서를 지킨다.
function place(box, kids) {
  for (const old of [...box.children]) if (!kids.includes(old)) old.remove();
  kids.forEach((k, i) => box.children[i] !== k && box.insertBefore(k, box.children[i] || null));
}
function draw() {
  if (ui.view !== "desk" || !shell || !data.queue || !data.issues || !data.settings) return;
  shell.input.value = ui.day; shell.input.max = today(); shell.prev.disabled = ui.day <= START; shell.next.disabled = ui.day >= today();
  [...shell.nav.children].forEach((b, i) => i === ui.tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  const active = document.activeElement?.id;
  place(shell.box, TABS[ui.tab][1]().filter(Boolean));
  if (active && document.activeElement?.id !== active) document.getElementById(active)?.focus({preventScroll: true});
  shell.stamp.textContent = "한국 시각 " + clock(now()) + " 조회 · 소유자 전용";
}

function theme() {
  let p = "system"; try { p = localStorage.getItem("mp:theme") || "system"; } catch {}
  document.documentElement.dataset.theme = p === "dark" || p === "system" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
let started = false;
async function enter() {
  document.documentElement.classList.add("desk-view");
  document.title = "MetaPolitics 편집국"; root.hidden = false; scrollTo(0, 0); theme();
  if (started) { ui.day = today(); ui.view = ""; return route(); }
  started = true;
  plate("편집국을 여는 중입니다.");
  const lost = () => { if (master === undefined) { plate("편집국을 열지 못했습니다. 페이지를 다시 열어 주세요."); started = false; } };
  const timer = setTimeout(lost, 15000);
  const [d, user] = await Promise.all([use("db"), use("user")]);
  // 독자가 보는 주소에는 저장소가 없다. 편집국은 원본에서 연다.
  if (!window.claude && location.hostname === "yonseij.github.io") { clearTimeout(timer); started = false; return location.replace("https://claude.ai/artifact/DNr5fjHrQsGzGhZiM75ynM#desk"); }
  if (!d || !user) { clearTimeout(timer); started = false; return plate("편집국은 클로드에 소유자 계정으로 로그인한 화면에서 열립니다."); }
  if (!await user.isOwner()) { clearTimeout(timer); return plate("사이트 소유자 계정으로 로그인해야 합니다."); }
  db = d;
  db.doc("desk/master").onSnapshot(s => { if (s.metadata?.fromCache) return; clearTimeout(timer); master = s.exists ? D.plain(s.data()) : null; if (!root.hidden) route(); }, lost);
  root.addEventListener("click", renew);
  // 화면을 벗어나면 내용을 가리고, 돌아올 때 로그인 상태를 다시 본다.
  document.addEventListener("visibilitychange", () => { document.documentElement.toggleAttribute("data-desk-check", document.hidden); if (!document.hidden && !root.hidden) route(); });
  setInterval(() => { if (!document.hidden && !root.hidden) draw(); }, MIN);
}
function leave(e) {
  e?.preventDefault();
  if (ui.view === "desk") { close(); }
  root.hidden = true; root.replaceChildren(); ui.view = "";
  document.documentElement.classList.remove("desk-view"); document.title = "MetaPolitics";
  if ("MP_DOOR" in window) { window.MP_DOOR = true; return; }  // 아티팩트에는 독자 화면이 없다. 안내 화면으로 돌아간다.
  window.MP_VIEW = ""; location.hash = "today"; D.reader();
}

if (window.MP_VIEW === "desk" && !window.MP_DOOR) enter();
// 소유자가 열면 바로 편집국으로 간다. 옛 기사 주소로 들어왔으면 안내 화면을 둔다.
else if (window.MP_DOOR && !/^#(?:article|wire|news)-/.test(location.hash)) use("user").then(u => u?.isOwner()).then(o => { if (o && root.hidden && window.MP_DOOR) { window.MP_DOOR = false; enter(); } }).catch(() => {});
addEventListener("hashchange", () => location.hash === "#desk" ? (window.MP_DOOR && (window.MP_DOOR = false), enter()) : !root.hidden && window.MP_VIEW !== "embed" && leave());
use("embed").then(async embed => {
  if (!embed) return;
  const check = v => { if (v?.view === "desk" && root.hidden) { window.MP_VIEW = "embed"; enter(); } };
  embed.onInput?.(check);
  check(await embed.input?.());
}).catch(() => {});
}
