// باك تيست: نفس قواعد البوت على آخر 5000 شمعة M15
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/engine.js','utf8')+';Object.assign(globalThis,{setup,trend,toH1,update})');
const PAIRS=['XAU/USD','EUR/USD','GBP/USD','USD/JPY','QQQ','SPY'],KEY=process.env.TWELVE_KEY;
async function candles(sym){
  const u=`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(sym)}&interval=15min&outputsize=5000&timezone=UTC&apikey=${encodeURIComponent(KEY)}`;
  const j=await (await fetch(u)).json();
  if(!j.values)throw new Error(j.message||'no data');
  return j.values.map(v=>({t:Date.parse(v.datetime.replace(' ','T')+'Z'),o:+v.open,h:+v.high,l:+v.low,c:+v.close})).reverse().filter(c=>c.t+900000<=Date.now())}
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
  const stat=list=>{const w=list.filter(x=>x.state==='win').length,l=list.filter(x=>x.state==='loss').length;return{trades:w+l,wins:w,losses:l,rate:w+l?Math.round(w/(w+l)*100):null,r:w*3-l}};
  const all=Object.values(data).flat().map(c=>c.t);
  return{...stat(trades),balance:bal,drawdown:dd,from:Math.min(...all),to:Math.max(...all),pairs:Object.keys(data).map(s=>({sym:s,...stat(trades.filter(x=>x.sym===s))}))}}
(async()=>{
  if(!KEY){console.log('TWELVE_KEY ما كاينش فـ Secrets');process.exit(1)}
  const data={},errors=[];
  for(const s of PAIRS){try{const m=await candles(s);if(m.length>800)data[s]=m}catch(e){errors.push(s+': '+e.message)}}
  if(!Object.keys(data).length){console.log(errors);process.exit(1)}
  const res={...run(data),errors,done:Date.now()};
  fs.writeFileSync('backtest.json',JSON.stringify(res));console.log(res)})();
