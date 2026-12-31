const $=id=>document.getElementById(id), PAIRS=['XAU/USD','EUR/USD','GBP/USD','USD/JPY','QQQ','SPY'];
// التطبيق كيقرا غير النتائج لي كيكتبها البوت
// رابط الـ Worker ديال المساعد
const AI_URL='';
const DATA='https://raw.githubusercontent.com/Hassan7699/Smc/main/state.json';
let S={acc:'',start:100,trades:[],pairs:{},updated:0},pair=PAIRS[0],owner=false,known=null;
try{owner=localStorage.getItem('smcowner')==='1'}catch(e){}
function setOwner(){if(location.hash==='#admin'){owner=true;try{localStorage.setItem('smcowner','1')}catch(e){}}}
setOwner();
const balance=()=>S.start+S.trades.reduce((s,t)=>s+(t.pnl||0),0);
const money=v=>(v<0?'-':'')+'$'+Math.abs(v).toFixed(2);
const inZone=()=>{const h=new Date().getUTCHours();return(h>=7&&h<10)||(h>=12&&h<15)};
const names={pending:'كتسنى الدخول',open:'مفتوحة',win:'ربح',loss:'خسارة',cancelled:'تلغات'};
function el(t,c,x){const n=document.createElement(t);n.className=c;n.textContent=x??'';return n}
function bullets(title,arr){const d=el('div',''),u=el('ul','');u.append(...arr.map(x=>el('li','',x)));d.append(el('small','',title),u);return d}
function chart(){
  const m=S.pairs[pair]?.candles||[],svg=$('chart');
  if(!m.length){svg.innerHTML='<text x="170" y="110" fill="#8494ad" text-anchor="middle">'+'مازال ما كاينش بيانات من البوت'+'</text>';return}
  const t=S.trades.filter(t=>t.sym===pair&&(t.state==='pending'||t.state==='open')).pop();
  const all=m.flatMap(c=>[c.h,c.l]).concat(t?[t.sl,t.tp]:[]),lo=Math.min(...all),range=Math.max(...all)-lo||1,y=v=>210-(v-lo)/range*200;
  let h=m.map((c,i)=>{const x=4+i*(332/m.length),col=c.c>=c.o?'#2fd48f':'#ff5d6c';return`<path stroke="${col}" d="M${x+2} ${y(c.h)}V${y(c.l)}"/><rect fill="${col}" x="${x}" y="${y(Math.max(c.o,c.c))}" width="4" height="${Math.max(1,Math.abs(y(c.o)-y(c.c)))}"/>`}).join('');
  if(t)for(const [v,col,n] of [[t.entry,'#e8b84b','ENTRY'],[t.sl,'#ff5d6c','SL'],[t.tp,'#2fd48f','TP']])h+=`<path stroke="${col}" stroke-dasharray="4 3" d="M0 ${y(v)}H340"/><text x="4" y="${y(v)-3}" fill="${col}" font-size="10">${n}</text>`;
  svg.innerHTML=h}
function analysis(){
  $('pairs').replaceChildren(...PAIRS.map(p=>{const b=el('button','',p==='QQQ'?'US100':p==='SPY'?'US500':p);b.setAttribute('aria-pressed',p===pair);b.onclick=()=>{pair=p;analysis()};return b}));
  chart();
  const items=S.pairs[pair]?.checks||[];
  $('checks').replaceChildren(el('b','','تحليل '+pair),...items.map(([n,ok])=>el('div',ok?'up':'',(ok?'✓ ':'○ ')+n)),el('small','',!items.length?'التحليل كيبان من بعد أول فحص.':items.every(i=>i[1])?'الشروط متوفرة.':'مازال ناقصين شروط، البوت كيتسنى.'))}
function draw(){
  const done=S.trades.filter(t=>t.state==='win'||t.state==='loss'),w=done.filter(t=>t.state==='win').length,p=balance()-S.start;
  $('acc').textContent=S.acc+' · حساب وهمي';
  const fresh=Date.now()-S.updated<2700000;$('live').textContent=fresh?'خدام':'ما تحدثش';$('live').className='pill'+(fresh?' on':'');
  $('bal').textContent=money(balance());$('pnl').textContent=(p>=0?'+':'')+money(p);$('pnl').className=p<0?'down':'up';
  let v=S.start;const pts=[v,...done.map(t=>v+=t.pnl)];if(pts.length<2)pts.push(v);
  const lo=Math.min(...pts),r=Math.max(...pts)-lo||1;
  $('curve').innerHTML=`<polyline fill="none" stroke="#e8b84b" stroke-width="2" points="${pts.map((y,i)=>i/(pts.length-1)*300+','+(r===1&&y===lo?35:65-(y-lo)/r*60)).join(' ')}"/>`;
  $('stats').replaceChildren(...[['معدل الفوز',done.length?Math.round(w/done.length*100)+'%':'—',''],['رابحة',w,'up'],['خاسرة',done.length-w,'down']].map(([k,v,c])=>{const d=el('div','card');d.append(el('small','',k),el('b',c,v));return d}));
  $('session').textContent=inZone()?'🟢 لندن / نيويورك':'خارج الوقت';
  $('list').replaceChildren(...(S.trades.length?S.trades.slice().reverse().map(t=>{const c=el('div','card '+t.state);c.append(el('b','',`${t.sym} ${t.d>0?'شراء':'بيع'} · ${names[t.state]}`),el('small','',`دخول ${+t.entry.toFixed(5)} · وقف ${+t.sl.toFixed(5)} · هدف ${+t.tp.toFixed(5)}${t.pnl?' · '+money(t.pnl):''}`));if(t.depth)c.append(bullets('علاش دخل',whyIn(t)));if(t.state==='loss')c.append(bullets('علاش خسر (أسباب محتملة)',whyLost(t)));return c}):[el('div','card','مازال ما كاينة حتى صفقة.')]));
  $('status').textContent=S.updated?'آخر فحص '+new Date(S.updated).toLocaleString('ar-MA')+(S.errors?.length?' · '+S.errors[0]:''):'البوت مازال ما دار حتى فحص';
  if(!$('analysis').hidden)analysis()}
