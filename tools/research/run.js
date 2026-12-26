// Badi research: kai strategy family x params x TF, BTC + Gold (PAXG) + ETH/SOL (mazbooti jaanch)
// TRAIN: 2024-07-01 se pehle (setting chunne ke liye) · TEST: uske baad (sirf jaanch). Kharcha 0.1%/trade. Nateeja R mein (1R = SL doori).
const COST=+(process.env.COST||0.1),SPLIT=Date.UTC(2024,6,1)/1000;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const SEC={'1h':3600,'4h':14400,'1d':86400};
async function kl(sym,iv,startMs){const sec=SEC[iv],end=Date.now();let t=startMs,all=[];
  while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}
    if(!Array.isArray(j)||!j.length)break;all=all.concat(j);t=j[j.length-1][0]+sec*1000;await sleep(30)}
  return all.map(k=>({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]})).filter(b=>b.time*1000+sec*1000<=end)}
/* ---------- indicators ---------- */
const ema=(a,n)=>{const k=2/(n+1),o=new Array(a.length);let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[i];o[i]=e}return o};
const sma=(a,n)=>{const o=new Array(a.length).fill(null);let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(i>=n)s-=a[i-n];if(i>=n-1)o[i]=s/n}return o};
function stdev(a,n){const m=sma(a,n),o=new Array(a.length).fill(null);for(let i=n-1;i<a.length;i++){let s=0;for(let j=i-n+1;j<=i;j++)s+=(a[j]-m[i])**2;o[i]=Math.sqrt(s/n)}return o}
function rsi(c,n){const o=new Array(c.length).fill(50);let au=0,ad=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],u=Math.max(d,0),w=Math.max(-d,0);if(i<=n){au+=u/n;ad+=w/n;if(i===n)o[i]=ad?100-100/(1+au/ad):100;continue}au=(au*(n-1)+u)/n;ad=(ad*(n-1)+w)/n;o[i]=ad?100-100/(1+au/ad):100}return o}
function atr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
const hh=(B,n)=>{const o=new Array(B.length).fill(null);for(let i=n;i<B.length;i++){let m=-1e18;for(let k=i-n;k<i;k++)m=Math.max(m,B[k].high);o[i]=m}return o};// pichhli n candle (current chhod ke)
const ll=(B,n)=>{const o=new Array(B.length).fill(null);for(let i=n;i<B.length;i++){let m=1e18;for(let k=i-n;k<i;k++)m=Math.min(m,B[k].low);o[i]=m}return o};
function supertrend(B,n,m){const A=atr(B,n),o=new Array(B.length).fill(null),dir=new Array(B.length).fill(1);let ub=0,lb=0;for(let i=1;i<B.length;i++){const hl=(B[i].high+B[i].low)/2,u=hl+m*A[i],l=hl-m*A[i];ub=(u<ub||B[i-1].close>ub)?u:ub;lb=(l>lb||B[i-1].close<lb)?l:lb;dir[i]=dir[i-1];if(dir[i]===1&&B[i].close<lb)dir[i]=-1;else if(dir[i]===-1&&B[i].close>ub)dir[i]=1;o[i]=dir[i]===1?lb:ub}return{line:o,dir}}
function smma(a,n){const o=new Array(a.length).fill(null);let s=0;for(let i=0;i<a.length;i++){if(i<n){s+=a[i];if(i===n-1)o[i]=s/n;continue}o[i]=(o[i-1]*(n-1)+a[i])/n}return o}
function prep(B){const C=B.map(b=>b.close),X={C,A:atr(B,14),E20:ema(C,20),E50:ema(C,50),E100:ema(C,100),E200:ema(C,200),S20:sma(C,20),S5:sma(C,5),SD:stdev(C,20),R2:rsi(C,2),R14:rsi(C,14)};
  X.BU=X.S20.map((m,i)=>m==null?null:m+2*X.SD[i]);X.BL=X.S20.map((m,i)=>m==null?null:m-2*X.SD[i]);
  X.H20=hh(B,20);X.L20=ll(B,20);X.H55=hh(B,55);X.L55=ll(B,55);
  X.ST1=supertrend(B,10,3);X.ST2=supertrend(B,10,2);X.ST3=supertrend(B,14,4);
  // TTM squeeze: BB Keltner ke andar; run
  X.SQ=new Array(B.length).fill(0);for(let i=20;i<B.length;i++){const ins=X.BU[i]<X.E20[i]+1.5*X.A[i]&&X.BL[i]>X.E20[i]-1.5*X.A[i];X.SQ[i]=ins?(X.SQ[i-1]||0)+1:0}
  const md=B.map(b=>(b.high+b.low)/2),j=smma(md,13),t=smma(md,8),l=smma(md,5);X.JAW=B.map((_,i)=>i>=8?j[i-8]:null);X.TEE=B.map((_,i)=>i>=5?t[i-5]:null);X.LIP=B.map((_,i)=>i>=3?l[i-3]:null);
  return X}
