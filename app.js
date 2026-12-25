const SPK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
const INT=[0,1,2,4,8,16];            // days until next review for boxes 1-5
const MASTER_GAP=90;                 // box 6 (mastered) comes back after 90 days
const LEVELS=['A1','A2','B1'];
const POS={n:['nom','اسم'],v:['verbe','فعل'],adj:['adjectif','صفت'],adv:['adverbe','قید'],exp:['expression','عبارت'],num:['nombre','عدد'],prep:['préposition','حرف اضافه'],interj:['interjection','حرف ندا']};
const GEN={m:['masc.','مذکر','m'],f:['fém.','مؤنث','f'],pm:['masc. pl.','مذکر جمع','m'],pf:['fém. pl.','مؤنث جمع','f'],e:['m. / f.','مذکر / مؤنث','e']};
// Words that start with an "h aspiré": le/la, never l'
const H_ASP=new Set(['hache','haie','haine','hall','halte','hamac','hamburger','hameau','hamster','hanche','hand','handball','handicap','hangar','hareng','haricot','harpe','hasard','hâte','haut','haute','hauteur','havre','hérisson','héros','hibou','hiérarchie','hip-hop','hlm','hobby','hockey','homard','honte','hors','hotte','hublot','huit','hurlement']);

let TWINS=new Set(); // spellings used by more than one card: the front also shows noun, verb…
let DATA=[]; // [w, ipa, pos, fa, exFr, exFa, level, unit, gender, emoji]
const S={p:{}, s:{levels:['A1'],goal:60,newPerDay:20,newDay:0,newCount:0,speakOnFlip:true,t:0}};
let view='home', tab='study', session=null, ready=false, editingName=false;
function salut(){const h=new Date().getHours();
  return h>=5&&h<12?['Bonjour','Good morning']:h<18&&h>=12?['Bon après-midi','Good afternoon']:h>=18&&h<22?['Bonsoir','Good evening']:['Bonne nuit','Good night']}
function updateGreet(){const el=$('#greet');if(!el)return;const n=S.s.name;const [fr,en]=salut();
  if(!n){el.textContent='Édito Leitner';return}
  el.innerHTML=`<span title="${en}">${fr},</span> <span class="who">${esc(n)}</span>`}
// The app can stay open overnight: draw the home screen again when the day changes
let shownDay=null;
function checkDay(){updateGreet();if(ready&&!session&&!editingName&&view==='home'&&shownDay!==null&&shownDay!==today()&&!$('#nm')&&tab==='study')render()}
setInterval(checkDay,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDay()});
window.addEventListener('pageshow',checkDay);
function settle(){if(!ready){ready=true;render()}}

const today=()=>{const d=new Date();return Math.floor((d.getTime()-d.getTimezoneOffset()*60000)/864e5)};
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- local copy ---------- */
// Progress is saved by card number, so anything else is a damaged entry and is dropped
const isCard=k=>/^\d+$/.test(k);
function dropBad(o){for(const k in o)if(!isCard(k))delete o[k];return o}
const LKEY='edito-leitner-v1';
function loadLocal(){try{const j=JSON.parse(localStorage.getItem(LKEY)||'null');if(j){Object.assign(S.p,j.p||{});Object.assign(S.s,j.s||{});}}catch(e){}
  dropBad(S.p);if(!(S.s.goal>=20))S.s.goal=60}
function saveLocal(){try{localStorage.setItem(LKEY,JSON.stringify(S))}catch(e){}}

let syncState=['','Loading…'];
function setSync(cls,txt){syncState=[cls,txt];const el=$('#sync');if(!el)return;el.className='sync '+cls;el.querySelector('span').textContent=txt}
function persist(cardLevel,id){saveLocal();
  if(id!=null)syMark([id]);else if(!cardLevel)syMarkSettings()}

/* ---------- sync with a code (phone + computer, optional) ---------- */
// Set in sync-config.js (Project URL + publishable key). Empty = the sync section stays hidden.
const SUPA_URL=((window.SYNC_CFG||{}).url||'').trim(), SUPA_KEY=((window.SYNC_CFG||{}).key||'').trim();
const SYKEY='edito-sync-v1', SYF=['name','levels','goal','newPerDay','extraDay','extra'];
const SY0=()=>({code:'',rev:-1,d:{},s:false,tomb:{},at:0});
const SY=(()=>{try{const j=Object.assign(SY0(),JSON.parse(localStorage.getItem(SYKEY)||'{}'));dropBad(j.d);dropBad(j.tomb);return j}catch(e){return SY0()}})();
function sySave(){try{localStorage.setItem(SYKEY,JSON.stringify(SY))}catch(e){}}
const syOn=()=>!!(SUPA_URL&&SUPA_KEY);
let syTimer=null,syBusy=false,syAgain=false;
function sySoon(){if(!SY.code)return;clearTimeout(syTimer);syTimer=setTimeout(()=>syPush(),2500)}
function syMark(ids){if(!SY.code)return;ids.forEach(k=>SY.d[k]=1);sySave();sySoon()}
function syMarkSettings(){if(!SY.code)return;SY.s=true;sySave();sySoon()}
function syForget(ids,ts){if(!SY.code)return;ids.forEach(k=>{SY.tomb[k]=ts;SY.d[k]=1});SY.s=true;sySave();sySoon()}
function syRpc(fn,args,keep){const h={'Content-Type':'application/json',apikey:SUPA_KEY};
  if(SUPA_KEY.startsWith('eyJ'))h.Authorization='Bearer '+SUPA_KEY;
  return fetch(SUPA_URL.replace(/\/$/,'')+'/rest/v1/rpc/'+fn,{method:'POST',headers:h,body:JSON.stringify(args),keepalive:!!keep})
    .then(r=>{if(!r.ok)throw new Error('http '+r.status);return r.json()})}
function syIdle(){setSync('warn',navigator.onLine?'Sync waiting':'Offline · saved')}
// a deleted card travels as [0,0,0,0,time]
function syPayload(){const c={};for(const k in SY.d){const p=S.p[k];if(p)c[k]=p;else if(SY.tomb[k])c[k]=[0,0,0,0,SY.tomb[k]]}
  const st={t:S.s.t||0};SYF.forEach(f=>{if(S.s[f]!==undefined)st[f]=S.s[f]});return {c,st}}
