/* SWING: 선거철에만 뜨는 선거 지면(2027-01-02 발행인 결정).
   언제 뜨는지는 home.js의 mpSwingDays가, 무엇을 싣는지는 prism/swing.json이 정한다. 글과 숫자는 모두 그 자료에서 읽고 여기에는 적지 않는다.
   고치면 index.html의 MP_SWINGV를 이 파일과 swing.css 내용의 해시로 바꾼다 */
(function(){
const el=(tag,cls,...kids)=>{const n=document.createElement(tag);if(cls)n.className=cls;n.append(...kids.flat(9).filter(k=>k!=null&&k!==false).map(k=>typeof k==="string"?k.replace(/%(?=포인트)/g,"%\u2060"):k));return n};
const put=(n,o)=>{for(const k in o)n.setAttribute(k,o[k]);return n};
// 아이콘(2027-01-02 발행인이 고름): 흔들리는 추와 로고의 네 색. 추는 주요 정당 색으로 읽히는 파랑과 빨강이 아니라 초록 위에 둔다
const MARK='<svg viewBox="0.5 1 63 58" aria-hidden="true" focusable="false"><path d="M4.37 43.02A47 47 0 0 0 16.31 49.30"/><path d="M18.65 50.06A47 47 0 0 0 30.77 51.98"/><path d="M33.23 51.98A47 47 0 0 0 45.35 50.06"/><path d="M47.69 49.30A47 47 0 0 0 59.63 43.02"/><path d="M32 7L42.94 30.77"/><circle cx="42.94" cy="30.77" r="9"/></svg>';
const today=()=>new Date(Date.now()+9*36e5).toISOString().slice(0,10);
const gap=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
const day=(d,y)=>{const[Y,M,D]=d.split("-").map(Number);return(y?Y+"년 ":"")+M+"월 "+D+"일"};
const num=v=>(Math.round(v*10)/10).toFixed(1);
// 이름 앞의 짧은 막대: 색이 어느 당인지 알린다. 글자는 늘 본문 색이다
const key=(p,t)=>el("span","sw-key",put(el("i"),{"data-p":p||"etc","aria-hidden":"true"}),t);
const links=src=>src?.length?el("details","sw-src",el("summary","","출처 "+src.length+"건"),el("ul","",src.map(([name,title,url])=>el("li","",put(el("a","",el("b","",name)," "+title),{href:url,target:"_blank",rel:"noopener noreferrer"}))))):null;
const paras=t=>(Array.isArray(t)?t:[t]).filter(Boolean).map(x=>el("p","",x));
const head=(t,s)=>el("header","sw-head",el("h2","",t),paras(s));

/* 여론조사. 조사마다 두 막대와, 법이 함께 적게 한 조사 내용 한 줄 */
function polls(p){
  const top=Math.max(...p.rows.flatMap(r=>r.v))>50?100:50;
  return el("section","sw-sec",el("h3","",p.title),p.rows.map(r=>el("div","sw-poll",
    el("h4","",r.name,el("small","",r.when)),
    el("dl","sw-bars",p.sides.map(([party,name],i)=>{const b=el("i");b.style.width=r.v[i]/top*100+"%";put(b,{"data-p":party});
      return el("div","",el("dt","",name),el("dd","",el("span","sw-track",b),el("strong","",r.v[i].toFixed(1)+"%")))})),
    el("p","sw-how",r.how))),p.note&&el("p","sw-note",p.note));
}
/* 예측한 격차와 실제 격차. 가운데가 동률이고, 빈 점이 예측, 찬 점이 결과다 */
function gaps(c){
  const most=Math.max(...c.rows.flatMap(r=>[Math.abs(r[1]),Math.abs(r[2])])),top=most>20?Math.ceil(most/10)*10:Math.ceil(most/2)*2,at=v=>50-v/top*50;
  const say=v=>Math.abs(v)<.05?"같음":(v>0?c.left[1]:c.right[1])+" +"+num(Math.abs(v));
  return el("figure","sw-fig",el("figcaption","",c.title),
    el("div","sw-legend",key(c.left[0],c.left[1]+" 우세"),el("span","sw-dots",el("i","sw-was"),"예측",el("i","sw-is"),"결과"),key(c.right[0],c.right[1]+" 우세")),
    el("ol","sw-gaps",c.rows.map(([name,was,is])=>{
      const a=at(was),b=at(is),line=el("i","sw-line"),p=el("i","sw-was"),q=el("i","sw-is"),flip=was*is<0;
      line.style.left=Math.min(a,b)+"%";line.style.width=Math.abs(a-b)+"%";p.style.left=a+"%";q.style.left=b+"%";
      put(p,{"data-p":was>0?c.left[0]:c.right[0]});put(q,{"data-p":is>0?c.left[0]:c.right[0]});
      return el("li",flip?"flip":"",el("div","sw-row",el("b","",name,flip&&el("em","","1위 바뀜")),el("span","","예측 "+say(was),el("span","sw-arrow"," → "),el("strong","","결과 "+say(is)))),put(el("div","sw-axis",line,p,q),{"aria-hidden":"true"}))})),
    c.note&&el("p","sw-note",c.note));
}
/* 예측 범위(또는 한 값)와 실제 값. 세로선이 실제다 */
function spans(c){
  const vals=c.rows.flatMap(r=>[r[1],r[2]??r[1]]).concat(c.real),lo0=Math.min(...vals),hi0=Math.max(...vals),pad=(hi0-lo0)*.12||1,lo=lo0-pad,hi=hi0+pad,at=v=>(v-lo)/(hi-lo)*100;
  const real=el("i","sw-real");real.style.left=at(c.real)+"%";
  const tag=el("span","sw-realtag","결과 "+c.real+c.unit);tag.style.left=at(c.real)+"%";tag.dataset.side=at(c.real)>72?"r":at(c.real)<28?"l":"";
  return el("figure","sw-fig",el("figcaption","",c.title),
    el("div","sw-spans",put(el("div","sw-realrow",el("span","sw-realbox",tag)),{}),
      el("ol","",c.rows.map(([name,a,b])=>{const one=b==null,m=el("i",one?"sw-pt":"sw-band");m.style.left=at(a)+"%";if(!one)m.style.width=at(b)-at(a)+"%";put(m,{"data-p":c.party});const line=el("i","sw-real");line.style.left=at(c.real)+"%";
        const hit=one?a===c.real:a<=c.real&&c.real<=b;
        return el("li","",el("b","",name),put(el("span","sw-axis",m,line),{"aria-hidden":"true"}),el("span","sw-val",one?a+c.unit:a+"~"+b+c.unit,!one&&el("small","",hit?"범위 안":"범위 밖")))}))),
    c.note&&el("p","sw-note",c.note));
}
const chart=c=>c.type==="gap"?gaps(c):spans(c);

function people(e){
  return e.people.map(g=>el("section","sw-sec",el("h3","",key(g.party,g.name)),g.note&&el("p","sw-note",g.note),
    el("ul","sw-people",g.list.map(([name,was,state])=>el("li","",el("b","",name),el("span","",was),state&&el("small","",state))))));
}
function pledges(e){
  return [head(e.pledges.title,e.pledges.text),e.pledges.list.map(g=>el("section","sw-sec",el("h3","",key(g.party,g.name)),
    el("ol","sw-pledges",g.list.map(([t,d])=>el("li","",el("b","",t),d&&el("p","",d)))),links(g.src)))];
}
function count(e){
  const c=e.count;
  return [head(c.title,c.text),c.rows?.length&&el("section","sw-sec",c.rows.map(r=>el("div","sw-poll",el("h4","",r.name,r.at&&el("small","",r.at)),
    el("dl","sw-bars",r.list.map(([party,name,v,votes])=>{const b=el("i");b.style.width=v+"%";put(b,{"data-p":party});return el("div","",el("dt","",name),el("dd","",el("span","sw-track",b),el("strong","",v+"%"),votes&&el("small","",votes+"표")))}))))),links(c.src)];
}
function now(e){
  return [head(e.lead.title,e.lead.text),e.polls&&polls(e.polls),
    e.watch?.length&&el("section","sw-sec",el("h3","","지켜볼 것"),el("ul","sw-watch",e.watch.map(([b,t])=>el("li","",el("b","",b),el("p","",t))))),
    el("section","sw-sec",el("h3","","남은 일정"),el("ol","sw-steps",e.steps.map(([d,t])=>{const past=d<today();return put(el("li",past?"past":"",el("time","",day(d)),el("span","",t)),{})}))),
    links(e.src)];
}
function review(data,pick,change){
  const r=data.past.find(x=>x.id===pick)||data.past[0];
  return [head(data.review.title,data.review.text),
    put(el("div","sw-picks",["kr","us"].map(c=>el("div","",el("span","",c==="kr"?"한국":"미국"),el("div","",data.past.filter(x=>x.country===c).map(x=>{const b=put(el("button","",x.short),{type:"button","aria-pressed":x===r});b.onclick=()=>change(x.id);return b}))))),{role:"group","aria-label":"지난 선거 고르기"}),
    el("article","sw-past",el("p","sw-date",r.name+" · "+day(r.day,1)),el("h2","",r.title),paras(r.text),r.charts.map(chart),r.after&&paras(r.after),links(r.src))];
}
function mount(root,{season}={}){
  let gone=false,tab="",pick="",data=null,e=null;
  const box=el("div","sw");root.replaceChildren(box);
  const say=t=>box.replaceChildren(el("p","status",t));
  say("불러오고 있습니다.");
  const tabs=()=>{const t=[];if(e){t.push(["now","판세"]);if(e.people?.length)t.push(["people","후보"]);if(e.pledges?.list?.length)t.push(["pledges","공약"]);if(e.count&&today()>=e.day)t.push(["count","개표"])}t.push(["review","복기"],["dates","일정"]);return t};
  const body=()=>tab==="now"?now(e):tab==="people"?[head(e.peopleTitle,e.peopleText),people(e),links(e.peopleSrc)]:tab==="pledges"?pledges(e):tab==="count"?count(e):tab==="review"?review(data,pick,id=>{pick=id;draw();box.querySelector(".sw-picks [aria-pressed=true]")?.focus({preventScroll:true})}):
    [head(data.dates.title,data.dates.text),el("ol","sw-next",data.dates.list.filter(r=>r[0]>=today()).map(([d,c,name,t])=>el("li","",el("time","",day(d,1)),el("div","",el("b","",name),t&&el("span","",t)),el("small","",c==="kr"?"한국":"미국")))),links(data.dates.src)];
  function draw(){
    const t=tabs();if(!t.some(x=>x[0]===tab))tab=t[0][0];
    const left=e?gap(today(),e.day):null;
    const nav=put(el("div","sw-tabs",t.map(([id,name])=>{const b=put(el("button","",name),{type:"button",role:"tab",id:"sw-t-"+id,"aria-selected":id===tab,"aria-controls":"sw-panel",tabindex:id===tab?0:-1});
      b.onclick=()=>{tab=id;draw();box.querySelector("#sw-t-"+id).focus({preventScroll:true})};
      b.onkeydown=k=>{const i=t.findIndex(x=>x[0]===id),n=k.key==="ArrowRight"?i+1:k.key==="ArrowLeft"?i-1:-9;if(n>-9){k.preventDefault();tab=t[(n+t.length)%t.length][0];draw();box.querySelector("#sw-t-"+tab).focus({preventScroll:true})}};return b})),{role:"tablist","aria-label":"SWING 차례"});
    const mark=el("span","sw-mark");mark.innerHTML=MARK;
    box.replaceChildren(el("div","sw-top",el("h1","",mark,"SWING"),e&&el("p","",el("span","",e.name),el("b","",left>0?"D-"+left:left===0?"투표일":"투표 끝"))),nav,
      put(el("div","sw-panel",body()),{role:"tabpanel",id:"sw-panel","aria-labelledby":"sw-t-"+tab}),
      el("p","sw-asof",day(data.updated,1)+"까지 확인한 내용입니다."));
  }
  fetch("prism/swing.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{if(gone)return;data=d;
    const t=today();e=d.elections.find(x=>x.from<=t&&t<=x.to)||(season?null:d.elections.filter(x=>x.to>=t).sort((a,b)=>a.day<b.day?-1:1)[0])||null;draw()}).catch(()=>gone||say("불러오지 못했습니다. 잠시 뒤 다시 열어 주세요."));
  return ()=>{gone=true};
}
window.MP_SWING={mount};
})();
