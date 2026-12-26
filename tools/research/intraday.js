// INTRADAY research: 5m/15m/1h, har trade max 24 ghante. BTC + Gold(PAXG) + ETH + SOL. TRAIN < 2024-07-01, TEST baad mein. Kharcha COST%/trade. R = SL doori.
// Filter 'H4' = sirf 4H trend ki disha (4H Supertrend(14,4) + 4H EMA200, sirf poori bani 4H candle).
const COST=+(process.env.COST||0.1);let SPLIT=Date.UTC(2024,6,1)/1000;const TFS=(process.env.TFS||'15m,1h,5m').split(',');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const SEC={'1m':60,'5m':300,'15m':900,'1h':3600,'4h':14400};
async function kl(sym,iv,startMs){const sec=SEC[iv],end=Date.now();let t=startMs,all=[];while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}if(!Array.isArray(j)||!j.length)break;for(const k of j)all.push({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]});t=j[j.length-1][0]+sec*1000;await sleep(25)}
  return all.filter(b=>b.time+sec<=end/1000)}
const ema=(a,n)=>{const k=2/(n+1),o=new Array(a.length);let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[i];o[i]=e}return o};
const sma=(a,n)=>{const o=new Array(a.length).fill(null);let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(i>=n)s-=a[i-n];if(i>=n-1)o[i]=s/n}return o};
function rsi(c,n){const o=new Array(c.length).fill(50);let au=0,ad=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],u=Math.max(d,0),w=Math.max(-d,0);if(i<=n){au+=u/n;ad+=w/n;if(i===n)o[i]=ad?100-100/(1+au/ad):100;continue}au=(au*(n-1)+u)/n;ad=(ad*(n-1)+w)/n;o[i]=ad?100-100/(1+au/ad):100}return o}
function atr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
function supertrend(B,n,m){const A=atr(B,n),o=new Array(B.length).fill(null),dir=new Array(B.length).fill(1);let ub=0,lb=0;for(let i=1;i<B.length;i++){const hl=(B[i].high+B[i].low)/2,u=hl+m*A[i],l=hl-m*A[i];ub=(u<ub||B[i-1].close>ub)?u:ub;lb=(l>lb||B[i-1].close<lb)?l:lb;dir[i]=dir[i-1];if(dir[i]===1&&B[i].close<lb)dir[i]=-1;else if(dir[i]===-1&&B[i].close>ub)dir[i]=1;o[i]=dir[i]===1?lb:ub}return{line:o,dir}}
function rollHL(B,n){const H=new Array(B.length).fill(null),L=new Array(B.length).fill(null);for(let i=n;i<B.length;i++){let h=-1e18,l=1e18;for(let k=i-n;k<i;k++){if(B[k].high>h)h=B[k].high;if(B[k].low<l)l=B[k].low}H[i]=h;L[i]=l}return{H,L}}
function prep(B,H4,sec){const n=B.length,C=B.map(b=>b.close),X={C,A:atr(B,14),E20:ema(C,20),E50:ema(C,50),E200:ema(C,200),S5:sma(C,5),R2:rsi(C,2)};X.ST=supertrend(B,10,3);X.D20=rollHL(B,20);
  // 4H trend: poori bani 4H candle ka (ST(14,4) dir, close vs EMA200)
  const s4=supertrend(H4,14,4),e4=ema(H4.map(b=>b.close),200);X.HT=new Int8Array(n);let k=-1;for(let i=0;i<n;i++){const t=B[i].time+sec;while(k+1<H4.length&&H4[k+1].time+14400<=t)k++;if(k<200){X.HT[i]=0;continue}const up=s4.dir[k]>0&&H4[k].close>e4[k],dn=s4.dir[k]<0&&H4[k].close<e4[k];X.HT[i]=up?1:dn?-1:0}
  // daily VWAP (UTC din) + Asia range (00-08 UTC) + NY ORB (pehle 30 min after 13:30/14:30 UTC)
  X.VW=new Array(n).fill(null);X.AH=new Array(n).fill(null);X.AL=new Array(n).fill(null);let d0=-1,pv=0,vv=0,ah=-1e18,al=1e18;
  for(let i=0;i<n;i++){const t=B[i].time,d=Math.floor(t/86400),h=(t%86400)/3600;if(d!==d0){d0=d;pv=0;vv=0;ah=-1e18;al=1e18}const tp=(B[i].high+B[i].low+B[i].close)/3,v=B[i].volume||1;pv+=tp*v;vv+=v;X.VW[i]=pv/vv;if(h<8){ah=Math.max(ah,B[i].high);al=Math.min(al,B[i].low)}else{X.AH[i]=ah;X.AL[i]=al}}
  return X}