async function syPush(hidden){if(!SY.code||!syOn())return false;
  if(syBusy){syAgain=true;return false}
  const keys=Object.keys(SY.d);if(!keys.length&&!SY.s)return true;
  syBusy=true;clearTimeout(syTimer);const {c,st}=syPayload(),sentS=SY.s;
  keys.forEach(k=>delete SY.d[k]);SY.s=false;sySave();
  const args={p_code:SY.code,p_cards:c,p_settings:sentS?st:null,p_create:true};
  let ok=false,needPull=false;
  try{if(!hidden)setSync('','Syncing…');
    const r=await syRpc('edito_push',args,hidden&&JSON.stringify(args).length<60000);
    if(!r||!r.ok)throw 0;
    needPull=r.prev!==SY.rev;   // another device wrote in between
    SY.rev=needPull?-1:r.rev;SY.at=Date.now();sySave();ok=true;if(!needPull)setSync('on','Synced')}
  catch(e){keys.forEach(k=>SY.d[k]=1);if(sentS)SY.s=true;sySave();syIdle()}
  finally{syBusy=false}
  if(needPull&&!hidden)await syPull();
  if(syAgain){syAgain=false;sySoon()}
  return ok}
async function syPull(){if(!SY.code||!syOn())return false;
  try{setSync('','Syncing…');const r=await syRpc('edito_pull',{p_code:SY.code,p_rev:SY.rev});
    if(!r||!r.ok){if(r&&r.error==='not_found'){setSync('warn','Code not found');return 'nf'}throw 0}
    if(!r.same){syMerge(r.cards||{},r.settings||{});SY.rev=r.rev}
    SY.at=Date.now();sySave();
    if(Object.keys(SY.d).length||SY.s)sySoon();else setSync('on','Synced');
    return true}
  catch(e){syIdle();return false}}
// newest answer wins, card by card
function syMerge(rc,rs){let changed=false;const seen=new Set();
  for(const k in rc){const r=rc[k],l=S.p[k],tomb=SY.tomb[k]||0;seen.add(k);
    if(!isCard(k)||!Array.isArray(r)||r.length<5)continue;
    if(r[0]===0){if(l&&r[4]>l[4]){delete S.p[k];changed=true}
      if(r[4]>tomb)SY.tomb[k]=r[4];
      if(l&&l[4]>r[4])SY.d[k]=1;continue}
    if(r[4]<=tomb){SY.d[k]=1;continue}
    if(!l||r[4]>l[4]){S.p[k]=r;changed=true}
    else if(l[4]>r[4])SY.d[k]=1}
  for(const k in S.p)if(!seen.has(k))SY.d[k]=1;
  for(const k in SY.tomb)if(!seen.has(k))SY.d[k]=1;
  const rt=(rs&&rs.t)||0;
  if(rt>(S.s.t||0)){SYF.forEach(f=>{if(rs[f]!==undefined)S.s[f]=rs[f]});S.s.t=rt;changed=true}
  else if((S.s.t||0)>rt)SY.s=true;
  sySave();
  if(changed){saveLocal();if(!session&&!editingName&&view!=='settings')render();else updateGreet()}}
function syStart(){settle();
  if(!SY.code||!syOn()){setSync('on',navigator.onLine?'Saved on phone':'Offline · saved');return}
  syPull().then(r=>{if(r===true)syPush()})}
function syNewCode(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',b=new Uint8Array(12);crypto.getRandomValues(b);
  let c='';b.forEach((x,i)=>{c+=A[x%32];if(i===3||i===7)c+='-'});return c}
async function syCreate(){if(!navigator.onLine){toast('Connect to the internet first','bad');render();return}
  Object.assign(SY,SY0(),{code:syNewCode(),rev:0,s:true});Object.keys(S.p).forEach(k=>SY.d[k]=1);sySave();
  const ok=await syPush();
  if(!ok){Object.assign(SY,SY0());sySave();setSync('on','Saved on phone');toast('Could not turn on sync. Try again.','bad')}
  else toast('Sync is on ✓','ok');
  if(!session)render()}
async function syJoin(raw){const code=String(raw).toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^(.{4})(.{4})(.{4})$/,'$1-$2-$3');
  if(!/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)){toast('A code looks like ABCD-EFGH-JKLM','bad');return}
  if(!navigator.onLine){toast('Connect to the internet first','bad');return}
  Object.assign(SY,SY0(),{code});sySave();
  const r=await syPull();
  if(r!==true){Object.assign(SY,SY0());sySave();setSync('on','Saved on phone');toast(r==='nf'?'Code not found. Check it and try again.':'Could not connect. Try again.','bad');return}
  await syPush();toast('Connected ✓ Progress merged','ok');if(!session)render()}
function syOff(){clearTimeout(syTimer);Object.assign(SY,SY0());sySave();setSync('on','Saved on phone')}
function syncPanel(){if(!syOn())return '';
  if(SY.code)return `<section class="panel"><div class="label">Sync · همگام‌سازی</div>
    <p class="muted" style="margin:0;font-size:13px">Sync is on. To use the same progress on another phone or computer, enter this code there once.<br><span class="fa">همگام‌سازی روشن است. این کد را یک بار در دستگاه دیگر وارد کن.</span></p>
    <div class="code">${esc(SY.code)}</div>
    <div class="sgrid"><button class="sbtn" id="sycopy">📋 Copy code</button><button class="sbtn" id="synow">🔄 Sync now</button></div>
    <p class="muted" style="margin:0;font-size:12px">💡 Save this code in Notes. · Last sync: ${SY.at?new Date(SY.at).toLocaleString([], {dateStyle:'short',timeStyle:'short'}):'—'}</p>
    <button class="reveal" id="syoff" style="font-size:14px;padding:11px">Turn off sync on this device</button></section>`;
  return `<section class="panel"><div class="label">Sync · همگام‌سازی</div>
    <p class="muted" style="margin:0;font-size:13px">Use the same progress on your phone and computer. No email or password — just a code.<br><span class="fa">پیشرفتت را روی گوشی و کامپیوتر یکی کن. بدون ایمیل و رمز؛ فقط یک کد.</span></p>
    <div class="sgrid"><button class="sbtn" id="syon">🔄 Turn on sync</button><button class="sbtn" id="syhave">🔑 I have a code</button></div>
    <div class="namerow" id="syjoin" style="display:none"><input class="search" id="syin" maxlength="16" placeholder="ABCD-EFGH-JKLM" autocapitalize="characters" autocomplete="off" spellcheck="false"><button class="chip" id="sygo">Connect</button></div></section>`}
