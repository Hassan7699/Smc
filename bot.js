// البوت: كيخدم فـ GitHub Actions، والمفتاح كيجي من Secrets
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/engine.js','utf8')+';Object.assign(globalThis,{setup,trend,toH1,update,checklist,whyLost})');
const PAIRS=['XAU/USD','EUR/USD','GBP/USD','USD/JPY','QQQ','SPY'],START=100,KEY=process.env.TWELVE_KEY;
let S={acc:'DEMO-'+Math.floor(100000+Math.random()*900000),trades:[],pairs:{}};
if(fs.existsSync('state.json'))S=JSON.parse(fs.readFileSync('state.json','utf8'));
// news.txt: وقت كل خبر فسطر، بتوقيت المغرب، مثلا 2027-01-08 13:30
const news=fs.existsSync('news.txt')?fs.readFileSync('news.txt','utf8').split('\n').filter(l=>/^\d{4}-/.test(l)).map(l=>Date.parse(l.trim().replace(' ','T')+'Z')):[];
const balance=()=>START+S.trades.reduce((s,t)=>s+(t.pnl||0),0);
async function candles(sym){
  const u=`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(sym)}&interval=15min&outputsize=800&timezone=UTC&apikey=${encodeURIComponent(KEY)}`;
  const j=await (await fetch(u)).json();
  if(!j.values)throw new Error(j.message||'no data');
  return j.values.map(v=>({t:Date.parse(v.datetime.replace(' ','T')+'Z'),o:+v.open,h:+v.high,l:+v.low,c:+v.close})).reverse().filter(c=>c.t+900000<=Date.now())}
(async()=>{
  if(!KEY){console.log('TWELVE_KEY ما كاينش فـ Secrets');return}
  const h=new Date().getUTCHours(),zone=(h>=7&&h<10)||(h>=12&&h<15),blocked=news.some(t=>Math.abs(Date.now()-t)<1800000),errors=[];
  for(const sym of PAIRS){try{
    const m=await candles(sym),last=m[m.length-1];
    for(const t of S.trades.filter(t=>t.sym===sym&&(t.state==='pending'||t.state==='open')))update(t,m);
    S.pairs[sym]={candles:m.slice(-60),checks:m.length>=100?checklist(m).items:[]};
    const today=S.trades.filter(t=>new Date(t.at).toDateString()===new Date().toDateString());
    if(blocked||!(sym==='QQQ'||sym==='SPY'?h>=15&&h<18:zone)||!last||Date.now()-last.t>2700000||today.length>=3||today.reduce((s,t)=>s+(t.pnl||0),0)<=-balance()*0.02)continue;
    if(S.trades.some(t=>t.sym===sym&&(t.state==='pending'||t.state==='open')))continue;
    const d=trend(toH1(m)),x=d&&setup(m,d);
    if(!x||S.trades.some(t=>t.sym===sym&&t.id===x.id))continue;
    S.trades.push({...x,sym,at:Date.now(),seen:last.t,state:'pending',risk:balance()*0.005});
  }catch(e){errors.push(sym+': '+e.message)}}
  S.updated=Date.now();S.errors=errors;
  fs.writeFileSync('state.json',JSON.stringify(S));
  console.log('ok',S.trades.length,errors)})();