function run(B,X,cfg,mh){const n=B.length,T=[];let pos=null;
  for(let i=210;i<n-1;i++){const q=B[i];
    if(pos){if(pos.d>0?q.low<=pos.st:q.high>=pos.st){fin(pos.d>0?Math.min(q.open,pos.st):Math.max(q.open,pos.st))}
      else if(pos.tp&&(pos.d>0?q.high>=pos.tp:q.low<=pos.tp)){fin(pos.d>0?Math.max(q.open,pos.tp):Math.min(q.open,pos.tp))}
      else{if(cfg.trail){const ns=cfg.trail(i,pos);if(ns!=null&&pos.d*(ns-pos.st)>0&&pos.d*(q.close-ns)>0)pos.st=ns}
        if((cfg.exit&&cfg.exit(i,pos))||i-pos.i>=mh||(cfg.eod&&cfg.eod(i,pos))){fin(B[i+1].open)}}
      if(pos){pos.hi=Math.max(pos.hi,q.high);pos.lo=Math.min(pos.lo,q.low)}}
    if(!pos){const s=cfg.ent(i);if(s&&s.d){const e=B[i+1].open,sl=s.sl;if(s.d*(e-sl)>0&&Math.abs(e-sl)/e>0.0005&&Math.abs(e-sl)/e<0.1){pos={d:s.d,e,st:sl,sl0:sl,i:i+1,t:B[i+1].time,tp:s.tpR?e+s.d*s.tpR*Math.abs(e-sl):null,hi:e,lo:e}}}}}
  return T;function fin(px){const ret=pos.d*(px-pos.e)/pos.e*100-COST,risk=Math.abs(pos.e-pos.sl0)/pos.e*100;T.push({t:pos.t,ret,R:ret/risk,risk});pos=null}}
