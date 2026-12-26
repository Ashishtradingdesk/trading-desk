// High-accuracy kam-trade strategy dhoondho: crypto + gold, 15m, 180 din, Delta. Har strategy: win%, kharche ke baad avg, trades/din, dono aadhe.
const SYMS=(process.env.SYMS||'BTCUSD,ETHUSD,SOLUSD,XRPUSD,XAUTUSD').split(','),DAYS=+(process.env.DAYS||180),COST=0.1;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function hist(sym,res,days){const sec={'5m':300,'15m':900,'1h':3600}[res],end=Math.floor(Date.now()/1000),st0=end-days*86400,step=sec*1900;let all=[];
  for(let a=st0;a<end;a+=step){for(let t=0;t<3;t++){try{const r=await fetch(`https://api.india.delta.exchange/v2/history/candles?resolution=${res}&symbol=${sym}&start=${a}&end=${Math.min(end,a+step)}`);if(r.ok){const j=await r.json();all=all.concat(j.result||[]);break}}catch(e){}await sleep(500)}await sleep(80)}
  const m=new Map();all.forEach(c=>m.set(+c.time,{time:+c.time,open:+c.open,high:+c.high,low:+c.low,close:+c.close,volume:+c.volume||0}));return[...m.values()].sort((a,b)=>a.time-b.time).filter(b=>b.close>0)}
const ema=(a,n)=>{const k=2/(n+1),o=[];let e=a[0];a.forEach((v,i)=>{e=i?v*k+e*(1-k):v;o.push(e)});return o};
const sma=(a,n)=>{const o=new Array(a.length).fill(null);let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(i>=n)s-=a[i-n];if(i>=n-1)o[i]=s/n}return o};
function rsi(c,n){const o=new Array(c.length).fill(50);let au=0,ad=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],u=Math.max(d,0),w=Math.max(-d,0);if(i<=n){au+=u/n;ad+=w/n;if(i===n)o[i]=ad?100-100/(1+au/ad):100;continue}au=(au*(n-1)+u)/n;ad=(ad*(n-1)+w)/n;o[i]=ad?100-100/(1+au/ad):100}return o}
function atr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
function sd(a,n){const m=sma(a,n),o=new Array(a.length).fill(null);for(let i=n-1;i<a.length;i++){let s=0;for(let j=i-n+1;j<=i;j++)s+=(a[j]-m[i])**2;o[i]=Math.sqrt(s/n)}return o}
function prep(B){const C=B.map(b=>b.close),n=B.length;const X={C,A:atr(B,14),E200:ema(C,200),E50:ema(C,50),E20:ema(C,20),R2:rsi(C,2),R14:rsi(C,14),S5:sma(C,5),M20:sma(C,20),SD20:sd(C,20)};
  // 1h trend (EMA50 1h ~ EMA200 15m) and 4h-ish: EMA 800 on 15m
  X.E800=ema(C,800);
  // previous UTC day high/low, asian range (00-07 UTC)
  const day=t=>Math.floor(t/86400);X.pdh=new Array(n).fill(null);X.pdl=new Array(n).fill(null);X.ah=new Array(n).fill(null);X.al=new Array(n).fill(null);
  let cd=null,dh=-1e18,dl=1e18,ph=null,pl=null,ah=-1e18,al=1e18;for(let i=0;i<n;i++){const t=B[i].time,d=day(t),hr=Math.floor((t%86400)/3600);if(d!==cd){if(cd!=null){ph=dh;pl=dl}cd=d;dh=-1e18;dl=1e18;ah=-1e18;al=1e18}
    X.pdh[i]=ph;X.pdl[i]=pl;if(hr<7){ah=Math.max(ah,B[i].high);al=Math.min(al,B[i].low)}X.ah[i]=hr>=7&&ah>-1e17?ah:null;X.al[i]=hr>=7&&al<1e17?al:null;dh=Math.max(dh,B[i].high);dl=Math.min(dl,B[i].low)}
  return X}
