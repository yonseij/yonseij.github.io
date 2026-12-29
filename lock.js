/* 비밀번호로 글을 푸는 잠금. MetaPolitics, INDEX, PROFILE이 모두 이 파일을 <head>에서 부른다.
   기사 자료와 인물 본문은 AES-256-GCM으로 잠겨 있고, 비밀번호에서 뽑은 열쇠로 이 브라우저 안에서 푼다.
   한 번 맞히면 그 브라우저가 열쇠를 기억한다. 비밀번호가 바뀌면 KID가 바뀌어 모두에게 다시 묻는다.
   모양: 제호의 프리즘과 선 하나. 글자를 넣을 때마다 선에 빛이 번진다. seal.mjs가 SALT, KID, N을 채운다. */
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
if(p.origin!==location.origin||!/^\/metapolitics\/(data\/20[\d-]+|power\/[^\/]+)\.json$/.test(p.pathname))return fetch0.apply(this,arguments);
return fetch0.apply(this,arguments).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var x;try{x=JSON.parse(t)}catch(e){}
return x&&x.mp===1&&x.ct?open(x).then(function(s){return new Response(s,{status:200,headers:{"Content-Type":"application/json"}})}):new Response(t,{status:200,headers:{"Content-Type":"application/json"}})})})};
/* 인물 글: 잠긴 본문을 풀어 제자리에 넣고, 안에 든 스크립트를 다시 살린다 */
function fill(){var s=d.getElementById("mp-sealed");if(!s)return;open(JSON.parse(s.textContent)).then(function(t){d.body.innerHTML=t;[].forEach.call(d.body.querySelectorAll("script"),function(a){var b=d.createElement("script");[].forEach.call(a.attributes,function(x){b.setAttribute(x.name,x.value)});b.textContent=a.textContent;a.replaceWith(b)});
if(location.hash){var e=d.getElementById(decodeURIComponent(location.hash.slice(1)));if(e)e.scrollIntoView()}})}
d.readyState==="loading"?d.addEventListener("DOMContentLoaded",fill):fill();
raw=get("localStorage")||get("sessionStorage")||null;if(raw)return;
var t="system";try{t=localStorage.getItem("mp:theme")||t}catch(e){}
var dark=t==="dark"||t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches,still=matchMedia("(prefers-reduced-motion: reduce)").matches;
var css=d.createElement("style");
css.textContent=`html.mp-locked{overflow:hidden!important;scrollbar-gutter:auto!important}html.mp-locked>body{display:none!important}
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
#mp-lock .wait .l i{animation:mp-wait .8s ease-in-out infinite alternate}#mp-lock .no .l{animation:mp-no .42s ease-out}
#mp-lock.open .m,#mp-lock.open input,#mp-lock.open .g{opacity:0;animation:none;transition:opacity .35s}#mp-lock.open form{animation:none}#mp-lock.open .l{background:none}#mp-lock.open .l i{transition:transform .6s cubic-bezier(.5,0,.2,1)}#mp-lock.open{overflow:hidden}
@keyframes mp-in{from{opacity:0;transform:translateY(6px)}}@keyframes mp-wait{to{opacity:.35}}@keyframes mp-no{20%{transform:translateX(-5px)}45%{transform:translateX(4px)}70%{transform:translateX(-2px)}}
@media (max-height:480px){#mp-lock{padding-bottom:24px}#mp-lock .m{width:76px;margin-bottom:22px}}
@media (prefers-reduced-motion:reduce){#mp-lock *{animation:none!important;transition:none!important}}`;
d.head.appendChild(css);h.classList.add("mp-locked");
var box=d.createElement("div");box.id="mp-lock";if(dark)box.className="dark";
box.innerHTML=`<svg class="m" viewBox="4 9 56 44" width="112" height="88" role="img" aria-label="MetaPolitics"><defs><linearGradient id="mpl-a" gradientUnits="userSpaceOnUse" x1="32" y1="9.6" x2="32" y2="46"><stop offset="0" stop-color="var(--a)"/><stop offset=".53" stop-color="var(--b)"/><stop offset="1" stop-color="var(--c)"/></linearGradient><clipPath id="mpl-c"><path d="M4.92 45.46 31.35 9.99Q32 9.1 32.65 9.99L59.08 45.46Q32 53.1 4.92 45.46Z"/></clipPath><radialGradient id="mpl-r" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(32 24) scale(8.15 17.2)"><stop offset="0" stop-color="var(--r)"/><stop offset=".17" stop-color="var(--r)" stop-opacity=".92"/><stop offset=".4" stop-color="var(--r)" stop-opacity=".62"/><stop offset=".68" stop-color="var(--r)" stop-opacity=".22"/><stop offset=".86" stop-color="var(--r)" stop-opacity=".045"/><stop offset="1" stop-color="var(--r)" stop-opacity="0"/></radialGradient><clipPath id="mpl-e"><ellipse cx="32" cy="46.05" rx="27.55" ry="6.15"/></clipPath></defs><g clip-path="url(#mpl-c)"><path d="M4 9h56v45H4z" fill="url(#mpl-a)"/><g transform="translate(32 9.6) skewX(-17.97) scale(.904 1) translate(-32 -9.6)" style="opacity:var(--ro)"><path d="M18 9.5h28v38H18z" fill="url(#mpl-r)"/></g></g><g clip-path="url(#mpl-e)"><path fill="var(--y)" d="M0 32h64v28H0z"/><path fill="var(--o)" d="M0 35.05h64l-32 11z"/><path fill="var(--u)" d="M0 57.05h64l-32-11z"/><path fill="var(--g)" d="m32 46.05 32-11v22z"/><ellipse cx="32" cy="46.05" rx="20.8" ry="3.05" fill="var(--e)"/></g></svg><form><input type="password" placeholder="비밀번호" aria-label="비밀번호" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="mp-say"><button class="g" type="submit" aria-label="들어가기"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10h13M11.5 5l5 5-5 5"/></svg></button><div class="l"><i></i></div><p id="mp-say" role="alert"></p></form>`;
h.appendChild(box);
var f=box.querySelector("form"),i=box.querySelector("input"),lit=box.querySelector("i"),say=box.querySelector("p"),busy=false;
if(matchMedia("(hover: hover)").matches)i.focus();
function light(){var n=i.value.length;lit.style.transform="scaleX("+(n?1-Math.pow(.78,n):0)+")";f.classList.toggle("has",n>0)}
i.oninput=function(){say.textContent="";f.classList.remove("no");light()};
function hex(b){return [].map.call(new Uint8Array(b),function(x){return("0"+x.toString(16)).slice(-2)}).join("")}
function done(){f.classList.remove("wait");i.readOnly=busy=false}
f.onsubmit=function(e){e.preventDefault();var v=i.value.trim();if(busy)return;if(!v){i.focus();return}
if(!window.crypto||!crypto.subtle){say.textContent="이 브라우저에서는 열 수 없습니다. 다른 브라우저로 열어 주세요.";return}
busy=i.readOnly=true;say.textContent="";f.classList.add("wait");
crypto.subtle.importKey("raw",new TextEncoder().encode(v.normalize("NFC")),"PBKDF2",false,["deriveBits"]).then(function(k){
return crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",iterations:N,salt:un(SALT)},k,256)}).then(function(b){raw=null;return crypto.subtle.importKey("raw",b,{name:"HMAC",hash:"SHA-256"},false,["sign"]).then(function(m){return crypto.subtle.sign("HMAC",m,new TextEncoder().encode("mp:id"))}).then(function(m){return [hex(b),hex(m).slice(0,HASH.length)]})}).then(function(b){
done();if(b[1]!==HASH){i.value="";light();f.classList.add("no");say.textContent="맞지 않습니다";i.focus();return}
raw=b[0];busy=true;var kept=put("localStorage")||put("sessionStorage");i.blur();box.classList.add("open");lit.style.transform="scaleX("+innerWidth/lit.offsetWidth+")";
setTimeout(function(){if(kept){location.reload();return}box.remove();h.classList.remove("mp-locked");wait.splice(0).forEach(function(f){f()});window.dispatchEvent(new Event("resize"))},still?0:560)
}).catch(function(){done();say.textContent="확인하지 못했습니다. 다시 눌러 주세요"})};
})();