function bindSyncPanel(){const g=id=>document.getElementById(id);
  if(g('syon'))g('syon').onclick=e=>{e.currentTarget.disabled=true;e.currentTarget.textContent='Turning on…';syCreate()};
  if(g('syhave'))g('syhave').onclick=()=>{g('syjoin').style.display='flex';g('syin').focus()};
  if(g('sygo')){const go=async()=>{g('sygo').disabled=true;await syJoin(g('syin').value);if(g('sygo'))g('sygo').disabled=false};
    g('sygo').onclick=go;g('syin').onkeydown=e=>{if(e.key==='Enter')go()}}
  if(g('sycopy'))g('sycopy').onclick=()=>{(navigator.clipboard?navigator.clipboard.writeText(SY.code):Promise.reject()).then(()=>toast('Code copied','ok'),()=>toast('Select the code to copy it'))};
  if(g('synow'))g('synow').onclick=async()=>{const r=await syPull();if(r===true)await syPush();if(view==='settings'&&!session)render()};
  if(g('syoff')){const b=g('syoff');b.onclick=()=>{if(b.dataset.armed){syOff();render();toast('Sync off here · progress kept')}
    else{b.dataset.armed=1;b.textContent='Tap again to turn off';setTimeout(()=>{if(b.isConnected){delete b.dataset.armed;b.textContent='Turn off sync on this device'}},4000)}}}}
document.addEventListener('visibilitychange',()=>{if(!SY.code||!syOn())return;if(document.hidden)syPush(true);else syPull().then(r=>{if(r===true)syPush()})});

/* ---------- speech ---------- */
let voice=null;
const VF=/Amélie|Amelie|Audrey|Aurélie|Aurelie|Marie|Chantal|Julie|Hortense|Denise|Céline|Celine|Léa|Lea|Virginie|Sylvie|Brigitte|Eloise|Vivienne|Ariane|Josephine|Coralie|Yvette|Charline|Google français|female|femme/i;
const VM=/Thomas|Daniel|Jacques|Nicolas|Paul|Henri|Claude|Mathieu|R[ée]mi|Antoine|Gérard|Gerard|Alain|Fabrice|Guillaume|J[ée]r[ôo]me|Maurice|Yves|F[ée]lix|Sylvain|Jean|\bmale\b|homme/i;
let voiceMissing=false;
function pickVoice(){if(!('speechSynthesis' in window))return;const fr=speechSynthesis.getVoices().filter(v=>/^fr/i.test(v.lang));
  const g=S.s.voiceGender==='m'?VM:VF, other=S.s.voiceGender==='m'?VF:VM;
  const pref=v=>(/^fr[-_]FR/i.test(v.lang)?0:1);
  const match=fr.filter(v=>g.test(v.name)&&!(S.s.voiceGender==='m'&&VF.test(v.name))).sort((a,b)=>pref(a)-pref(b));
  voiceMissing=fr.length>0&&!match.length;
  voice=match[0]||fr.filter(v=>!other.test(v.name)).sort((a,b)=>pref(a)-pref(b))[0]||fr.sort((a,b)=>pref(a)-pref(b))[0]||null}
function voiceInfo(){pickVoice();return {name:voice?voice.name:'',missing:voiceMissing}}
function applyPrefs(){pickVoice();const t=S.s.theme;if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme}
if('speechSynthesis' in window){pickVoice();speechSynthesis.onvoiceschanged=pickVoice}
function say(text,rate){if(!('speechSynthesis' in window)||!text)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='fr-FR';if(voice)u.voice=voice;u.rate=(rate||0.9)*(S.s.slow?0.75:1);speechSynthesis.speak(u)}catch(e){}}

/* ---------- word helpers ---------- */
function article(w,g){if(!g)return '';const lw=w.toLowerCase();
  if(g==='pm'||g==='pf')return 'les ';
  const plain=lw.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const vowel=/^[aeiouœæ]/.test(plain)||/^y[^aeiou]/.test(plain)||(plain[0]==='h'&&!H_ASP.has(lw)&&!H_ASP.has(lw.split(/[\s-]/)[0]));
  if(vowel)return "l'";
  return g==='m'?'le ':g==='f'?'la ':'le / la '}
function spoken(i){const r=DATA[i];return (r[2]==='n'?article(r[0],r[8]).replace(' / la',''):'')+r[0]}
function genderPair(id){const r=DATA[id],p=r[2],g=r[8],o=r[10]||'';
  if(p!=='adj'&&p!=='n')return '';
  const cell=(sex,word,cur,art)=>word?`<button class="gc ${sex}${cur?' cur':''}" data-sayt="${esc((art||'')+word)}"><span class="gl">${sex==='m'?'♂ masculin':'♀ féminin'}</span><span class="gw">${art?`<span class="art ${sex}">${esc(art)}</span>`:''}${esc(word)}</span></button>`
     :`<div class="gc ${sex} none"><span class="gl">${sex==='m'?'♂ masculin':'♀ féminin'}</span><span class="gw">${sex==='m'?'No masculine form':'No feminine form'}<br><span class="fa">${sex==='m'?'شکل مذکر ندارد':'شکل مؤنث ندارد'}</span></span></div>`;
  let m,f,am='',af='',cur,note='';
  if(p==='adj'){if(!o||o===r[0])return '';m=r[0];f=o;cur='m'}
  else if(g==='pm'||g==='pf')return '';
  else if((g==='m'||g==='f')&&!o)return '';
  else if(g==='e'){m=f=r[0];am=article(r[0],'m');af=article(r[0],'f');cur='m';note='Same word, only the article changes · فقط حرف تعریف عوض می‌شود'}
  else if(g==='m'){m=r[0];f=o;cur='m';am=article(m,'m');af=f?article(f,'f'):''}
  else if(g==='f'){f=r[0];m=o;cur='f';af=article(f,'f');am=m?article(m,'m'):''}
  else return '';
  return `<div class="gp">${cell('m',m,cur==='m',am)}${cell('f',f,cur==='f',af)}${note?`<div class="gnote">${note}</div>`:''}</div>`}
