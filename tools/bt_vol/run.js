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
  const base={k:0,body:0.5,mode:'brk',wait:3,rr:1,hold:36,trend:0,pv:0,ph:0,fade:0,minR:0,lvl:'bounce',lvS:'123'};
  const V=[['== A) BOUNCE: 5m candle S1/S2/S3 ko chhu kar upar band (hari) -> HIGH ke upar BUY;  R ko chhu kar neeche band (laal) -> LOW ke neeche SELL. SL candle ka doosra sira',null],
    ['bounce, T1R',{}],['bounce, T1.5R',{rr:1.5}],['bounce, T2R',{rr:2}],['bounce + vol>=2x',{k:2}],['bounce + vol>=3x',{k:3}],['bounce sirf S1/S2,R1/R2',{lvS:'12'}],['bounce + EMA200 trend',{trend:1}],['bounce + range>=1ATR',{minR:1}],['bounce entry close par',{mode:'close'}],
    ['== B) BREAKOUT: 5m candle R1/R2/R3 ke upar band (hari) -> HIGH ke upar BUY;  S ke neeche band (laal) -> LOW ke neeche SELL',null],
    ['breakout, T1R',{lvl:'break'}],['breakout, T1.5R',{lvl:'break',rr:1.5}],['breakout, T2R',{lvl:'break',rr:2}],['breakout + vol>=2x',{lvl:'break',k:2}],['breakout + vol>=3x',{lvl:'break',k:3}],['breakout sirf R1/R2,S1/S2',{lvl:'break',lvS:'12'}],['breakout + EMA200 trend',{lvl:'break',trend:1}],['breakout + range>=1ATR',{lvl:'break',minR:1}],['breakout entry close par',{lvl:'break',mode:'close'}]];
  console.log(`\n${DAYS} din, ${COINS.length} coins, 5m, cost ${COST}% per trade (gross = bina kharche). Hourly pivot = pichhle 1H candle se (UTC ghanta)\n`);
  for(const [nm,ov] of V){if(!ov){console.log('\n'+nm);continue}const o={...base,...ov};let T=[];for(const c of COINS)T=T.concat(sim(D[c],X[c],o));const g=T.length?(T.reduce((a,x)=>a+x.pct,0)/T.length+COST).toFixed(3):'-';console.log(nm.padEnd(30),stat(T,t0,tm),'| gross',g)}
  for(const [nm,ov] of [['BOUNCE T1R',{}],['BREAKOUT T1R',{lvl:'break'}]]){console.log('\n'+nm+' per coin:');for(const c of COINS)console.log(c.padEnd(9),stat(sim(D[c],X[c],{...base,...ov}),t0,tm))}
})();