// generic simulator: sig(i) -> {d, sl, tp?, exitF?(j), maxH}; entry at next bar open
function run(B,X,sig,o){const T=[],n=B.length;let busy=-1,lastDay=-1,dayCnt=0;
  for(let i=900;i<n-2;i++){if(i<=busy)continue;const dy=Math.floor(B[i].time/86400);if(dy!==lastDay){lastDay=dy;dayCnt=0}if(o.perDay&&dayCnt>=o.perDay)continue;
    const s=sig(B,X,i);if(!s)continue;const e=B[i+1].open,d=s.d;let sl=s.sl,tp=s.tp;if(d>0?sl>=e:sl<=e)continue;const risk=Math.abs(e-sl);if(risk/e>0.06||risk/e<0.0008)continue;if(s.rr)tp=e+d*s.rr*risk;
    let ex=null,j=i+1;for(;j<n&&j<=i+1+s.maxH;j++){const c=B[j];const hs=d>0?c.low<=sl:c.high>=sl,ht=tp!=null&&(d>0?c.high>=tp:c.low<=tp);if(hs){ex=sl;break}if(ht){ex=tp;break}if(s.exitF&&s.exitF(j)){ex=c.close;break}}
    if(ex==null){j=Math.min(j,n-1);ex=B[j].close}T.push({t:B[i].time,pct:d*(ex-e)/e*100-COST,risk:risk/e*100});busy=j;dayCnt++}
  return T}
// ---- strategies ----
const ST={
  rsi2:(p)=>(B,X,i)=>{const c=X.C[i],up=c>X[p.tr][i],dn=c<X[p.tr][i];
    if(up&&X.R2[i]<p.lo)return{d:1,sl:c-p.k*X.A[i],tp:p.rr?null:null,rr:p.rr,maxH:p.h,exitF:p.rr?null:(j=>X.R2[j]>p.ex||X.C[j]>X.S5[j])};
    if(p.sh&&dn&&X.R2[i]>100-p.lo)return{d:-1,sl:c+p.k*X.A[i],rr:p.rr,maxH:p.h,exitF:p.rr?null:(j=>X.R2[j]<100-p.ex||X.C[j]<X.S5[j])};return null},
  bbr:(p)=>(B,X,i)=>{if(X.SD20[i]==null||X.SD20[i-1]==null)return null;const lo=X.M20[i]-p.m*X.SD20[i],lo1=X.M20[i-1]-p.m*X.SD20[i-1],hi=X.M20[i]+p.m*X.SD20[i],hi1=X.M20[i-1]+p.m*X.SD20[i-1],c=X.C[i];
    if(B[i-1].close<lo1&&c>lo&&(!p.tr||c>X[p.tr][i]))return{d:1,sl:Math.min(B[i].low,B[i-1].low)-p.k*X.A[i],tp:X.M20[i],maxH:p.h};
    if(B[i-1].close>hi1&&c<hi&&(!p.tr||c<X[p.tr][i]))return{d:-1,sl:Math.max(B[i].high,B[i-1].high)+p.k*X.A[i],tp:X.M20[i],maxH:p.h};return null},
  sweep:(p)=>(B,X,i)=>{const L=X.pdl[i],H=X.pdh[i];if(L==null)return null;const b=B[i];
    if(b.low<L&&b.close>L&&b.close>b.open&&(!p.tr||b.close>X[p.tr][i]))return{d:1,sl:b.low-p.k*X.A[i],rr:p.rr,maxH:p.h};
    if(b.high>H&&b.close<H&&b.close<b.open&&(!p.tr||b.close<X[p.tr][i]))return{d:-1,sl:b.high+p.k*X.A[i],rr:p.rr,maxH:p.h};return null},
  asia:(p)=>(B,X,i)=>{const hr=Math.floor((B[i].time%86400)/3600),H=X.ah[i],L=X.al[i];if(H==null||hr<(p.st||7)||hr>=p.end)return null;const c=X.C[i],pc=X.C[i-1],mid=(H+L)/2,w=(H-L)/X.A[i];
    if(p.wmax&&w>p.wmax)return null;if(p.wmin&&w<p.wmin)return null;const sl=d=>p.slm===2?(d>0?H-(H-L)*0.25:L+(H-L)*0.25):p.slm?mid:(d>0?L:H);
    const exitF=p.eod?(j=>Math.floor((B[j].time%86400)/3600)>=p.eod):null;
    if(c>H&&pc<=H&&(!p.tr||c>X[p.tr][i])&&(!p.body||c>B[i].open))return{d:1,sl:sl(1),rr:p.rr,maxH:p.h,exitF};
    if(c<L&&pc>=L&&(!p.tr||c<X[p.tr][i])&&(!p.body||c<B[i].open))return{d:-1,sl:sl(-1),rr:p.rr,maxH:p.h,exitF};return null},
  pull:(p)=>(B,X,i)=>{const c=X.C[i],b=B[i],up=X.E20[i]>X.E50[i]&&X.E50[i]>X.E200[i],dn=X.E20[i]<X.E50[i]&&X.E50[i]<X.E200[i];
    if(up&&b.low<=X.E20[i]&&c>X.E20[i]&&c>b.open&&X.R14[i]<p.r){let lw=1e18;for(let k=i-5;k<=i;k++)lw=Math.min(lw,B[k].low);return{d:1,sl:lw-0.2*X.A[i],rr:p.rr,maxH:p.h}}
    if(dn&&b.high>=X.E20[i]&&c<X.E20[i]&&c<b.open&&X.R14[i]>100-p.r){let hg=-1e18;for(let k=i-5;k<=i;k++)hg=Math.max(hg,B[k].high);return{d:-1,sl:hg+0.2*X.A[i],rr:p.rr,maxH:p.h}}return null},
  vwap:(p)=>(B,X,i)=>null};