function boxOf(i){const p=S.p[i];return p?p[0]:0}

/* ---------- counts ---------- */
function inLevels(i){return !!DATA[i]&&S.s.levels.includes(DATA[i][6])}
const dayOf=ts=>{const d=new Date(ts);return Math.floor((ts-d.getTimezoneOffset()*60000)/864e5)};
const extraToday=()=>S.s.extraDay===today()?(S.s.extra||0):0;
function goalToday(){return S.s.goal+extraToday()}
// Daily goal: reviews come first, new words fill what is left (up to the new-word limit).
// "Done today" is counted from the cards themselves, so it stays right on every device.
function stats(){const t=today(),b=[0,0,0,0,0,0,0];let due=0,done=0,newDone=0,last=0;
  for(let i=0;i<DATA.length;i++){const p=S.p[i];if(p){const d=dayOf(p[4]);if(d>last)last=d}
    if(!inLevels(i))continue;if(!p){b[0]++;continue}b[p[0]]++;if(p[1]<=t)due++;
    if(dayOf(p[4])===t){done++;if(p[2]+p[3]===1)newDone++}}
  const goal=goalToday(),left=Math.max(0,goal-done),rev=Math.min(due,left);
  const newToday=Math.max(0,Math.min(b[0],S.s.newPerDay+extraToday()-newDone,left-rev));
  return {b,due,rev,later:due-rev,newToday,done,goal,left,last}}

/* ---------- views ---------- */
function render(){shownDay=today();const v=$('#view');updateGreet();$('#credit').hidden=true;
  if(session){renderStudy();return}
  if(ready&&(!S.s.name||editingName)){renderName();return}
  if(view==='settings'){renderSettings();return}
  v.innerHTML=`<div class="tabs" role="tablist">
      <button role="tab" aria-selected="${tab==='study'}" data-tab="study">Study · مرور</button>
      <button role="tab" aria-selected="${tab==='words'}" data-tab="words">Words · لغات</button></div>
    <div id="pane"></div>`;
  v.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render()});
  tab==='study'?renderHome():renderWords()}

function renderName(){const first=!S.s.name;$('#credit').hidden=false;
  $('#view').innerHTML=`<section class="panel namebox">
    <h2>${first?'Bienvenue ! What’s your name?':'Change your name'}</h2>
    <input class="search" id="nm" maxlength="30" placeholder="Your first name" value="${esc(S.s.name||'')}" autocomplete="given-name">
    <button class="big" id="saveName">${first?'Start learning':'Save'}</button>
    ${first?'':'<button class="reveal" id="cancelName">Cancel</button>'}</section>`;
  const inp=$('#nm');try{inp.focus()}catch(e){}
  const save=()=>{const v=inp.value.trim().replace(/\s+/g,' ').slice(0,30);if(!v){inp.focus();return}
    S.s.name=v;S.s.t=Date.now();editingName=false;persist();render()};
  $('#saveName').onclick=save;inp.onkeydown=e=>{if(e.key==='Enter')save()};
  if($('#cancelName'))$('#cancelName').onclick=()=>{editingName=false;render()}}
