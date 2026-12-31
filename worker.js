// Cloudflare Worker: المفتاح فـ Secret سميتو GEMINI_KEY، وماشي وسط الكود
const SITE='https://hassan7699.github.io';
const RAW='https://raw.githubusercontent.com/Hassan7699/Smc/main/';
export default{async fetch(req,env){
  const head={'Access-Control-Allow-Origin':SITE,'Access-Control-Allow-Headers':'content-type','content-type':'application/json'};
  const send=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:head});
  if(req.method==='OPTIONS')return new Response(null,{headers:head});
  if(req.method!=='POST'||req.headers.get('origin')!==SITE)return send({error:'forbidden'},403);
  let msgs;try{msgs=(await req.json()).messages.slice(-8).map(m=>({role:m.role==='model'?'model':'user',parts:[{text:String(m.text).slice(0,800)}]}))}catch{return send({error:'bad request'},400)}
  const read=async f=>{try{const r=await fetch(RAW+f);return r.ok?await r.json():null}catch{return null}};
  const s=await read('state.json'),b=await read('backtest.json');
  const data={trades:(s?.trades||[]).slice(-10),checks:Object.fromEntries(Object.entries(s?.pairs||{}).map(([k,v])=>[k,v.checks])),backtest:b};
  const system='أنت مساعد تطبيق SMC AI. جاوب بالدارجة المغربية باختصار. شرح مفاهيم SMC و ICT والصفقات اعتمادا على البيانات لي تحت فقط. التداول وهمي للتعلم: ما تعطيش ضمانات ديال الربح وما تقولش لشي واحد يدخل بفلوس حقيقية. QQQ كيتبع US100 و SPY كيتبع US500. البيانات: '+JSON.stringify(data);
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':env.GEMINI_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:msgs,generationConfig:{maxOutputTokens:1500}})});
  const j=await r.json();
  const text=j.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');
  return text?send({text}):send({error:r.status===429?'سالا الحد المجاني دابا، عاود من بعد.':(j.error?.message||'ما جاش جواب')},502)}}
