const $=id=>document.getElementById(id), PAIRS=['XAU/USD','EUR/USD','GBP/USD','USD/JPY'];
let S={key:'',acc:'DEMO-'+Math.floor(100000+Math.random()*900000),start:100,trades:[],on:false,news:[],owner:false};
try{Object.assign(S,JSON.parse(localStorage.getItem('smcai'))||{})}catch(e){}
S.start=100;
if(S.key||location.hash==='#admin')S.owner=true;
const cache={};let pair=PAIRS[0];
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
    const m=await candles(sym);cache[sym]=m;
    for(const t of S.trades.filter(t=>t.sym===sym&&(t.state==='pending'||t.state==='open'))){
      const before=t.state;update(t,m);
      if(t.state!==before)notify(`${sym}: ${names[t.state]}${t.pnl?' '+money(t.pnl):''}${t.state==='loss'?' · '+whyLost(t)[0]:''}`)}
    const day=new Date().toDateString(),today=S.trades.filter(t=>new Date(t.at).toDateString()===day);
    const lost=today.reduce((s,t)=>s+(t.pnl||0),0);
    const last=m[m.length-1];
    if(newsNow()||!inZone()||!last||Date.now()-last.t>2700000||today.length>=3||lost<=-balance()*0.02)continue;
    if(S.trades.some(t=>t.sym===sym&&(t.state==='pending'||t.state==='open')))continue;
    const d=trend(toH1(m)),x=d&&setup(m,d);
    if(!x||S.trades.some(t=>t.sym===sym&&t.id===x.id))continue;
    S.trades.push({...x,sym,at:Date.now(),seen:last.t,state:'pending',risk:balance()*0.005});
    const f=v=>v.toFixed(sym==='XAU/USD'?2:sym==='USD/JPY'?3:5);
    notify(`${sym} ${d>0?'شراء':'بيع'} | دخول ${f(x.entry)} | وقف ${f(x.sl)} | هدف ${f(x.tp)} · سحب سيولة + CHoCH + FVG`)
  }catch(e){errs.push(sym+': '+e.message)}}
  save();busy=false;
  $('status').textContent=errs.length?errs.join(' | '):'آخر فحص '+new Date().toLocaleTimeString('ar-MA')+(inZone()?'':' · خارج وقت لندن/نيويورك');
  draw()}
function schedule(){clearTimeout(timer);if(S.on)timer=setTimeout(async()=>{await scan();schedule()},900000-Date.now()%900000+20000)}
function newsNow(){return S.news.some(t=>Math.abs(Date.now()-t)<1800000)}
function el(t,c,x){const n=document.createElement(t);n.className=c;n.textContent=x??'';return n}
function bullets(title,arr){const d=el('div',''),u=el('ul','');u.append(...arr.map(x=>el('li','',x)));d.append(el('small','',title),u);return d}
function chart(){
  const m=(cache[pair]||[]).slice(-60),svg=$('chart');
  if(!m.length){svg.innerHTML='<text x="170" y="110" fill="#8494ad" text-anchor="middle">'+(S.key?'شغل البوت باش يبان الشارت':'ما كاينش بيانات')+'</text>';return}
  const t=S.trades.filter(t=>t.sym===pair&&(t.state==='pending'||t.state==='open')).pop();
  const all=m.flatMap(c=>[c.h,c.l]).concat(t?[t.sl,t.tp]:[]),lo=Math.min(...all),range=Math.max(...all)-lo||1,y=v=>210-(v-lo)/range*200;
  let h=m.map((c,i)=>{const x=4+i*(332/m.length),col=c.c>=c.o?'#2fd48f':'#ff5d6c';return`<path stroke="${col}" d="M${x+2} ${y(c.h)}V${y(c.l)}"/><rect fill="${col}" x="${x}" y="${y(Math.max(c.o,c.c))}" width="4" height="${Math.max(1,Math.abs(y(c.o)-y(c.c)))}"/>`}).join('');
  if(t)for(const [v,col,n] of [[t.entry,'#e8b84b','ENTRY'],[t.sl,'#ff5d6c','SL'],[t.tp,'#2fd48f','TP']])h+=`<path stroke="${col}" stroke-dasharray="4 3" d="M0 ${y(v)}H340"/><text x="4" y="${y(v)-3}" fill="${col}" font-size="10">${n}</text>`;
  svg.innerHTML=h}
function analysis(){
  $('pairs').replaceChildren(...PAIRS.map(p=>{const b=el('button','',p);b.setAttribute('aria-pressed',p===pair);b.onclick=()=>{pair=p;analysis()};return b}));
  chart();
  const m=cache[pair];
  if(!m||m.length<100){$('checks').textContent='التحليل كيبان من بعد أول فحص.';return}
  const c=checklist(m);
  $('checks').replaceChildren(el('b','','تحليل '+pair),...c.items.map(([n,ok])=>el('div',ok?'up':'',(ok?'✓ ':'○ ')+n)),el('small','',c.items.every(i=>i[1])?'الشروط متوفرة.':'مازال ناقصين شروط، البوت كيتسنى.'))}
