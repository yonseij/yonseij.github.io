/* 비밀번호로 글을 푸는 잠금. MetaPolitics, INDEX, PROFILE이 모두 이 파일을 <head>에서 부른다.
   기사 자료와 인물 본문은 AES-256-GCM으로 잠겨 있고, 비밀번호에서 뽑은 열쇠로 이 브라우저 안에서 푼다.
   한 번 맞히면 그 브라우저가 열쇠를 기억한다. 비밀번호가 바뀌면 KID가 바뀌어 모두에게 다시 묻는다.
   모양: 제호의 프리즘과 선 하나. 글자를 넣을 때마다 선에 빛이 번진다.
   맞히면 선이 화면 끝까지 펼쳐지고 그 선에서 제호가 떠올라, 지면의 제호 자리로 옮겨 앉는다(reveal). seal.mjs가 SALT, KID, N을 채운다. */
window.MP_VAPID="BMRGYGPBkiPFkwvvSpF7HjPwoEvr7-1wBOwoP2z9vJz_s1b9zCkyKGAbSqotC9XczfzPi3AUq6shI1MSJtwDAjg"; /* 속보 알림의 공개 열쇠. app.js가 쓴다 */
(function(){
var SALT="9c1f6b0e52d84a37a1c0f4e97b35d268",HASH="e2e662e3256c4dfeb6ba9d37",N=600000,KEY="mp:key",d=document,h=d.documentElement,raw=null,wait=[];
function get(s){try{var v=window[s].getItem(KEY)||"";return v.slice(0,HASH.length+1)===HASH+":"?v.slice(HASH.length+1):""}catch(e){return ""}}
function put(s){try{var v=HASH+":"+raw;window[s].setItem(KEY,v);return window[s].getItem(KEY)===v}catch(e){return false}}
function un(x){return new Uint8Array(x.match(/../g).map(function(y){return parseInt(y,16)}))}
function b64(x){return Uint8Array.from(atob(x),function(c){return c.charCodeAt(0)})}
function key(){return new Promise(function(ok){raw?ok():wait.push(ok)}).then(function(){return crypto.subtle.importKey("raw",un(raw),"AES-GCM",false,["decrypt"])})}
function open(x){return key().then(function(k){return crypto.subtle.decrypt({name:"AES-GCM",iv:b64(x.iv)},k,b64(x.ct))}).then(function(z){return new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("gzip"))).text()})}
/* 잠긴 자료를 부르면 풀어서 건넨다. 부르는 쪽은 잠긴 줄 모른다 */
var fetch0=window.fetch;window.fetch=function(u,o){var p=new URL(typeof u==="string"?u:u.url||u,location.href);
if(p.origin!==location.origin||!/^\/metapolitics\/(data\/20[\d-]+|(?:power|map|prism)\/[^\/]+)\.json$/.test(p.pathname))return fetch0.apply(this,arguments);
return fetch0.apply(this,arguments).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var x;try{x=JSON.parse(t)}catch(e){}
return x&&x.mp===1&&x.ct?open(x).then(function(s){return new Response(s,{status:200,headers:{"Content-Type":"application/json"}})}):new Response(t,{status:200,headers:{"Content-Type":"application/json"}})})})};
/* 인물 글: 잠긴 본문을 풀어 제자리에 넣고, 안에 든 스크립트를 다시 살린다 */
function fill(){var s=d.getElementById("mp-sealed");if(!s)return;open(JSON.parse(s.textContent)).then(function(t){d.body.innerHTML=t;[].forEach.call(d.body.querySelectorAll("script"),function(a){var b=d.createElement("script");[].forEach.call(a.attributes,function(x){b.setAttribute(x.name,x.value)});b.textContent=a.textContent;a.replaceWith(b)});
if(location.hash){var e=d.getElementById(decodeURIComponent(location.hash.slice(1)));if(e)e.scrollIntoView()}})}
d.readyState==="loading"?d.addEventListener("DOMContentLoaded",fill):fill();
/* 휴관(2026-12-31 저녁 발행인 지시). 2027-01-01 오후 발행인이 1월 2일 05:30에 다시 열기로 했다. 이 시각까지는 비밀번호를 기억한 브라우저도 안내문만 보고, 지나면 저절로 풀린다.
   바로 열려면 SHUT을 지난 시각(예: 0)으로 바꾼다. 기억해 둔 열쇠는 지우지 않는다 */