function homeNotes(st){const t=today(),out=[],nm=S.s.name?', '+esc(S.s.name):'';
  const missed=st.last?t-st.last-1:0, days=Math.max(1,Math.ceil(st.due/S.s.goal));
  if(st.done===0&&missed>=2&&st.due>0)
    out.push(`<div class="note hi">👋 <b>Welcome back${nm}!</b> You missed ${missed} days. ${st.due} reviews are waiting${days>1?` — we'll spread them over about ${days} days`:''}.${st.later>0&&st.b[0]?' New words pause until you catch up.':''}<span class="fa">خوش برگشتی! ${st.due} مرور منتظرته${days>1?`؛ در حدود ${days} روز تقسیمش می‌کنیم`:''}.</span></div>`);
  else if(st.later>0)
    out.push(`<div class="note">📥 ${st.later} more review${st.later>1?'s':''} moved to the next days, so today isn't too long.${st.b[0]?' New words pause until you catch up.':''}<span class="fa">${st.later} مرور به روزهای بعد رفت تا امروز زیاد نشود.</span></div>`);
  return out.join('')}
function renderHome(){const PL=practiceLists();$('#credit').hidden=false;const st=stats();const total=st.rev+st.newToday;const max=Math.max(1,...st.b);
  const canMore=!total&&(st.due>0||st.b[0]>0);
  const names=['New','Box 1','Box 2','Box 3','Box 4','Box 5','Learned'];
  const lvCount=lv=>{let n=0,l=0;for(let i=0;i<DATA.length;i++)if(DATA[i][6]===lv){n++;if(boxOf(i)>=4)l++}return [n,l]};
  $('#pane').innerHTML=`<div style="display:flex;flex-direction:column;gap:16px;margin-top:16px">
    <section class="panel">
      <div class="label">Levels · سطح</div>
      <div class="chips">${LEVELS.map(l=>{let n=0;for(const r of DATA)if(r[6]===l)n++;return `<button class="chip" aria-pressed="${S.s.levels.includes(l)}" data-lv="${l}">Édito ${l}<span class="c num">${n}</span></button>`}).join('')}</div>
      <div class="today">
        <div class="stat"><b class="num">${st.rev}</b><span>to review today<br><span class="fa">برای مرور</span></span></div>
        <div class="stat"><b class="num">${st.newToday}</b><span>new words today<br><span class="fa">لغت جدید</span></span></div>
      </div>
      ${homeNotes(st)}
      <div class="row"><span class="muted" style="font-size:12px">Daily goal · هدف روزانه</span><span class="num" style="font-size:12px;font-weight:700">${Math.min(st.done,st.goal)} / ${st.goal}</span></div>
      <div class="goalbar"><i style="width:${Math.min(100,st.done/st.goal*100).toFixed(1)}%"></i></div>
      <button class="big" id="start" ${total?'':'disabled'}>${total?`Start · ${total} cards`:canMore&&st.left===0?'Daily goal done ✓':'All done for today ✓'}</button>
      ${canMore?'<button class="more" id="more">+20 more today · ۲۰ کارت بیشتر</button>':''}
    </section>
    <section class="panel">
      <div class="row"><div class="label">Practice · تمرین</div><span class="muted" style="font-size:12px">Extra review · your boxes don't change</span></div>
      <div class="pgrid">${['today','wrong','right','hard','seen'].map(k=>{const n=PL[k].length;return `<button class="pbtn${k==='seen'?' wide':''}" data-pr="${k}" ${n?'':'disabled'}><b class="num">${n}</b><span>${PRACTICE[k][0]}</span><small class="fa" style="text-align:left">${PRACTICE[k][1]}</small></button>`}).join('')}</div>
    </section>
    <section class="panel">
      <div class="row"><div class="label">Leitner box · جعبه لایتنر</div><span class="muted" style="font-size:12px">Right → next box · Wrong → Box 1</span></div>
      <div class="boxes">${st.b.map((n,i)=>`<div class="bx"><div class="n num">${n}</div><div class="bar"><div class="fill" style="height:${Math.round(n/max*100)}%;${i===0?'background:var(--muted);opacity:.35':i===6?'background:var(--gold)':`opacity:${.35+i*.13}`}"></div></div><div class="t">${names[i]}${i>=1&&i<=5?`<br>${INT[i]}d`:''}</div></div>`).join('')}</div>
      <div class="levels">${LEVELS.map(lv=>{const [n,l]=lvCount(lv);return `<div class="lvl"><b>${lv}</b><div class="track"><i style="width:${(l/n*100).toFixed(1)}%"></i></div><span class="muted num" style="font-size:12px">${l} / ${n} in Box 4+</span></div>`}).join('')}</div>
    </section>
    <button class="gear" id="openSettings"><span aria-hidden="true">⚙️</span> Settings · تنظیمات</button></div>`;
  document.querySelectorAll('[data-lv]').forEach(b=>b.onclick=()=>{const l=b.dataset.lv;const set=new Set(S.s.levels);set.has(l)?set.delete(l):set.add(l);if(!set.size)return;S.s.levels=LEVELS.filter(x=>set.has(x));S.s.t=Date.now();persist();render()});
  $('#start').onclick=startSession;
  if($('#more'))$('#more').onclick=()=>{const t=today();S.s.extra=(S.s.extraDay===t?(S.s.extra||0):0)+20;S.s.extraDay=t;S.s.t=Date.now();persist();render()};
  document.querySelectorAll('[data-pr]').forEach(b=>b.onclick=()=>startPractice(PL[b.dataset.pr],b.dataset.pr));
  $('#openSettings').onclick=()=>{view='settings';render()}}

/* ---------- settings ---------- */
function renderSettings(){$('#credit').hidden=true;const vs=voiceInfo();
  const seg=(id,opts,cur)=>`<div class="seg" role="group">${opts.map(([v,l])=>`<button data-${id}="${v}" aria-pressed="${cur===v}">${l}</button>`).join('')}</div>`;
  $('#view').innerHTML=`<div style="display:flex;flex-direction:column;gap:14px">
    <div class="row"><button class="x back" id="closeSettings">← Back</button><div class="brand" style="font-size:20px">⚙️ Settings · تنظیمات</div></div>
    <section class="panel">
      <div class="label">Your name · نام</div>
      <div class="namerow"><input class="search" id="nm2" maxlength="30" value="${esc(S.s.name||'')}" autocomplete="given-name" placeholder="Your first name"><button class="chip" id="saveNm2">Save</button></div>
    </section>
    <section class="panel">
      <div class="label">Voice · صدا</div>
      <div class="row"><span>Voice</span>${seg('vg',[['f','👩 Woman'],['m','👨 Man']],S.s.voiceGender||'f')}</div>
      ${vs.missing?`<p class="muted" style="margin:0;font-size:12px">This device has no French ${S.s.voiceGender==='m'?'male':'female'} voice, so the default voice is used.</p>`:''}
      <div class="row"><span>Speed</span>${seg('vs',[['slow','Slow'],['normal','Normal']],S.s.slow?'slow':'normal')}</div>
      <label class="toggle"><input type="checkbox" id="sof" ${S.s.speakOnFlip?'checked':''}> Say the word aloud when I flip the card</label>
      <button class="sbtn" id="testVoice">🔊 Test the voice${vs.name?` · <span class="muted">${esc(vs.name)}</span>`:''}</button>
    </section>
    <section class="panel">
      <div class="label">Study · مطالعه</div>
      <div class="row"><span>Daily goal (cards)<br><span class="fa muted" style="font-size:12px">هدف روزانه</span></span>
        <div class="stepper"><button id="gdn" aria-label="Lower goal">−</button><output class="num" id="gl">${S.s.goal}</output><button id="gup" aria-label="Higher goal">+</button></div></div>
      <div class="row"><span>Max new words a day<br><span class="fa muted" style="font-size:12px">حداکثر لغت جدید</span></span>
        <div class="stepper"><button id="dn" aria-label="Fewer">−</button><output class="num" id="npd">${S.s.newPerDay}</output><button id="up" aria-label="More">+</button></div></div>
      <p class="muted" style="margin:0;font-size:12px">Reviews come first, new words fill the rest of your goal. If you miss some days, reviews are spread out and new words wait.<br><span class="fa">اول مرور، بعد لغت جدید. اگر چند روز تمرین نکنی، مرورها پخش می‌شوند و لغت جدید صبر می‌کند.</span></p>
    </section>
    ${syncPanel()}
    <section class="panel">
      <div class="label">Appearance · ظاهر</div>
      <div class="row"><span>Theme</span>${seg('th',[['system','Auto'],['light','☀️ Light'],['dark','🌙 Dark']],S.s.theme||'system')}</div>
    </section>
    <section class="panel">
      <div class="label">Your progress · پیشرفت</div>
      <p class="muted" style="margin:0;font-size:13px">Progress is saved on this device. Back it up to move it to another phone or computer.</p>
      <div class="sgrid"><button class="sbtn" id="bk">💾 Back up</button><label class="sbtn" for="rs">📂 Restore</label></div>
      <input type="file" id="rs" accept=".json,application/json" hidden>
    </section>
    <button class="resetbtn" id="reset">Reset progress · پاک کردن پیشرفت</button>
    <p class="credit" style="margin:0">Édito Leitner · Made by <b>Soroush</b></p>
    <p class="credit" style="margin:0">Example sentences: <a href="https://lang.b-amooz.com/fr" target="_blank" rel="noopener" style="color:inherit">B-amooz</a>. Not affiliated with B-amooz or Didier.</p>
  </div>`;
  $('#closeSettings').onclick=()=>{view='home';render()};
  const saveName=()=>{const v=$('#nm2').value.trim().replace(/\s+/g,' ').slice(0,30);if(!v)return;S.s.name=v;S.s.t=Date.now();persist();updateGreet();toast('Name saved','ok')};
  $('#saveNm2').onclick=saveName;$('#nm2').onkeydown=e=>{if(e.key==='Enter')saveName()};
  const set=(k,v)=>{S.s[k]=v;S.s.t=Date.now();persist();applyPrefs();render()};
  document.querySelectorAll('[data-vg]').forEach(b=>b.onclick=()=>{set('voiceGender',b.dataset.vg);say('Bonjour !',0.9)});
  document.querySelectorAll('[data-vs]').forEach(b=>b.onclick=()=>set('slow',b.dataset.vs==='slow'));
  document.querySelectorAll('[data-th]').forEach(b=>b.onclick=()=>set('theme',b.dataset.th));
  $('#testVoice').onclick=()=>say('Bonjour ! Bienvenue dans Édito Leitner.',0.9);
  const step=d=>{S.s.newPerDay=Math.max(0,Math.min(100,S.s.newPerDay+d));S.s.t=Date.now();persist();render()};
  $('#dn').onclick=()=>step(-5);$('#up').onclick=()=>step(5);
  const gstep=d=>{S.s.goal=Math.max(20,Math.min(300,S.s.goal+d));S.s.t=Date.now();persist();render()};
  $('#gdn').onclick=()=>gstep(-10);$('#gup').onclick=()=>gstep(10);
  bindSyncPanel();
  $('#sof').onchange=e=>{S.s.speakOnFlip=e.target.checked;S.s.t=Date.now();persist()};
  $('#bk').onclick=()=>{const blob=new Blob([JSON.stringify({app:'edito-leitner',v:1,date:new Date().toISOString(),p:S.p,s:S.s})],{type:'application/json'});
    const f=new File([blob],'edito-leitner-backup.json',{type:'application/json'});
    if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:'Édito Leitner backup'}).catch(()=>{})}
    else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='edito-leitner-backup.json';document.body.appendChild(a);a.click();a.remove()}};
  $('#rs').onchange=e=>{const file=e.target.files[0];if(!file)return;file.text().then(t=>{const j=JSON.parse(t);if(j.app!=='edito-leitner'||!j.p)throw 0;
      for(const k in j.p){if(!isCard(k)||!Array.isArray(j.p[k]))continue;const l=S.p[k];if(!l||j.p[k][4]>l[4])S.p[k]=j.p[k]}if(j.s&&(j.s.t||0)>(S.s.t||0))Object.assign(S.s,j.s);saveLocal();syMark(Object.keys(S.p));syMarkSettings();render();toast('Progress restored','ok')})
    .catch(()=>toast('That file is not an Édito Leitner backup','bad'))};
  const r=$('#reset');r.onclick=()=>{if(r.dataset.armed){
      const t=Date.now();const gone=[];for(const k in S.p){if(inLevels(+k)){delete S.p[k];gone.push(k)}}S.s.newCount=0;S.s.t=t;saveLocal();syForget(gone,t);render();toast('Progress reset for '+S.s.levels.join(', '))}
    else{r.dataset.armed=1;r.textContent='Tap again to reset '+S.s.levels.join(' + ');setTimeout(()=>{if(r.isConnected){delete r.dataset.armed;r.textContent='Reset progress · پاک کردن پیشرفت'}},4000)}}}