function fams(B,X,sec){const F=[],C=X.C,A=X.A,hr=i=>(B[i].time%86400)/3600;
  for(const flt of ['-','H4'])for(const side of ['L','LS']){const ok=(d,i)=>(side==='LS'||d>0)&&(flt==='-'||X.HT[i]===d);const tag=` ${flt==='H4'?'+4Htrend':''} ${side}`;
    F.push([`1 Supertrend(10,3) flip, exit flip${tag}`,{ent:i=>{if(X.ST.dir[i]===X.ST.dir[i-1])return null;const d=X.ST.dir[i];return ok(d,i)?{d,sl:X.ST.line[i]}:null},exit:(i,p)=>X.ST.dir[i]!==p.d,trail:(i,p)=>X.ST.dir[i]===p.d?X.ST.line[i]:null}]);
    for(const tp of [1.5,2])F.push([`2 EMA20 pullback (20>50) TP${tp}R${tag}`,{ent:i=>{const b=B[i];if(X.E20[i]>X.E50[i]&&b.low<=X.E20[i]&&C[i]>X.E20[i]&&C[i]>b.open&&ok(1,i))return{d:1,sl:Math.min(b.low,C[i]-1.5*A[i]),tpR:tp};if(X.E20[i]<X.E50[i]&&b.high>=X.E20[i]&&C[i]<X.E20[i]&&C[i]<b.open&&ok(-1,i))return{d:-1,sl:Math.max(b.high,C[i]+1.5*A[i]),tpR:tp};return null}}]);
    for(const k of [2,3])F.push([`3 Donchian20 breakout trail${k}ATR${tag}`,{ent:i=>{if(C[i]>X.D20.H[i]&&C[i-1]<=X.D20.H[i-1]&&ok(1,i))return{d:1,sl:C[i]-k*A[i]};if(C[i]<X.D20.L[i]&&C[i-1]>=X.D20.L[i-1]&&ok(-1,i))return{d:-1,sl:C[i]+k*A[i]};return null},trail:(i,p)=>p.d>0?p.hi-k*A[i]:p.lo+k*A[i]}]);
    if(sec<=900){const used=new Set();F.push([`4 Asia range (5:30-13:30 IST) breakout TP2R, din ke ant tak${tag}`,{ent:i=>{const h=hr(i);if(h<8||h>=16||X.AH[i]==null)return null;const d0=Math.floor(B[i].time/86400);if(used.has(d0))return null;let d=0;if(C[i]>X.AH[i]&&C[i-1]<=X.AH[i])d=1;else if(C[i]<X.AL[i]&&C[i-1]>=X.AL[i])d=-1;if(!d||!ok(d,i))return null;used.add(d0);const sl=d>0?Math.max(X.AL[i],C[i]-2*A[i]):Math.min(X.AH[i],C[i]+2*A[i]);return{d,sl,tpR:2}},eod:(i,p)=>hr(i+1)<0.01}]);}
    F.push([`5 VWAP pullback TP2R${tag}`,{ent:i=>{const b=B[i],v=X.VW[i];if(hr(i)<2)return null;if(C[i]>v&&b.low<=v&&C[i]>b.open&&X.E20[i]>X.E50[i]&&ok(1,i))return{d:1,sl:Math.min(b.low,C[i]-1.2*A[i]),tpR:2};if(C[i]<v&&b.high>=v&&C[i]<b.open&&X.E20[i]<X.E50[i]&&ok(-1,i))return{d:-1,sl:Math.max(b.high,C[i]+1.2*A[i]),tpR:2};return null}}]);
    F.push([`6 RSI2 pullback exit SMA5${tag}`,{ent:i=>{if(X.R2[i]<10&&C[i]>X.E200[i]&&ok(1,i))return{d:1,sl:C[i]-2.5*A[i]};if(X.R2[i]>90&&C[i]<X.E200[i]&&ok(-1,i))return{d:-1,sl:C[i]+2.5*A[i]};return null},exit:(i,p)=>p.d>0?C[i]>X.S5[i]:C[i]<X.S5[i]}]);
    F.push([`7 Supertrend flip + 4H same disha, TP2R${tag}`,{ent:i=>{if(X.ST.dir[i]===X.ST.dir[i-1])return null;const d=X.ST.dir[i];return ok(d,i)&&X.HT[i]===d?{d,sl:X.ST.line[i],tpR:2}:null}}]);
  }
  return F}