function grid(){const G=[];
  for(const rr of [0.5,0.75,1,1.5,2])for(const slm of [0,1,2])for(const tr of [0,'E800','E200'])for(const wmax of [0,2.5,4])for(const eod of [0,20])
    G.push([`Asia T${rr}R SL${['opp','mid','q'][slm]} ${tr||'-'} w<${wmax||'∞'} ${eod?'EOD20':''}`,ST.asia({rr,slm,tr,wmax,end:12,eod,h:48,body:1}),{perDay:1}]);
  return G}
function agg(T,t0,t1){const tm=(t0+t1)/2,n=T.length;if(!n)return null;const w=T.filter(x=>x.pct>0).length/n*100,av=T.reduce((a,x)=>a+x.pct,0)/n,a1=T.filter(x=>x.t<tm),a2=T.filter(x=>x.t>=tm),m=a=>a.length?a.reduce((p,x)=>p+x.pct,0)/a.length:0;
  let eq=0,pk=0,dd=0;T.slice().sort((a,b)=>a.t-b.t).forEach(x=>{eq+=x.pct;pk=Math.max(pk,eq);dd=Math.max(dd,pk-eq)});return{n,w,av,g:av+COST,h1:m(a1),h2:m(a2),dd,tot:av*n,pd:n/((t1-t0)/86400)}}
const f=(nm,r)=>r?`${nm.padEnd(46)} ${String(r.n).padStart(5)} | ${r.pd.toFixed(2)}/din | win ${r.w.toFixed(1)}% | avg ${r.av.toFixed(3)}% | gross ${r.g.toFixed(3)} | h1 ${r.h1.toFixed(3)} h2 ${r.h2.toFixed(3)} | DD ${r.dd.toFixed(1)}% | tot ${r.tot.toFixed(1)}%`:nm.padEnd(46)+' 0';
// ---- extra indicators: daily VWAP + sd, session ranges ----
function prep2(B,sec){const X=prep(B),n=B.length;X.vw=new Array(n).fill(null);X.vsd=new Array(n).fill(null);let d0=null,pv=0,vv=0,p2=0;
  for(let i=0;i<n;i++){const d=Math.floor(B[i].time/86400);if(d!==d0){d0=d;pv=0;vv=0;p2=0}const tp=(B[i].high+B[i].low+B[i].close)/3,v=B[i].volume||1;pv+=tp*v;vv+=v;p2+=tp*tp*v;const m=pv/vv;X.vw[i]=m;X.vsd[i]=Math.sqrt(Math.max(0,p2/vv-m*m))}
  // session open range: first K minutes from session start hour (UTC)
  X.or=(stH,mins)=>{const o=new Array(n).fill(null);let d0=null,H=-1e18,L=1e18,done=false;for(let i=0;i<n;i++){const t=B[i].time,d=Math.floor(t/86400),m=Math.floor((t%86400)/60);if(d!==d0){d0=d;H=-1e18;L=1e18;done=false}
    if(m>=stH*60&&m<stH*60+mins){H=Math.max(H,B[i].high);L=Math.min(L,B[i].low)}else if(m>=stH*60+mins&&H>-1e17)o[i]={H,L,m0:stH*60+mins}}return o};
  X.sec=sec;return X}
