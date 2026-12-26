// Swing strategy backtest: BTC + Gold (Delta), 4H aur 1D, pichhla 1 saal (+ usse pehle ka 1 saal check ke liye)
const SYMS=['BTCUSD','XAUTUSD'],DAYS=740,COST=0.1;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function hist(sym,days){const sec=3600,end=Math.floor(Date.now()/1000),st0=end-days*86400,step=sec*1900;let all=[];
  for(let a=st0;a<end;a+=step){for(let t=0;t<3;t++){try{const r=await fetch(`https://api.india.delta.exchange/v2/history/candles?resolution=1h&symbol=${sym}&start=${a}&end=${Math.min(end,a+step)}`);if(r.ok){const j=await r.json();all=all.concat(j.result||[]);break}}catch(e){}await sleep(500)}await sleep(80)}
  const m=new Map();all.forEach(c=>m.set(+c.time,{time:+c.time,open:+c.open,high:+c.high,low:+c.low,close:+c.close,volume:+c.volume||0}));return[...m.values()].sort((a,b)=>a.time-b.time).filter(b=>b.close>0)}
function agg(B,sec){const o=[];for(const b of B){const t=Math.floor(b.time/sec)*sec,l=o[o.length-1];if(l&&l.time===t){l.high=Math.max(l.high,b.high);l.low=Math.min(l.low,b.low);l.close=b.close;l.volume+=b.volume}else o.push({...b,time:t})}return o}
const ema=(a,n)=>{const k=2/(n+1),o=[];let e=a[0];a.forEach((v,i)=>{e=i?v*k+e*(1-k):v;o.push(e)});return o};
const sma=(a,n)=>{const o=new Array(a.length).fill(null);let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(i>=n)s-=a[i-n];if(i>=n-1)o[i]=s/n}return o};
function rsi(c,n){const o=new Array(c.length).fill(50);let au=0,ad=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],u=Math.max(d,0),w=Math.max(-d,0);if(i<=n){au+=u/n;ad+=w/n;if(i===n)o[i]=ad?100-100/(1+au/ad):100;continue}au=(au*(n-1)+u)/n;ad=(ad*(n-1)+w)/n;o[i]=ad?100-100/(1+au/ad):100}return o}
function atr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
function sd(a,n){const m=sma(a,n),o=new Array(a.length).fill(null);for(let i=n-1;i<a.length;i++){let s=0;for(let j=i-n+1;j<=i;j++)s+=(a[j]-m[i])**2;o[i]=Math.sqrt(s/n)}return o}
function supert(B,A,n,m){const o=new Array(B.length).fill(0);let up=0,dn=0,dir=1;for(let i=1;i<B.length;i++){const h=(B[i].high+B[i].low)/2,u=h+m*A[i],d=h-m*A[i];up=(u<up||B[i-1].close>up)?u:up;dn=(d>dn||B[i-1].close<dn)?d:dn;if(B[i].close>up)dir=1;else if(B[i].close<dn)dir=-1;o[i]=dir}return o}
function prep(B){const C=B.map(b=>b.close);const X={C,A:atr(B,14),E20:ema(C,20),E50:ema(C,50),E200:ema(C,200),S200:sma(C,200),S5:sma(C,5),R2:rsi(C,2),R14:rsi(C,14),M20:sma(C,20),SD:sd(C,20),ST:supert(B,atr(B,10),10,3)};
  X.hh=(i,n)=>{let m=-1e18;for(let k=i-n;k<i;k++)m=Math.max(m,B[k].high);return m};X.ll=(i,n)=>{let m=1e18;for(let k=i-n;k<i;k++)m=Math.min(m,B[k].low);return m};return X}
// generic: sig(i) on closed bar i -> {d, sl, tp?, exit(j)->bool (on close), trail(j)->newSL, maxH}; entry next open
function run(B,X,sig,t0){const T=[];let busy=-1;for(let i=210;i<B.length-1;i++){if(i<=busy)continue;const s=sig(B,X,i);if(!s)continue;const e=B[i+1].open,d=s.d;let sl=s.sl;if(d>0?sl>=e:sl<=e)continue;const risk=Math.abs(e-sl);const tp=s.rr?e+d*s.rr*risk:null;
  let ex=null,j=i+1;for(;j<B.length&&j<=i+s.maxH;j++){const c=B[j];if(d>0?c.low<=sl:c.high>=sl){ex=Math.min(Math.max(sl,c.low),c.high);if(d>0&&c.open<sl)ex=c.open;if(d<0&&c.open>sl)ex=c.open;break}if(tp!=null&&(d>0?c.high>=tp:c.low<=tp)){ex=tp;break}if(s.exit&&s.exit(j)){ex=c.close;break}if(s.trail){const n=s.trail(j);if(n!=null&&(d>0?n>sl:n<sl))sl=n}}
  if(ex==null){if(j>=B.length){j=B.length-1;ex=B[j].close;if(B[i].time>=t0)T.push({t:B[i].time,pct:d*(ex-e)/e*100-COST,bars:j-i,open:1});busy=j;continue}j=Math.min(j,B.length-1);ex=B[j].close}
  T.push({t:B[i].time,pct:d*(ex-e)/e*100-COST,bars:j-i});busy=j}return T}
