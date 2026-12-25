// Big Volume Candle (5m) backtest (ULTA run): hari moti volume candle -> uske HIGH ke upar BUY, laal -> LOW ke neeche SELL. 180 din, 15 coins (Delta)
const COINS=['BTCUSD','ETHUSD','SOLUSD','XRPUSD','DOGEUSD','BNBUSD','ADAUSD','AVAXUSD','LINKUSD','SUIUSD','LTCUSD','DOTUSD','TRXUSD','BCHUSD','NEARUSD'],DAYS=+(process.env.DAYS||180),COST=0.1;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function hist(sym,res,days){const sec=300,end=Math.floor(Date.now()/1000),st0=end-days*86400,step=sec*1900;let all=[];
  for(let a=st0;a<end;a+=step){for(let t=0;t<3;t++){try{const r=await fetch(`https://api.india.delta.exchange/v2/history/candles?resolution=${res}&symbol=${sym}&start=${a}&end=${Math.min(end,a+step)}`);if(r.ok){const j=await r.json();all=all.concat(j.result||[]);break}}catch(e){}await sleep(500)}await sleep(100)}
  const m=new Map();all.forEach(c=>m.set(+c.time,{time:+c.time,open:+c.open,high:+c.high,low:+c.low,close:+c.close,volume:+c.volume||0}));return[...m.values()].sort((a,b)=>a.time-b.time).filter(b=>b.close>0)}
const ema=(a,n)=>{const k=2/(n+1),o=[];let e=a[0];a.forEach((v,i)=>{e=i?v*k+e*(1-k):v;o.push(e)});return o};
function atr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
function pvLv(H,L,C){const P=(H+L+C)/3,g=H-L;return[P,2*P-L,2*P-H,P+g,P-g,2*P+(H-2*L),2*P-(2*H-L),3*P+(H-3*L),3*P-(3*H-L),4*P+(H-4*L),4*P-(4*H-L)]}
const wk=t=>Math.floor((t-345600)/604800)*604800+345600;
function prep(B){const n=B.length,V=B.map(b=>b.volume),C=B.map(b=>b.close),A=atr(B,14),E=ema(C,200),va=new Array(n).fill(0);let s=0;for(let i=0;i<n;i++){s+=V[i];if(i>=20)s-=V[i-20];va[i]=i>=20?(s-V[i])/19:0}
  // weekly pivots (pichhle hafte se)
  const W=[];for(const b of B){const t=wk(b.time),l=W[W.length-1];if(l&&l.t===t){l.h=Math.max(l.h,b.high);l.l=Math.min(l.l,b.low);l.c=b.close}else W.push({t,h:b.high,l:b.low,c:b.close})}
  const LV={};for(let i=1;i<W.length;i++)LV[W[i].t]=pvLv(W[i-1].h,W[i-1].l,W[i-1].c);
  const HR=[];for(const b of B){const t=Math.floor(b.time/3600)*3600,l=HR[HR.length-1];if(l&&l.t===t){l.h=Math.max(l.h,b.high);l.l=Math.min(l.l,b.low);l.c=b.close}else HR.push({t,h:b.high,l:b.low,c:b.close})}
  const LH={};for(let i=1;i<HR.length;i++)LH[HR[i].t]=pvLv(HR[i-1].h,HR[i-1].l,HR[i-1].c);
  return{V,A,E,va,LV,LH}}
function sim(B,X,o){const T=[],n=B.length;let busy=-1;
  for(let i=220;i<n-2;i++){if(i<=busy)continue;const b=B[i],v=b.volume;if(o.k&&!(X.va[i]>0&&v>=o.k*X.va[i]))continue;const g=b.close>b.open,rd=b.close<b.open;if(!g&&!rd)continue;
    let LVd=0;if(o.lvl){const lv=X.LH[Math.floor(b.time/3600)*3600];if(!lv)continue;const Rs=o.lvS==='12'?[lv[1],lv[3]]:[lv[1],lv[3],lv[5]],Ss=o.lvS==='12'?[lv[2],lv[4]]:[lv[2],lv[4],lv[6]];
      if(o.lvl==='bounce'){if(Ss.some(x=>b.low<=x&&b.close>x&&g))LVd=1;else if(Rs.some(x=>b.high>=x&&b.close<x&&rd))LVd=-1}
      else{if(Rs.some(x=>b.open<x&&b.close>x&&g))LVd=1;else if(Ss.some(x=>b.open>x&&b.close<x&&rd))LVd=-1}
      if(!LVd)continue}
    const rng=b.high-b.low;if(rng<=0||(!o.lvl&&Math.abs(b.close-b.open)<o.body*rng))continue;if(o.minR&&rng<o.minR*X.A[i])continue;
    let d=o.lvl?LVd:(g?1:-1);if(o.fade)d=-d;
    if(o.trend&&(d>0?b.close<X.E[i]:b.close>X.E[i]))continue;
    if(o.ph){const lv=X.LH[Math.floor(b.time/3600)*3600];if(!lv)continue;const L7=o.ph===2?lv.slice(1,7):lv.slice(0,7),tol=b.close*0.0005;const hit=L7.filter(x=>x>=b.low-tol&&x<=b.high+tol);if(!hit.length)continue;
      if(o.rej){const x=hit[0];if(g?!(b.close<x):!(b.close>x)){}}}
    if(o.pv){const lv=X.LV[wk(b.time)];if(!lv)continue;const tol=b.close*0.003;if(!lv.some(x=>x>=b.low-tol&&x<=b.high+tol))continue}
    let ent=null,ei=-1,sl;
    if(o.mode==='close'){ent=b.close;ei=i;sl=d>0?b.low:b.high}
    else{const lvl=d>0?b.high:b.low;sl=d>0?b.low:b.high;for(let j=i+1;j<=Math.min(n-1,i+o.wait);j++){const c=B[j];if(d>0?c.low<=sl:c.high>=sl)break;if(d>0?c.high>lvl:c.low<lvl){ent=d>0?Math.max(lvl,c.open):Math.min(lvl,c.open);ei=j;break}}}
    if(ent==null)continue;const risk=Math.abs(ent-sl);if(risk<=0||risk/ent>0.05)continue;const tp=ent+d*o.rr*risk;let ex=null,xj=ei;
    for(let j=ei+(o.mode==='close'?1:0);j<n&&j<=ei+o.hold;j++){const c=B[j];xj=j;const hs=d>0?c.low<=sl:c.high>=sl,ht=d>0?c.high>=tp:c.low<=tp;if(j===ei&&o.mode!=='close'){if(hs){ex=sl;break}if(ht&&(d>0?c.close>=tp:c.close<=tp)){ex=tp;break}continue}if(hs){ex=sl;break}if(ht){ex=tp;break}}
    if(ex==null)ex=B[xj].close;const pct=d*(ex-ent)/ent*100-COST;T.push({t:b.time,pct,R:d*(ex-ent)/risk,risk:risk/ent*100});busy=xj}
  return T}