/* ---------- engine ----------
 cfg: {ent(i)->{d, sl} | null, exit(i,pos)->bool (close par exit), trail(i,pos)->new stop|null, mh}  entry agli candle open par */
function run(B,X,cfg){const n=B.length,T=[];let pos=null;
  for(let i=210;i<n-1;i++){
    if(pos){const q=B[i];// stop check (is candle mein)
      if(pos.d>0?q.low<=pos.st:q.high>=pos.st){const px=pos.d>0?Math.min(q.open,pos.st):Math.max(q.open,pos.st);close(px,i);}
      else{ if(cfg.trail){const ns=cfg.trail(i,pos);if(ns!=null&&pos.d*(ns-pos.st)>0&&pos.d*(q.close-ns)>0)pos.st=ns}
        if(cfg.tp&&(pos.d>0?q.high>=pos.tp:q.low<=pos.tp)){close(pos.tp,i)}
        else if((cfg.exit&&cfg.exit(i,pos))||(cfg.mh&&i-pos.i>=cfg.mh)){close(B[i+1].open,i+1)}}}
    if(!pos){const s=cfg.ent(i);if(s&&s.d){const e=B[i+1].open,sl=s.sl;if(s.d*(e-sl)>0&&Math.abs(e-sl)/e<0.35){pos={d:s.d,e,st:sl,sl0:sl,i:i+1,t:B[i+1].time,tp:cfg.tpR?e+s.d*cfg.tpR*Math.abs(e-sl):null,hi:e,lo:e}}}}
    if(pos){pos.hi=Math.max(pos.hi,B[i].high);pos.lo=Math.min(pos.lo,B[i].low)}}
  return T;
  function close(px,k){const ret=pos.d*(px-pos.e)/pos.e*100-COST,risk=Math.abs(pos.e-pos.sl0)/pos.e*100;T.push({t:pos.t,ret,R:ret/risk,risk,bars:k-pos.i});pos=null}}
