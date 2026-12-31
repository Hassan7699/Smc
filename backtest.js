// باك تيست: نفس قواعد البوت على آخر 100 صفقة (شموع M15)
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/engine.js','utf8')+';Object.assign(globalThis,{setup,trend,toH1,update})');
const PAIRS=['XAU/USD','EUR/USD','GBP/USD','USD/JPY','QQQ','SPY'],KEY=process.env.TWELVE_KEY;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// صفحة من 5000 شمعة قبل التاريخ end. الخطة المجانية: 8 طلبات فالدقيقة
async function page(sym,end){
  const u=`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(sym)}&interval=15min&outputsize=5000&timezone=UTC&apikey=${encodeURIComponent(KEY)}`+(end?'&end_date='+encodeURIComponent(new Date(end).toISOString().slice(0,19).replace('T',' ')):'');
  for(let k=0;;k++){
    const j=await (await fetch(u)).json();
    await sleep(+(process.env.WAIT??9000));
    if(j.values)return j.values.map(v=>({t:Date.parse(v.datetime.replace(' ','T')+'Z'),o:+v.open,h:+v.high,l:+v.low,c:+v.close})).reverse().filter(c=>c.t+900000<=Date.now());
    if(j.code!==429||k>=3)throw new Error(j.message||'no data');
    await sleep(65000)}}
function run(data){
  const events=[];
  for(const [sym,m] of Object.entries(data))for(let i=799;i<m.length;i++)events.push({sym,i,t:m[i].t});
  events.sort((a,b)=>a.t-b.t);
  const trades=[],openBy={},days={};let bal=100,peak=100,dd=0;
  for(const {sym,i,t} of events){
    const m=data[sym];let tr=openBy[sym];
    if(tr){update(tr,[m[i]]);
      if(tr.state!=='pending'&&tr.state!=='open'){if(tr.pnl){bal+=tr.pnl;const d=new Date(t).toDateString();days[d]=days[d]||{n:0,pnl:0};days[d].pnl+=tr.pnl;peak=Math.max(peak,bal);dd=Math.max(dd,(peak-bal)/peak*100)}delete openBy[sym]}
      continue}
    const close=new Date(t+900000),h=close.getUTCHours(),etf=sym==='QQQ'||sym==='SPY';
    if(!(etf?h>=15&&h<18:(h>=7&&h<10)||(h>=12&&h<15)))continue;
    const key=close.toDateString(),day=days[key]=days[key]||{n:0,pnl:0};
    if(day.n>=3||day.pnl<=-bal*0.02)continue;
    const w=m.slice(i-799,i+1),d=trend(toH1(w)),x=d&&setup(w,d);
    if(!x||trades.some(o=>o.sym===sym&&o.id===x.id))continue;
    tr={...x,sym,at:t,seen:t,state:'pending',risk:bal*0.005};trades.push(tr);openBy[sym]=tr;day.n++}
  return trades}
const stat=list=>{const w=list.filter(x=>x.state==='win').length,l=list.filter(x=>x.state==='loss').length;return{trades:w+l,wins:w,losses:l,rate:w+l?Math.round(w/(w+l)*100):null,r:w*3-l}};
function report(data){
  const list=run(data).filter(x=>x.state==='win'||x.state==='loss').slice(-100);
  let bal=100,peak=100,dd=0;
  for(const x of list){bal*=x.state==='win'?1.015:0.995;peak=Math.max(peak,bal);dd=Math.max(dd,(peak-bal)/peak*100)}
  let from=Infinity,to=0;for(const m of Object.values(data)){to=Math.max(to,m[m.length-1].t)}
  from=list.length?list[0].at:to;
  return{...stat(list),balance:bal,drawdown:dd,from,to,pairs:Object.keys(data).map(s=>({sym:s,...stat(list.filter(x=>x.sym===s))}))}}
(async()=>{
  if(!KEY){console.log('TWELVE_KEY ما كاينش فـ Secrets');process.exit(1)}
  const data={},errors=[];
  const done={};
  let res;
  // كنزيدو صفحة قديمة لكل زوج حتى نوصلو 100 صفقة
  for(let p=0;p<12;p++){
    for(const s of PAIRS){if(done[s])continue;
      try{const old=data[s]||[],m=await page(s,old.length?old[0].t-900000:0),add=m.filter(c=>!old.length||c.t<old[0].t);
        if(add.length<100)done[s]=true;
        data[s]=add.concat(old)}
      catch(e){done[s]=true;errors.push(s+': '+e.message)}}
    for(const s of PAIRS)if(data[s]&&data[s].length<=800)delete data[s];
    if(!Object.keys(data).length){console.log(errors);process.exit(1)}
    res={...report(data),errors,done:Date.now()};
    console.log('page',p+1,'trades',res.trades);
    if(res.trades>=100||PAIRS.every(s=>done[s]))break}
  fs.writeFileSync('backtest.json',JSON.stringify(res));console.log(res)})();