var SHUT=0/* 2027-01-01 16시 30분대, 발행인 지시로 바로 엶 */,shut=Date.now()<SHUT;
raw=shut?null:get("localStorage")||get("sessionStorage")||null;
/* 홈 화면에 설치한 앱을 새로 켤 때: 비밀번호를 묻지 않고, 맞혔을 때의 연출(reveal)만 빠르게 보인다. 누르면 건너뛴다.
   한 번 켠 동안에는 다시 나오지 않고, 알림이나 기사 주소로 들어왔을 때와 움직임 줄이기를 켠 기기에서는 나오지 않는다(2027-01-02 발행인 지시) */
var hi=false,T=1,gone=false;
if(navigator.standalone===true||matchMedia("(display-mode: standalone)").matches)try{
hi=!!raw&&!shut&&!sessionStorage.getItem("mp:hi")&&/^\/metapolitics\/(index\.html)?$/.test(location.pathname)&&/^(#today|#)?$/.test(location.hash)&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!!Element.prototype.animate;
sessionStorage.setItem("mp:hi","1")}catch(e){hi=false}
if(raw&&!hi)return;if(hi)T=.66;
var t="system";try{t=localStorage.getItem("mp:theme")||t}catch(e){}
var dark=t==="dark"||t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches,still=matchMedia("(prefers-reduced-motion: reduce)").matches;
var css=d.createElement("style");
css.textContent=`html.mp-locked{overflow:hidden!important;scrollbar-gutter:auto!important}html.mp-locked>body{display:none!important}html.mp-opening{overflow:hidden!important;scrollbar-gutter:auto!important}
#mp-lock{--bg:#fff;--ink:#14283b;--sub:#66707b;--line:#8a939d;--a:#a4d4f0;--b:#cae8fb;--c:#dff3ff;--r:#fff;--ro:.74;--y:#e8ae4d;--o:#d56754;--u:#287ba9;--g:#86b94b;--e:#e1f3fc;position:fixed;inset:0;z-index:2147483647;overflow:auto;box-sizing:border-box;padding:24px 24px 20vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--bg);color:var(--ink);font-family:"Pretendard Variable",Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif}
#mp-lock.dark{--bg:#131619;--ink:#e6eef5;--sub:#96a0a9;--line:#6d7780;--a:#97c4de;--b:#517a94;--c:#263f54;--r:#e0f6ff;--ro:.38;--y:#f2c16d;--o:#f18973;--u:#52a9d6;--g:#a5d16c;--e:#294555;color-scheme:dark}
#mp-lock *{box-sizing:border-box}
#mp-lock .m{display:block;flex:none;width:112px;height:auto;margin:0 0 52px;animation:mp-in 1.1s cubic-bezier(.2,.7,.2,1) both}
#mp-lock form{position:relative;flex:none;width:248px;max-width:100%;margin:0;padding:0;animation:mp-in 1.1s .12s cubic-bezier(.2,.7,.2,1) both}
#mp-lock input{display:block;width:100%;height:48px;margin:0;padding:0 44px;border:0;border-radius:0;outline:0;box-shadow:none;background:none;color:var(--ink);caret-color:var(--ink);font-family:inherit;font-size:21px;font-weight:400;line-height:48px;letter-spacing:.3em;text-indent:.3em;text-align:center;appearance:none;-webkit-appearance:none}
#mp-lock input::placeholder{color:var(--sub);opacity:1;font-size:15px;letter-spacing:.16em}
#mp-lock .l{position:relative;height:1px;background:var(--line);transition:background .3s}
#mp-lock input:focus~.l{background:var(--ink)}
#mp-lock .l i{display:block;position:absolute;left:0;width:100%;top:-1px;height:3px;border-radius:2px;background:linear-gradient(90deg,var(--o),var(--y) 34%,var(--g) 64%,var(--u));transform:scaleX(0);transition:transform .55s cubic-bezier(.2,.7,.2,1)}
#mp-lock .g{position:absolute;right:-6px;top:2px;width:44px;height:44px;margin:0;padding:0;border:0;border-radius:50%;background:none;color:var(--ink);opacity:0;visibility:hidden;cursor:pointer;transition:opacity .3s,visibility .3s}
#mp-lock .has .g{opacity:1;visibility:visible}#mp-lock .g svg{display:block;margin:auto}#mp-lock .g:focus-visible{outline:2px solid var(--u);outline-offset:-4px}
#mp-lock p{position:absolute;left:-24px;right:-24px;top:64px;margin:0;font-size:14px;line-height:1.5;color:var(--sub);text-align:center;word-break:keep-all}
#mp-lock .s{flex:none;width:330px;max-width:100%;text-align:center;word-break:keep-all;animation:mp-in 1.1s .12s cubic-bezier(.2,.7,.2,1) both}#mp-lock .s h1{margin:0 0 14px;font-size:20px;font-weight:700;line-height:1.45;letter-spacing:-.02em;color:var(--ink)}#mp-lock .s p{position:static;margin:0;font-size:15px;line-height:1.7;color:var(--ink)}#mp-lock .s p+p{margin-top:10px;font-size:14px;color:var(--sub)}
#mp-lock .wait .l i{animation:mp-wait .8s ease-in-out infinite alternate}#mp-lock .no .l{animation:mp-no .42s ease-out}
#mp-lock.open{overflow:hidden;background:none}#mp-lock .b{position:absolute;inset:0;background:var(--bg)}#mp-lock.open .m,#mp-lock.open form{position:relative;animation:none}#mp-lock.up .m{visibility:hidden}#mp-lock.open input,#mp-lock.open .g{opacity:0;transition:opacity .3s}
#mp-lock.open .l,#mp-lock.open input:focus~.l{background:none}#mp-lock.open .l i{animation:none;transition:none}
#mp-lock .z{--w:min(262px,70vw);position:absolute;left:50%;bottom:1px;width:var(--w);height:calc(var(--w)*.15094 + 13px);margin-left:calc(var(--w)/-2);transform-origin:0 0}
#mp-lock .c{position:absolute;inset:0;overflow:hidden}#mp-lock .c span{position:absolute;left:0;top:0;width:100%;height:100%;will-change:transform}#mp-lock .c svg{position:absolute;left:0;top:0;width:100%;height:auto;fill:var(--k)}#mp-lock .c svg+svg{fill:var(--ink);will-change:opacity}
#mp-lock .x{position:absolute;left:.153%;top:calc(var(--w)*.0106);will-change:transform}#mp-lock .y{transform-origin:0 0;will-change:transform}#mp-lock .y svg{display:block;width:100%;height:auto}
@media (min-width:760px){#mp-lock .z{--w:420px;height:calc(var(--w)*.15094 + 18px)}}
@keyframes mp-in{from{opacity:0;transform:translateY(6px)}}@keyframes mp-wait{to{opacity:.35}}@keyframes mp-no{20%{transform:translateX(-5px)}45%{transform:translateX(4px)}70%{transform:translateX(-2px)}}
#mp-lock.hi .l{background:none}#mp-lock.hi .h{height:48px}#mp-lock.hi .m{animation-duration:.5s}
@media (max-height:480px){#mp-lock{padding-bottom:24px}#mp-lock .m{width:76px;margin-bottom:22px}}
@media (prefers-reduced-motion:reduce){#mp-lock *{animation:none!important;transition:none!important}}`;
d.head.appendChild(css);h.classList.add(hi?"mp-opening":"mp-locked");
var box=d.createElement("div");box.id="mp-lock";box.className=(dark?"dark":"")+(hi?" hi":"");
box.innerHTML=`<svg class="m" viewBox="4 9 56 44" width="112" height="88" role="img" aria-label="MetaPolitics"><defs><linearGradient id="mpl-a" gradientUnits="userSpaceOnUse" x1="32" y1="9.6" x2="32" y2="46"><stop offset="0" stop-color="var(--a)"/><stop offset=".53" stop-color="var(--b)"/><stop offset="1" stop-color="var(--c)"/></linearGradient><clipPath id="mpl-c"><path d="M4.92 45.46 31.35 9.99Q32 9.1 32.65 9.99L59.08 45.46Q32 53.1 4.92 45.46Z"/></clipPath><radialGradient id="mpl-r" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(32 24) scale(8.15 17.2)"><stop offset="0" stop-color="var(--r)"/><stop offset=".17" stop-color="var(--r)" stop-opacity=".92"/><stop offset=".4" stop-color="var(--r)" stop-opacity=".62"/><stop offset=".68" stop-color="var(--r)" stop-opacity=".22"/><stop offset=".86" stop-color="var(--r)" stop-opacity=".045"/><stop offset="1" stop-color="var(--r)" stop-opacity="0"/></radialGradient><clipPath id="mpl-e"><ellipse cx="32" cy="46.05" rx="27.55" ry="6.15"/></clipPath></defs><g clip-path="url(#mpl-c)"><path d="M4 9h56v45H4z" fill="url(#mpl-a)"/><g transform="translate(32 9.6) skewX(-17.97) scale(.904 1) translate(-32 -9.6)" style="opacity:var(--ro)"><path d="M18 9.5h28v38H18z" fill="url(#mpl-r)"/></g></g><g clip-path="url(#mpl-e)"><path fill="var(--y)" d="M0 32h64v28H0z"/><path fill="var(--o)" d="M0 35.05h64l-32 11z"/><path fill="var(--u)" d="M0 57.05h64l-32-11z"/><path fill="var(--g)" d="m32 46.05 32-11v22z"/><ellipse cx="32" cy="46.05" rx="20.8" ry="3.05" fill="var(--e)"/></g></svg><form><input type="password" placeholder="비밀번호" aria-label="비밀번호" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="mp-say"><button class="g" type="submit" aria-label="들어가기"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10h13M11.5 5l5 5-5 5"/></svg></button><div class="l"><i></i></div><p id="mp-say" role="alert"></p></form>`;
/* 제호의 글자. metapolitics/brand의 제호에서 한 자씩 나눈 것이라, 제호를 바꾸면 여기도 바꾼다 */
var word=["M68 0Q58 0 58 10V690Q58 700 68 700H171Q180 700 185 693L419 383Q422 379 425 379Q428 379 431 383L665 693Q670 700 679 700H781Q791 700 791 690V10Q791 0 781 0H679Q669 0 669 10V482L474 224Q469 217 460 217H390Q381 217 376 224L180 483V10Q180 0 170 0Z","M1360 276 983 203Q998 150 1038 122Q1078 94 1137 94Q1179 94 1213 109.5Q1247 125 1275 154L1341 78Q1302 35 1249 12.5Q1196 -10 1132 -10Q1071 -10 1020 9.5Q969 29 932 65Q895 101 874.5 150Q854 199 854 259Q854 315 873 364.5Q892 414 927 451Q962 488 1010 509Q1058 530 1115 530Q1170 530 1215 511.5Q1260 493 1293 459Q1326 425 1343.5 378.5Q1361 332 1360 276ZM973 290 1237 341Q1225 385 1193 409.5Q1161 434 1114 434Q1077 434 1047 416.5Q1017 399 998 367Q979 335 973 290Z","M1465 651H1584V520H1717V421H1584V179Q1584 136 1604.5 117Q1625 98 1662 98Q1679 98 1694 101.5Q1709 105 1724 112L1745 15Q1726 4 1697.5 -3Q1669 -10 1640 -10Q1556 -10 1510.5 35.5Q1465 81 1465 169V421H1390V520H1465Z","M2020 530Q2070 530 2112.5 511Q2155 492 2185 455V520H2302V0H2185V65Q2157 29 2113.5 9.5Q2070 -10 2020 -10Q1968 -10 1923 10.5Q1878 31 1844.5 67.5Q1811 104 1792 153Q1773 202 1773 260Q1773 318 1792 367Q1811 416 1844.5 452.5Q1878 489 1923 509.5Q1968 530 2020 530ZM2189 260Q2189 293 2177.5 321.5Q2166 350 2145.5 371.5Q2125 393 2098 405.5Q2071 418 2040 418Q2009 418 1982 405.5Q1955 393 1934.5 371.5Q1914 350 1902.5 321.5Q1891 293 1891 260Q1891 227 1902.5 198.5Q1914 170 1934.5 148.5Q1955 127 1982 114.5Q2009 102 2040 102Q2071 102 2098 114.5Q2125 127 2145.5 148.5Q2166 170 2177.5 198.5Q2189 227 2189 260Z","M2419 0Q2409 0 2409 10V690Q2409 700 2419 700H2682Q2741 700 2787.5 684Q2834 668 2866.5 638.5Q2899 609 2916.5 568Q2934 527 2934 476Q2934 424 2916 382.5Q2898 341 2864.5 311Q2831 281 2784 265Q2737 249 2678 249H2536Q2530 249 2530 243V10Q2530 0 2520 0ZM2534 359H2679Q2720 359 2749.5 373Q2779 387 2795 413Q2811 439 2811 475Q2811 511 2795 537Q2779 563 2749.5 576.5Q2720 590 2679 590H2534Q2530 590 2530 586V363Q2530 359 2534 359Z","M3515 260Q3515 215 3501.5 174.5Q3488 134 3463 100.5Q3438 67 3404.5 42Q3371 17 3330.5 3.5Q3290 -10 3245 -10Q3200 -10 3159.5 3.5Q3119 17 3085.5 42Q3052 67 3027 100.5Q3002 134 2988.5 174.5Q2975 215 2975 260Q2975 305 2988.5 345.5Q3002 386 3027 419.5Q3052 453 3085.5 478Q3119 503 3159.5 516.5Q3200 530 3245 530Q3290 530 3330.5 516.5Q3371 503 3404.5 478Q3438 453 3463 419.5Q3488 386 3501.5 345.5Q3515 305 3515 260ZM3394 260Q3394 293 3382.5 321.5Q3371 350 3350.5 371.5Q3330 393 3303 405.5Q3276 418 3245 418Q3214 418 3187 405.5Q3160 393 3139.5 371.5Q3119 350 3107.5 321.5Q3096 293 3096 260Q3096 227 3107.5 198.5Q3119 170 3139.5 148.5Q3160 127 3187 114.5Q3214 102 3245 102Q3276 102 3303 114.5Q3330 127 3350.5 148.5Q3371 170 3382.5 198.5Q3394 227 3394 260Z","M3587 0V718H3706V0Z","M3816 0V520H3936V0ZM3950 652Q3950 632 3940 615Q3930 598 3913 588Q3896 578 3876 578Q3856 578 3839 588Q3822 598 3812 615Q3802 632 3802 652Q3802 672 3812 689Q3822 706 3839 716Q3856 726 3876 726Q3896 726 3913 716Q3930 706 3940 689Q3950 672 3950 652Z","M4083 651H4202V520H4335V421H4202V179Q4202 136 4222.5 117Q4243 98 4280 98Q4297 98 4312 101.5Q4327 105 4342 112L4363 15Q4344 4 4315.5 -3Q4287 -10 4258 -10Q4174 -10 4128.5 35.5Q4083 81 4083 169V421H4008V520H4083Z","M4435 0V520H4555V0ZM4569 652Q4569 632 4559 615Q4549 598 4532 588Q4515 578 4495 578Q4475 578 4458 588Q4441 598 4431 615Q4421 632 4421 652Q4421 672 4431 689Q4441 706 4458 716Q4475 726 4495 726Q4515 726 4532 716Q4549 706 4559 689Q4569 672 4569 652Z","M5120 421 5036 350Q5012 383 4982 401.5Q4952 420 4909 420Q4876 420 4848.5 408Q4821 396 4800 374.5Q4779 353 4767.5 324Q4756 295 4756 260Q4756 226 4767.5 196.5Q4779 167 4800 145.5Q4821 124 4848.5 112Q4876 100 4909 100Q4952 100 4983.5 118.5Q5015 137 5039 170L5124 100Q5089 48 5033.5 19Q4978 -10 4905 -10Q4848 -10 4798.5 10.5Q4749 31 4712.5 67.5Q4676 104 4655.5 153Q4635 202 4635 260Q4635 318 4655.5 367Q4676 416 4712.5 452.5Q4749 489 4798.5 509.5Q4848 530 4905 530Q4976 530 5031 501.5Q5086 473 5120 421Z","M5588 455 5524 376Q5496 399 5461.5 414.5Q5427 430 5384 430Q5345 430 5323 416Q5301 402 5301 378Q5301 361 5312.5 350.5Q5324 340 5348 333Q5372 326 5409 317Q5455 307 5489.5 294Q5524 281 5547.5 263Q5571 245 5583 219Q5595 193 5595 156Q5595 105 5568 67.5Q5541 30 5492.5 10Q5444 -10 5380 -10Q5316 -10 5259 10.5Q5202 31 5158 72L5225 153Q5258 123 5299 106.5Q5340 90 5385 90Q5429 90 5454 104Q5479 118 5479 144Q5479 161 5466.5 172Q5454 183 5428 191.5Q5402 200 5361 209Q5305 222 5266 240Q5227 258 5207 288Q5187 318 5187 365Q5187 401 5201.5 431.5Q5216 462 5243 484Q5270 506 5307.5 518Q5345 530 5391 530Q5451 530 5501 511Q5551 492 5588 455Z"];
if(hi){box.setAttribute("aria-hidden","true");box.querySelector("input").outerHTML='<div class="h"></div>';box.querySelector(".g").remove()}
h.appendChild(box);
if(shut){var s=d.createElement("div");s.className="s";s.setAttribute("role","status");
s.innerHTML="<h1>1월 2일(토) 오전 5시 30분에 다시 엽니다</h1><p>새 기사는 6시판부터 나옵니다. 지난 기사도 그때부터 다시 읽으실 수 있습니다.</p>";
box.querySelector("form").replaceWith(s);
var back=function(){if(Date.now()>=SHUT)location.reload()};setInterval(back,3e4);d.addEventListener("visibilitychange",back);return}
var f=box.querySelector("form"),i=box.querySelector("input"),lit=box.querySelector("i"),say=box.querySelector("p"),busy=false;
if(i&&matchMedia("(hover: hover)").matches)i.focus();
function light(){var n=i.value.length;lit.style.transform="scaleX("+(n?1-Math.pow(.78,n):0)+")";f.classList.toggle("has",n>0)}
if(i)i.oninput=function(){say.textContent="";f.classList.remove("no");light()};
function hex(b){return [].map.call(new Uint8Array(b),function(x){return("0"+x.toString(16)).slice(-2)}).join("")}
function done(){f.classList.remove("wait");i.readOnly=busy=false}
function mast(){return [].filter.call(d.querySelectorAll('body img[src*="brand/metapolitics"]'),function(e){var r=e.getBoundingClientRect();return !e.closest(".mp-open")&&r.width>60&&r.top>=0&&r.bottom<innerHeight&&getComputedStyle(e).visibility!=="hidden"})[0]}
/* 지면은 새로 부르지 않고 가림막 뒤에서 그린다. 지면을 그리는 동안은 화면이 멈칫하므로, 그 일은 선이 펼쳐지는 사이에 시키고
   제호는 화면이 잠잠해진 뒤에 움직인다. 움직이는 것은 모두 transform과 opacity만 바꾼다(다른 것을 바꾸면 폰에서 끊긴다) */
function reveal(){
function show(){h.classList.remove("mp-locked");wait.splice(0).forEach(function(f){f()});window.dispatchEvent(new Event("resize"))}
if(still||!box.animate){show();box.remove();return}
function go(e,k,ms,ease,late){return e.animate(k,{duration:ms*T,delay:(late||0)*T,easing:ease,fill:"both"})}
/* least가 지나고 화면이 세 번 잇달아 제때 그려지면 다음으로 간다. most가 지나면 그냥 간다 */
function calm(least,most,ready,next){var t0=performance.now(),last=t0,n=0;requestAnimationFrame(function tick(){var t=performance.now();n=t-last<40?n+1:0;last=t;if(gone)return;if(t-t0>=most||t-t0>=least*T&&n>=3&&ready())next();else requestAnimationFrame(tick)})}
function drawn(){return (!hi||!!d.getElementById("root"))&&!d.querySelector("#root .mp-open")&&!d.getElementById("mp-sealed")}
var bg=d.createElement("div"),was=getComputedStyle(lit).transform;bg.className="b";box.insertBefore(bg,box.firstChild);
h.classList.add("mp-opening");box.classList.add("open");
["wheel","touchmove"].forEach(function(n){box.addEventListener(n,function(e){e.preventDefault()},{passive:false})});
go(lit,[{transform:was==="none"?"scaleX(1)":was},{transform:"scaleX("+(innerWidth/lit.offsetWidth+.1)+")"}],1000,"cubic-bezier(.22,1,.36,1)");
requestAnimationFrame(function(){requestAnimationFrame(function(){setTimeout(show,0);calm(380,1700,drawn,rise)})});
function rise(){
var m=box.querySelector(".m"),from=m.getBoundingClientRect(),z=d.createElement("div"),L='<svg viewBox="0 0 6963 1051" aria-hidden="true"><path transform="translate(1349.851 930) scale(1 -1)" d="';
z.className="z";z.innerHTML='<div class="c">'+word.map(function(p,n){p=L+p+'"/></svg>';return '<span style="--k:var(--'+"ooyyyggguuuu"[n]+')">'+p+p+"</span>"}).join("")+'</div><div class="x"><div class="y" style="width:'+from.width+'px">'+m.outerHTML.replace(/mpl-/g,"mpy-").replace('class="m"',"")+"</div></div>";
f.appendChild(z);
var x=z.querySelector(".x"),y=x.firstChild,to=x.getBoundingClientRect(),w=z.offsetWidth;
go(x,[{transform:"translateX("+(from.left-to.left)+"px)"},{transform:"translateX(0)"}],900,"cubic-bezier(.45,0,.2,1)");
go(y,[{transform:"translateY("+(from.top-to.top)+"px) scale(1)"},{transform:"translateY(0) scale("+w*.1641/from.width+")"}],900,"cubic-bezier(.5,0,.15,1)");
[].forEach.call(z.querySelectorAll("span"),function(e,n){go(e,[{transform:"translateY(100%)"},{transform:"translateY(0)"}],1050,"cubic-bezier(.22,1,.36,1)",480+n*34);go(e.lastChild,[{opacity:0},{opacity:1}],700,"ease-in-out",960+n*34)});
go(lit,[{opacity:1},{opacity:0}],480,"ease-in-out",1100);
box.classList.add("up");calm(1600,6000,drawn,function(){
var a=z.getBoundingClientRect(),wide=h.clientWidth;h.classList.remove("mp-opening");
if(/^\/profile\/./.test(location.pathname)&&location.hash){var q=d.getElementById(decodeURIComponent(location.hash.slice(1)));if(q)q.scrollIntoView()}
if(h.clientWidth===wide){land(z,a);return}
window.dispatchEvent(new Event("resize"));var c=z.getBoundingClientRect();z.style.left="calc(50% + "+(a.left-c.left)+"px)";calm(60,500,drawn,function(){land(z,a)})})}
function land(z,a){if(gone)return;var e=mast(),soft="cubic-bezier(.5,0,.12,1)";
if(!e){go(box,[{opacity:1},{opacity:0}],500,"ease-in-out").onfinish=function(){box.remove()};return}
a=z.getBoundingClientRect();var r=e.getBoundingClientRect();e=e.closest("picture")||e;e.style.visibility="hidden";box.style.pointerEvents="none";
go(bg,[{opacity:1},{opacity:0}],560,"ease-in-out",360);
go(z,[{transform:"translate(0,0) scale(1)"},{transform:"translate("+(r.left-a.left)+"px,"+(r.top-a.top)+"px) scale("+r.width/a.width+")"}],960,soft).onfinish=function(){
e.style.visibility="";go(z,[{opacity:1},{opacity:0}],160,"linear").onfinish=function(){box.remove()}}}}
if(hi){
/* 지면이 늦거나 잘못돼도 가림막이 남지 않게 한다 */
var skip=function(){if(gone||!box.isConnected)return;gone=true;h.classList.remove("mp-opening");box.style.pointerEvents="none";box.animate([{opacity:1},{opacity:0}],{duration:180,fill:"both"}).onfinish=function(){box.remove();[].forEach.call(d.querySelectorAll('picture,img[src*="brand/metapolitics"]'),function(e){if(e.style.visibility==="hidden")e.style.visibility=""})}};
box.addEventListener("click",skip);setTimeout(skip,7000);setTimeout(reveal,360);return}
f.onsubmit=function(e){e.preventDefault();var v=i.value.trim();if(busy)return;if(!v){i.focus();return}
if(!window.crypto||!crypto.subtle){say.textContent="이 브라우저에서는 열 수 없습니다. 다른 브라우저로 열어 주세요.";return}
busy=i.readOnly=true;say.textContent="";f.classList.add("wait");
crypto.subtle.importKey("raw",new TextEncoder().encode(v.normalize("NFC")),"PBKDF2",false,["deriveBits"]).then(function(k){
return crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",iterations:N,salt:un(SALT)},k,256)}).then(function(b){raw=null;return crypto.subtle.importKey("raw",b,{name:"HMAC",hash:"SHA-256"},false,["sign"]).then(function(m){return crypto.subtle.sign("HMAC",m,new TextEncoder().encode("mp:id"))}).then(function(m){return [hex(b),hex(m).slice(0,HASH.length)]})}).then(function(b){
done();if(b[1]!==HASH){i.value="";light();f.classList.add("no");say.textContent="맞지 않습니다";i.focus();return}
raw=b[0];busy=true;put("localStorage")||put("sessionStorage");i.blur();reveal()
}).catch(function(){done();say.textContent="확인하지 못했습니다. 다시 눌러 주세요"})};
})();