/* ---------- strategy families ---------- */
function fams(B,X,TF){const F=[],L=(nm,c)=>F.push([nm,c]);const C=X.C,A=X.A;
  for(const side of ['L','LS']){const ok=d=>side==='LS'||d>0;
    // A) Donchian breakout + ATR chandelier trail
    for(const [N,H,Lw] of [[20,X.H20,X.L20],[55,X.H55,X.L55]])for(const k of [2,3,4])for(const f of [0,1]){
      L(`A Donchian${N} trail${k}ATR${f?' +EMA200':''} ${side}`,{ent:i=>{if(C[i]>H[i]&&C[i-1]<=H[i-1]&&(!f||C[i]>X.E200[i]))return{d:1,sl:C[i]-k*A[i]};if(ok(-1)&&C[i]<Lw[i]&&C[i-1]>=Lw[i-1]&&(!f||C[i]<X.E200[i]))return{d:-1,sl:C[i]+k*A[i]};return null},trail:(i,p)=>p.d>0?p.hi-k*A[i]:p.lo+k*A[i]})}
    // B) EMA cross, exit opposite, SL k ATR
    for(const [a,b,fa,fb] of [[20,50,X.E20,X.E50],[50,200,X.E50,X.E200]])for(const k of [2,3])for(const tr of [0,1]){
      L(`B EMA${a}/${b} cross SL${k}ATR${tr?' trail':''} ${side}`,{ent:i=>{const up=fa[i]>fb[i]&&fa[i-1]<=fb[i-1],dn=fa[i]<fb[i]&&fa[i-1]>=fb[i-1];if(up)return{d:1,sl:C[i]-k*A[i]};if(dn&&ok(-1))return{d:-1,sl:C[i]+k*A[i]};return null},exit:(i,p)=>p.d>0?fa[i]<fb[i]:fa[i]>fb[i],trail:tr?(i,p)=>p.d>0?p.hi-k*A[i]:p.lo+k*A[i]:null})}
    // C) Supertrend flip
    for(const [nm,S] of [['10,3',X.ST1],['10,2',X.ST2],['14,4',X.ST3]])for(const f of [0,1]){
      L(`C Supertrend(${nm})${f?' +EMA200':''} ${side}`,{ent:i=>{const fl=S.dir[i]!==S.dir[i-1];if(!fl)return null;const d=S.dir[i];if(d<0&&!ok(-1))return null;if(f&&!(d*(C[i]-X.E200[i])>0))return null;return{d,sl:S.line[i]}},exit:(i,p)=>S.dir[i]!==p.d,trail:(i,p)=>S.dir[i]===p.d?S.line[i]:null})}
    // D) BB pullback trend mein (swing jaisa)
    for(const k of [2,3])for(const ex of ['mid','tp2'])
      L(`D BB pullback EMA200 SL${k}ATR exit ${ex} ${side}`,{ent:i=>{if(C[i]<X.BL[i]&&C[i]>X.E200[i])return{d:1,sl:C[i]-k*A[i]};if(ok(-1)&&C[i]>X.BU[i]&&C[i]<X.E200[i])return{d:-1,sl:C[i]+k*A[i]};return null},exit:ex==='mid'?(i,p)=>p.d>0?C[i]>X.S20[i]:C[i]<X.S20[i]:null,tpR:ex==='tp2'?2:null,mh:ex==='mid'?60:120});
    // E) RSI2 mean reversion trend mein
    for(const th of [5,10])L(`E RSI2<${th} EMA200 exit SMA5 ${side}`,{ent:i=>{if(X.R2[i]<th&&C[i]>X.E200[i])return{d:1,sl:C[i]-3*A[i]};if(ok(-1)&&X.R2[i]>100-th&&C[i]<X.E200[i])return{d:-1,sl:C[i]+3*A[i]};return null},exit:(i,p)=>p.d>0?C[i]>X.S5[i]:C[i]<X.S5[i],mh:20});
    // F) TTM squeeze breakout + trend
    for(const mb of [6,12])for(const k of [2,3])L(`F Squeeze${mb}+ breakout EMA50 trail${k}ATR ${side}`,{ent:i=>{if(X.SQ[i-1]<mb)return null;if(C[i]>X.BU[i-1]&&X.E20[i]>X.E50[i])return{d:1,sl:C[i]-k*A[i]};if(ok(-1)&&C[i]<X.BL[i-1]&&X.E20[i]<X.E50[i])return{d:-1,sl:C[i]+k*A[i]};return null},trail:(i,p)=>p.d>0?p.hi-k*A[i]:p.lo+k*A[i]});
    // G) Alligator aligned + 20-bar high breakout, trail Teeth
    L(`G Alligator + H20 breakout trail Teeth ${side}`,{ent:i=>{if(X.JAW[i]==null)return null;if(C[i]>X.LIP[i]&&X.LIP[i]>X.TEE[i]&&X.TEE[i]>X.JAW[i]&&C[i]>X.H20[i])return{d:1,sl:Math.min(X.JAW[i],C[i]-2*A[i])};if(ok(-1)&&C[i]<X.LIP[i]&&X.LIP[i]<X.TEE[i]&&X.TEE[i]<X.JAW[i]&&C[i]<X.L20[i])return{d:-1,sl:Math.max(X.JAW[i],C[i]+2*A[i])};return null},trail:(i,p)=>X.TEE[i]});
    // H) Trend pullback to EMA20 (EMA20>50>200), entry on bullish close, trail 3ATR
    for(const k of [2,3])L(`H EMA20 pullback (20>50>200) trail${k}ATR ${side}`,{ent:i=>{const b=B[i];if(X.E20[i]>X.E50[i]&&X.E50[i]>X.E200[i]&&b.low<=X.E20[i]&&C[i]>X.E20[i]&&C[i]>b.open)return{d:1,sl:Math.min(b.low,C[i]-k*A[i])};if(ok(-1)&&X.E20[i]<X.E50[i]&&X.E50[i]<X.E200[i]&&b.high>=X.E20[i]&&C[i]<X.E20[i]&&C[i]<b.open)return{d:-1,sl:Math.max(b.high,C[i]+k*A[i])};return null},trail:(i,p)=>p.d>0?p.hi-k*A[i]:p.lo+k*A[i]});
  }
  return F}
