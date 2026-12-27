// SUPPLY / DEMAND ZONE backtest (Leg-In → Base/UOC (boring candle) → Leg-Out → zone ka RETEST par entry)
// Supply (SELL): leg-out badi LAAL candle. Demand (BUY): leg-out badi HARI candle.
// Proximal (entry) = base candle(s) ka body edge; Distal (SL) = pattern ka highest high / lowest low (photo jaisa).
// Sirf FRESH zone: pehli baar wapas aane par limit entry; usse pehle distal ke paar close ho gaya to zone khatam.
// Ek bar mein SL+TP dono → SL (conservative). Entry wali bar mein SL chhua → SL.
const fs=require('fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));const SEC={'15m':900,'1h':3600,'2h':7200,'4h':14400,'1d':86400};
async function kl(sym,iv,days){const sec=SEC[iv],end=Date.now();let t=end-days*864e5,all=[];while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}if(!Array.isArray(j)||!j.length)break;for(const k of j)all.push({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],v:+k[5]});t=j[j.length-1][0]+sec*1000;await sleep(20)}return all.filter(b=>b.time+sec<=end/1000)}
function atr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
const ema=(a,n)=>{const k=2/(n+1),o=[];let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[i];o.push(e)}return o};
// NSE 1h → 2h (din ke andar 2-2 candle)
function agg2(B){const o=[];let cur=null,d=-1,c=0;for(const b of B){const dd=Math.floor((b.time+19800)/86400);if(dd!==d||c===2){if(cur)o.push(cur);cur={...b};d=dd;c=1}else{cur.high=Math.max(cur.high,b.high);cur.low=Math.min(cur.low,b.low);cur.close=b.close;cur.v+=b.v;c++}}if(cur)o.push(cur);return o}
// higher-TF trend (maturity): HTF candle = k chart candles; trend = HTF close vs HTF EMA20 (sirf poori bani HTF candle)
function htfTrend(B,k){const C=[],T=new Array(B.length).fill(0);let s=null,n=0,idx=[];for(let i=0;i<B.length;i++){if(!s){s={c:B[i].close};n=0}s.c=B[i].close;n++;if(n===k){C.push(s.c);idx.push(i);s=null}}const E=ema(C,20);let p=0;for(let i=0;i<B.length;i++){while(p<idx.length&&idx[p]<i)p++;const q=p-1;if(q>=20)T[i]=C[q]>E[q]?1:-1}return T}
const isBoring=(b,A,o)=>{const r=b.high-b.low,bd=Math.abs(b.close-b.open);return r>0&&bd<=o.boringBody*r&&r<=o.baseMaxR*A};
const isLeg=(b,A,k,d)=>{const r=b.high-b.low,bd=b.close-b.open;return r>0&&Math.abs(bd)>=k*A&&Math.abs(bd)>=0.5*r&&(d==null||Math.sign(bd)===d)};
function run(B,o){const A=atr(B,14),N=B.length,T=[];const HT=o.htf?htfTrend(B,o.htf):null;
  for(let i=20;i<N-2;i++){/* i = leg-out candle */const out=B[i],a=A[i-1];if(!a)continue;
    const dir=out.close>out.open?1:-1;   // +1 demand(BUY), -1 supply(SELL)
    if(!isLeg(out,a,o.outK,dir))continue;
    let nb=0;while(nb<o.maxBase&&i-1-nb>0&&isBoring(B[i-1-nb],a,o))nb++;if(nb<1)continue;
    const b0=i-nb,li=b0-1;const legIn=B[li];if(!isLeg(legIn,a,o.inK,null))continue;
    if(o.ratio&&Math.abs(out.close-out.open)<o.ratio*Math.abs(legIn.close-legIn.open))continue;  // Leg-Out body >= ratio x Leg-In body
    const inDir=legIn.close>legIn.open?1:-1;const kind=inDir===dir?'cont':'rev';if(o.kind&&o.kind!==kind)continue;
    const base=B.slice(b0,i);const bLo=Math.min(...base.map(b=>Math.min(b.open,b.close))),bHi=Math.max(...base.map(b=>Math.max(b.open,b.close)));
    if(o.vol){const vb=base.reduce((a,b)=>a+(b.v||0),0),pend=(out.v||0)-(legIn.v||0)-vb;let av=0;for(let q=i-20;q<i;q++)av+=(B[q].v||0);av/=20;
      if(!(out.v>0))continue;
      if(o.vol==='pos'&&!(pend>0))continue;if(o.vol==='neg'&&pend>0)continue;if(o.vol==='k'&&!(pend>=o.volK*av))continue}
    // leg-out ko base ke bahar close hona chahiye
    if(dir<0?out.close>=Math.min(...base.map(b=>b.low)):out.close<=Math.max(...base.map(b=>b.high)))continue;
    const pat=B.slice(li,i+1);const prox=dir<0?(o.proxWick?Math.min(...base.map(b=>b.low)):bLo):(o.proxWick?Math.max(...base.map(b=>b.high)):bHi);
    const dist=o.distBase?(dir<0?Math.max(...base.map(b=>b.high)):Math.min(...base.map(b=>b.low))):(dir<0?Math.max(...pat.map(b=>b.high)):Math.min(...pat.map(b=>b.low)));
    const zh=Math.abs(dist-prox);if(zh<=0)continue;
    if(HT&&o.htfF&&HT[i]!==dir)continue;
    if(o.cnt)o.cnt.z++;
    // retest dhoondo
    let away=false,j=i+1,e=null;
    for(;j<N&&j<=i+o.wait;j++){const b=B[j];
      const early=o.minWait&&j-i<=o.minWait;
      if(dir<0){if(b.low<=prox-o.awayZ*zh)away=true; if(b.close>dist)break; if(b.high>=prox&&(away||!o.awayZ)){if(early)break;if(b.open>=dist)break;e=Math.max(prox,b.open);break}}
      else{if(b.high>=prox+o.awayZ*zh)away=true; if(b.close<dist)break; if(b.low<=prox&&(away||!o.awayZ)){if(early)break;if(b.open<=dist)break;e=Math.min(prox,b.open);break}}}
    if(e==null)continue;
    if(o.cnt)o.cnt.rt++;
    const wt=j-i;
    const sl=dist-dir*o.buf*a,R=(e-sl)*dir;if(R<=0)continue;const tp=e+dir*o.rr*R,cost=e*o.cost/100;let x=null,k=j;
    for(;k<N&&k<j+o.hold;k++){const b=B[k];const hs=dir>0?b.low<=sl:b.high>=sl,ht=dir>0?b.high>=tp:b.low<=tp;if(hs){x=sl;break}if(k>j&&ht){x=tp;break}if(k===j&&ht&&(dir>0?b.close>=tp:b.close<=tp)){x=tp;break}}
    if(x==null){k=Math.min(N-1,j+o.hold-1);x=B[k].close}
    const p=(x-e)*dir-cost;T.push({t:B[j].time,dir,kind,r:p/R,pct:p/e*100,wt})}
  return T}
