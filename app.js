const $=id=>document.getElementById(id), PAIRS=['XAU/USD','EUR/USD','GBP/USD','USD/JPY'];
let S={key:'',acc:'DEMO-'+Math.floor(100000+Math.random()*900000),start:100,trades:[],on:false};
try{Object.assign(S,JSON.parse(localStorage.getItem('smcai'))||{})}catch(e){}
S.start=100;
const save=()=>localStorage.setItem('smcai',JSON.stringify(S));
let timer=null,busy=false;
const balance=()=>S.start+S.trades.reduce((s,t)=>s+(t.pnl||0),0);
const money=v=>(v<0?'-':'')+'$'+Math.abs(v).toFixed(2);
async function notify(body){
  try{if(Notification.permission==='granted')(await navigator.serviceWorker.ready).showNotification('SMC AI',{body,dir:'rtl',vibrate:[200,100,200]})}catch(e){}}
async function candles(sym){
  const u=`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(sym)}&interval=15min&outputsize=800&timezone=UTC&apikey=${encodeURIComponent(S.key)}`;
  const j=await (await fetch(u)).json();
  if(!j.values)throw new Error(j.message||'ما كايناش بيانات');
  return j.values.map(v=>({t:Date.parse(v.datetime.replace(' ','T')+'Z'),o:+v.open,h:+v.high,l:+v.low,c:+v.close})).reverse().filter(c=>c.t+900000<=Date.now())}
const inZone=()=>{const h=new Date().getUTCHours();return(h>=7&&h<10)||(h>=12&&h<15)};
const names={pending:'كتسنى الدخول',open:'مفتوحة',win:'ربح',loss:'خسارة',cancelled:'تلغات'};
async function scan(){
  if(busy||!S.on)return;busy=true;const errs=[];
  for(const sym of PAIRS){try{
    const m=await candles(sym);
    for(const t of S.trades.filter(t=>t.sym===sym&&(t.state==='pending'||t.state==='open'))){
      const before=t.state;update(t,m);
      if(t.state!==before)notify(`${sym}: ${names[t.state]}${t.pnl?' '+money(t.pnl):''}`)}
    const day=new Date().toDateString(),today=S.trades.filter(t=>new Date(t.at).toDateString()===day);
    const lost=today.reduce((s,t)=>s+(t.pnl||0),0);
    const last=m[m.length-1];
    if(!inZone()||!last||Date.now()-last.t>2700000||today.length>=3||lost<=-balance()*0.02)continue;
    if(S.trades.some(t=>t.sym===sym&&(t.state==='pending'||t.state==='open')))continue;
    const d=trend(toH1(m)),x=d&&setup(m,d);
    if(!x||S.trades.some(t=>t.sym===sym&&t.id===x.id))continue;
    S.trades.push({...x,sym,at:Date.now(),seen:last.t,state:'pending',risk:balance()*0.005});
    const f=v=>v.toFixed(sym==='XAU/USD'?2:sym==='USD/JPY'?3:5);
    notify(`${sym} ${d>0?'شراء':'بيع'} | دخول ${f(x.entry)} | وقف ${f(x.sl)} | هدف ${f(x.tp)}`)
  }catch(e){errs.push(sym+': '+e.message)}}
  save();busy=false;
  $('status').textContent=errs.length?errs.join(' | '):'آخر فحص '+new Date().toLocaleTimeString('ar-MA')+(inZone()?'':' · خارج وقت لندن/نيويورك');
  draw()}
function schedule(){clearTimeout(timer);if(S.on)timer=setTimeout(async()=>{await scan();schedule()},900000-Date.now()%900000+20000)}
function el(t,c,x){const n=document.createElement(t);n.className=c;n.textContent=x;return n}
function draw(){
  const done=S.trades.filter(t=>t.state==='win'||t.state==='loss'),w=done.filter(t=>t.state==='win').length;
  $('acc').textContent=S.acc+' · حساب وهمي';
  $('stats').replaceChildren(...[['الرصيد',money(balance())],['نسبة الربح',done.length?Math.round(w/done.length*100)+'%':'—'],['رابحة',w],['خاسرة',done.length-w]].map(([k,v])=>{const c=el('div','card','');c.append(el('small','',k),el('b','',v));return c}));
  $('list').replaceChildren(...(S.trades.length?S.trades.slice().reverse().map(t=>{const c=el('div','card '+t.state,'');c.append(el('b','',`${t.sym} ${t.d>0?'شراء':'بيع'} · ${names[t.state]}`),el('small','',`دخول ${+t.entry.toFixed(5)} · وقف ${+t.sl.toFixed(5)} · هدف ${+t.tp.toFixed(5)}${t.pnl?' · '+money(t.pnl):''}`));return c}):[el('div','card','مازال ما كاينة حتى صفقة. البوت كيدخل غير ملي تتوفر الشروط.')]));
  $('toggle').textContent=S.on?'وقف البوت':'شغل البوت'}
$('toggle').onclick=async()=>{
  S.key=$('key').value.trim();
  if(!S.on&&!S.key){$('status').textContent='دخل مفتاح الأسعار أولا';return}
  S.on=!S.on;save();draw();
  if(S.on){try{await Notification.requestPermission()}catch(e){}await scan()}else $('status').textContent='البوت واقف';
  schedule()};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
document.addEventListener('visibilitychange',()=>{if(!document.hidden){scan();schedule()}});
$('key').value=S.key;draw();scan();schedule();
