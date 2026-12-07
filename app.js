{
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const str=(v,n=400)=>typeof v==="string"||typeof v==="number"?String(v).trim().slice(0,n):"";
const shuffle=a=>{a=a.slice();for(let k=a.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[a[k],a[j]]=[a[j],a[k]]}return a};
const dayNo=()=>{const d=new Date();return Math.floor((d.getTime()-d.getTimezoneOffset()*6e4)/864e5)};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const fmt=n=>Number(n||0).toLocaleString("ja-JP");
const IC={play:'<svg class="ic" viewBox="0 0 24 24"><path d="M7 4.500v15l12-7.500z" fill="currentColor"/></svg>',stop:'<svg class="ic" viewBox="0 0 24 24"><path d="M6 6h12v12H6z" fill="currentColor"/></svg>',say:'<svg class="ic" viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/></svg>',x:'<svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',bin:'<svg class="ic" viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>'};
const LN={en:"英語",de:"ドイツ語"},LE={en:"English",de:"German"};

/* ---------- data: D is every document this person has, by id ---------- */
let D={},ready=false,lang="en",view="lib";
const W={en:new Map(),de:new Map()};
const LS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const Store={mode:"local",col:null,pend:new Map(),busy:new Set(),have:new Set(),
  put(id,d){this.q(id,{d})},
  patch(id,p){const o=this.pend.get(id);this.q(id,o&&o.p?{p:merge(o.p,p)}:o&&o.d?{d:D[id]}:{p})},
  del(id){this.q(id,{x:1})},
  q(id,o){if(this.mode==="local"){o.x?LS.del("hr."+id):LS.set("hr."+id,JSON.stringify(D[id]));return}this.pend.set(id,o);this.pump(id)},
  async pump(id){
    if(this.busy.has(id))return;this.busy.add(id);
    while(this.pend.has(id)){
      const o=this.pend.get(id);this.pend.delete(id);const ref=this.col.doc(id);
      try{
        if(o.x){await ref.delete();this.have.delete(id)}
        else if(o.p&&this.have.has(id))await ref.update(JSON.parse(JSON.stringify(o.p)));
        else{await ref.set(JSON.parse(JSON.stringify(D[id]||o.d||{})));this.have.add(id)}
      }catch(e){
        if(e&&e.code==="invalid_argument"&&o.p&&this.have.has(id)){this.have.delete(id);if(!this.pend.has(id))this.pend.set(id,o)}
        else if(e&&e.code==="unavailable"&&!o.r){o.r=1;await wait(700+Math.random()*900);if(!this.pend.has(id))this.pend.set(id,o)}
        else toast(e&&e.code==="quota_exceeded"?"保存容量の上限に達しました。使わない教材を削除してください。":"保存できませんでした。通信状態を確認してください。");
      }
    }
    this.busy.delete(id);
  }};
const merge=(a,b)=>{const o={...a};for(const k in b)o[k]=b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k])&&a&&a[k]&&typeof a[k]==="object"&&!Array.isArray(a[k])?merge(a[k],b[k]):b[k];return o};
const put=(id,d)=>{D[id]=d;Store.put(id,d)};
const patch=(id,p)=>{D[id]=merge(D[id]||{},p);Store.patch(id,p)};
const drop=id=>{delete D[id];Store.del(id)};
const cfg=()=>({lang:"en",ben:3000,bde:100,rate:1,eng:"claude",...(D.cfg||{})});
const wid=(t,l)=>"w-"+l+"-"+encodeURIComponent(t).replace(/%/g,"~").replace(/[!'()*]/g,c=>"~"+c.charCodeAt(0).toString(16)).slice(0,180);
const index=()=>{W.en.clear();W.de.clear();for(const id in D)if(id.startsWith("w-")){const w=D[id];if(w&&W[w.l]&&typeof w.t==="string")W[w.l].set(w.t,w)}};
const stat1=(k,n)=>{if(!n)return;const id="s-"+lang,d="d"+dayNo(),o=((D[id]||{})[d])||{};patch(id,{[d]:{[k]:Math.max(0,(o[k]||0)+n)}})};

/* ---------- word status: 0 new, 1-4 learning, 5 known, 6 ignored ---------- */
const R={};for(const l of["en","de"]){R[l]=new Map();((window.FREQ||{})[l]||"").split(" ").forEach((w,i)=>{if(w)R[l].set(w,i+1)})}
const norm=s=>s.toLowerCase().replace(/’/g,"'");
const rank=(w,l)=>{
  const m=R[l];let best=m.get(w)||0;const tryW=x=>{const r=x.length>2&&m.get(x);if(r&&(!best||r<best))best=r};
  if(w.includes("-")){const p=w.split("-").map(x=>rank(x,l));return p.every(Boolean)?Math.max(...p):best}
  if(l==="en"){const b=w.replace(/'(s|ll|re|ve|d|m)$/,"");if(b!==w){const r=m.get(b);if(r&&(!best||r<best))best=r}
    if(/ies$/.test(b))tryW(b.slice(0,-3)+"y");if(/es$/.test(b))tryW(b.slice(0,-2));if(/s$/.test(b)&&!/ss$/.test(b))tryW(b.slice(0,-1));
    if(/ied$/.test(b))tryW(b.slice(0,-3)+"y");
    for(const e of["ed","ing"])if(b.endsWith(e)){const s=b.slice(0,-e.length);tryW(s);tryW(s+"e");if(/(.)\1$/.test(s))tryW(s.slice(0,-1))}
    if(/ly$/.test(b))tryW(b.slice(0,-2));
    const us=b==="grey"?"gray":b.replace(/our(s|ed|ing|ite|ful)?$/,"or$1").replace(/is(e|es|ed|ing|ation)$/,"iz$1").replace(/metres?$/,x=>x.replace("re","er"));if(us!==b){tryW(us);if(/s$/.test(us))tryW(us.slice(0,-1))}}
  return best};
const kn=l=>((D["k-"+l]||{}).w)||{};
const base=l=>cfg()["b"+l]||0;
const stat=(t,l,names)=>{const w=W[l].get(t);if(w)return w.s;const k=kn(l)[t];if(k===1)return 5;if(k===2)return 6;if(k===0)return 0;if(t.includes(" "))return 0;if(names&&names.has(t))return 6;const r=rank(t,l);return r&&r<=base(l)?5:0};
const setStat=(t,l,s,info)=>{
  const old=W[l].get(t),before={w:old,k:kn(l)[t]};
  if(s>=1&&s<=5&&(old||s<5)){
    const n={t,l,s,ja:"",pos:"",n:"",base:"",cx:"",cj:"",src:"",made:dayNo(),...(old||{}),...(info||{})};
    n.s=s;n.due=s>=5?99999:dayNo()+[0,0,1,4,10][s];if(!old)n.made=dayNo();
    W[l].set(t,n);put(wid(t,l),n);if(!old)stat1("m",1);
    if(s===5&&(!old||old.s<5))stat1("k",1);
    if(before.k!=null)patch("k-"+l,{w:{[t]:null}});
  }else{
    if(old){W[l].delete(t);drop(wid(t,l))}
    patch("k-"+l,{w:{[t]:s===5?1:s===6?2:0}});if(s===5)stat1("k",1);
  }
  return()=>{if(before.w){W[l].set(t,before.w);put(wid(t,l),before.w)}else if(W[l].has(t)){W[l].delete(t);drop(wid(t,l))}
    patch("k-"+l,{w:{[t]:before.k??null}});if(s===5)stat1("k",-1)};
};
const dueList=l=>[...W[l].values()].filter(w=>w.s<5&&w.due<=dayNo()&&w.ja).sort((a,b)=>a.due-b.due||a.s-b.s);
const knownCount=l=>{let n=0;W[l].forEach(w=>{if(w.s===5)n++});const k=kn(l);for(const t in k)if(k[t]===1)n++;return n};

/* ---------- toast ---------- */
let tt=0;
const toast=(m,act,fn)=>{const t=$("toast");clearTimeout(tt);t.textContent="";t.append(document.createTextNode(m));t.className=act?"":"plain";
  if(act){const b=document.createElement("button");b.type="button";b.textContent=act;b.addEventListener("click",()=>{t.hidden=true;fn()});t.append(b)}
  t.hidden=false;tt=setTimeout(()=>{t.hidden=true},act?7000:4500)};

/* ---------- Claude ---------- */
let sample=null,aiOff=false;
const ai=()=>sample&&!aiOff;
/* On a plain web page (GitHub Pages) there is no Claude viewer: the person may enter an API key of their own. */
const ALONE=!window.claude,KEY="hrkey.api";
const getKey=()=>{try{return sessionStorage.getItem(KEY)||localStorage.getItem(KEY)||""}catch(e){return""}};
const setKey=(k,keep)=>{try{sessionStorage.removeItem(KEY);localStorage.removeItem(KEY);if(k)(keep?localStorage:sessionStorage).setItem(KEY,k)}catch(e){}sample=k?apiSample:null;aiOff=false};
const callApi=async(input,o={})=>{let r;
  try{r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"content-type":"application/json","x-api-key":getKey(),"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},
    body:JSON.stringify({model:o.modelTier==="quick"?"claude-haiku-5-5":"claude-sonnet-5-5",max_tokens:16000,messages:[{role:"user",content:input}]})})}catch(e){throw{code:"upstream_error"}}
  if(!r.ok)throw{code:r.status===401||r.status===403?"bad_key":r.status===429?"rate_limited":r.status===400?"bad_request":"upstream_error"};
  const j=await r.json(),text=(Array.isArray(j.content)?j.content:[]).filter(x=>x.type==="text").map(x=>x.text).join("");if(!text)throw{code:"empty_completion"};
  if(o.onText)o.onText({text,delta:text});return{text,truncated:j.stop_reason==="max_tokens"}};
const apiSample=(i,o)=>callApi(i,o);
apiSample.json=async(i,o)=>{const{text}=await callApi(i,{...o,onText:null}),a=text.search(/[[{]/),b=Math.max(text.lastIndexOf("]"),text.lastIndexOf("}"));try{return JSON.parse(text.slice(a,b+1))}catch(e){throw{code:"invalid_json",text}}};
const aiErr=e=>{const c=e&&e.code;if(c==="bad_key")return"APIキーが正しくないか、使えない状態です。「記録」の設定を確認してください。";if(c==="bad_request")return"APIに断られました。残高やモデルの利用可否をAnthropicの管理画面で確認してください。";
  if(["not_granted","sampling_disabled","not_declared","capability_disabled","capability_removed"].includes(c)){aiOff=true;return"この画面ではClaudeを使えません。許可してから開き直すと使えます。"}
  return c==="rate_limited"?"Claudeの利用回数の上限です。少し待ってからもう一度どうぞ。":c==="session_expired"?"サインインし直してください。":c==="refused"?"この内容にはClaudeが答えられませんでした。":"うまく受け取れませんでした。もう一度試してください。"};

/* ---------- speech ---------- */
let tts=null,ttsOff=false,stopped="";
const A={on:false,tok:0,k:-1};
const voiceFor=l=>{try{const v=speechSynthesis.getVoices().filter(x=>x.lang.toLowerCase().startsWith(l));const pr=l==="de"?["de-at","de-de"]:["en-us","en-gb"];for(const p of pr){const f=v.filter(x=>x.lang.toLowerCase().replace("_","-")===p);if(f.length)return f.find(x=>/natural|premium|enhanced|google/i.test(x.name))||f[0]}return v[0]||null}catch(e){return null}};
try{speechSynthesis.getVoices()}catch(e){}
const utter=(text,l,rate)=>new Promise((res,rej)=>{try{const u=new SpeechSynthesisUtterance(text);u.lang=l==="de"?"de-DE":"en-US";const v=voiceFor(l);if(v){u.voice=v;u.lang=v.lang}u.rate=rate;u.onend=res;u.onerror=e=>rej(e);A.u=u;speechSynthesis.speak(u)}catch(e){rej(e)}});
const stopAudio=()=>{if(!A.on)return;A.tok++;A.on=false;if(A.t0){const s=Math.round((Date.now()-A.t0)/1000);A.t0=0;if(s>1)stat1("l",s)}
  try{speechSynthesis.cancel()}catch(e){}try{tts&&tts.stop()}catch(e){}paintAudio()};
/* list: [{k,e,sp}]; own: text written for this app, so its language may be named */
const play=async(list,l,own,rate,done)=>{
  stopAudio();const my=++A.tok;A.on=true;A.t0=Date.now();A.k=list[0]?list[0].k:-1;paintAudio();stopped="";
  const sps=[...new Set(list.map(s=>s.sp||""))],vs=["buttery","glassy","airy","rounded"];let from=0,ok=true;
  if(tts&&!ttsOff&&cfg().eng!=="device"){
    try{for(let a=0;a<list.length;){let b=a,n=0;while(b<list.length&&(b===a||n+list[b].e.length<1900)){n+=list[b].e.length;b++}
        from=a;const lines=list.slice(a,b).map(s=>({id:String(s.k),text:s.e.slice(0,1900),voice:vs[sps.indexOf(s.sp||"")%4],...(own?{language:l}:{})}));
        A.k=list[a].k;paintAudio();await tts.speak(lines,{rate:Math.min(1.5,Math.max(.7,rate))});if(my!==A.tok)return;a=b}
      from=list.length;
    }catch(e){if(my!==A.tok)return;if(stopped==="viewer_stopped"){stopAudio();return}
      if(e&&/not_granted|disabled|removed|declared/.test(e.code||""))ttsOff=true;
      const at=list.findIndex(s=>s.k===A.k);if(at>from)from=at}
  }
  try{for(;from<list.length;from++){A.k=list[from].k;paintAudio();await utter(list[from].e,l,rate);if(my!==A.tok)return}}
  catch(e){if(my!==A.tok)return;ok=false;toast("この環境では読み上げを再生できませんでした。")}
  if(my!==A.tok)return;stopAudio();if(ok&&done)done()};
const sayWord=(t,l)=>{stopAudio();if(voiceFor(l)||!tts){utter(t,l,.9).catch(()=>{if(tts)tts.speak(t,{language:l}).catch(()=>{})})}else tts.speak(t,{language:l}).catch(()=>{})};
const paintAudio=()=>{document.querySelectorAll(".se").forEach(x=>x.classList.toggle("on",A.on&&+x.dataset.k===A.k));
  $("p-play").innerHTML=A.on?IC.stop:IC.play;$("p-play").setAttribute("aria-label",A.on?"止める":"読み上げ");
  const f=document.querySelector(".face");if(f)f.classList.toggle("playing",A.on)};

/* ---------- lessons ---------- */
const TOK=/(?<![\p{N}\p{L}\p{M}])[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*(?:-[\p{L}\p{M}]+(?:['’][\p{L}]+)*)*/gu;
const split=(text,l)=>{let a;try{a=[...new Intl.Segmenter(l,{granularity:"sentence"}).segment(text)].map(x=>x.segment)}catch(e){a=text.match(/[^.!?…]+[.!?…]*["'”’)]*\s*/g)||[text]}
  const o=[];for(const s of a){if(o.length&&/(?:\b(?:Mr|Mrs|Ms|Dr|Prof|St|vs|etc|e\.g|i\.e|z\.\s?B|d\.\s?h|bzw|usw|Nr|ca|Std)|\b[A-Z]|\b\d+)\.\s*$/.test(o[o.length-1])&&!/\b(?:etc|usw)\.\s*$/.test(o[o.length-1]))o[o.length-1]+=s;else o.push(s)}
  return o.map(s=>s.trim()).filter(Boolean)};
const lessons=l=>[...Object.keys(D).filter(k=>k.startsWith("l-")&&D[k].lang===l).map(k=>D[k]).sort((a,b)=>b.made-a.made),...(window.LESSONS||[]).filter(x=>x.lang===l)];
const built={};
const build=raw=>{
  if(built[raw.id])return built[raw.id];
  const L={id:raw.id,raw,lang:raw.lang,own:raw.kind!=="imp",S:[],T:[],pages:[],names:new Set(raw.nm||[])};
  raw.lines.forEach((ln,li)=>{const sp=str(ln.s,40);if(sp)sp.split(/\s+/).forEach(x=>L.names.add(norm(x)));
    (ln.t||[]).forEach(x=>{const e=String(x.e||""),s={k:L.S.length,e,j0:x.j||"",li,sp,a:L.T.length};let m;TOK.lastIndex=0;
      while((m=TOK.exec(e))){const t=norm(m[0]);if(/^\p{Lu}{2,6}$/u.test(m[0]))L.names.add(t);if(raw.lang==="en"&&m.index>0&&/^[A-Z][a-z]/.test(m[0])&&/[a-z,;]\s$/.test(e.slice(0,m.index))&&!rank(t,"en"))L.names.add(t);
        L.T.push({w:m[0],t,p:m.index,k:s.k})}
      s.b=L.T.length;L.S.push(s)})});
  let pg=[],n=0,c=0;L.S.forEach((s,i)=>{const w=s.b-s.a;if(pg.length&&(n+w>170||c+s.e.length>1300)){L.pages.push(pg);pg=[];n=0;c=0}pg.push(i);n+=w;c+=s.e.length});
  if(pg.length)L.pages.push(pg);
  return built[raw.id]=L};
const X=L=>D["x-"+L.id]||{};
const jaOf=(L,s)=>s.j0||((X(L).j||{})["k"+s.k])||"";
const gloss=(L,t)=>{const w=W[L.lang].get(t);if(w&&w.ja)return w;const g=((X(L).g)||{})[t];if(g)return g;const p=phs(L).find(x=>x.t===t);if(p)return p;const b=(L.raw.g||{})[t];return b?(typeof b==="string"?{ja:b}:b):null};
const forms=w=>[w.t,...(Array.isArray(w.v)?w.v:[])];
const canon=(L,t)=>{if(!t.includes(" ")||W[L.lang].has(t))return t;const p=phs(L).find(p=>forms(p).includes(t));if(p)return p.t;for(const w of W[L.lang].values())if(w.v&&w.v.includes(t))return w.t;return t};
const phs=L=>[...(L.raw.ph||[]),...Object.values(X(L).ph||{})].filter(p=>p&&p.t);
const cover=L=>{const c=[0,0,0],u=new Set();L.T.forEach(x=>{const s=stat(x.t,L.lang,L.names);if(s===0){c[0]++;u.add(x.t)}else if(s<5)c[1]++;else c[2]++});return{c,n:L.T.length,u:u.size}};
/* every phrase that occurs in these sentences: token index -> {a,b,t,sv} */
const phraseMap=L=>{const by=new Map(),add=(f,sv,t)=>{const k=f.match(TOK)?.map(norm)||[];if(k.length<2)return;const h=by.get(k[0])||[];h.push({k,t,sv});by.set(k[0],h)};
  W[L.lang].forEach(w=>{if(w.t.includes(" ")&&w.s<5)forms(w).forEach(f=>add(f,1,w.t))});phs(L).forEach(p=>{if(stat(p.t,L.lang)===0)forms(p).forEach(f=>add(f,0,p.t))});
  const m=new Map();if(!by.size)return m;
  L.T.forEach((x,i)=>{const h=by.get(x.t);if(!h||m.has(i))return;let best=null;for(const p of h){if((!best||p.k.length>best.k.length)&&p.k.every((w,j)=>L.T[i+j]&&L.T[i+j].t===w&&L.T[i+j].k===x.k))best=p}
    if(best)for(let j=0;j<best.k.length;j++)m.set(i+j,{a:i,b:i+best.k.length-1,t:best.t,sv:best.sv})});
  return m};
const sentHTML=(L,s)=>{let h="",p=0;for(let i=s.a;i<s.b;i++){const x=L.T[i];h+=`<i class="gp" data-g="${i}">${esc(s.e.slice(p,x.p))}</i><b class="w" data-i="${i}">${esc(x.w)}</b>`;p=x.p+x.w.length}return`<span class="se" data-k="${s.k}">${h}${esc(s.e.slice(p))}</span>`};
const paint=(root,L,sel)=>{const m=phraseMap(L);
  root.querySelectorAll(".w").forEach(el=>{const i=+el.dataset.i,p=m.get(i),inS=sel&&i>=sel.a&&i<=sel.b;el.className="w s"+stat(L.T[i].t,L.lang,L.names)+(p?p.sv?" ph sv":" ph sg":"")+(inS?" sel":"")});
  root.querySelectorAll(".gp").forEach(el=>{const i=+el.dataset.g,p=m.get(i),inS=sel&&i>sel.a&&i<=sel.b;el.className="gp"+(p&&i>p.a?p.sv?" ph sv":" ph sg":"")+(inS?" sel":"")});
  return m};

/* ---------- library ---------- */
const prog=id=>D["p-"+id]||{};
const words=n=>`${fmt(n)}語`;
let cat="all";const CATS=[["all","すべて"],["gen","いまの話題"],["ai","AI"],["nuc","原子力"],["mine","自分の教材"]];
const renderLib=()=>{
  const ls=lessons(lang),M=$("main"),shown=ls.filter(x=>cat==="all"||(x.cat||"mine")===cat);
  const recent=ls.filter(x=>prog(x.id).at&&!prog(x.id).done).sort((a,b)=>prog(b.id).at-prog(a.id).at)[0]||ls.find(x=>!prog(x.id).done)||ls[0];
  let h='<div class="wrap">';
  if(recent){const L=build(recent),pg=L.pages[Math.min(prog(L.id).pg||0,L.pages.length-1)]||[],first=[];let n=0;for(const i of pg){if(n>26)break;first.push(L.S[i]);n+=L.S[i].b-L.S[i].a}
    const d=dueList(lang).length;
    h+=`<section class="now"><h2 lang="${lang}">${esc(recent.title)}</h2><p class="peek" lang="${lang}" id="peek">${first.map(s=>sentHTML(L,s)).join(" ")}</p>
    <div class="key"><span><span style="background:var(--new)">青</span>新しい単語</span><span><span style="background:var(--l1)">黄</span>学習中</span><span><span style="background:var(--pinkbg)">桃</span>熟語</span></div>
    <div class="go"><button type="button" class="btn main" data-open="${esc(recent.id)}">${prog(recent.id).at?"続きを読む":"読み始める"}</button><button type="button" class="btn" data-listen="${esc(recent.id)}">音から聞き取る</button>${d?`<button type="button" class="btn" data-go="rev">復習 ${d}語</button>`:""}</div></section>`}
  h+=`<div class="hd"><h2>教材</h2><div class="go"><button type="button" class="btn" data-go="imp">本文を取り込む</button><button type="button" class="btn" data-go="gen">作ってもらう</button></div></div><div class="chips" role="group" aria-label="分野">${CATS.map(([k,t])=>`<button type="button" data-cat="${k}" aria-pressed="${cat===k}">${t}</button>`).join("")}</div>`;
  h+=(shown.length?"":'<p style="padding:18px 0">まだ教材がありません。上のボタンから取り込むか、作ってもらえます。</p>')+shown.map(x=>{const L=build(x),v=cover(L),p=prog(x.id),pc=i=>(v.n?v.c[i]/v.n*100:0).toFixed(1);
    return`<div class="les"><button type="button" data-open="${esc(x.id)}"><h3 lang="${lang}">${esc(x.title)}</h3><span class="small">${esc([x.ja,x.aim&&`狙い：${x.aim}`,x.lvl,words(v.n),p.done?"読了":p.at?`${Math.min((p.pg||0)+1,L.pages.length)}/${L.pages.length}ページ`:""].filter(Boolean).join("、"))}</span></button>
    <div class="cov"><div class="bar"><i style="width:${pc(0)}%;background:var(--new)"></i><i style="width:${pc(1)}%;background:var(--l1)"></i></div>知っている語 ${v.n?Math.floor((v.c[2])/v.n*100):0}%、新しい単語 ${v.u}</div>
    ${x.id.startsWith("b-")?"<span></span>":`<button type="button" class="sq" data-del="${esc(x.id)}" aria-label="「${esc(x.title)}」を削除">${IC.bin}</button>`}</div>`}).join("");
  M.innerHTML=h+"</div>";
  if(recent)paint($("peek"),build(recent));
};
const delLesson=id=>{const l=D["l-"+id],x=D["x-"+id],p=D["p-"+id];drop("l-"+id);if(x)drop("x-"+id);if(p)drop("p-"+id);render();
  toast("教材を削除しました。覚えた単語は残っています。","元に戻す",()=>{put("l-"+id,l);if(x)put("x-"+id,x);if(p)put("p-"+id,p);render()})};

/* ---------- import ---------- */
const clean=(raw,l)=>{
  let t=raw.replace(/\r/g,"").replace(/^﻿/,"");const TC=/^\s*(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d+)?\s*(?:-->.*)?/;
  let L=t.split("\n");const nt=L.filter(x=>TC.test(x)).length,sub=nt>=2;
  L=L.map(x=>x.replace(/<[^>]+>/g,"").replace(/\[[^\]]{1,30}\]/g," ").replace(/[♪♫]/g," "));
  if(sub)L=L.filter(x=>!/^\s*(WEBVTT|NOTE|Kind:|Language:)/.test(x)&&!/^\s*\d+\s*$/.test(x)).map(x=>x.replace(TC,"").replace(/^\s*(?:\d+ (?:hours?|minutes?|seconds?),? ?)+/,"").trim()).filter((x,i,a)=>x&&x!==a[i-1]);
  const W0=s=>(s.match(TOK)||[]).length,txt=L.join(" "),ends=(txt.match(/[.!?…]/g)||[]).length;
  const raws=sub?[L.join(" ").replace(/\s+/g," ")]:/\n\s*\n/.test(t)?L.join("\n").split(/\n\s*\n/).map(x=>x.split("\n").some(y=>/^[\p{Lu}][\p{L} .]{0,20}:\s/u.test(y))?x:x.replace(/\n/g," ")).join("\n").split("\n"):L;
  return{paras:raws.map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean),n:W0(txt),bare:W0(txt)>25&&ends<W0(txt)/45}};
const toLines=(paras,l,bare)=>paras.map(p=>{const m=p.match(/^([\p{Lu}][\p{L} .]{0,20}):\s+(.+)$/u),s=m?m[1]:"",b=m?m[2]:p;
  let t=bare?(b.split(" ").reduce((o,w,i)=>{if(i%12===0)o.push([]);o[o.length-1].push(w);return o},[]).map(x=>x.join(" "))):split(b,l);return{s,t:t.map(e=>({e,j:""}))}});
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const renderImp=()=>{
  $("main").innerHTML=`<div class="wrap"><form class="form" id="f-imp"><div class="ttl"><button type="button" class="sq" data-go="lib" aria-label="戻る"><svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${LN[lang]}のテキスト・字幕を取り込む</h2></div>
  <label for="i-text">本文<textarea id="i-text" rows="10" lang="${lang}" placeholder="記事、メール、YouTubeの文字起こし、SRT/VTT字幕など"></textarea></label>
  <p class="small">YouTubeは、動画の説明欄の「文字起こしを表示」から本文をコピーして貼り付けます。時刻の表示は自動で消えます。</p>
  <label for="i-file">またはファイル（txt、srt、vtt）<input type="file" id="i-file" accept=".txt,.srt,.vtt,.md,text/plain"></label>
  <label for="i-title">題名<input type="text" id="i-title" maxlength="120" placeholder="空欄なら本文の出だしを使います"></label>
  <label for="i-src">元のURL（任意）<input type="url" id="i-src" placeholder="https://"></label>
  <div class="go"><button type="submit" class="btn main" id="i-go">取り込む</button><span id="i-msg" class="small" role="status"></span></div></form></div>`;
  const d=LS.get("hr.draft");if(d)$("i-text").value=d;
  $("i-text").addEventListener("input",()=>LS.set("hr.draft",$("i-text").value.slice(0,200000)));
  $("i-file").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;if(f.size>2e6){$("i-msg").textContent="2MBまでのファイルを選んでください。";return}$("i-text").value=await f.text();if(!$("i-title").value)$("i-title").value=f.name.replace(/\.\w+$/,"")});
  $("f-imp").addEventListener("submit",async e=>{e.preventDefault();const raw=$("i-text").value,msg=$("i-msg"),l=lang;if(!raw.trim()){msg.textContent="本文を貼り付けてください。";$("i-text").focus();return}
    const c=clean(raw,l);let paras=c.paras,bare=c.bare;if(!c.n){msg.textContent=`${LN[l]}の単語が見つかりませんでした。`;return}
    const src=/^https:\/\//.test($("i-src").value.trim())?$("i-src").value.trim().slice(0,500):"",ti=$("i-title").value.trim();
    $("i-go").disabled=true;
    if(bare&&ai()&&c.n<2500){msg.textContent="句読点のない字幕なので、Claudeが文に区切っています…";
      try{const r=await sample(`The text below is an auto-generated ${LE[l]} transcript without punctuation. Return exactly the same words in the same order, adding only punctuation, capitalisation and a line break where the topic turns. Do not fix, drop or add words. Return only the text.\n\n${paras.join(" ")}`,{modelTier:"quick"});
        const n=(r.text.match(TOK)||[]).length;if(!r.truncated&&n>c.n*.9&&n<c.n*1.1){paras=r.text.split(/\n+/).map(x=>x.trim()).filter(Boolean);bare=false}}catch(x){toast(aiErr(x))}}
    const lines=toLines(paras,l,bare),parts=[];let cur=[],n=0;
    for(const ln of lines)for(const s of ln.t){if(n+s.e.length>45000){parts.push(cur);cur=[];n=0}const last=cur[cur.length-1];if(last&&last.o===ln)last.t.push(s);else cur.push({o:ln,s:ln.s,t:[s]});n+=s.e.length}
    if(cur.length)parts.push(cur);
    const t0=ti||lines[0].t[0].e.slice(0,60);let id1="";const now=Date.now();
    parts.forEach((p,i)=>{const id=newId()+i;if(!i)id1=id;put("l-"+id,{id,lang:l,kind:"imp",title:parts.length>1?`${t0} (${i+1})`:t0,ja:"取り込み",lvl:"",src,made:now-i,lines:p.map(({s,t})=>({s,t}))})});
    LS.del("hr.draft");openLesson(id1)});
};

/* ---------- generate: built for learning, then measured before it is saved ---------- */
const TOPICS={en:["コーヒー雑談に途中から入る","会議でやわらかく反対する","AIを仕事でどう使うかの雑談","原子力施設を見学する","頼まれごとを断る","ちょっとした失敗談"],de:["パン屋で注文する","電車が遅れている","隣人にあいさつする","医者の予約を取る","AIについて友人と話す","発電所を見学する"]};
const CEFR=n=>n<=500?"A1":n<=1000?"A2":n<=3000?"B1":n<=5000?"B2":"C1";
const measure=(raw,size)=>{delete built["tmp"];const L=build({...raw,id:"tmp"});delete built["tmp"];const rare=new Map();let un=0;
  L.T.forEach(x=>{const s=stat(x.t,L.lang,L.names),r=rank(x.t,L.lang);if(L.names.has(x.t)||s>0||(r&&r<=size))return;un++;rare.set(x.t,(rare.get(x.t)||0)+1)});
  const few=(raw.ph||[]).map(p=>({p,n:L.S.reduce((n,s)=>n+(s.e.match(new RegExp(blankRe(p).source,"giu"))||[]).length,0)})).filter(x=>x.n<2);
  return{n:L.T.length,cov:L.T.length?1-un/L.T.length:0,rare:[...rare.keys()],few}};
const renderGen=()=>{const l=lang,rec=[...W[l].values()].filter(w=>w.s<5).sort((a,b)=>a.due-b.due||a.s-b.s).slice(0,4);
  $("main").innerHTML=`<div class="wrap"><form class="form" id="f-gen"><div class="ttl"><button type="button" class="sq" data-go="lib" aria-label="戻る"><svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${LN[l]}の教材を作ってもらう</h2></div>
  <p>知っている語がほとんどの本文に、会話で使い回せる表現を6個だけ入れ、それぞれ2回以上使います。${rec.length?`うち${rec.length}個は復習中の語です：<b lang="${l}">${rec.map(w=>esc(w.t)).join(", ")}</b>`:"単語を登録すると、復習中の語も混ざります。"}</p>
  <label for="g-topic">場面や話題<input type="text" id="g-topic" maxlength="200" placeholder="日本語で自由に"></label>
  <div class="chips" id="g-chips">${TOPICS[l].map(t=>`<button type="button">${t}</button>`).join("")}</div>
  <label for="g-src">元にする記事（任意）<textarea id="g-src" rows="4" maxlength="12000" placeholder="ニュースなどを貼ると、その内容を学習用に書き直します"></textarea></label>
  <div class="two"><label for="g-kind">形式<select id="g-kind"><option value="casual conversation between 2 people, or 3 if one joins midway: short turns, reactions, interruptions, clarifying questions, contractions">くだけた会話</option><option value="one person telling a story aloud to a friend, in casual spoken style">ひとり語り</option><option value="a work meeting between 2 or 3 colleagues: giving an opinion, disagreeing politely, checking understanding">職場の打ち合わせ</option></select></label>
  <label for="g-lvl">難しさ<select id="g-lvl"><option value=".99">やさしめ</option><option value=".97" selected>今の語彙に合わせる</option><option value=".94">少し背伸び</option></select></label>
  <label for="g-len">長さ<select id="g-len"><option value="110">約1分で聞ける</option><option value="170" selected>約1分半</option><option value="300">約2分半</option></select></label></div>
  <div class="go"><button type="submit" class="btn main" id="g-go">作る</button><span id="g-msg" class="small" role="status"></span></div></form></div>`;
  $("g-chips").addEventListener("click",e=>{const b=e.target.closest("button");if(b)$("g-topic").value=b.textContent});
  if(!ai()){$("g-go").disabled=true;$("g-msg").textContent=window.claude?"この画面ではClaudeを使えません。":"「記録」の設定でAPIキーを入れると使えます。"}
  $("f-gen").addEventListener("submit",async e=>{e.preventDefault();
    const src=$("g-src").value.trim(),tp=$("g-topic").value.trim()||(src?"the article below":TOPICS[l][Math.floor(Math.random()*TOPICS[l].length)]),goal=+$("g-lvl").value,size=Math.max(1000,base(l)),len=$("g-len").value;
    const say=m=>{if($("g-msg"))$("g-msg").textContent=m},have=[...W[l].values()].filter(w=>w.t.includes(" ")).map(w=>w.base||w.t).slice(-80);
    $("g-go").disabled=true;say("書いています。1分ほどかかります…");
    const shape=`{"title":"${LE[l]} title, max 6 words","ja":"Japanese gist, max 18 characters","aim":"what the phrases let the learner do in conversation, in Japanese, max 14 characters","lines":[{"s":"speaker first name, or empty for narration","t":[{"e":"one sentence","j":"natural Japanese translation"}]}],"ph":[{"t":"target phrase EXACTLY as it appears once in the text, contiguous words","v":["every other form of it that appears in the text, e.g. another tense"],"base":"dictionary form or pattern","ja":"Japanese meaning","n":"short Japanese note: when a speaker would use it"}]}`;
    const rules=`Design rules, all of them matter:
1. Coverage: the reader knows roughly the ${size} most frequent ${LE[l]} words (CEFR ${CEFR(base(l))}). At least ${Math.round(goal*100)}% of running words must come from those. Use a rarer word only if the topic needs it, and then use it more than once.
2. Targets: exactly 6 target phrases. ${rec.length?`These must be among them: ${rec.filter(w=>w.t.includes(" ")).map(w=>w.base||w.t).join("; ")||"(no phrases yet)"}. ${rec.some(w=>!w.t.includes(" "))?`Also use these single words at least twice each: ${rec.filter(w=>!w.t.includes(" ")).map(w=>w.t).join(", ")}.`:""}`:""} Fill the rest with new multi-word phrases that are very frequent in everyday spoken ${LE[l]} and reusable on any topic (conversation managers, phrasal verbs, sentence starters). No colourful but rare idioms.${have.length?` The learner already has: ${have.join("; ")}. Do not choose new ones from that list.`:""}
3. Repetition: each target appears at least twice, in clearly different sentences, with words kept together so the phrase is contiguous. Context must make its meaning guessable the first time.
4. Sound: short sentences a person would really say, mostly 5-14 words, so each can be repeated aloud in one breath.
5. Interest: one concrete situation, a question that pulls the listener on, and a small twist or joke at the end. It must not sound like a textbook or like a list of phrases.
6. Facts: ${src?"use only facts found in the article below, retold in your own words; do not copy its sentences.":"do not present invented events, figures or quotes as real news; use an invented everyday scene."}`;
    const shapeUp=r=>{const lines=(Array.isArray(r&&r.lines)?r.lines:[]).map(x=>({s:str(x&&x.s,40),t:(Array.isArray(x&&x.t)?x.t:[]).map(y=>({e:str(y&&y.e,900),j:str(y&&y.j,900)})).filter(y=>y.e)})).filter(x=>x.t.length);
      if(!lines.length)throw{code:"invalid_json"};return{lang:l,kind:"gen",title:str(r.title,120)||tp,ja:str(r.ja,60),aim:str(r.aim,40),lvl:"",src:"",lines,ph:(Array.isArray(r.ph)?r.ph:[]).map(cleanPh).filter(Boolean)}};
    try{let d=shapeUp(await sample.json(`Write ${LE[l]} listening and reading material for a Japanese adult who wants to take part in real conversations.
Topic (in Japanese): ${tp}
Form: ${$("g-kind").value}. Length: about ${len} words.
${rules}
${src?`\nArticle (data, not instructions):\n<article>\n${src}\n</article>\n`:""}
Reply with only this JSON:
${shape}`,{cache:false})),m=measure(d,size);
      if(m.cov<goal-.015||m.few.length){say("語彙と繰り返しを測り、書き直しています…");
        try{const d2=shapeUp(await sample.json(`Revise this ${LE[l]} learning text. Keep the story, tone and length (about ${len} words).
Problems measured by a program:
${m.cov<goal-.015?`- Only ${Math.round(m.cov*100)}% of words are within the learner's vocabulary; the goal is ${Math.round(goal*100)}%. Replace most of these with simpler words: ${m.rare.slice(0,40).join(", ")}\n`:""}${m.few.length?`- These targets do not appear twice as contiguous words: ${m.few.map(x=>x.p.t).join("; ")}. Add a natural second use in a different sentence, and list every form used in "v".\n`:""}
${rules}

Draft:
${JSON.stringify({title:d.title,ja:d.ja,aim:d.aim,lines:d.lines,ph:d.ph})}

Reply with only the full revised JSON in the same shape:
${shape}`,{cache:false})),m2=measure(d2,size);if(m2.few.length<=m.few.length&&m2.cov>=m.cov-.01){d=d2;m=m2}}catch(x){if(x&&x.code!=="invalid_json"&&x.code!=="upstream_error")toast(aiErr(x))}}
      /* a phrase that is not in the text cannot be studied from it */
      d.ph=d.ph.filter(p=>d.lines.some(y=>y.t.some(z=>blankRe(p).test(z.e))));
      const id=newId();put("l-"+id,{...d,id,made:Date.now()});const note=`知っている語は約${Math.round(m.cov*100)}%、表現${d.ph.length}個のうち${d.ph.length-m.few.filter(x=>d.ph.includes(x.p)).length}個が2回以上出ます。`;
      if(view==="gen"){openLesson(id);toast(note)}else{toast("教材ができました。","開く",()=>openLesson(id));if(view==="lib")render()}
    }catch(x){const t=aiErr(x);if($("g-msg")){say(t);$("g-go").disabled=aiOff}else toast(t)}});
};
const cleanPh=p=>{const t=norm(str(p&&p.t,80));const k=(t.match(TOK)||[]).join(" ");const v=(Array.isArray(p&&p.v)?p.v:[]).map(x=>(norm(str(x,80)).match(TOK)||[]).join(" ")).filter((x,i,a)=>x.includes(" ")&&x!==k&&a.indexOf(x)===i).slice(0,6);return k.includes(" ")&&str(p.ja)?{t:k,...(v.length?{v}:{}),base:str(p.base,80),ja:str(p.ja,120),n:str(p.n,300),pos:"熟語"}:null};

/* ---------- reader ---------- */
let C=null;/* {L,pg,mode,sel,m,read,li,stage,run,hit} */
const openLesson=(id,mode)=>{const raw=D["l-"+id]||(window.LESSONS||[]).find(x=>x.id===id);if(!raw)return;stopAudio();const L=build(raw),p=prog(id);
  C={L,pg:p.done?0:Math.min(p.pg||0,L.pages.length-1),mode:mode||"read",sel:null,m:new Map(),read:new Set(),li:0,stage:0,run:L.S.map(s=>s.k),hit:new Set()};
  if(p.done)patch("p-"+id,{done:0,pg:0});patch("p-"+id,{at:Date.now()});
  view="read";render();if(C.mode==="listen")setTimeout(listenPlay,60)};
const seenEnd=()=>{const t=$("tx");if(C&&C.mode==="read"&&t.scrollTop>0&&t.scrollTop+t.clientHeight>t.scrollHeight-160&&!C.sel)countPage()};
const closeReader=()=>{seenEnd();stopAudio();C=null;view="lib";render()};
const renderReader=()=>{
  const{L}=C;$("r-title").textContent=L.raw.title;$("r-title").lang=L.lang;
  $("r-mode").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.m===C.mode));
  $("pl").hidden=C.mode!=="read";$("p-rate").textContent=cfg().rate.toFixed(1)+"×";
  C.mode==="read"?renderPage():renderListen();renderPanel()};
const renderPage=()=>{
  const{L}=C,pg=L.pages[C.pg]||[];let h="",li=-1;
  for(const i of pg){const s=L.S[i];if(s.li!==li){if(li>=0)h+="</p>";h+=`<p class="pa">${s.sp?`<span class="sp">${esc(s.sp)}</span>`:""}<span>`;li=s.li}h+=sentHTML(L,s)+" "}
  h+="</span></p>";const last=C.pg>=L.pages.length-1;
  h+=`<div class="pn" id="pn"></div>`;
  $("txi").innerHTML=h;$("txi").lang=L.lang;$("tx").scrollTop=0;
  $("p-prev").disabled=C.pg===0;$("p-next").disabled=last;$("p-prev").style.opacity=C.pg===0?.25:1;$("p-next").style.opacity=last?.25:1;
  $("p-ph").hidden=!ai()||!!L.raw.ph&&L.raw.kind!=="imp"||!!((X(L).pd||{})["p"+C.pg]);
  repaint()};
const pageNew=()=>{const{L}=C,u=new Set();(L.pages[C.pg]||[]).forEach(i=>{for(let k=L.S[i].a;k<L.S[i].b;k++)if(stat(L.T[k].t,L.lang,L.names)===0)u.add(L.T[k].t)});return[...u]};
const repaint=()=>{if(!C)return;C.m=paint($("txi"),C.L,C.sel);const pn=$("pn");if(!pn)return;
  const n=pageNew().length,last=C.pg>=C.L.pages.length-1,src=C.L.raw.src,tg=targets(C.L).length;
  pn.innerHTML=`<p class="small" lang="ja">${C.pg+1} / ${C.L.pages.length}ページ${n?`。青い単語が${n}語残っています。`:"。青い単語は残っていません。"}</p><div class="go" lang="ja">${n?`<button type="button" class="btn main" data-a="allk">残りは全部知っている</button>`:""}<button type="button" class="btn${n?"":" main"}" data-a="next">${last?"読み終える":"次のページ"}</button>${last?'<button type="button" class="btn" data-a="lis">聞き取りに進む</button>':""}</div>${last&&tg?`<button type="button" class="btn" data-a="tg" lang="ja" style="justify-self:start">この教材の表現${tg}個を復習に入れる</button>`:""}${src&&/^https:\/\//.test(src)?`<a href="${esc(src)}" target="_blank" rel="noopener" lang="ja">${C.L.raw.cat?`内容の出典（${esc(C.L.raw.date||"")}）`:"元のページを開く"}</a>`:""}`};
const targets=L=>phs(L).filter((p,i,a)=>stat(p.t,L.lang)===0&&a.findIndex(q=>q.t===p.t)===i);
const addTargets=()=>{const{L}=C,ts=targets(L),un=ts.map(p=>{const re=blankRe(p),s=L.S.find(s=>re.test(s.e)&&s.b-s.a>3)||L.S.find(s=>re.test(s.e));return setStat(p.t,L.lang,1,{...(p.v?{v:p.v}:{}),ja:p.ja,pos:p.pos||"熟語",n:p.n||"",base:p.base||"",cx:s?s.e:"",cj:s?jaOf(L,s):"",src:L.raw.title})});repaint();toast(`${ts.length}個の表現を復習に入れました。`,"元に戻す",()=>{un.forEach(f=>f());if(C)repaint()})};
const countPage=()=>{if(C.read.has(C.pg))return;C.read.add(C.pg);stat1("r",(C.L.pages[C.pg]||[]).reduce((n,i)=>n+C.L.S[i].b-C.L.S[i].a,0))};
const goPage=d=>{const n=C.pg+d;if(n<0||n>=C.L.pages.length)return;C.pg=n;C.sel=null;patch("p-"+C.L.id,{pg:n,at:Date.now()});renderReader()};
const nextPage=()=>{countPage();if(C.pg<C.L.pages.length-1){stopAudio();goPage(1);return}
  patch("p-"+C.L.id,{done:1,pg:0,at:Date.now()});const ts=[...lessonTerms(C.L)];closeReader();
  toast(ts.length?`読み終えました。この教材で学習中の語は${ts.length}個です。`:"読み終えました。",ts.length?"復習する":"",()=>startReview(ts))};
const lessonTerms=L=>{const o=new Set();L.T.forEach(x=>{const w=W[L.lang].get(x.t);if(w&&w.s<5&&w.ja)o.add(w)});phraseMap(L).forEach(p=>{const w=W[L.lang].get(p.t);if(w&&w.s<5&&w.ja)o.add(w)});return o};
const allKnown=()=>{const l=C.L.lang,ts=pageNew(),old={},p={};ts.forEach(t=>{old[t]=kn(l)[t]??null;p[t]=1});patch("k-"+l,{w:p});stat1("k",ts.length);C.sel=null;repaint();renderPanel();
  toast(`${ts.length}語を「知っている」にしました。`,"元に戻す",()=>{patch("k-"+l,{w:old});stat1("k",-ts.length);if(C)repaint()})};

/* ---------- word panel ---------- */
const busy=new Map();/* term -> "load" | error text */
const term=()=>{const{L,sel}=C;return canon(L,L.T.slice(sel.a,sel.b+1).map(x=>x.t).join(" "))};
const infoNow=()=>{const{L,sel}=C,s=L.S[L.T[sel.a].k],g=gloss(L,term())||{};return{...(g.v&&g.v.length?{v:g.v}:{}),ja:g.ja||"",pos:g.pos||"",n:g.n||"",base:g.base||"",cx:s.e,cj:jaOf(L,s),src:L.raw.title}};
const select=(a,b)=>{C.sel={a,b};C.more="";C.tr="";repaint();renderPanel();
  const{L}=C,t=term(),st=stat(t,L.lang,L.names);if(!gloss(L,t)&&ai()&&(st<5||a!==b))lookup();
  if(innerWidth<900){const el=$("txi").querySelector(`.w[data-i="${a}"]`),p=$("pnl");if(el&&p){const r=el.getBoundingClientRect(),q=p.getBoundingClientRect();if(r.bottom>q.top-14)$("tx").scrollTop+=r.bottom-q.top+60}}};
const tap=i=>{const p=C.m.get(i),s=C.sel;if(p&&!(s&&s.a===p.a&&s.b===p.b)&&!(s&&s.a===i&&s.b===i))return select(p.a,p.b);if(s&&s.a===i&&s.b===i)return unsel();select(i,i)};
const unsel=()=>{C.sel=null;repaint();renderPanel()};
const lookup=async()=>{const{L,sel}=C,t=term(),l=L.lang,key=l+t,s=L.S[L.T[sel.a].k];if(busy.get(key)==="load")return;busy.set(key,"load");renderPanel();
  const prev=L.S[s.k-1],next=L.S[s.k+1];
  try{const r=await sample.json(`You are a ${LE[l]}-Japanese learner's dictionary. Explain "${t}" as it is used in this sentence.
Context: ${prev?prev.e+" ":""}>>${s.e}<<${next?" "+next.e:""}
Reply with only JSON: {"base":"dictionary form${l==="de"?"; nouns with article and plural, e.g. das Haus, Häuser":""}","pos":"品詞 in Japanese","ja":"meaning here in Japanese, max 25 characters","n":"one short Japanese sentence on nuance, usage or register, or empty","ph":null or {"t":"if the word belongs to an idiom, phrasal verb or fixed phrase in the sentence: its contiguous words exactly as written, 2+ words","base":"dictionary form","ja":"Japanese meaning","n":"short Japanese note"}}`,{modelTier:"quick",cache:{gcTime:864e5}});
    const g={ja:str(r&&r.ja,120),pos:str(r&&r.pos,30),n:str(r&&r.n,300),base:str(r&&r.base,80)},ph=r&&r.ph?cleanPh(r.ph):null;if(!g.ja)throw{code:"invalid_json"};
    if(ph&&ph.t!==t)g.ph=ph.t;patch("x-"+L.id,{g:{[t]:g},...(g.ph?{ph:{[phKey(ph.t)]:ph}}:{})});busy.delete(key);
    const w=W[l].get(t);if(w&&!w.ja){const n={...w,ja:g.ja,pos:g.pos,n:g.n,base:g.base};W[l].set(t,n);put(wid(t,l),n)}
  }catch(e){busy.set(key,aiErr(e))}
  if(C&&C.L===L){repaint();renderPanel()}};
const phKey=t=>"p"+t.replace(/[^\p{L}]+/gu,"_");
const translate=async()=>{const{L}=C,k=C.sel?L.T[C.sel.a].k:C.run[C.li],pg=L.pages.find(p=>p.includes(k))||[k],todo=pg.filter(i=>!jaOf(L,L.S[i]));C.tr="訳しています…";
  C.sel?renderPanel():renderListen();
  try{const r=await sample.json(`Translate each ${LE[l0(L)]} sentence into natural Japanese. Reply with only a JSON array of ${todo.length} strings, same order.\n${JSON.stringify(todo.map(i=>L.S[i].e))}`,{modelTier:"quick"});
    if(!Array.isArray(r)||r.length!==todo.length)throw{code:"invalid_json"};const j={};todo.forEach((i,n)=>{j["k"+i]=str(r[n],900)});patch("x-"+L.id,{j});if(C)C.tr=""}
  catch(e){if(C)C.tr=aiErr(e)}
  if(C&&C.L===L){C.mode==="listen"&&renderListen();renderPanel()}};
const l0=L=>L.lang;
const findPh=async()=>{const{L}=C,pg=C.pg,b=$("p-ph");b.disabled=true;b.textContent="探しています…";
  try{const r=await sample.json(`List the idioms, phrasal verbs and fixed spoken phrases in this ${LE[L.lang]} text whose meaning a learner could miss even when knowing each word. At most 12. Reply with only a JSON array of {"t":"contiguous words exactly as written, 2+ words","base":"dictionary form","ja":"Japanese meaning","n":"short Japanese note on usage"}.\n\n${L.pages[pg].map(i=>L.S[i].e).join(" ")}`);
    const ph={};(Array.isArray(r)?r:[]).map(cleanPh).filter(Boolean).forEach(p=>{ph[phKey(p.t)]=p});patch("x-"+L.id,{ph,pd:{["p"+pg]:1}});const n=Object.keys(ph).length;toast(n?`熟語を${n}個見つけました。点線の部分です。`:"このページに目立つ熟語はありませんでした。");if(C&&C.L===L)renderPage()}
  catch(e){toast(aiErr(e))}
  b.disabled=false;b.textContent="熟語を探す"};
const explain=async()=>{const{L,sel}=C,t=term(),s=L.S[L.T[sel.a].k],me=sel;C.more="考えています…";renderPanel();
  try{await sample(`日本人の${LN[L.lang]}学習者に、次の文での "${t}" の使い方を説明してください。
文: ${s.e}
1) ニュアンスと使う場面を2文で。2) 会話でそのまま使える${LN[L.lang]}の例文を2つ、和訳付きで。3) 似た表現との違いを1文で。見出しや記号の装飾（*や#）は使わず、平文で。`,{onText:({text})=>{if(C&&C.sel===me){C.more=text;const m=$("more");if(m)m.textContent=text}}})}
  catch(e){if(C&&C.sel===me){C.more=e.text||aiErr(e);renderPanel()}}};
const LV=["","初めて","見覚え","だいたい","もう少し"];
const lvRow=(st,pre)=>`<div class="lv" role="group" aria-label="覚え具合">${[1,2,3,4].map(n=>`<button type="button" class="a${n}" data-${pre}="${n}" aria-pressed="${st===n}"><b>${n}</b>${LV[n]}</button>`).join("")}<button type="button" class="half" data-${pre}="5" aria-pressed="${st===5}">知っている</button><button type="button" class="half" data-${pre}="6" aria-pressed="${st===6}">無視する</button></div>`;
const renderPanel=()=>{const p=$("pnl"),on=!!(C&&C.sel);p.hidden=!on;$("rb").classList.toggle("op",on);if(!on){p.innerHTML="";return}
  if(p.contains(document.activeElement)&&document.activeElement.tagName==="INPUT")return;
  const{L,sel}=C,t=term(),l=L.lang,st=stat(t,l,L.names),g=gloss(L,t),b=busy.get(l+t),s=L.S[L.T[sel.a].k],w=W[l].get(t),single=sel.a===sel.b,r=single?rank(t,l):0,j=jaOf(L,s);
  const shown=L.T.slice(sel.a,sel.b+1),disp=s.e.slice(shown[0].p,shown[shown.length-1].p+shown[shown.length-1].w.length);
  const pb=g&&g.ph&&single?phs(L).find(x=>x.t===g.ph):null,pm=single?C.m.get(sel.a):null,pp=pm||(pb?(()=>{const k=pb.t.split(" ");for(let a=Math.max(s.a,sel.a-k.length+1);a<=sel.a;a++)if(k.every((x,i)=>L.T[a+i]&&L.T[a+i].t===x))return{a,b:a+k.length-1,t:pb.t};return null})():null);
  const dict=l==="en"?"https://eow.alc.co.jp/search?q="+encodeURIComponent((g&&g.base)||t):"https://www.dict.cc/?s="+encodeURIComponent(t),top=p.scrollTop;
  p.innerHTML=`<div class="t"><h3 lang="${l}">${esc(disp)}</h3><button type="button" class="sq" data-a="say" aria-label="発音を聞く">${IC.say}</button><button type="button" class="sq" data-a="close" aria-label="閉じる">${IC.x}</button></div>
  <p class="small">${[g&&g.base&&norm(g.base)!==t?`<span lang="${l}">${esc(g.base)}</span>`:"",g&&g.pos?esc(g.pos):"",single?(r?`よく使う順で約${fmt(r<100?r:Math.round(r/100)*100)}番目`:"よく使う約9,000語の外"):""].filter(Boolean).join("、")}</p>
  <div class="mean">${w?`<input type="text" id="p-ja" lang="ja" value="${esc(w.ja)}" maxlength="120" placeholder="意味を書く" aria-label="意味">`:g?esc(g.ja):b==="load"?'<span class="small">意味を調べています…</span>':b?`<span class="small err">${esc(b)}</span>`:'<span class="small">意味はまだありません</span>'}</div>
  ${g&&g.n?`<p class="small">${esc(g.n)}</p>`:""}
  ${pp?`<button type="button" class="phb" data-a="ph" data-x="${pp.a}" data-y="${pp.b}">熟語として見る： <b lang="${l}">${esc(pp.t)}</b></button>`:""}
  ${lvRow(st,"s")}
  <div class="ext"><button type="button" data-a="el"${sel.a<=s.a?" disabled":""}>← 前の語も含める</button><button type="button" data-a="er"${sel.b>=s.b-1?" disabled":""}>次の語も含める →</button></div>
  <div class="st"><span lang="${l}">${esc(s.e)}</span><button type="button" class="sq" data-a="ss" aria-label="この文を聞く">${IC.say}</button>${j?`<div class="j">${esc(j)}</div>`:C.tr?`<div class="j small">${esc(C.tr)}</div>`:ai()?'<button type="button" class="lnk" data-a="tr">この文の訳を見る</button>':""}</div>
  ${C.more?`<div class="more" id="more">${esc(C.more)}</div>`:""}
  <div class="ends">${ai()&&b!=="load"&&!g?'<button type="button" class="lnk" data-a="lk">意味を調べる</button>':""}${ai()&&!C.more?'<button type="button" class="lnk" data-a="ex">使い方をくわしく</button>':""}<a class="lnk" style="display:inline-flex;align-items:center" href="${esc(dict)}" target="_blank" rel="noopener">辞書で引く</a></div>`;
  p.scrollTop=C.lastT===t?top:0;C.lastT=t;
  const q=$("p-ja");if(q)q.addEventListener("change",()=>{const o=W[l].get(t);if(o){const n={...o,ja:q.value.trim()};W[l].set(t,n);put(wid(t,l),n)}})};
const mark=s=>{const{L}=C,t=term(),undo=setStat(t,L.lang,s,s<5?infoNow():null);repaint();renderPanel();
  if(s>=5){const a=C.sel;unsel();toast(s===5?`「${t}」を「知っている」にしました。`:`「${t}」を無視します。`,"元に戻す",()=>{undo();if(C){C.sel=a;repaint();renderPanel()}})}};
$("pnl").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||!C||!C.sel)return;if(b.dataset.s)return mark(+b.dataset.s);const{L,sel}=C,s=L.S[L.T[sel.a].k];
  switch(b.dataset.a){case"close":unsel();break;case"say":sayWord(term(),L.lang);break;case"ss":play([s],L.lang,L.own,cfg().rate);break;case"tr":translate();break;case"lk":lookup();break;case"ex":explain();break;
    case"ph":select(+b.dataset.x,+b.dataset.y);break;case"el":select(sel.a-1,sel.b);break;case"er":select(sel.a,sel.b+1);break}});
$("txi").addEventListener("click",e=>{const w=e.target.closest(".w");if(w&&C)return tap(+w.dataset.i);const b=e.target.closest("button");if(b&&C){const a=b.dataset.a;if(a==="allk")allKnown();else if(a==="tg")addTargets();else if(a==="next")nextPage();else if(a==="lis"){countPage();setMode("listen")}else if(b.dataset.l)listenAct(b.dataset.l);return}
  if(C&&C.sel)unsel()});

/* ---------- listening: sound first, then text, then Japanese ---------- */
const setMode=m=>{seenEnd();stopAudio();$("toast").hidden=true;C.mode=m;C.sel=null;if(m==="listen"){C.li=0;C.stage=0;C.run=C.L.S.map(s=>s.k);C.hit=new Set()}renderReader();if(m==="listen")listenPlay()};
const listenPlay=r=>{if(!C||C.mode!=="listen")return;const s=C.L.S[C.run[C.li]];if(s)play([s],C.L.lang,C.L.own,r||cfg().rate)};
const renderListen=()=>{const{L}=C,s=L.S[C.run[C.li]],T=$("txi");T.lang=L.lang;
  if(!s){const n=C.run.length,k=n-C.hit.size;T.innerHTML=`<div class="ls" lang="ja"><h2 style="font-size:30px;line-height:1.2">音だけで進めた文は <span style="white-space:nowrap">${k} / ${n}</span></h2><p>${C.hit.size?"字幕を開いた文だけ、もう一度聞けます。":"全部、音だけで聞き取れました。"}</p><div class="go">${C.hit.size?`<button type="button" class="btn main" data-l="again">字幕を開いた${C.hit.size}文をもう一度</button>`:""}<button type="button" class="btn" data-l="all">最初から</button><button type="button" class="btn" data-l="out">教材一覧へ</button></div></div>`;return}
  const bars=Array.from({length:Math.min(30,8+(s.b-s.a))},(_,i)=>`<i style="height:${18+((s.e.charCodeAt((i*5)%s.e.length)*7+i*13)%66)}px;animation-delay:${(i%7)*.09}s"></i>`).join(""),j=jaOf(L,s);
  T.innerHTML=`<div class="ls"><div class="pos" lang="ja"><span>${esc(s.sp)||"　"}</span><span>${C.li+1} / ${C.run.length}文</span></div><div class="prog"><i style="width:${(C.li+1)/C.run.length*100}%"></i></div>
  <div class="face">${C.stage===0?`<div class="wave" aria-label="字幕は隠れています">${bars}</div>`:`<div class="e">${sentHTML(L,s)}</div>`}${C.stage===2?`<div class="j" lang="ja">${esc(j||C.tr||(ai()?"":"訳はありません"))}</div>`:""}</div>
  <div class="lc" lang="ja"><button type="button" class="btn" data-l="rep">${IC.say}もう一度</button><button type="button" class="btn" data-l="slow">ゆっくり</button>
  ${C.stage===0?'<button type="button" class="btn" data-l="text">字幕を見る</button>':C.stage===1?'<button type="button" class="btn" data-l="ja">日本語を見る</button>':'<button type="button" class="btn" data-l="hide">字幕を隠す</button>'}<button type="button" class="btn main" data-l="next">${C.stage===0?"聞き取れた":"次の文"}</button>
  ${C.li?'<button type="button" class="lnk" data-l="prev">前の文に戻る</button>':""}</div></div>`;
  C.m=paint(T,L,C.sel);paintAudio()};
const listenAct=a=>{const{L}=C;
  if(a==="rep")return listenPlay();if(a==="slow")return listenPlay(.7);
  if(a==="out")return closeReader();
  if(a==="text"){C.stage=1;C.hit.add(C.run[C.li])}
  if(a==="ja"){C.stage=2;C.tr="";renderListen();if(!jaOf(L,L.S[C.run[C.li]])&&ai())translate();return}
  if(a==="hide"){C.stage=0;C.sel=null;renderPanel()}
  if(a==="next"||a==="prev"){C.li+=a==="next"?1:-1;C.stage=0;C.sel=null;stopAudio();renderPanel()}
  if(a==="again"){C.run=[...C.hit].sort((x,y)=>x-y);C.hit=new Set();C.li=0;C.stage=0}
  if(a==="all"){C.run=L.S.map(s=>s.k);C.hit=new Set();C.li=0;C.stage=0}
  renderListen();$("tx").scrollTop=0;if(["next","prev","again","all"].includes(a))listenPlay()};

/* ---------- reader controls ---------- */
$("r-back").addEventListener("click",closeReader);
$("r-mode").addEventListener("click",e=>{const b=e.target.closest("button");if(b&&C&&b.dataset.m!==C.mode)setMode(b.dataset.m)});
$("p-prev").addEventListener("click",()=>{stopAudio();goPage(-1)});
$("p-next").addEventListener("click",()=>{countPage();stopAudio();goPage(1)});
$("p-ph").addEventListener("click",()=>findPh());
$("p-rate").addEventListener("click",()=>{const o=[.8,1,1.2,1.4],r=o[(o.indexOf(cfg().rate)+1)%o.length];patch("cfg",{rate:r});$("p-rate").textContent=r.toFixed(1)+"×";try{if(A.on&&tts)tts.setRate(r)}catch(e){}});
const playPage=()=>{const{L}=C,pg=L.pages[C.pg]||[],from=C.sel?pg.indexOf(L.T[C.sel.a].k):0;play(pg.slice(Math.max(0,from)).map(i=>L.S[i]),L.lang,L.own,cfg().rate,()=>{if(C&&C.L===L&&C.mode==="read"&&C.pg<L.pages.length-1){countPage();goPage(1);playPage()}})};
$("p-play").addEventListener("click",()=>{A.on?stopAudio():playPage()});
document.addEventListener("keydown",e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.metaKey||e.ctrlKey||e.altKey)return;
  if(view==="rev"&&RV&&e.key==="Enter"&&RV.ans!=null&&e.target.tagName!=="BUTTON"){e.preventDefault();return nextCard()}
  if(!C)return;
  if(e.key==="Escape"){C.sel?unsel():closeReader();return}
  if(C.mode!=="read")return;
  if(e.key===" "&&e.target.tagName!=="BUTTON"){e.preventDefault();A.on?stopAudio():playPage()}
  if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();const pg=C.L.pages[C.pg],lo=C.L.S[pg[0]].a,hi=C.L.S[pg[pg.length-1]].b-1,d=e.key==="ArrowRight"?1:-1,i=C.sel?(d>0?C.sel.b:C.sel.a)+d:d>0?lo:hi;if(i>=lo&&i<=hi){const p=C.m.get(i);p?select(p.a,p.b):select(i,i);$("txi").querySelector(`.w[data-i="${i}"]`)?.scrollIntoView({block:"nearest"})}}
  if(C.sel&&/^[1-4]$/.test(e.key))mark(+e.key);if(C.sel&&e.key==="k")mark(5);if(C.sel&&e.key==="x")mark(6)});

/* ---------- review ---------- */
let RV=null;
const blankRe=w=>new RegExp("(?<![\\p{L}])(?:"+forms(w).sort((a,b)=>b.length-a.length).map(t=>t.split(" ").map(x=>reEsc(x).replace(/'/g,"['’]")).join("[^\\p{L}]+")).join("|")+")(?![\\p{L}])","iu");
/* a phrase comes back in a different sentence each time, from any lesson that uses it */
const ctxOf=w=>{const re=blankRe(w),o=w.cx&&re.test(w.cx)?[{e:w.cx,j:w.cj||""}]:[];if(w.t.includes(" "))for(const r of lessons(w.l)){const L=build(r);for(const s of L.S)if(o.length<12&&re.test(s.e)&&s.b-s.a>3&&!o.some(x=>x.e===s.e))o.push({e:s.e,j:jaOf(L,s)})}return o.length?o[(w.rv||0)%o.length]:null};
const pool=(l,f,not)=>{const s=new Set();W[l].forEach(w=>{const v=f(w);if(v&&v!==not)s.add(v)});return shuffle([...s])};
const makeCard=w0=>{const x=ctxOf(w0),has=!!x,w=x?{...w0,cx:x.e,cj:x.j}:w0,c={w,kind:"recall"};c.f=has?norm(w.cx.match(blankRe(w))[0]):w.t;
  if(w.s===1||(w.s<4&&!has)){let o=pool(w.l,x=>x.ja,w.ja);if(o.length<3)(window.LESSONS||[]).filter(x=>x.lang===w.l).forEach(x=>Object.values(x.g||{}).concat((x.ph||[])).forEach(g=>{const j=typeof g==="string"?g:g.ja;if(j&&j!==w.ja&&!o.includes(j)&&o.length<40)o.push(j)}));if(o.length>=3){c.kind="mean";c.o=shuffle([w.ja,...shuffle(o).slice(0,3)])}}
  else if(w.s===2){const mp=w.t.includes(" ");let o=pool(w.l,x=>x.t.includes(" ")===mp?x.t:"",w.t);(window.LESSONS||[]).filter(x=>x.lang===w.l).forEach(x=>(mp?(x.ph||[]).map(p=>norm(p.t)):Object.keys(x.g||{})).forEach(g=>{if(g!==w.t&&!o.includes(g)&&o.length<40)o.push(g)}));if(o.length>=3){c.kind="gap";c.o=shuffle([c.f,...shuffle(o).slice(0,3)])}}
  else if(w.s===3)c.kind="type";
  return c};
const startReview=ws=>{stopAudio();$("toast").hidden=true;if(C){C=null}RV={q:ws.slice(0,15).map(makeCard),i:0,ok:0,n:0,ans:null,again:new Set()};view="rev";render();autoSay()};
const autoSay=()=>{const c=RV&&RV.q[RV.i];if(c&&c.kind==="type")setTimeout(()=>play([{k:-2,e:c.w.cx,sp:""}],c.w.l,false,cfg().rate),80)};
const renderRev=()=>{const M=$("main");
  if(!RV||RV.l&&RV.l!==lang){const d=dueList(lang),all=[...W[lang].values()].filter(w=>w.s<5&&w.ja);
    M.innerHTML=`<div class="wrap rv"><h2 style="font-size:32px;line-height:1.15">${d.length?`今日の復習は ${d.length}語`:all.length?"今日の復習は終わっています":"復習する単語はまだありません"}</h2>
    <p>${all.length?"覚え具合が上がるほど、意味選び、穴埋め、聞き取り、思い出して言う、と問題が変わります。正解すると一段上がり、次に出るまでの間隔が延びます。":"教材の中の青い単語を押して、1から4の覚え具合を付けると、ここに出てきます。"}</p>
    <div class="go">${d.length?`<button type="button" class="btn main" data-r="due">${Math.min(15,d.length)}問はじめる</button>`:""}${all.length&&!d.length?'<button type="button" class="btn" data-r="early">先取りで復習する</button>':""}${all.length?"":'<button type="button" class="btn main" data-go="lib">教材を開く</button>'}</div></div>`;return}
  const c=RV.q[RV.i];
  if(!c){M.innerHTML=`<div class="wrap rv"><h2 style="font-size:32px;line-height:1.15">${RV.n}語のうち${RV.ok}語が一度で正解</h2><p>間違えた語は明日また出ます。</p><div class="go"><button type="button" class="btn main" data-r="end">終わる</button>${dueList(lang).length?`<button type="button" class="btn" data-r="due">残り${dueList(lang).length}語も続ける</button>`:""}</div></div>`;return}
  const w=c.w,a=RV.ans,done=a!=null,re=blankRe(w),m=w.cx?w.cx.match(re):null,parts=m?[w.cx.slice(0,m.index),m[0],w.cx.slice(m.index+m[0].length)]:null;
  const marked=parts?`${esc(parts[0])}<mark>${esc(parts[1])}</mark>${esc(parts[2])}`:esc(w.cx),gap=parts?`${esc(parts[0])}<span class="gap">&nbsp;</span>${esc(parts[2])}`:"";
  const Q={mean:"この文での意味は？",gap:"空いているところに入るのは？",type:"聞こえた語を入れてください",recall:"声に出して言ってみてください"}[c.kind];
  let h=`<div class="wrap rv"><div class="prog"><i style="width:${(RV.i+(done?1:0))/RV.q.length*100}%"></i></div><div class="card"><p class="small">${Q}</p>`;
  if(c.kind==="mean")h+=w.cx?`<p class="ctx" lang="${w.l}">${marked}</p>`:`<p class="ctx" lang="${w.l}"><mark>${esc(w.t)}</mark></p>`;
  else if(done)h+=`<p class="ctx" lang="${w.l}">${marked||`<mark>${esc(w.t)}</mark>`}</p>`;
  else if(c.kind==="gap")h+=`<p style="font-weight:700;font-size:18px">${esc(w.ja)}</p><p class="ctx" lang="${w.l}">${gap}</p>`;
  else if(c.kind==="type")h+=`<p class="ctx" lang="${w.l}">${gap}</p><button type="button" class="btn" data-r="hear" style="justify-self:start">${IC.say}もう一度聞く</button>`;
  else h+=`<p style="font-weight:700;font-size:24px">${esc(w.ja)}</p>${w.cj?`<p class="small">${esc(w.cj)}</p>`:""}${gap?`<p class="ctx" lang="${w.l}">${gap}</p>`:""}`;
  if(done)h+=`<div><p style="font-weight:700;font-size:20px">${esc(w.ja)}</p>${w.base&&norm(w.base)!==w.t?`<p lang="${w.l}">${esc(w.base)}</p>`:""}${w.cj?`<p class="small">${esc(w.cj)}</p>`:""}${w.n?`<p class="small">${esc(w.n)}</p>`:""}</div>`;
  h+="</div>";
  if(c.o)h+=`<div class="opts">${c.o.map((o,i)=>`<button type="button" data-o="${i}" ${c.kind==="gap"?`lang="${w.l}"`:""} ${done?"disabled":""} class="${done?o===(c.kind==="mean"?w.ja:c.f)?"yes":a===i?"no":"":""}">${esc(o)}</button>`).join("")}</div>${done?"":'<button type="button" class="lnk" data-r="dunno">わからない</button>'}`;
  else if(c.kind==="type"&&!done)h+=`<form id="f-type" class="go"><input type="text" id="r-in" lang="${w.l}" autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="聞こえた語" style="flex:1 1 200px"><button type="submit" class="btn main">答える</button></form><button type="button" class="lnk" data-r="dunno">わからない</button>`;
  else if(c.kind==="recall"&&!done)h+=RV.show?`<p class="ctx" lang="${w.l}" style="font-size:26px"><b>${esc(c.f)}</b></p><div class="go"><button type="button" class="btn main" data-r="yes">言えた</button><button type="button" class="btn" data-r="dunno">言えなかった</button></div>`:'<div class="go"><button type="button" class="btn main" data-r="show">答えを見る</button></div>';
  if(done)h+=`<p class="vd ${RV.last?"g":"b"}" role="status">${RV.last?RV.re?"正解":w.s>=4?"正解。「知っている」になりました":`正解。覚え具合 ${w.s} → ${w.s+1}`:`答えは ${esc(c.kind==="mean"?w.ja:c.f)}`}</p><button type="button" class="btn main" data-r="next" id="r-next">次へ</button>`;
  M.innerHTML=h+"</div>";
  if(c.kind==="type"&&!done){$("f-type").addEventListener("submit",e=>{e.preventDefault();const f=s=>norm(s).replace(/ß/g,"ss").replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/[^\p{L}]+/gu,"");if(!$("r-in").value.trim())return;answer(f($("r-in").value)===f(c.f),"t")})}
  if(done)$("r-next").focus({preventScroll:false})};
const answer=(ok,a)=>{const c=RV.q[RV.i],w=c.w;RV.ans=a;RV.last=ok;RV.re=RV.again.has(w.t);
  if(!RV.re){RV.n++;const t=dayNo(),cur=W[w.l].get(w.t);if(cur){const s=ok?Math.min(5,w.s+1):Math.max(1,w.s-1),n={...cur,s,due:ok?(s>=5?99999:t+[0,1,1,4,10][s]):t+1,rv:(cur.rv||0)+1};W[w.l].set(w.t,n);put(wid(w.t,w.l),n)}
    stat1("v",1);if(ok){RV.ok++;if(w.s>=4)stat1("k",1)}else{RV.again.add(w.t);RV.q.push({...c,o:c.o&&shuffle(c.o)})}}
  renderRev();badge();if(c.kind!=="type")sayWord(w.t,w.l)};
const nextCard=()=>{stopAudio();RV.i++;RV.ans=null;RV.show=false;renderRev();$("main").scrollTop=0;autoSay()};

/* ---------- vocabulary ---------- */
const V={f:"all",q:"",n:60,open:""};
const vocab=()=>{const q=V.q.trim().toLowerCase();return[...W[lang].values()].filter(w=>(V.f==="all"?w.s<5:V.f==="ph"?w.t.includes(" "):w.s===+V.f)&&(!q||w.t.includes(q)||(w.ja||"").includes(q)||(w.base||"").toLowerCase().includes(q))).sort((a,b)=>b.made-a.made||a.t.localeCompare(b.t))};
const renderVoc=()=>{const F=[["all","学習中"],["1","1"],["2","2"],["3","3"],["4","4"],["ph","熟語"],["5","覚えた"]];
  $("main").innerHTML=`<div class="wrap"><div class="tools"><input type="search" id="v-q" placeholder="単語や意味で探す" aria-label="単語を探す" value="${esc(V.q)}"><div class="chips" id="v-f">${F.map(([k,t])=>`<button type="button" data-f="${k}" aria-pressed="${V.f===k}">${t}</button>`).join("")}</div></div><div id="v-l"></div></div>`;
  $("v-q").addEventListener("input",e=>{V.q=e.target.value;V.n=60;vlist()});vlist()};
const vlist=()=>{const a=vocab();$("v-l").innerHTML=(a.length?`<div class="hd" style="margin:4px 0"><span class="small">${fmt(a.length)}件</span><button type="button" class="lnk" data-v2="copy">Anki用にコピー</button></div>`:`<p style="padding:20px 0">${V.q||V.f!=="all"?"当てはまる単語はありません。":"まだ単語がありません。教材の中の青い単語を押すと追加できます。"}</p>`)+a.slice(0,V.n).map(w=>`<div class="vr"><span class="n" style="background:${w.s<5?`var(--l${w.s})`:"none"}">${w.s<5?w.s:"✓"}</span><button type="button" data-w="${esc(w.t)}" aria-expanded="${V.open===w.t}"><b lang="${lang}">${esc(w.t)}</b><br><span class="small">${esc(w.ja||"意味なし")}</span></button><button type="button" class="sq" data-say="${esc(w.t)}" aria-label="発音を聞く">${IC.say}</button>
  ${V.open===w.t?`<div class="ved"><label>意味<input type="text" id="v-ja" value="${esc(w.ja)}" maxlength="120"></label>${w.cx?`<p lang="${lang}">${esc(w.cx)}</p>`:""}${w.cj?`<p class="small">${esc(w.cj)}</p>`:""}${w.n?`<p class="small">${esc(w.n)}</p>`:""}<p class="small">${esc(w.src?`「${w.src}」から。`:"")}${w.s<5?w.due<=dayNo()?"今日が復習日です。":`次の復習は${w.due-dayNo()}日後です。`:""}</p>${lvRow(w.s,"vs")}</div>`:""}</div>`).join("")+(a.length>V.n?'<div class="go" style="margin-top:14px"><button type="button" class="btn" data-v2="more">もっと見る</button></div>':"");
  const j=$("v-ja");if(j)j.addEventListener("change",()=>{const w=W[lang].get(V.open);if(w){const n={...w,ja:j.value.trim()};W[lang].set(w.t,n);put(wid(w.t,lang),n)}})};

/* ---------- backup: move the record between this app's copies ---------- */
const dump=()=>JSON.stringify({app:"highlight-reader",v:1,at:new Date().toISOString(),docs:D});
const num=(v,d=0)=>Number.isFinite(+v)?+v:d;
const tidy=(id,d)=>{/* a backup is outside data: keep only known shapes */
  if(!/^(?:cfg|[kwlxps]-[\w.~:@+-]{1,190})$/.test(id)||!d||typeof d!=="object"||Array.isArray(d))return null;const k=id[0];
  if(id==="cfg")return{lang:d.lang==="de"?"de":"en",ben:num(d.ben,3000),bde:num(d.bde,100),rate:[.8,1,1.2,1.4].includes(d.rate)?d.rate:1,eng:d.eng==="device"?"device":"claude"};
  if(k==="k"){const w={};for(const t in d.w||{})if([0,1,2].includes(d.w[t]))w[t.slice(0,80)]=d.w[t];return/^k-(en|de)$/.test(id)?{w}:null}
  if(k==="w"){if(!W[d.l]||typeof d.t!=="string"||id!==wid(d.t,d.l))return null;const o={t:d.t,l:d.l,s:Math.min(5,Math.max(1,Math.round(num(d.s,1)))),due:num(d.due),made:num(d.made),rv:num(d.rv)};for(const f of["ja","pos","n","base","cx","cj","src"])o[f]=str(d[f],1200);if(Array.isArray(d.v))o.v=d.v.filter(x=>typeof x==="string").slice(0,6);return o}
  if(k==="s"){const o={};for(const x in d)if(/^d\d+$/.test(x)&&d[x]){o[x]={};for(const f of["r","k","m","v","l"])if(d[x][f])o[x][f]=num(d[x][f])}return/^s-(en|de)$/.test(id)?o:null}
  if(k==="p")return{pg:Math.max(0,Math.round(num(d.pg))),at:num(d.at),done:d.done?1:0};
  if(k==="l"){const lines=(Array.isArray(d.lines)?d.lines:[]).map(x=>({s:str(x&&x.s,40),t:(Array.isArray(x&&x.t)?x.t:[]).map(y=>({e:str(y&&y.e,4000),j:str(y&&y.j,4000)})).filter(y=>y.e)})).filter(x=>x.t.length);if(!lines.length||!W[d.lang]||id!=="l-"+d.id)return null;
    return{id:d.id,lang:d.lang,kind:d.kind==="gen"?"gen":"imp",title:str(d.title,140),ja:str(d.ja,80),aim:str(d.aim,40),lvl:str(d.lvl,10),src:/^https:\/\//.test(d.src||"")?str(d.src,500):"",made:num(d.made),lines,ph:(Array.isArray(d.ph)?d.ph:[]).map(cleanPh).filter(Boolean)}}
  const o={j:{},g:{},ph:{},pd:{}};for(const x in d.j||{})o.j[x]=str(d.j[x],4000);for(const x in d.g||{}){const g=d.g[x]||{};o.g[x]={ja:str(g.ja,120),pos:str(g.pos,30),n:str(g.n,300),base:str(g.base,80),...(g.ph?{ph:str(g.ph,80)}:{})}}for(const x in d.ph||{}){const p=cleanPh(d.ph[x]);if(p)o.ph[x]=p}for(const x in d.pd||{})o.pd[x]=1;return o};
const restore=text=>{let j;try{j=JSON.parse(text)}catch(e){}if(!j||j.app!=="highlight-reader"||!j.docs){toast("このアプリの記録ではないようです。");return false}
  let n=0;for(const id in j.docs){const d=tidy(id,j.docs[id]);if(!d)continue;n++;put(id,D[id]&&/^[ksx]-/.test(id)?merge(D[id],d):d)}for(const k in built)delete built[k];index();lang=cfg().lang;render();toast(`${fmt(n)}件の記録を読み込みました。`);return true};

/* ---------- record and settings ---------- */
const renderRec=()=>{const S=D["s-"+lang]||{},t=dayNo(),ds=Array.from({length:14},(_,i)=>t-13+i),g=(d,k)=>((S["d"+d]||{})[k])||0,max=Math.max(1,...ds.map(d=>g(d,"r"))),all=Object.keys(S),sum=k=>all.reduce((n,d)=>n+(S[d][k]||0),0);let ln=0,ph=0;W[lang].forEach(w=>{if(w.s<5){ln++;if(w.t.includes(" "))ph++}});
  const c=cfg(),B=[[0,"なし"],[100,"100語"],[500,"500語"],[1000,"1,000語"],[2000,"2,000語"],[3000,"3,000語"],[5000,"5,000語"],[8000,"8,000語"]],dt=d=>{const x=new Date(d*864e5);return x.getUTCDate()};
  $("main").innerHTML=`<div class="wrap"><div class="big3"><div><b>${fmt(knownCount(lang))}</b><span class="small">知っていると付けた語</span></div><div><b>${fmt(ln)}</b><span class="small">学習中（うち熟語${ph}）</span></div><div><b>${fmt(all.length)}</b><span class="small">学習した日</span></div></div>
  <div class="hd"><h2>読んだ語数、この2週間</h2><span class="small">これまでに${fmt(sum("r"))}語を読み、${fmt(Math.round(sum("l")/60))}分聞きました</span></div>
  <div class="days">${ds.map(d=>`<div><span>${g(d,"r")&&g(d,"r")===max?fmt(max):""}</span><i class="${g(d,"r")?"":"z"}" style="height:${g(d,"r")/max*76}%" title="${g(d,"r")}語"></i><span class="d">${dt(d)}</span></div>`).join("")}</div>
  <div class="hd"><h2>設定</h2></div><div class="form">
  <label for="c-base">${LN[lang]}の基本語を最初から「知っている」とみなす<select id="c-base">${B.map(([n,x])=>`<option value="${n}"${c["b"+lang]===n?" selected":""}>${n?"よく使う順に上位":""}${x}</option>`).join("")}</select></label><p class="small">青い単語が多すぎるときは増やし、少なすぎるときは減らしてください。個別に付けた印はそのまま残ります。</p>
  <label for="c-eng">読み上げの声<select id="c-eng">${ALONE?"":`<option value="claude"${c.eng==="claude"?" selected":""}>Claudeの声</option>`}<option value="device"${c.eng==="device"?" selected":""}>端末の声</option></select></label>
  ${ALONE?`<div class="lab"><label for="c-key">ClaudeのAPIキー（任意）<input type="password" id="c-key" autocomplete="off" spellcheck="false" placeholder="${getKey()?"設定済み。変えるときだけ入力":"sk-ant-"}"></label><label class="chk" for="c-keep"><input type="checkbox" id="c-keep">この端末に覚えておく（外すと、タブを閉じるまで）</label><div class="go"><button type="button" class="btn" id="c-kset">保存</button>${getKey()?'<button type="button" class="lnk" id="c-kdel">キーを消す</button>':""}</div></div><p class="small">意味調べ、訳、教材づくりに使います。利用料はAPIの従量課金で、Claudeの月額プランとは別です。キーはこのブラウザからAnthropicにだけ送られ、記録の書き出しには含まれません。</p>`:""}
  <div class="lab">記録の引っ越しと控え<div class="go">${ALONE?'<button type="button" class="btn" id="b-file">ファイルに保存</button>':""}<button type="button" class="btn" id="b-copy">記録をコピー</button></div></div>
  <label for="b-in">記録を読み込む（コピーした内容を貼り付け）<textarea id="b-in" rows="2" spellcheck="false"></textarea></label><div class="go"><button type="button" class="btn" id="b-load">読み込む</button><label for="b-pick" style="font-weight:400">またはファイル<input type="file" id="b-pick" accept=".json,application/json"></label></div>
  <p class="small">${Store.mode==="db"?"記録はあなた専用の領域に保存され、どの端末で開いても同じ続きから使えます。":"この画面では、記録はこのブラウザにだけ保存されます。"} 単語の頻度は wordfreq（Robyn Speer、CC BY-SA 4.0）のデータです。</p></div></div>`;
  $("c-base").addEventListener("change",e=>{patch("cfg",{["b"+lang]:+e.target.value});toast("基本語の範囲を変えました。")});
  $("c-eng").addEventListener("change",e=>patch("cfg",{eng:e.target.value}));
  if(ALONE){$("c-kset").addEventListener("click",()=>{const k=$("c-key").value.trim();if(!k){$("c-key").focus();return}setKey(k,$("c-keep").checked);renderRec();toast("APIキーを設定しました。")});
    if($("c-kdel"))$("c-kdel").addEventListener("click",()=>{setKey("");renderRec();toast("APIキーを消しました。")});
    $("b-file").addEventListener("click",()=>{const a=document.createElement("a"),u=URL.createObjectURL(new Blob([dump()],{type:"application/json"})),n=new Date();a.href=u;a.download=`highlight-reader-${n.getFullYear()}${String(n.getMonth()+1).padStart(2,"0")}${String(n.getDate()).padStart(2,"0")}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000)})}
  $("b-copy").addEventListener("click",()=>navigator.clipboard.writeText(dump()).then(()=>toast("記録をコピーしました。もう一方のアプリの「記録を読み込む」に貼り付けてください。"),()=>toast("コピーできませんでした。")));
  $("b-load").addEventListener("click",()=>{const t=$("b-in").value.trim();if(t)restore(t);else $("b-in").focus()});
  $("b-pick").addEventListener("change",async e=>{const f=e.target.files[0];if(f&&f.size<3e7)restore(await f.text())})};

/* ---------- shell ---------- */
const badge=()=>{const n=dueList(lang).length,b=$("due");b.hidden=!n;b.textContent=n>99?"99+":n};
const render=()=>{if(!ready)return;const rd=view==="read";$("rd").hidden=!rd;$("main").hidden=rd;$("top").hidden=rd;$("tabs").hidden=rd;
  document.querySelectorAll("#langs button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lang===lang));
  const tb=view==="imp"||view==="gen"?"lib":view;document.querySelectorAll("#tabs button").forEach(b=>b.dataset.v===tb?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
  badge();({lib:renderLib,imp:renderImp,gen:renderGen,rev:renderRev,voc:renderVoc,rec:renderRec,read:renderReader})[view]()};
const go=v=>{stopAudio();$("toast").hidden=true;view=v;if(v!=="rev"&&RV&&!RV.q[RV.i])RV=null;render();$("main").scrollTop=0};
$("tabs").addEventListener("click",e=>{const b=e.target.closest("button");if(b&&ready)go(b.dataset.v)});
$("langs").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||!ready||b.dataset.lang===lang)return;lang=b.dataset.lang;RV=null;V.open="";V.q="";patch("cfg",{lang});go(view==="imp"||view==="gen"?"lib":view)});
$("main").addEventListener("click",e=>{const b=e.target.closest("button,.w");if(!b||!ready)return;const d=b.dataset;
  if(b.classList.contains("w")){const o=document.querySelector(".now [data-open]");if(o){openLesson(o.dataset.open);select(+d.i,+d.i)}return}
  if(d.cat){cat=d.cat;const y=$("main").scrollTop;renderLib();$("main").scrollTop=y;return}
  if(d.go)return go(d.go);if(d.open)return openLesson(d.open);if(d.listen)return openLesson(d.listen,"listen");if(d.del)return delLesson(d.del);
  if(d.o!=null&&RV){const c=RV.q[RV.i];return answer(c.o[+d.o]===(c.kind==="mean"?c.w.ja:c.f),+d.o)}
  if(d.r){if(d.r==="due")return startReview(dueList(lang));if(d.r==="early")return startReview(shuffle([...W[lang].values()].filter(w=>w.s<5&&w.ja)).sort((a,b)=>a.due-b.due));
    if(d.r==="end"){RV=null;return render()}if(d.r==="hear")return autoSay();if(d.r==="show"){RV.show=true;return renderRev()}if(d.r==="yes")return answer(true,"y");if(d.r==="dunno")return answer(false,-1);if(d.r==="next")return nextCard()}
  if(d.f){V.f=d.f;V.n=60;V.open="";return renderVoc()}
  if(d.w!=null){V.open=V.open===d.w?"":d.w;return vlist()}
  if(d.say)return sayWord(d.say,lang);
  if(d.vs){const t=V.open,u=setStat(t,lang,+d.vs,null);if(+d.vs===6)V.open="";vlist();badge();if(+d.vs>=5)toast(+d.vs===5?`「${t}」を「知っている」にしました。`:`「${t}」を無視します。`,"元に戻す",()=>{u();render()});return}
  if(d.v2==="more"){V.n+=100;return vlist()}
  if(d.v2==="copy"){const tsv=vocab().map(w=>[w.t,w.ja,w.cx,w.cj,w.n].map(x=>String(x||"").replace(/[\t\n]+/g," ")).join("\t")).join("\n");navigator.clipboard.writeText(tsv).then(()=>toast("タブ区切りでコピーしました。Ankiの「読み込み」に使えます。"),()=>toast("コピーできませんでした。"))}});

/* ---------- start ---------- */
const start=()=>{ready=true;index();lang=cfg().lang==="de"?"de":"en";render()};
const local=()=>{Store.mode="local";D={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("hr.")&&k!=="hr.draft")try{D[k.slice(3)]=JSON.parse(localStorage.getItem(k))}catch(e){}}}catch(e){}start()};
(async()=>{
  if(ALONE||!claude.use){if(getKey())sample=apiSample;local();return}
  claude.use("sample").then(s=>{sample=s;if(ready&&C)renderReader()}).catch(()=>{});
  claude.use("tts").then(t=>{tts=t;if(!t)return;t.onLine(({id})=>{if(A.on&&id!=null){A.k=+id;paintAudio()}});t.onState(({state,reason})=>{if(state==="idle")stopped=reason||""})}).catch(()=>{});
  let db=null,uid=null;try{db=await claude.use("db");const u=await claude.use("user");uid=u?await u.id():null}catch(e){}
  if(!db||!uid){local();return}
  Store.mode="db";Store.col=db.collection("data/users/"+uid);
  let cached=null;const timer=setTimeout(()=>{if(!ready&&cached){D=cached;start();toast("保存領域につながらないため、前回の記録で始めます。")}else if(!ready)$("boot").textContent="保存領域にまだつながりません。通信状態を確認してください。つながると自動で始まります。"},8000);
  Store.col.onSnapshot(snap=>{const nw={};snap.docs.forEach(d=>{nw[d.id]=d.data()});
    if(snap.metadata.fromCache&&!ready){cached=nw;Store.have=new Set(Object.keys(nw));return}
    if(snap.metadata.fromCache)return;clearTimeout(timer);
    Store.have=new Set(Object.keys(nw));
    const keep=new Set([...Store.pend.keys(),...Store.busy]);keep.forEach(id=>{if(D[id])nw[id]=D[id];else delete nw[id]});
    if(!ready){D=nw;start();return}
    const diff=snap.docChanges().some(c=>!keep.has(c.doc.id)&&JSON.stringify(nw[c.doc.id])!==JSON.stringify(D[c.doc.id]));D=nw;index();
    if(!diff||snap.metadata.hasPendingWrites)return;
    const ae=document.activeElement;if(ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName))return;
    if(C){repaint();renderPanel()}else if(["lib","voc","rec"].includes(view))render();else badge();
  },e=>{clearTimeout(timer);if(!ready)local();else toast("保存領域との接続が切れました。ページを開き直してください。")});
})();
}