const ST={
 rsi2:(p)=>(B,X,i)=>{const c=X.C[i];if(X.S200[i]==null)return null;if(c>X.S200[i]&&X.R2[i]<p.lo)return{d:1,sl:c-p.k*X.A[i],exit:j=>X.C[j]>X.S5[j],maxH:p.h};if(p.sh&&c<X.S200[i]&&X.R2[i]>100-p.lo)return{d:-1,sl:c+p.k*X.A[i],exit:j=>X.C[j]<X.S5[j],maxH:p.h};return null},
 don:(p)=>(B,X,i)=>{const c=X.C[i],H=X.hh(i,p.n),L=X.ll(i,p.n);if(c>H&&(!p.tr||c>X.E200[i]))return{d:1,sl:X.ll(i+1,p.x),trail:j=>X.ll(j+1,p.x),maxH:p.h};if(p.sh&&c<L&&(!p.tr||c<X.E200[i]))return{d:-1,sl:X.hh(i+1,p.x),trail:j=>X.hh(j+1,p.x),maxH:p.h};return null},
 ema:(p)=>(B,X,i)=>{const up=X.E20[i]>X.E50[i]&&X.E20[i-1]<=X.E50[i-1],dn=X.E20[i]<X.E50[i]&&X.E20[i-1]>=X.E50[i-1],c=X.C[i];if(up&&(!p.tr||c>X.E200[i]))return{d:1,sl:c-p.k*X.A[i],exit:j=>X.E20[j]<X.E50[j],maxH:p.h};if(p.sh&&dn&&(!p.tr||c<X.E200[i]))return{d:-1,sl:c+p.k*X.A[i],exit:j=>X.E20[j]>X.E50[j],maxH:p.h};return null},
 st:(p)=>(B,X,i)=>{const c=X.C[i];if(X.ST[i]===1&&X.ST[i-1]===-1&&(!p.tr||c>X.E200[i]))return{d:1,sl:c-p.k*X.A[i],exit:j=>X.ST[j]===-1,maxH:p.h};if(p.sh&&X.ST[i]===-1&&X.ST[i-1]===1&&(!p.tr||c<X.E200[i]))return{d:-1,sl:c+p.k*X.A[i],exit:j=>X.ST[j]===1,maxH:p.h};return null},
 pull:(p)=>(B,X,i)=>{const b=B[i],c=X.C[i],up=X.E20[i]>X.E50[i]&&X.E50[i]>X.E200[i],dn=X.E20[i]<X.E50[i]&&X.E50[i]<X.E200[i];if(up&&b.low<=X.E20[i]&&c>X.E20[i]&&c>b.open)return{d:1,sl:Math.min(X.ll(i+1,3),c-X.A[i]),rr:p.rr,maxH:p.h};if(p.sh&&dn&&b.high>=X.E20[i]&&c<X.E20[i]&&c<b.open)return{d:-1,sl:Math.max(X.hh(i+1,3),c+X.A[i]),rr:p.rr,maxH:p.h};return null},
 bbr:(p)=>(B,X,i)=>{if(X.SD[i]==null)return null;const c=X.C[i],lo=X.M20[i]-2*X.SD[i],hi=X.M20[i]+2*X.SD[i];if(c<lo&&c>X.E200[i])return{d:1,sl:c-p.k*X.A[i],exit:j=>X.C[j]>X.M20[j],maxH:p.h};if(p.sh&&c>hi&&c<X.E200[i])return{d:-1,sl:c+p.k*X.A[i],exit:j=>X.C[j]<X.M20[j],maxH:p.h};return null},
 dn3:(p)=>(B,X,i)=>{const c=X.C[i];if(X.S200[i]==null)return null;if(c>X.S200[i]&&X.C[i]<X.C[i-1]&&X.C[i-1]<X.C[i-2]&&X.C[i-2]<X.C[i-3])return{d:1,sl:c-p.k*X.A[i],exit:j=>X.C[j]>B[j-1].high,maxH:p.h};return null}};
