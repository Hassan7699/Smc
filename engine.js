// d=1 شراء، d=-1 بيع
const H=(c,d)=>d>0?c.h:-c.l, L=(c,d)=>d>0?c.l:-c.h;
const pivH=(r,i,d)=>[1,2].every(k=>H(r[i],d)>H(r[i-k],d)&&H(r[i],d)>H(r[i+k],d));
const pivL=(r,i,d)=>[1,2].every(k=>L(r[i],d)<L(r[i-k],d)&&L(r[i],d)<L(r[i+k],d));
function toH1(m){const out=[];for(const c of m){const t=c.t-c.t%3600000,x=out[out.length-1];if(x&&x.t===t){x.h=Math.max(x.h,c.h);x.l=Math.min(x.l,c.l);x.c=c.c}else out.push({...c,t})}return out}
function trend(r){let ph=null,pl=null,t=0;for(let i=4;i<r.length;i++){if(pivH(r,i-2,1))ph=r[i-2].h;if(pivL(r,i-2,1))pl=r[i-2].l;if(ph!==null&&r[i].c>ph)t=1;if(pl!==null&&r[i].c<pl)t=-1}return t}
function setup(r,d,rr=3){
  const n=r.length;if(n<100)return null;
  const atr=r.slice(n-14).reduce((s,c)=>s+c.h-c.l,0)/14;
  let s=-1;
  for(let i=n-4;i>=n-30&&s<0;i--)for(let p=i-3;p>=i-50&&p>=2;p--){
    if(!pivL(r,p,d)||L(r[i],d)>=L(r[p],d)||d*r[i].c<=L(r[p],d))continue;
    let fresh=true;for(let j=p+1;j<i;j++)if(L(r[j],d)<L(r[p],d)){fresh=false;break}
    if(fresh){s=i;break}}
  if(s<0)return null;
  for(let j=s+1;j<n;j++)if(L(r[j],d)<=L(r[s],d))return null;
  let h=-1;for(let p=s-1;p>=s-30&&p>=2;p--)if(pivH(r,p,d)){h=p;break}
  if(h<0)return null;
  let b=-1;for(let j=s+1;j<n;j++)if(d*r[j].c>H(r[h],d)){b=j;break}
  if(b<0)return null;
  const low=L(r[s],d);let top=low;for(let j=s;j<n;j++)top=Math.max(top,H(r[j],d));
  for(let i=Math.min(b+1,n-1);i>=s+2;i--){
    if(L(r[i],d)<=H(r[i-2],d))continue;
    const e=(L(r[i],d)+H(r[i-2],d))/2,depth=(top-e)/(top-low);
    if(depth<0.5||depth>0.79)continue;
    let o=-1;for(let j=i-2;j>=s;j--)if(d*r[j].c<d*r[j].o){o=j;break}
    if(o<0)continue;
    // 1) السعر خاصو يرجع يتيسطي الـ OB
    let k=-1;for(let j=i+1;j<n-1;j++)if(L(r[j],d)<=H(r[o],d)){k=j;break}
    if(k<0)continue;
    // 2) MSS: من بعد أدنى نقطة فالرجوع، أول إغلاق فوق قمم آخر 3 شموع ديال الهبوط
    let lm=k;for(let j=k+1;j<n-1;j++)if(L(r[j],d)<L(r[lm],d))lm=j;
    const lvl=Math.max(H(r[lm],d),H(r[lm-1],d),H(r[lm-2],d));
    let mss=-1;for(let j=lm+1;j<n;j++)if(d*r[j].c>lvl){mss=j;break}
    if(mss!==n-1)continue; // الدخول غير فالشمعة لي دارت MSS
    const pb=Math.min(L(r[lm],d),L(r[n-1],d));
    const en=d*r[n-1].c,stop=pb-0.1*atr;
    return{d,entry:d*en,sl:d*stop,tp:d*(en+rr*(en-stop)),id:r[s].t,sweep:d*low,choch:d*H(r[h],d),depth,obHigh:d*H(r[o],d),mss:d*lvl}}
  return null}
// تنفيذ وهمي على الشموع المغلوقة. إلا تضرب الوقف والهدف فنفس الشمعة كتحسب خسارة
function update(tr,m){
  for(const c of m){
    if(c.t<=tr.seen)continue;tr.seen=c.t;
    let justFilled=false;
    if(tr.state==='pending'){
      if(c.t>=tr.at+7200000){tr.state='cancelled';break}
      if(L(c,tr.d)<=tr.d*tr.entry){tr.state='open';justFilled=true}}
    if(tr.state==='open'){
      tr.bars=(tr.bars||0)+1;
      if(!justFilled)tr.mfe=Math.max(tr.mfe||0,(H(c,tr.d)-tr.d*tr.entry)/(tr.d*(tr.entry-tr.sl)));
      if(L(c,tr.d)<=tr.d*tr.sl){tr.state='loss';tr.pnl=-tr.risk;break}
      if(!justFilled&&H(c,tr.d)>=tr.d*tr.tp){tr.state='win';tr.pnl=tr.risk*3;break}}}
  return tr}

// شنو كاين وشنو ناقص من الشروط (للشرح فصفحة التحليل)
function checklist(m){
  const r=m,n=r.length,d=trend(toH1(m));
  if(!d)return{d,items:[['اتجاه واضح فـ H1',false]]};
  let sweep=false,choch=false;
  for(let i=n-4;i>=n-30&&!sweep;i--)for(let p=i-3;p>=i-50&&p>=2;p--)
    if(pivL(r,p,d)&&L(r[i],d)<L(r[p],d)&&d*r[i].c>L(r[p],d)){
      sweep=true;
      for(let q=i-1;q>=i-30&&q>=2;q--)if(pivH(r,q,d)){choch=r.slice(i+1).some(c=>d*c.c>H(r[q],d));break}
      break}
  return{d,items:[['اتجاه واضح فـ H1 ('+(d>0?'صاعد':'هابط')+')',true],['سحب السيولة (Sweep)',sweep],['كسر الهيكل (CHoCH)',choch],['رجوع للـ OB ومن بعد MSS',!!setup(m,d)]]}}
function whyIn(t){return['الاتجاه فـ H1 '+(t.d>0?'صاعد':'هابط'),'تسحبات السيولة حتى لـ '+ +t.sweep.toFixed(5),'كسر الهيكل (CHoCH) من '+ +t.choch.toFixed(5),'FVG فعمق '+Math.round(t.depth*100)+'% من الحركة','السعر رجع للـ Order Block ('+ +t.obHigh.toFixed(5)+')','MSS: إغلاق من وراء '+ +t.mss.toFixed(5)]}
function whyLost(t){
  const out=[],m=t.mfe||0;
  if(t.bars<=2)out.push('الوقف تضرب بالزربة: السعر خرق المنطقة بقوة بلا رد فعل.');
  if(m>=2)out.push('وصلات حتى +'+m.toFixed(1)+'R ورجعات. جني جزء من الربح كان يقدر ينقصها.');
  else if(m>=1)out.push('وصلات +'+m.toFixed(1)+'R ومن بعد تقلبات. نقل الوقف للدخول كان يقدر يحميها.');
  else out.push('ما طلعاتش حتى لـ +1R: الإعداد فشل، والسيولة التالية كانت تحت الوقف.');
  const h=new Date(t.at).getUTCHours();out.push('الدخول كان فجلسة '+(h<11?'لندن':'نيويورك')+'. راجع واش كان شي خبر قوي فهداك الوقت.');
  return out}