async function backtest(){
  let b;try{const r=await fetch(DATA.replace('state','backtest')+'?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;b=await r.json()}catch(e){$('bt').replaceChildren(el('div','card','مازال ما تدار حتى باك تيست.'));return}
  const card=(title,lines)=>{const c=el('div','card');c.append(el('b','',title),...lines.map(x=>el('div','',x)));return c};
  const d=t=>new Date(t).toLocaleDateString('ar-MA');
  $('bt').replaceChildren(card('النتيجة من '+d(b.from)+' حتى '+d(b.to),['عدد الصفقات: '+b.trades,'معدل الفوز: '+(b.rate??'—')+(b.rate===null?'':'%'),'رابحة: '+b.wins+' · خاسرة: '+b.losses,'المجموع: '+b.r+'R','الرصيد: 100$ ← '+money(b.balance),'أكبر هبوط: '+b.drawdown.toFixed(1)+'%']),
    ...b.pairs.map(p=>card(p.sym,[`${p.trades} صفقة · فوز ${p.rate??'—'}${p.rate===null?'':'%'} · ${p.r}R`])),
    el('small','','بلا سبريد ولا عمولة ولا أخبار. النتيجة الماضية ما كتضمنش المستقبل.'+(b.errors.length?' | '+b.errors.join(' | '):'')))}
const TABS=[['home','الرئيسية'],['analysis','التحليل'],['news','الأخبار'],['trades','الصفقات'],['test','باك تيست'],['chat','المساعد'],['settings','المالك']];
function show(id){
  TABS.forEach(([t])=>$(t).hidden=t!==id);
  $('nav').replaceChildren(...TABS.filter(([t])=>t!=='settings'||owner).map(([t,n])=>{const b=el('button','',n);if(t===id)b.setAttribute('aria-current','page');b.onclick=()=>show(t);return b}));
  if(id==='analysis')analysis();
  if(id==='test')backtest();
  if(id==='news'&&!$('cal').children.length){const s=document.createElement('script');s.src='https://s3.tradingview.com/external-embedding/embed-widget-events.js';s.async=true;s.text=JSON.stringify({colorTheme:'dark',isTransparent:true,locale:'ar_AE',width:'100%',height:480,importanceFilter:'0,1',countryFilter:'us,eu,gb,jp'});$('cal').append(s)}}
async function load(){
  try{const r=await fetch(DATA+'?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;
    Object.assign(S,await r.json());
    const now=new Map(S.trades.map(t=>[t.sym+t.id,t]));
    if(known)for(const [k,t] of now)if(known.get(k)!==t.state)notify(`${t.sym} ${t.d>0?'شراء':'بيع'}: ${names[t.state]} | دخول ${+t.entry.toFixed(5)} | وقف ${+t.sl.toFixed(5)} | هدف ${+t.tp.toFixed(5)}`);
    known=new Map([...now].map(([k,t])=>[k,t.state]));
  }catch(e){}
  draw()}
async function notify(body){try{if(Notification.permission==='granted')(await navigator.serviceWorker.ready).showNotification('SMC AI',{body,dir:'rtl'})}catch(e){}}
$('toggle').onclick=async()=>{try{await Notification.requestPermission()}catch(e){}$('toggle').textContent=Notification.permission==='granted'?'الإشعارات مفعلة ✓':'الإشعارات ما تفعلاتش'};
addEventListener('hashchange',()=>{setOwner();if(location.hash==='#admin')show('settings')});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
draw();show(location.hash==='#admin'?'settings':'home');load();setInterval(load,60000);
const history=[];
function bubble(text,me){const d=el('div','card'+(me?' me':''),text);$('msgs').append(d);d.scrollIntoView({block:'nearest'});return d}
$('cf').onsubmit=async e=>{e.preventDefault();const q=$('ci').value.trim();if(!q)return;$('ci').value='';bubble(q,true);
  if(!AI_URL){bubble('المساعد مازال ما تفعلش.');return}
  const wait=bubble('...'),btn=e.target.querySelector('button');btn.disabled=true;history.push({role:'user',text:q});
  try{const j=await (await fetch(AI_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:history.slice(-8)})})).json();
    if(!j.text)throw new Error(j.error);wait.textContent=j.text;history.push({role:'model',text:j.text})}
  catch(err){history.pop();wait.textContent=err.message||'وقع مشكل فالاتصال'}
  btn.disabled=false};