const ST2={
  orb:(p)=>(B,X,i)=>{const R=p.R[i];if(!R)return null;const m=Math.floor((B[i].time%86400)/60);if(m>=R.m0+p.win)return null;const c=X.C[i],pc=X.C[i-1];
    const w=(R.H-R.L)/X.A[i];if(p.wmax&&w>p.wmax)return null;
    if(c>R.H&&pc<=R.H&&c>B[i].open&&(!p.tr||c>X[p.tr][i]))return{d:1,sl:p.slm?(R.H+R.L)/2:R.L,rr:p.rr,maxH:p.h};
    if(c<R.L&&pc>=R.L&&c<B[i].open&&(!p.tr||c<X[p.tr][i]))return{d:-1,sl:p.slm?(R.H+R.L)/2:R.H,rr:p.rr,maxH:p.h};return null},
  fake:(p)=>(B,X,i)=>{const R=p.R[i];if(!R)return null;const m=Math.floor((B[i].time%86400)/60);if(m>=R.m0+p.win)return null;const b=B[i];
    // Judas: wick range ke bahar, close andar wapas
    if(b.high>R.H&&b.close<R.H&&b.close<b.open&&(!p.tr||b.close<X[p.tr][i]))return{d:-1,sl:b.high+0.1*X.A[i],tp:p.tgt==='mid'?(R.H+R.L)/2:p.tgt==='opp'?R.L:null,rr:p.tgt==='rr'?p.rr:null,maxH:p.h};
    if(b.low<R.L&&b.close>R.L&&b.close>b.open&&(!p.tr||b.close>X[p.tr][i]))return{d:1,sl:b.low-0.1*X.A[i],tp:p.tgt==='mid'?(R.H+R.L)/2:p.tgt==='opp'?R.H:null,rr:p.tgt==='rr'?p.rr:null,maxH:p.h};return null},
  vwr:(p)=>(B,X,i)=>{const m=X.vw[i],sd=X.vsd[i];if(!sd)return null;const hr=Math.floor((B[i].time%86400)/3600);if(hr<p.h0)return null;const c=X.C[i],b=B[i];
    if(c<m-p.k*sd&&X.R14[i]<p.r&&c>b.open&&(!p.tr||c>X[p.tr][i]))return{d:1,sl:Math.min(b.low,B[i-1].low)-0.3*X.A[i],tp:m,maxH:p.h};
    if(c>m+p.k*sd&&X.R14[i]>100-p.r&&c<b.open&&(!p.tr||c<X[p.tr][i]))return{d:-1,sl:Math.max(b.high,B[i-1].high)+0.3*X.A[i],tp:m,maxH:p.h};return null},
  rsi2:ST.rsi2,asia:ST.asia,sweep:ST.sweep};
function grid2(X,tf){const G=[],bpH=3600/X.sec,h=(hrs)=>Math.round(hrs*bpH);
  for(const [nm,st,mins] of [['London ORB',7,30],['London ORB',7,60],['NY ORB',13,30],['NY ORB',13,60]]){const R=X.or(st,mins);
    for(const rr of [1,1.5,2])for(const slm of [0,1])for(const tr of [0,'E800'])G.push([`${nm} ${mins}m T${rr}R SL${slm?'mid':'opp'} ${tr||'-'}`,ST2.orb({R,rr,slm,tr,win:180,wmax:0,h:h(8)}),{perDay:1}]);
    for(const tgt of ['mid','opp','rr'])for(const tr of [0,'E800'])G.push([`${nm} ${mins}m FAKEOUT T=${tgt} ${tr||'-'}`,ST2.fake({R,tgt,rr:1.5,tr,win:240,h:h(8)}),{perDay:1}])}
  {const R=X.or(0,420);for(const tgt of ['mid','opp','rr'])for(const tr of [0,'E800'])G.push([`Asia FAKEOUT T=${tgt} ${tr||'-'}`,ST2.fake({R,tgt,rr:1.5,tr,win:300,h:h(8)}),{perDay:1}])}
  for(const k of [2,2.5,3])for(const r of [30,40])for(const tr of [0,'E800'])G.push([`VWAP revert ${k}sd RSI<${r} ${tr||'-'}`,ST2.vwr({k,r,tr,h0:3,h:h(6)}),{perDay:2}]);
  for(const rr of [1,1.5,2])for(const slm of [0,1])G.push([`Asia brk T${rr}R SL${slm?'mid':'opp'} E800`,ST2.asia({rr,slm,tr:'E800',end:12,h:h(12),body:1}),{perDay:1}]);
  return G}