/* ---------- stats ---------- */
function st(T){const n=T.length;if(!n)return{n:0,wr:0,avgR:0,sumR:0,pf:0,dd:0};const w=T.filter(x=>x.R>0),pf=w.reduce((a,x)=>a+x.R,0)/Math.max(1e-9,-T.filter(x=>x.R<=0).reduce((a,x)=>a+x.R,0));let eq=0,pk=0,dd=0;T.forEach(x=>{eq+=x.R;pk=Math.max(pk,eq);dd=Math.min(dd,eq-pk)});return{n,wr:w.length/n*100,avgR:eq/n,sumR:eq,pf,dd}}
const f=s=>s.n?`${String(s.n).padStart(4)}t ${s.wr.toFixed(0).padStart(3)}% ${s.avgR.toFixed(2).padStart(5)}R PF${s.pf.toFixed(2).padStart(5)} ΣR${s.sumR.toFixed(0).padStart(5)} DD${s.dd.toFixed(0).padStart(4)}`:'   0t'.padEnd(43);
(async()=>{const SY=['BTCUSDT','PAXGUSDT','ETHUSDT','SOLUSDT'],START={BTCUSDT:Date.UTC(2019,0,1),PAXGUSDT:Date.UTC(2020,8,1),ETHUSDT:Date.UTC(2019,0,1),SOLUSDT:Date.UTC(2020,9,1)};const R={};
  for(const tf of ['1h','4h','1d'])for(const sym of SY){const B=await kl(sym,tf,START[sym]);const X=prep(B);console.log('data',sym,tf,B.length,new Date(B[0].time*1000).toISOString().slice(0,10));
    for(const [nm,c] of fams(B,X,tf)){const T=run(B,X,c);const tr=T.filter(x=>x.t<SPLIT),te=T.filter(x=>x.t>=SPLIT);const key=tf+' | '+nm;(R[key]=R[key]||{})[sym]={tr:st(tr),te:st(te),all:st(T)}}}
  // ranking: train par BTC + PAXG dono; score = min(avgR) * sqrt(trades)
  const rows=Object.entries(R).map(([k,v])=>{const b=v.BTCUSDT,g=v.PAXGUSDT,e=v.ETHUSDT,s=v.SOLUSDT;if(!b||!g)return null;const sc=Math.min(b.tr.avgR,g.tr.avgR)*Math.sqrt(Math.min(b.tr.n,g.tr.n));const sb=b.tr.avgR*Math.sqrt(b.tr.n);return{k,v,sc,sb}}).filter(Boolean);
  const show=(title,arr)=>{console.log('\n================ '+title+' ================');console.log('strategy'.padEnd(52),'| BTC TRAIN'.padEnd(46),'| BTC TEST'.padEnd(46),'| GOLD TRAIN'.padEnd(46),'| GOLD TEST'.padEnd(46),'| ETH all / SOL all');
    arr.forEach(r=>{const v=r.v;console.log('TOP',r.k.padEnd(48),'|',f(v.BTCUSDT.tr),'|',f(v.BTCUSDT.te),'|',f(v.PAXGUSDT.tr),'|',f(v.PAXGUSDT.te),'|',v.ETHUSDT?v.ETHUSDT.all.avgR.toFixed(2)+'R/'+v.ETHUSDT.all.n:'-',v.SOLUSDT?v.SOLUSDT.all.avgR.toFixed(2)+'R/'+v.SOLUSDT.all.n:'-')})};
  show('TOP 30: BTC + GOLD dono par train mein achhe',rows.filter(r=>r.v.BTCUSDT.tr.n>=20&&r.v.PAXGUSDT.tr.n>=15).sort((a,b)=>b.sc-a.sc).slice(0,30));
  show('TOP 25: sirf BTC train par',rows.filter(r=>r.v.BTCUSDT.tr.n>=25).sort((a,b)=>b.sb-a.sb).slice(0,25));
  show('TOP 20: sirf GOLD train par',rows.filter(r=>r.v.PAXGUSDT.tr.n>=20).sort((a,b)=>b.v.PAXGUSDT.tr.avgR*Math.sqrt(b.v.PAXGUSDT.tr.n)-a.v.PAXGUSDT.tr.avgR*Math.sqrt(a.v.PAXGUSDT.tr.n)).slice(0,20));
  // kitni strategies jo train me + thi, test me bhi + rahi (overfit jaanch)
  const pos=rows.filter(r=>r.v.BTCUSDT.tr.n>=25&&r.v.BTCUSDT.tr.avgR>0.1);console.log('\nBTC: train >0.1R wali',pos.length,'| unme test bhi >0:',pos.filter(r=>r.v.BTCUSDT.te.avgR>0).length);
  const pg=rows.filter(r=>r.v.PAXGUSDT.tr.n>=20&&r.v.PAXGUSDT.tr.avgR>0.1);console.log('GOLD: train >0.1R wali',pg.length,'| unme test bhi >0:',pg.filter(r=>r.v.PAXGUSDT.te.avgR>0).length);
  require('fs').writeFileSync('research.json',JSON.stringify(R));
})();