function stat(T,t0,tm){const f=x=>x.toFixed(2);if(!T.length)return'0';const w=T.filter(x=>x.pct>0).length,s=T.reduce((a,x)=>a+x.pct,0),h1=T.filter(x=>x.t<tm),h2=T.filter(x=>x.t>=tm),av=a=>a.length?f(a.reduce((p,x)=>p+x.pct,0)/a.length):'-';
  let eq=0,pk=0,dd=0;T.slice().sort((a,b)=>a.t-b.t).forEach(x=>{eq+=x.pct;pk=Math.max(pk,eq);dd=Math.max(dd,pk-eq)});
  return `${String(T.length).padStart(5)} | win ${f(w/T.length*100)}% | avg ${f(s/T.length)}% | total ${f(s)}% | maxDD ${f(dd)}% | risk ${f(T.reduce((a,x)=>a+x.risk,0)/T.length)}% | h1 ${av(h1)} h2 ${av(h2)}`}
(async()=>{const D={};for(const c of COINS){D[c]=await hist(c,'5m',DAYS);console.log(c,D[c].length,'bars')}
  const X={};for(const c of COINS)X[c]=prep(D[c]);let t0=Infinity,t1=-Infinity;for(const c of COINS){const B=D[c];if(B.length){t0=Math.min(t0,B[0].time);t1=Math.max(t1,B[B.length-1].time)}}const tm=(t0+t1)/2;
  const base={k:0,body:0.5,mode:'brk',wait:3,rr:2,hold:72,trend:0,pv:0,ph:0,fade:0,minR:0,lvl:'bounce',lvS:'123'};
  console.log(`\n${DAYS} din, ${COINS.length} coins, 5m, cost ${COST}% per trade. Hourly pivot S/R. Hold max 6 ghante. gross = bina kharche\n`);
  const rows=[];
  for(const lvl of ['bounce','break'])for(const minR of [0,1.5,2,3])for(const k of [0,3,5,8])for(const rr of [2,3,4]){const o={...base,lvl,minR,k,rr};let T=[];for(const c of COINS)T=T.concat(sim(D[c],X[c],o));
    if(!T.length)continue;const av=T.reduce((a,x)=>a+x.pct,0)/T.length,w=T.filter(x=>x.pct>0).length/T.length*100,h1=T.filter(x=>x.t<tm),h2=T.filter(x=>x.t>=tm),a1=h1.length?h1.reduce((a,x)=>a+x.pct,0)/h1.length:0,a2=h2.length?h2.reduce((a,x)=>a+x.pct,0)/h2.length:0;
    const coinsPlus=COINS.filter(c=>{const t=T.filter(x=>x.c===c);return t.length&&t.reduce((a,x)=>a+x.pct,0)>0}).length;
    rows.push({nm:`${lvl==='bounce'?'BOUNCE':'BREAK '} range>=${minR}ATR vol>=${k}x T${rr}R`,n:T.length,w,av,g:av+COST,a1,a2,risk:T.reduce((a,x)=>a+x.risk,0)/T.length,tot:T.reduce((a,x)=>a+x.pct,0)})}
  const f=r=>`${r.nm.padEnd(38)} ${String(r.n).padStart(6)} | win ${r.w.toFixed(1)}% | avg ${r.av.toFixed(3)}% | gross ${r.g.toFixed(3)}% | h1 ${r.a1.toFixed(3)} h2 ${r.a2.toFixed(3)} | risk ${r.risk.toFixed(2)}% | total ${r.tot.toFixed(1)}%`;
  console.log('--- SAB (bounce pehle, phir breakout) ---');rows.forEach(r=>console.log(f(r)));
  console.log('\n--- TOP 15 (avg after cost, kam se kam 150 trades) ---');rows.filter(r=>r.n>=150).sort((a,b)=>b.av-a.av).slice(0,15).forEach(r=>console.log(f(r)));
  // best ka per coin
  const best=rows.filter(r=>r.n>=150).sort((a,b)=>b.av-a.av)[0];if(best){const m=/(\w+)\s+range>=([\d.]+)ATR vol>=(\d+)x T(\d+)R/.exec(best.nm);const o={...base,lvl:m[1]==='BOUNCE'?'bounce':'break',minR:+m[2],k:+m[3],rr:+m[4]};console.log('\nBEST per coin: '+best.nm);for(const c of COINS)console.log(c.padEnd(9),stat(sim(D[c],X[c],o),t0,tm))}
})();