/* ---------- practice (extra review, boxes never change) ---------- */
function practiceLists(){const t=today(),L={today:[],wrong:[],right:[],hard:[],seen:[]};
  for(let i=0;i<DATA.length;i++){if(!inLevels(i))continue;const p=S.p[i];if(!p)continue;L.seen.push(i);
    if(p[3]>=2)L.hard.push(i);
    if(dayOf(p[4])===t){L.today.push(i);if(p[6]===t)L.wrong.push(i);else if(p.length>5)L.right.push(i)}}
  return L}
const PRACTICE={today:["Today's words","لغت‌های امروز"],wrong:["Today's mistakes","اشتباه‌های امروز"],right:["Today's correct","درست‌های امروز"],hard:['Hard words','لغت‌های سخت'],seen:['All learned words','همه‌ی لغت‌های دیده‌شده']};
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function startPractice(ids,key){const q=shuffle(ids).slice(0,key==='seen'||key==='hard'?50:ids.length);if(!q.length)return;
  session={practice:key,q,pos:0,flipped:false,right:0,wrong:0,learned:0,missed:new Set(),total:q.length};render()}
/* ---------- session ---------- */
function startSession(){const t=today();const due=[],fresh=[];
  for(let i=0;i<DATA.length;i++){if(!inLevels(i))continue;const p=S.p[i];if(p){if(p[1]<=t)due.push(i)}else fresh.push(i)}
  // reviews: weakest box first; inside a box, the word waiting longest first; then random
  const rk={};due.forEach(i=>rk[i]=Math.random());
  due.sort((a,b)=>S.p[a][0]-S.p[b][0]||S.p[a][1]-S.p[b][1]||rk[a]-rk[b]);
  // new words: keep level and unit order (A1 Unité 1 first), shuffle inside each unit every time
  const groups=new Map();fresh.forEach(i=>{const k=DATA[i][6]+'-'+String(DATA[i][7]).padStart(2,'0');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i)});
  const ordered=[...groups.keys()].sort().flatMap(k=>shuffle(groups.get(k)));
  const st=stats();due.length=Math.min(due.length,st.rev);const nw=ordered.slice(0,st.newToday);
  const q=[];let a=0,b=0;while(a<due.length||b<nw.length){if(a<due.length)q.push(due[a++]);if(a<due.length)q.push(due[a++]);if(b<nw.length)q.push(nw[b++])}
  session={q,pos:0,flipped:false,right:0,wrong:0,learned:0,missed:new Set(),total:q.length};
  render()}