function st(T,cut){const f=a=>{const n=a.length;if(!n)return{n:0};const w=a.filter(x=>x.r>0).length;return{n,win:Math.round(w/n*100),avgR:+(a.reduce((s,x)=>s+x.r,0)/n).toFixed(3),avgPct:+(a.reduce((s,x)=>s+x.pct,0)/n).toFixed(2)}};
  return{all:f(T),train:f(T.filter(x=>x.t<cut)),test:f(T.filter(x=>x.t>=cut)),buy:f(T.filter(x=>x.dir>0)),sell:f(T.filter(x=>x.dir<0))}}
const BASE={outK:1.5,inK:1.0,maxBase:3,boringBody:0.5,baseMaxR:1.2,wait:300,buf:0.05,rr:2,hold:100,awayZ:2,cost:0.1};
const VAR=[['Aapka concept (Leg-In+UOC+Leg-Out, retest, SL distal, 1:2)',{}],
 ['Same, target 1:3',{rr:3}],['Same, target 1:1',{rr:1}],
 ['Sirf 1 UOC candle (photo jaisa)',{maxBase:1}],
 ['Leg-Out bahut tez (>=2 ATR)',{outK:2}],
 ['SL = sirf base ka high/low (chhota SL)',{distBase:1}],
 ['Sirf reversal zone (Rally-Base-Drop / Drop-Base-Rally)',{kind:'rev'}],
 ['Sirf continuation (Drop-Base-Drop / Rally-Base-Rally)',{kind:'cont'}],
 ['Maturity: bade TF ke trend ki disha mein hi',{htfF:1}],
 ['Maturity + Leg-Out >=2 ATR + 1:3',{htfF:1,outK:2,rr:3}]];
(async()=>{const res=[];const out=(mk,tf,nm,s)=>{res.push({mk,tf,nm,...s});console.log((mk+' '+tf).padEnd(18),nm.padEnd(60),'ALL',JSON.stringify(s.all),'TRAIN',JSON.stringify(s.train),'TEST',JSON.stringify(s.test),'BUY',JSON.stringify(s.buy),'SELL',JSON.stringify(s.sell))};
  // HTF multiplier (maturity photo): 5m→75m=15, 15m→1D(~96 crypto / 25 NSE), 1h/2h→Week, 1d→Month
  const crypto=[['BTCUSDT','BTC'],['PAXGUSDT','GOLD']],ctf=[['15m',730,96],['1h',1460,168],['2h',2900,84],['4h',2900,42]];
  for(const [s,nm] of crypto)for(const [tf,days,hk] of ctf){const B=await kl(s,tf,days);if(B.length<500)continue;const cut=B[Math.floor(B.length*0.6)].time;console.log('===',nm,tf,B.length,new Date(B[0].time*1000).toISOString().slice(0,10),'test from',new Date(cut*1000).toISOString().slice(0,10));
    for(const [v,x] of VAR)out(nm,tf,v,st(run(B,{...BASE,htf:hk,...x}),cut))}
  const nse=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const toB=a=>a.map(r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4],v:r[5]}));
  for(const [grp,keys] of [['NIFTY+BANKNIFTY',['NIFTY','BANKNIFTY']],['N50 STOCKS',Object.keys(nse).filter(k=>!/NIFTY/.test(k))]])
   for(const [tf,hk] of [['1h',35],['2h',18],['1d',21]]){const D=keys.map(k=>{const r=nse[k]&&nse[k][tf==='2h'?'1h':tf];if(!r||r.length<300)return null;let B=toB(r);if(tf==='2h')B=agg2(B);return B}).filter(Boolean);if(!D.length)continue;
    const all=D.flatMap(B=>B.map(b=>b.time)).sort((a,b)=>a-b),cut=all[Math.floor(all.length*0.6)];console.log('===',grp,tf,'symbols',D.length,'test from',new Date(cut*1000).toISOString().slice(0,10));
    for(const [v,x] of VAR){const T=[];D.forEach(B=>T.push(...run(B,{...BASE,htf:hk,hold:tf==='1d'?40:100,...x})));T.sort((a,b)=>a.t-b.t);out(grp,tf,v,st(T,cut))}}
  fs.mkdirSync('bt_out',{recursive:true});fs.writeFileSync('bt_out/sdz.json',JSON.stringify(res,null,1))})();