// ===== WEEKEND test: sirf Saturday + Sunday (UTC) ke signal =====
const WK=(sig)=>(B,X,i)=>{const wd=new Date(B[i].time*1000).getUTCDay();if(wd!==0&&wd!==6)return null;return sig(B,X,i)};
const WD=(sig)=>(B,X,i)=>{const wd=new Date(B[i].time*1000).getUTCDay();if(wd===0||wd===6)return null;return sig(B,X,i)};
function gridW(X){const G=[],bpH=3600/X.sec,h=(hrs)=>Math.round(hrs*bpH);
  for(const lo of [5,10])for(const k of [1.5,2.5])for(const tr of ['E200','E800'])G.push([`RSI2 L+S <${lo} SL${k}ATR ${tr}`,ST.rsi2({lo,k,tr,sh:1,ex:70,h:h(8)}),{perDay:4}]);
  for(const m of [2,2.5,3])for(const tr of [0,'E800'])G.push([`BB revert ${m}sd ${tr||'no-trend'} T=mid`,ST.bbr({m,tr,k:0.3,h:h(6)}),{perDay:4}]);
  for(const k of [1.5,2,2.5])for(const r of [30,40])for(const tr of [0,'E800'])G.push([`VWAP revert ${k}sd RSI<${r} ${tr||'-'}`,ST2.vwr({k,r,tr,h0:2,h:h(6)}),{perDay:3}]);
  for(const rr of [1,1.5,2])for(const tr of [0,'E800'])G.push([`PDH/PDL sweep T${rr}R ${tr||'-'}`,ST.sweep({rr,tr,k:0.1,h:h(12)}),{perDay:2}]);
  {const R=X.or(0,420);for(const tgt of ['mid','opp','rr'])for(const tr of [0,'E800'])G.push([`Asia FAKEOUT T=${tgt} ${tr||'-'}`,ST2.fake({R,tgt,rr:1.5,tr,win:300,h:h(8)}),{perDay:1}])}
  for(const rr of [1,1.5])for(const slm of [0,1])G.push([`Asia brk T${rr}R SL${slm?'mid':'opp'} E800`,ST.asia({rr,slm,tr:'E800',end:12,h:h(12),body:1}),{perDay:1}]);
  {const R=X.or(7,60);for(const rr of [1,1.5])G.push([`London ORB 60m T${rr}R E800`,ST2.orb({R,rr,slm:0,tr:'E800',win:180,wmax:0,h:h(8)}),{perDay:1}])}
  for(const r of [40,50])for(const rr of [1,1.5,2])G.push([`EMA pullback RSI<${r} T${rr}R`,ST.pull({r,rr,h:h(8)}),{perDay:3}]);
  return G}
(async()=>{const SY=(process.env.SYMS||'BTCUSD,ETHUSD').split(','),D2=+(process.env.DAYS||365);
 for(const tf of ['15m','5m']){const sec={'5m':300,'15m':900}[tf];console.log(`\n\n######## TF ${tf}, ${D2} din ########`);const D={},X={};for(const s of SY){D[s]=await hist(s,tf,D2);X[s]=prep2(D[s],sec);console.log(s,D[s].length,'bars')}
  const res={};for(const s of SY){if(D[s].length<2000)continue;const t0=D[s][0].time,t1=D[s][D[s].length-1].time;for(const [nm,sig,o] of gridW(X[s])){(res[nm]=res[nm]||{})[s]={we:agg(run(D[s],X[s],WK(sig),o),t0,t1),wd:agg(run(D[s],X[s],WD(sig),o),t0,t1)}}}
  const wkDays=D2*2/7;
  for(const s of SY){console.log(`\n=== ${s} ${tf} WEEKEND: TOP 12 (avg after cost; dono aadhe plus) — "/weekend" = har weekend din kitne trade ===`);
    Object.entries(res).map(([nm,v])=>({nm,r:v[s]&&v[s].we,d:v[s]&&v[s].wd})).filter(x=>x.r&&x.r.n>=12&&x.r.h1>0&&x.r.h2>0).sort((a,b)=>b.r.av-a.r.av).slice(0,12)
      .forEach(x=>console.log(f(x.nm,x.r).replace(/\|\s*[\d.]+\/din/,'| '+(x.r.n/wkDays).toFixed(2)+'/wkend-din')+'  || weekday: '+(x.d?`${x.d.n}tr win ${x.d.w.toFixed(0)}% avg ${x.d.av.toFixed(3)}%`:'-')));
    console.log(`--- ${s} ${tf} WEEKEND HIGH WIN (>=58%, avg>0, >=12 trade) ---`);Object.entries(res).map(([nm,v])=>({nm,r:v[s]&&v[s].we})).filter(x=>x.r&&x.r.n>=12&&x.r.w>=58&&x.r.av>0).sort((a,b)=>b.r.w-a.r.w).slice(0,8).forEach(x=>console.log(f(x.nm,x.r)))}
  console.log(`\n=== ${tf}: BTC + ETH dono weekend par plus (dono aadhe) ===`);Object.entries(res).filter(([nm,v])=>SY.every(s=>v[s]&&v[s].we&&v[s].we.av>0&&v[s].we.h1>0&&v[s].we.h2>0&&v[s].we.n>=10)).sort((a,b)=>b[1][SY[0]].we.av-a[1][SY[0]].we.av).slice(0,8).forEach(([nm,v])=>{console.log(nm);SY.forEach(s=>console.log('   '+f(s,v[s].we)))})}
})();