function renderStudy(){const v=$('#view');const s=session;
  if(s.pos>=s.q.length){renderSummary();return}
  const id=s.q[s.pos],r=DATA[id],p=S.p[id];
  const isNew=!p;
  const status=s.practice?`<span class="status practice">PRACTICE · ${esc(PRACTICE[s.practice][0])}</span>`:isNew?'<span class="status new">NEW · جدید</span>':`<span class="status">BOX ${p[0]===6?'★':p[0]} · REVIEW</span>`;
  const g=GEN[r[8]],pos=POS[r[2]]||[r[2],''];
  const art=r[2]==='n'?article(r[0],r[8]):'';
  const done=s.pos,pct=Math.round(done/s.q.length*100);
  v.innerHTML=`<div style="display:flex;flex-direction:column;gap:14px">
    <div class="studybar"><button class="x" id="quit">✕ Stop</button><div class="prog"><i style="width:${pct}%"></i></div><span class="count num">${done} / ${s.q.length}</span></div>
    <div class="card${s.flipped?' flipped':''}" id="card" tabindex="0" aria-label="Flashcard">
      <div class="face front" aria-hidden="${s.flipped}">
        ${status}
        <div class="mid">
          <div class="word">${esc(r[0])}</div>
          ${TWINS.has(r[0])?`<span class="tag">${pos[0]} · <span class="fa">${pos[1]}</span></span>`:''}
          ${r[1]?`<div class="ipa">/${esc(r[1])}/</div>`:''}
          <button class="speak" data-say="w">${SPK} Listen</button>
        </div>
      </div>
      <div class="face back" aria-hidden="${!s.flipped}">
        <div class="head">
          ${r[9]?`<div class="pic" aria-hidden="true">${r[9]}</div>`:''}
          <div class="bw">
            <div class="artword">${art?`<span class="art ${g?g[2]:'e'}">${esc(art)}</span>`:''}${esc(r[0])}</div>
            <div class="tags">
              <span class="tag">${pos[0]} · <span class="fa">${pos[1]}</span></span>
              ${r[2]==='n'&&g?`<span class="tag ${g[2]}">${g[0]} · <span class="fa">${g[1]}</span></span>`:''}
              ${r[1]?`<span class="tag">/${esc(r[1])}/</span>`:''}
            </div>
          </div>
        </div>
        ${genderPair(id)}
        <div class="meaning fa">${esc(r[3])}</div>
        ${r[4]?`<div class="ex"><div class="exrow"><div class="fr">${esc(r[4])}</div><button class="mini" data-say="ex" aria-label="Listen to the example">${SPK}</button></div>${r[5]?`<div class="fa">${esc(r[5])}</div>`:''}</div>`:''}
        <div class="foot"><button class="speak" data-say="w">${SPK} ${esc(spoken(id))}</button><span class="muted" style="font-size:12px">Édito ${r[6]} · Unité ${r[7]}</span></div>
      </div>
    </div>
    ${s.flipped?`<div class="answers"><button class="no" id="no">✗ Didn't know<small>بلد نبودم</small></button><button class="yes" id="yes">✓ I knew it<small>بلد بودم</small></button></div>`
               :`<button class="reveal" id="flip">Show answer</button>`}
    <div class="kbd">Space: flip · ←: didn't know · →: knew it</div></div>`;
  const card=$('#card');
  v.querySelectorAll('[data-sayt]').forEach(b=>b.onclick=e=>{e.stopPropagation();say(b.dataset.sayt,0.85)});
  v.querySelectorAll('[data-say]').forEach(b=>b.onclick=e=>{e.stopPropagation();say(b.dataset.say==='ex'?r[4]:spoken(id),b.dataset.say==='ex'?0.95:0.85)});
  $('#quit').onclick=()=>{session.q=session.q.slice(0,session.pos);renderSummary()};
  if($('#flip'))$('#flip').onclick=flip;
  if($('#no'))$('#no').onclick=()=>answer(false);
  if($('#yes'))$('#yes').onclick=()=>answer(true);
}
function flip(){if(!session||session.flipped)return;session.flipped=true;renderStudy();
  if(S.s.speakOnFlip)say(spoken(session.q[session.pos]),0.85)}

function answer(ok){const s=session,id=s.q[s.pos],t=today(),r=DATA[id];
  if(s.practice){if(ok){s.right++;toast('✓ Correct · boxes unchanged','ok')}else{s.wrong++;s.missed.add(id);toast('✗ Missed · boxes unchanged','bad')}
    s.pos++;s.flipped=false;renderStudy();return}
  const cur=S.p[id],isNew=!cur;
  let box,due,msg;
  const rc=(cur?cur[2]:0)+(ok?1:0),wc=(cur?cur[3]:0)+(ok?0:1);
  if(ok){
    if(isNew){box=2;due=t+INT[2];msg='✓ Box 2 · back in 2 days'}
    else{box=Math.min(cur[0]+1,6);due=box===6?t+MASTER_GAP:t+INT[box];msg=box===6?'★ Learned!':`✓ Box ${box} · back in ${INT[box]} day${INT[box]>1?'s':''}`}
    s.right++;if(isNew)s.learned++;
  }else{
    box=1;due=t+1;msg=isNew?'✗ Box 1 · in Today’s mistakes':'✗ Back to Box 1 · in Today’s mistakes';
    s.wrong++;s.missed.add(id);if(isNew)s.learned++;
  }
  if(isNew){if(S.s.newDay!==t){S.s.newDay=t;S.s.newCount=0}S.s.newCount++}
  S.p[id]=[box,due,rc,wc,Date.now(),ok?1:0,ok?((cur&&cur[6])||0):t];
  persist(r[6],id);
  toast(msg,ok?'ok':'bad');
  s.pos++;s.flipped=false;renderStudy()}

