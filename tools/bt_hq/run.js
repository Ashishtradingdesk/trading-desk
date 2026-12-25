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
  asia:(p)=>(B,X,i)=>{const hr=Math.floor((B[i].time%86400)/3600),H=X.ah[i],L=X.al[i];if(H==null||hr<7||hr>=p.end)return null;const c=X.C[i],pc=X.C[i-1],mid=(H+L)/2;
    if(c>H&&pc<=H)return{d:1,sl:p.slm?mid:L,rr:p.rr,maxH:p.h};if(c<L&&pc>=L)return{d:-1,sl:p.slm?mid:H,rr:p.rr,maxH:p.h};return null},
  pull:(p)=>(B,X,i)=>{const c=X.C[i],b=B[i],up=X.E20[i]>X.E50[i]&&X.E50[i]>X.E200[i],dn=X.E20[i]<X.E50[i]&&X.E50[i]<X.E200[i];
    if(up&&b.low<=X.E20[i]&&c>X.E20[i]&&c>b.open&&X.R14[i]<p.r){let lw=1e18;for(let k=i-5;k<=i;k++)lw=Math.min(lw,B[k].low);return{d:1,sl:lw-0.2*X.A[i],rr:p.rr,maxH:p.h}}
    if(dn&&b.high>=X.E20[i]&&c<X.E20[i]&&c<b.open&&X.R14[i]>100-p.r){let hg=-1e18;for(let k=i-5;k<=i;k++)hg=Math.max(hg,B[k].high);return{d:-1,sl:hg+0.2*X.A[i],rr:p.rr,maxH:p.h}}return null},
  vwap:(p)=>(B,X,i)=>null};
function grid(){const G=[];
  for(const lo of [5,10])for(const k of [1.5,2.5,4])for(const tr of ['E200','E800'])for(const sh of [0,1])G.push(['RSI2 '+(sh?'L+S':'Long')+` <${lo} SL${k}ATR ${tr}`,ST.rsi2({lo,k,tr,sh,ex:70,h:32}),{}]);
  for(const lo of [5,10])for(const rr of [0.5,1])G.push([`RSI2 L+S <${lo} SL2.5ATR E800 T${rr}R`,ST.rsi2({lo,k:2.5,tr:'E800',sh:1,rr,h:32}),{}]);
  for(const m of [2,2.5,3])for(const tr of [0,'E800'])for(const k of [0.3,1])G.push([`BB revert ${m}sd SL+${k}ATR ${tr||'no-trend'} T=mid`,ST.bbr({m,tr,k,h:24}),{}]);
  for(const rr of [1,1.5,2])for(const tr of [0,'E800'])for(const k of [0.1,0.5])G.push([`PDH/PDL sweep T${rr}R SL+${k}ATR ${tr||'no-trend'}`,ST.sweep({rr,tr,k,h:48}),{perDay:2}]);
  for(const rr of [1,1.5,2])for(const slm of [0,1])for(const end of [12,16])G.push([`Asia range brk T${rr}R SL ${slm?'mid':'opp'} till ${end}UTC`,ST.asia({rr,slm,end,h:40}),{perDay:1}]);
  for(const r of [40,50])for(const rr of [1,1.5,2])G.push([`EMA pullback RSI<${r} T${rr}R`,ST.pull({r,rr,h:32}),{perDay:3}]);
  return G}
function agg(T,t0,t1){const tm=(t0+t1)/2,n=T.length;if(!n)return null;const w=T.filter(x=>x.pct>0).length/n*100,av=T.reduce((a,x)=>a+x.pct,0)/n,a1=T.filter(x=>x.t<tm),a2=T.filter(x=>x.t>=tm),m=a=>a.length?a.reduce((p,x)=>p+x.pct,0)/a.length:0;
  let eq=0,pk=0,dd=0;T.slice().sort((a,b)=>a.t-b.t).forEach(x=>{eq+=x.pct;pk=Math.max(pk,eq);dd=Math.max(dd,pk-eq)});return{n,w,av,g:av+COST,h1:m(a1),h2:m(a2),dd,tot:av*n,pd:n/((t1-t0)/86400)}}
const f=(nm,r)=>r?`${nm.padEnd(46)} ${String(r.n).padStart(5)} | ${r.pd.toFixed(2)}/din | win ${r.w.toFixed(1)}% | avg ${r.av.toFixed(3)}% | gross ${r.g.toFixed(3)} | h1 ${r.h1.toFixed(3)} h2 ${r.h2.toFixed(3)} | DD ${r.dd.toFixed(1)}% | tot ${r.tot.toFixed(1)}%`:nm.padEnd(46)+' 0';
(async()=>{const D={},X={};for(const s of SYMS){D[s]=await hist(s,'15m',DAYS);X[s]=prep(D[s]);console.log(s,D[s].length,'bars',D[s].length?new Date(D[s][0].time*1000).toISOString().slice(0,10):'')}
  const G=grid(),res=[];
  for(const [nm,sig,o] of G){const per={};for(const s of SYMS){const B=D[s];if(B.length<1500)continue;per[s]=agg(run(B,X[s],sig,o),B[0].time,B[B.length-1].time)}
    const cr=SYMS.filter(s=>s!=='XAUTUSD'&&per[s]),all=[].concat(...cr.map(s=>[]));res.push({nm,per})}
  for(const grp of [['CRYPTO (BTC+ETH+SOL+XRP)',SYMS.filter(s=>s!=='XAUTUSD')],['GOLD (XAUT)',['XAUTUSD']]]){
    console.log(`\n================ ${grp[0]} — 15m, ${DAYS} din, cost ${COST}% ================`);
    const rows=res.map(r=>{const ps=grp[1].map(s=>r.per[s]).filter(Boolean);if(!ps.length)return null;const n=ps.reduce((a,x)=>a+x.n,0);if(!n)return null;const wa=k=>ps.reduce((a,x)=>a+x[k]*x.n,0)/n;
      return{nm:r.nm,n,w:wa('w'),av:wa('av'),g:wa('g'),h1:wa('h1'),h2:wa('h2'),dd:Math.max(...ps.map(x=>x.dd)),tot:ps.reduce((a,x)=>a+x.tot,0),pd:ps.reduce((a,x)=>a+x.pd,0)/ps.length,plus:ps.filter(x=>x.av>0).length+'/'+ps.length}}).filter(Boolean);
    console.log('--- sab ---');rows.forEach(r=>console.log(f(r.nm,r)+' | plus '+r.plus));
    console.log('\n--- TOP 12 (avg after cost; >=0.3 trade/din; dono aadhe dekh lo) ---');rows.filter(r=>r.pd>=0.3).sort((a,b)=>b.av-a.av).slice(0,12).forEach(r=>console.log(f(r.nm,r)+' | plus '+r.plus));
    console.log('\n--- HIGH WIN (win>=60%, avg>0) ---');rows.filter(r=>r.w>=60&&r.av>0).sort((a,b)=>b.w-a.w).slice(0,12).forEach(r=>console.log(f(r.nm,r)+' | plus '+r.plus))}
  console.log('\n--- per symbol, har strategy ka best 3 ---');for(const s of SYMS){const L=res.map(r=>({nm:r.nm,r:r.per[s]})).filter(x=>x.r&&x.r.pd>=0.3).sort((a,b)=>b.r.av-a.r.av).slice(0,3);console.log(s);L.forEach(x=>console.log('  '+f(x.nm,x.r)))}
})();