function newsList(){
  $('nl').replaceChildren(...S.news.map((t,i)=>{const b=el('button','',new Date(t).toLocaleString('ar-MA')+' ✕');b.onclick=()=>{S.news.splice(i,1);save();newsList()};return b}))}
function draw(){
  const done=S.trades.filter(t=>t.state==='win'||t.state==='loss'),w=done.filter(t=>t.state==='win').length,p=balance()-S.start;
  $('acc').textContent=S.acc+' · حساب وهمي';
  $('live').textContent=S.on?'خدام':'واقف';$('live').className='pill'+(S.on?' on':'');
  $('bal').textContent=money(balance());$('pnl').textContent=(p>=0?'+':'')+money(p);$('pnl').className=p<0?'down':'up';
  let v=S.start;const pts=[v,...done.map(t=>v+=t.pnl)];if(pts.length<2)pts.push(v);
  const lo=Math.min(...pts),r=Math.max(...pts)-lo||1;
  $('curve').innerHTML=`<polyline fill="none" stroke="#e8b84b" stroke-width="2" points="${pts.map((y,i)=>i/(pts.length-1)*300+','+(r===1&&y===lo?35:65-(y-lo)/r*60)).join(' ')}"/>`;
  $('stats').replaceChildren(...[['معدل الفوز',done.length?Math.round(w/done.length*100)+'%':'—',''],['رابحة',w,'up'],['خاسرة',done.length-w,'down']].map(([k,v,c])=>{const d=el('div','card');d.append(el('small','',k),el('b',c,v));return d}));
  $('session').textContent=newsNow()?'⛔ وقت خبر':inZone()?'🟢 لندن / نيويورك':'خارج الوقت';
  $('list').replaceChildren(...(S.trades.length?S.trades.slice().reverse().map(t=>{const c=el('div','card '+t.state);c.append(el('b','',`${t.sym} ${t.d>0?'شراء':'بيع'} · ${names[t.state]}`),el('small','',`دخول ${+t.entry.toFixed(5)} · وقف ${+t.sl.toFixed(5)} · هدف ${+t.tp.toFixed(5)}${t.pnl?' · '+money(t.pnl):''}`));if(t.depth)c.append(bullets('علاش دخل',whyIn(t)));if(t.state==='loss')c.append(bullets('علاش خسر (أسباب محتملة)',whyLost(t)));return c}):[el('div','card','مازال ما كاينة حتى صفقة.')]));
  $('toggle').textContent=S.on?'وقف البوت':'شغل البوت';
  document.querySelectorAll('.owner').forEach(n=>n.hidden=!S.owner);
  if(!$('analysis').hidden)analysis()}
const TABS=[['home','الرئيسية'],['analysis','التحليل'],['news','الأخبار'],['trades','الصفقات'],['settings','المالك']];
function show(id){
  TABS.forEach(([t])=>$(t).hidden=t!==id);
  $('nav').replaceChildren(...TABS.filter(([t])=>t!=='settings'||S.owner).map(([t,n])=>{const b=el('button','',n);if(t===id)b.setAttribute('aria-current','page');b.onclick=()=>show(t);return b}));
  if(id==='analysis')analysis();
  if(id==='news'&&!$('cal').children.length){const s=document.createElement('script');s.src='https://s3.tradingview.com/external-embedding/embed-widget-events.js';s.async=true;s.text=JSON.stringify({colorTheme:'dark',isTransparent:true,locale:'ar_AE',width:'100%',height:480,importanceFilter:'0,1',countryFilter:'us,eu,gb,jp'});$('cal').append(s)}}
$('toggle').onclick=async()=>{
  if(!S.on&&!S.key){$('status').textContent='دخل المفتاح فصفحة المالك';return}
  S.on=!S.on;save();draw();
  if(S.on){try{await Notification.requestPermission()}catch(e){}await scan()}else $('status').textContent='البوت واقف';
  schedule()};
$('savekey').onclick=()=>{const k=$('key').value.trim();if(!k)return;S.key=k;$('key').value='';save();$('saved').textContent='تسجل المفتاح ✓'};
$('nf').onsubmit=e=>{e.preventDefault();S.news.push(new Date($('nt').value).getTime());save();e.target.reset();newsList();draw()};
if(S.key)$('key').placeholder='المفتاح مسجل ✓ (كتب واحد جديد باش تبدلو)';
addEventListener('hashchange',()=>{if(location.hash==='#admin'){S.owner=true;save();draw();show('settings')}});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
document.addEventListener('visibilitychange',()=>{if(!document.hidden){scan();schedule()}});
save();draw();newsList();show(location.hash==='#admin'?'settings':'home');scan();schedule();