function grid(tf){const G=[],H=tf==='1d'?1:6;/* bars per day */
 for(const lo of [5,10])for(const sh of [0,1])for(const k of [2,3])G.push([`RSI2 pullback <${lo} SL${k}ATR ${sh?'L+S':'Long'}`,ST.rsi2({lo,sh,k,h:10*H})]);
 for(const [n,x] of [[20,10],[55,20],[10,5]])for(const tr of [0,1])for(const sh of [0,1])G.push([`Donchian ${n}/${x} ${tr?'EMA200':'-'} ${sh?'L+S':'Long'}`,ST.don({n,x,tr,sh,h:120*H})]);
 for(const tr of [0,1])for(const sh of [0,1])G.push([`EMA 20/50 cross ${tr?'EMA200':'-'} ${sh?'L+S':'Long'}`,ST.ema({tr,sh,k:3,h:120*H})]);
 for(const tr of [0,1])for(const sh of [0,1])G.push([`Supertrend 10,3 ${tr?'EMA200':'-'} ${sh?'L+S':'Long'}`,ST.st({tr,sh,k:3,h:120*H})]);
 for(const rr of [1.5,2,3])for(const sh of [0,1])G.push([`EMA20 pullback T${rr}R ${sh?'L+S':'Long'}`,ST.pull({rr,sh,h:30*H})]);
 for(const sh of [0,1])G.push([`BB mean-revert (trend ke saath) ${sh?'L+S':'Long'}`,ST.bbr({sh,k:3,h:10*H})]);
 G.push(['3 din girawat → BUY (SMA200 upar)',ST.dn3({k:3,h:5*H})]);return G}
function stat(T,y1){const n=T.length;if(!n)return null;const w=T.filter(x=>x.pct>0).length,s=T.reduce((a,x)=>a+x.pct,0),gp=T.filter(x=>x.pct>0).reduce((a,x)=>a+x.pct,0),gl=-T.filter(x=>x.pct<=0).reduce((a,x)=>a+x.pct,0);let eq=0,pk=0,dd=0;T.forEach(x=>{eq+=x.pct;pk=Math.max(pk,eq);dd=Math.max(dd,pk-eq)});
  return{n,w:w/n*100,av:s/n,tot:s,pf:gl?gp/gl:99,dd,hold:T.reduce((a,x)=>a+x.bars,0)/n}}
const f=(nm,r,bpd)=>r?`${nm.padEnd(40)} ${String(r.n).padStart(4)} trade | win ${r.w.toFixed(0).padStart(3)}% | avg ${r.av.toFixed(2).padStart(6)}% | kul ${r.tot.toFixed(1).padStart(7)}% | PF ${r.pf.toFixed(2)} | maxDD ${r.dd.toFixed(1)}% | hold ${(r.hold/bpd).toFixed(1)} din`:nm.padEnd(40)+' 0';
(async()=>{const now=Math.floor(Date.now()/1000),Y1=now-365*86400,Y0=now-730*86400;
 for(const sym of SYMS){const H1=await hist(sym,DAYS);console.log(`\n\n###### ${sym}: ${H1.length} 1h bars, ${H1.length?new Date(H1[0].time*1000).toISOString().slice(0,10):''} se`);
  for(const tf of ['4h','1d']){const B=agg(H1,tf==='4h'?14400:86400),X=prep(B),bpd=tf==='4h'?6:1;const bh=(()=>{const a=B.find(b=>b.time>=Y1),z=B[B.length-1];return a?((z.close-a.open)/a.open*100).toFixed(1):'-'})();
   console.log(`\n=== ${sym} ${tf} — PICHHLA 1 SAAL (kharcha ${COST}%/trade) · buy&hold ${bh}% ===`);const rows=[];
   for(const [nm,sig] of grid(tf)){const T=run(B,X,sig,0),a=T.filter(x=>x.t>=Y1),b=T.filter(x=>x.t>=Y0&&x.t<Y1);rows.push({nm,a:stat(a),b:stat(b)})}
   rows.filter(r=>r.a).sort((x,y)=>y.a.tot-x.a.tot).forEach(r=>console.log(f(r.nm,r.a,bpd)+'  || pichhla saal: '+(r.b?`${r.b.n}tr win ${r.b.w.toFixed(0)}% kul ${r.b.tot.toFixed(1)}%`:'-')))}}
})();