function st(T){const n=T.length;if(!n)return{n:0,wr:0,avgR:0,sumR:0,pf:0,dd:0,avgP:0};const w=T.filter(x=>x.R>0),pf=w.reduce((a,x)=>a+x.R,0)/Math.max(1e-9,-T.filter(x=>x.R<=0).reduce((a,x)=>a+x.R,0));let eq=0,pk=0,dd=0;T.forEach(x=>{eq+=x.R;pk=Math.max(pk,eq);dd=Math.min(dd,eq-pk)});return{n,wr:w.length/n*100,avgR:eq/n,sumR:eq,pf,dd,avgP:T.reduce((a,x)=>a+x.ret,0)/n}}
const f=(s,days)=>s.n?`${String(s.n).padStart(5)}t ${(s.n/(days/30)).toFixed(0).padStart(3)}/mo ${s.wr.toFixed(0).padStart(3)}% ${s.avgR.toFixed(2).padStart(5)}R ${s.avgP.toFixed(2).padStart(5)}% PF${s.pf.toFixed(2).padStart(5)}`:'    0t'.padEnd(44);
(async()=>{console.log('COST',COST,'TFS',TFS.join(','));const SY=['BTCUSDT','PAXGUSDT','ETHUSDT','SOLUSDT'],S0={BTCUSDT:Date.UTC(2019,6,1),ETHUSDT:Date.UTC(2019,6,1),PAXGUSDT:Date.UTC(2020,8,1),SOLUSDT:Date.UTC(2020,9,1)},R={},now=Date.now()/1000;
  for(const sym of SY){const H4=await kl(sym,'4h',S0[sym]-86400e3*60);for(const tf of TFS){const st0=tf==='1m'?Date.UTC(2025,0,1):tf==='5m'?Date.UTC(2023,0,1):S0[sym];if(tf==='1m')SPLIT=Date.UTC(2026,0,1)/1000;const B=await kl(sym,tf,st0);const sec=SEC[tf],X=prep(B,H4,sec),mh=Math.round(86400/sec);console.log('data',sym,tf,B.length,new Date(B[0].time*1000).toISOString().slice(0,10));
    const dTr=(SPLIT-B[0].time)/86400,dTe=(now-SPLIT)/86400;
    for(const [nm,c] of fams(B,X,sec)){const T=run(B,X,c,mh);const k=tf.padEnd(3)+' | '+nm;(R[k]=R[k]||{})[sym]={tr:st(T.filter(x=>x.t<SPLIT)),te:st(T.filter(x=>x.t>=SPLIT)),dTr,dTe}}}}
  const rows=Object.entries(R).filter(([k,v])=>v.BTCUSDT&&v.PAXGUSDT).map(([k,v])=>({k,v,sc:Math.min(v.BTCUSDT.tr.avgR,v.PAXGUSDT.tr.avgR)*Math.sqrt(Math.min(v.BTCUSDT.tr.n,v.PAXGUSDT.tr.n)),sb:v.BTCUSDT.tr.avgR*Math.sqrt(v.BTCUSDT.tr.n),sg:v.PAXGUSDT.tr.avgR*Math.sqrt(v.PAXGUSDT.tr.n)}));
  const line=r=>{const v=r.v,o=s=>v[s]?`${v[s].te.avgR.toFixed(2)}R/${v[s].te.n}`:'-';return`TOP ${r.k.padEnd(62)}| BTC tr ${f(v.BTCUSDT.tr,v.BTCUSDT.dTr)} | BTC te ${f(v.BTCUSDT.te,v.BTCUSDT.dTe)} | GOLD tr ${f(v.PAXGUSDT.tr,v.PAXGUSDT.dTr)} | GOLD te ${f(v.PAXGUSDT.te,v.PAXGUSDT.dTe)} | ETH te ${o('ETHUSDT')} SOL te ${o('SOLUSDT')}`};
  console.log('\n===== TOP 25: BTC + GOLD dono (train) =====');rows.filter(r=>r.v.BTCUSDT.tr.n>=40&&r.v.PAXGUSDT.tr.n>=30).sort((a,b)=>b.sc-a.sc).slice(0,25).forEach(r=>console.log(line(r)));
  console.log('\n===== TOP 20: BTC (train) =====');rows.filter(r=>r.v.BTCUSDT.tr.n>=40).sort((a,b)=>b.sb-a.sb).slice(0,20).forEach(r=>console.log(line(r)));
  console.log('\n===== TOP 20: GOLD (train) =====');rows.filter(r=>r.v.PAXGUSDT.tr.n>=30).sort((a,b)=>b.sg-a.sg).slice(0,20).forEach(r=>console.log(line(r)));
  // 4H filter ka asar: same strategy bina filter vs filter
  console.log('\n===== 4H TREND FILTER KA ASAR (test avgR: bina → filter ke saath) =====');for(const [k,v] of Object.entries(R)){if(k.includes('+4Htrend'))continue;const k2=k.replace(/  (L|LS)$/,' +4Htrend $1');if(k2===k)continue;const w=R[k2];if(!w)continue;console.log('FLT',k.padEnd(66),['BTCUSDT','PAXGUSDT','ETHUSDT','SOLUSDT'].map(s=>v[s]&&w[s]?`${s.slice(0,4)} ${v[s].te.avgR.toFixed(2)}→${w[s].te.avgR.toFixed(2)}`:'').join(' | '))}
  const pos=rows.filter(r=>r.v.BTCUSDT.tr.n>=40&&r.v.BTCUSDT.tr.avgR>0.05);console.log('\nBTC train>0.05R:',pos.length,'| test bhi >0:',pos.filter(r=>r.v.BTCUSDT.te.avgR>0).length);const pg=rows.filter(r=>r.v.PAXGUSDT.tr.n>=30&&r.v.PAXGUSDT.tr.avgR>0.05);console.log('GOLD train>0.05R:',pg.length,'| test bhi >0:',pg.filter(r=>r.v.PAXGUSDT.te.avgR>0).length);
})();