function renderSummary(){const s=session;const missed=[...s.missed];
  $('#view').innerHTML=`<section class="panel" style="margin-top:4px">
    <div class="brand" style="font-size:28px">${s.right+s.wrong?['Félicitations','Bravo','Excellent travail','Super'][Math.floor(Math.random()*4)]:'À bientôt'}${S.s.name?', '+esc(S.s.name):''} !</div>
    <div class="muted" style="margin-top:-8px">${s.practice&&s.right+s.wrong?'Entraînement terminé. Tes boîtes n’ont pas changé.':s.right+s.wrong?(s.pos>=s.total&&s.q.length===s.pos?'Tu as terminé ta séance du jour.':'Séance terminée.'):'Aucune carte révisée.'}</div>
    <div class="sum">
      <div class="stat"><b class="num" style="color:var(--ok)">${s.right}</b><span>right</span></div>
      <div class="stat"><b class="num" style="color:var(--bad)">${s.wrong}</b><span>wrong</span></div>
      ${s.practice?`<div class="stat"><b class="num">${s.total}</b><span>words</span></div>`:`<div class="stat"><b class="num" style="color:var(--gold)">${s.learned}</b><span>new words</span></div>`}
    </div>
    ${missed.length?`<div class="label">Words to watch · لغت‌های سخت</div><div class="missed list">${missed.map(rowHTML).join('')}</div>`:''}
    ${s.practice&&missed.length?`<button class="reveal" id="again">Practice these ${missed.length} again</button>`:''}
    <button class="big" id="home">Back to my boxes</button></section>`;
  bindRows();$('#home').onclick=()=>{session=null;render()};
  if($('#again'))$('#again').onclick=()=>startPractice(missed,s.practice)}

/* ---------- words list ---------- */
let q='',filt='all';
// "ecole" finds "école", "coeur" finds "cœur", and Arabic ي/ك match Persian ی/ک
const fold=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652\u200c]/g,'').replace(/œ/g,'oe').replace(/æ/g,'ae').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/’/g,"'").trim();
function rowHTML(i){const r=DATA[i],b=boxOf(i),p=S.p[i];
  const pill=!p?'<span class="pill new">New</span>':b===6?'<span class="pill done">★ Learned</span>':p[3]>p[2]&&b<=2?`<span class="pill hard">Box ${b} · hard</span>`:`<span class="pill">Box ${b}</span>`;
  const art=r[2]==='n'?article(r[0],r[8]):'';const g=GEN[r[8]];
  return `<button class="item" data-i="${i}"><span class="e" aria-hidden="true">${r[9]||''}</span><span class="w">${art?`<span class="art ${g?g[2]:'e'}">${esc(art)}</span>`:''}${esc(r[0])}${r[10]&&r[10]!==r[0]?`<span class="muted" style="font-weight:400"> / ${esc(r[10])}</span>`:''}<span class="fa">${esc(r[3])}</span></span>${pill}</button>`}
function bindRows(){document.querySelectorAll('.item').forEach(b=>b.onclick=()=>say(spoken(+b.dataset.i),0.85))}
function renderWords(){
  $('#pane').innerHTML=`<div style="display:flex;flex-direction:column;gap:12px;margin-top:16px">
    <input class="search" id="q" type="search" placeholder="Search French or فارسی…" value="${esc(q)}" autocomplete="off">
    <div class="chips">${[['all','All'],['hard','Hard'],['learning','In boxes'],['done','Learned'],['new','New']].map(([k,l])=>`<button class="chip" aria-pressed="${filt===k}" data-f="${k}">${l}</button>`).join('')}</div>
    <div class="list" id="list"></div></div>`;
  const draw=()=>{const ql=fold(q);const out=[];let n=0;
    for(let i=0;i<DATA.length;i++){if(!inLevels(i))continue;const r=DATA[i],p=S.p[i],b=p?p[0]:0;
      if(filt==='new'&&p)continue;if(filt==='done'&&b!==6)continue;if(filt==='learning'&&!(b>=1&&b<=5))continue;if(filt==='hard'&&!(p&&p[3]>0&&b<=2))continue;
      if(ql&&!(fold(r[0]).includes(ql)||fold(r[10]||'').includes(ql)||fold(r[3]).includes(ql)))continue;
      n++;if(out.length<150)out.push(i)}
    $('#list').innerHTML=out.map(rowHTML).join('')+(n>150?`<div class="more">Showing 150 of ${n} — search to narrow down</div>`:n?'':'<div class="more">No words here yet.</div>');bindRows()};
  $('#q').oninput=e=>{q=e.target.value;draw()};
  document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filt=b.dataset.f;renderWords()});
  draw()}

/* ---------- toast & keys ---------- */
let tt;function toast(m,c){const el=$('#toast');el.textContent=m;el.className='toast show '+(c||'');clearTimeout(tt);tt=setTimeout(()=>el.className='toast',1400)}
document.addEventListener('keydown',e=>{if(!session||session.pos>=session.q.length||e.target.tagName==='INPUT')return;
  if(e.key==='Enter'&&e.target.closest&&e.target.closest('button'))return; // Enter presses the focused button
  if(e.key===' '||e.key==='Enter'){e.preventDefault();session.flipped?null:flip()}
  else if(session.flipped&&(e.key==='ArrowLeft'||e.key==='1'))answer(false)
  else if(session.flipped&&(e.key==='ArrowRight'||e.key==='2'))answer(true)});

/* ---------- offline ---------- */
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))}
window.addEventListener('online',()=>{if(SY.code){syPull().then(r=>{if(r===true)syPush()})}else setSync('on','Saved on phone')});window.addEventListener('offline',()=>setSync('on','Offline · saved'));
/* ---------- boot ---------- */
loadLocal();applyPrefs();
fetch('vocab.json').then(r=>r.json()).then(d=>{DATA=d;const n={};d.forEach(r=>n[r[0]]=(n[r[0]]||0)+1);TWINS=new Set(Object.keys(n).filter(w=>n[w]>1));render();syStart()})
  .catch(()=>{$('#view').innerHTML='<div class="loading">The word list could not load. Reload the page to try again.</div>'});
