// Refine: Supertrend + EMA trend filter. Param ki mazbooti (aas-paas ki setting), long/short, saal-dar-saal, 10 coin, 1% risk par equity.
const COST=0.1,SPLIT=Date.UTC(2024,6,1)/1000;const sleep=ms=>new Promise(r=>setTimeout(r,ms));const SEC={'1h':3600,'4h':14400,'1d':86400};
async function kl(sym,iv,startMs){const sec=SEC[iv],end=Date.now();let t=startMs,all=[];while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}if(!Array.isArray(j)||!j.length)break;all=all.concat(j);t=j[j.length-1][0]+sec*1000;await sleep(30)}
  return all.map(k=>({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]})).filter(b=>b.time*1000+sec*1000<=end)}
const ema=(a,n)=>{const k=2/(n+1),o=new Array(a.length);let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[i];o[i]=e}return o};
function atrW(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
function supertrend(B,n,m){const A=atrW(B,n),o=new Array(B.length).fill(null),dir=new Array(B.length).fill(1);let ub=0,lb=0;for(let i=1;i<B.length;i++){const hl=(B[i].high+B[i].low)/2,u=hl+m*A[i],l=hl-m*A[i];ub=(u<ub||B[i-1].close>ub)?u:ub;lb=(l>lb||B[i-1].close<lb)?l:lb;dir[i]=dir[i-1];if(dir[i]===1&&B[i].close<lb)dir[i]=-1;else if(dir[i]===-1&&B[i].close>ub)dir[i]=1;o[i]=dir[i]===1?lb:ub}return{line:o,dir}}
// P: n,m,ef(EMA len),side('L','S','LS'),be (breakeven R, 0=off),pt (partial: 50% at pt R, 0=off),late (flip ke baad bhi entry jab EMA filter baad mein mile: 0/1)
function strat(B,P,cache){const n=B.length,C=B.map(b=>b.close),key=P.n+'|'+P.m;const S=cache.st[key]||(cache.st[key]=supertrend(B,P.n,P.m)),E=cache.e[P.ef]||(cache.e[P.ef]=ema(C,P.ef));const T=[];let pos=null;
  for(let i=Math.max(P.ef,50);i<n-1;i++){const q=B[i];
    if(pos){let done=false;if(pos.d>0?q.low<=pos.st:q.high>=pos.st){const px=pos.d>0?Math.min(q.open,pos.st):Math.max(q.open,pos.st);fin(px);done=true}
      if(!done){if(P.pt&&!pos.half&&(pos.d>0?q.high>=pos.e+P.pt*pos.r:q.low<=pos.e-P.pt*pos.r)){pos.half=pos.d*P.pt*pos.r/pos.e*100;if(P.be!==0)pos.st=pos.d>0?Math.max(pos.st,pos.e):Math.min(pos.st,pos.e)}
        if(P.be&&!pos.bed&&(pos.d>0?q.high>=pos.e+P.be*pos.r:q.low<=pos.e-P.be*pos.r)){pos.bed=1;pos.st=pos.d>0?Math.max(pos.st,pos.e):Math.min(pos.st,pos.e)}
        if(S.dir[i]!==pos.d){fin(B[i+1].open);done=true}else{const ns=S.line[i];if(pos.d*(ns-pos.st)>0)pos.st=ns}}}
    if(!pos){const fl=S.dir[i]!==S.dir[i-1],d=S.dir[i];let go=false;if(fl)go=true;else if(P.late&&pos===null&&cache.lastFlipDir===d&&!cache.used)go=true;
      if(fl){cache.lastFlipDir=d;cache.used=false}
      if(go&&(P.side==='LS'||(P.side==='L'&&d>0)||(P.side==='S'&&d<0))&&d*(C[i]-E[i])>0){const e=B[i+1].open,sl=S.line[i];if(d*(e-sl)>0){pos={d,e,st:sl,r:Math.abs(e-sl),t:B[i+1].time,i:i+1};cache.used=true}}}}
  return T;
  function fin(px){const full=pos.d*(px-pos.e)/pos.e*100;const ret=(pos.half!=null?(pos.half+full)/2:full)-COST,risk=pos.r/pos.e*100;T.push({t:pos.t,ret,R:ret/risk,risk,d:pos.d,bars:0});pos=null}}
function st(T){const n=T.length;if(!n)return{n:0,wr:0,avgR:0,sumR:0,pf:0,dd:0};const w=T.filter(x=>x.R>0),pf=w.reduce((a,x)=>a+x.R,0)/Math.max(1e-9,-T.filter(x=>x.R<=0).reduce((a,x)=>a+x.R,0));let eq=0,pk=0,dd=0;T.forEach(x=>{eq+=x.R;pk=Math.max(pk,eq);dd=Math.min(dd,eq-pk)});return{n,wr:w.length/n*100,avgR:eq/n,sumR:eq,pf,dd}}
const f=s=>s.n?`${String(s.n).padStart(4)}t ${s.wr.toFixed(0).padStart(3)}% ${s.avgR.toFixed(2).padStart(5)}R PF${s.pf.toFixed(2).padStart(5)} DD${s.dd.toFixed(1).padStart(5)}R`:'   0t';
function equity(T,risk){let eq=1,pk=1,dd=0;T.forEach(x=>{eq*=1+risk/100*x.R;pk=Math.max(pk,eq);dd=Math.min(dd,eq/pk-1)});return{ret:(eq-1)*100,dd:dd*100}}
(async()=>{const SY=['BTCUSDT','PAXGUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT','ADAUSDT','AVAXUSDT','LINKUSDT','DOGEUSDT'],S0={PAXGUSDT:Date.UTC(2020,8,1),SOLUSDT:Date.UTC(2020,9,1),AVAXUSDT:Date.UTC(2020,9,23)};const D={};
  for(const tf of ['4h','1d','1h'])for(const sym of SY){if(tf!=='4h'&&!['BTCUSDT','PAXGUSDT','ETHUSDT','SOLUSDT'].includes(sym))continue;D[tf+sym]=await kl(sym,tf,S0[sym]||Date.UTC(2019,0,1))}
  const RUN=(tf,sym,P)=>{const B=D[tf+sym];const c=(D['c'+tf+sym]=D['c'+tf+sym]||{st:{},e:{}});c.lastFlipDir=0;c.used=true;return strat(B,P,c)};
  // 1) param grid heatmap on 4h: avg R over all 10 coins (train / test), plus BTC & GOLD
  console.log('\n===== 1) 4H GRID: ATR n x mult, EMA200, LONG — har cell: BTC test R | GOLD test R | 10 coin TRAIN avgR | 10 coin TEST avgR | coin jinme TEST>0 =====');
  for(const ef of [100,200])for(const side of ['L','S','LS']){console.log(`\n-- EMA${ef} side ${side}`);for(const nn of [10,14,20]){let line='n'+String(nn).padStart(2)+': ';for(const m of [2.5,3,3.5,4,4.5,5]){const P={n:nn,m,ef,side};let tr=[],te=[],pc=0,b=0,g=0;for(const sym of SY){const T=RUN('4h',sym,P);const a=st(T.filter(x=>x.t<SPLIT)),z=st(T.filter(x=>x.t>=SPLIT));tr.push(a.avgR);te.push(z.avgR);if(z.avgR>0)pc++;if(sym==='BTCUSDT')b=z.avgR;if(sym==='PAXGUSDT')g=z.avgR}
      const av=a=>a.reduce((x,y)=>x+y,0)/a.length;line+=` m${m}:[${b.toFixed(2)}|${g.toFixed(2)}|${av(tr).toFixed(2)}|${av(te).toFixed(2)}|${pc}]`}console.log(line)}}
  // 2) chosen base: n14 m4 EMA200 — details per coin, long vs short vs LS, variants
  const BASE={n:14,m:4,ef:200};
  console.log('\n===== 2) BASE Supertrend(14,4)+EMA200 4H — har coin: TRAIN | TEST =====');
  for(const [vn,V] of [['LONG',{side:'L'}],['SHORT',{side:'S'}],['LONG+SHORT',{side:'LS'}],['LONG + 50% 2R par',{side:'L',pt:2}],['LONG + 50% 3R par',{side:'L',pt:3}],['LONG + BE 2R',{side:'L',be:2}],['LS + 50% 2R',{side:'LS',pt:2}]]){console.log('\n-- '+vn);let all=[];
    for(const sym of SY){const T=RUN('4h',sym,{...BASE,...V});all.push(...T);console.log('CO',vn.padEnd(18),sym.replace('USDT','').padEnd(5),'|',f(st(T.filter(x=>x.t<SPLIT))),'|',f(st(T.filter(x=>x.t>=SPLIT))),'| 1% risk: ',(e=>`${e.ret.toFixed(0)}% DD ${e.dd.toFixed(0)}%`)(equity(T,1)))}
    all.sort((a,b)=>a.t-b.t);console.log('ALL',vn.padEnd(18),'10 coin |',f(st(all.filter(x=>x.t<SPLIT))),'|',f(st(all.filter(x=>x.t>=SPLIT))))}
  // 3) saal-dar-saal BTC + GOLD (LONG, LS)
  console.log('\n===== 3) SAAL-DAR-SAAL (BASE) =====');for(const side of ['L','LS'])for(const sym of ['BTCUSDT','PAXGUSDT','ETHUSDT']){const T=RUN('4h',sym,{...BASE,side});const Y={};T.forEach(x=>{const y=new Date(x.t*1000).getUTCFullYear();(Y[y]=Y[y]||[]).push(x)});console.log('YR',side.padEnd(2),sym.replace('USDT','').padEnd(5),Object.entries(Y).map(([y,a])=>{const s=st(a);return`${y}: ${s.n}t ${s.wr.toFixed(0)}% ${s.sumR.toFixed(1)}R`}).join(' | '))}
  // 4) dusre TF par same idea
  console.log('\n===== 4) DUSRE TF (Supertrend+EMA200, LONG) =====');for(const tf of ['1h','4h','1d'])for(const [nn,m] of [[10,3],[14,4],[20,5]])for(const sym of ['BTCUSDT','PAXGUSDT','ETHUSDT','SOLUSDT']){const T=RUN(tf,sym,{n:nn,m,ef:200,side:'L'});console.log('TF',tf.padEnd(3),`ST(${nn},${m})`.padEnd(9),sym.replace('USDT','').padEnd(5),'|',f(st(T.filter(x=>x.t<SPLIT))),'|',f(st(T.filter(x=>x.t>=SPLIT))))}
  // 5) BTC + GOLD portfolio, 1% risk per trade, LONG and LS
  console.log('\n===== 5) PORTFOLIO BTC + GOLD (1% risk/trade, compounding) =====');for(const side of ['L','LS']){const all=[...RUN('4h','BTCUSDT',{...BASE,side}),...RUN('4h','PAXGUSDT',{...BASE,side})].sort((a,b)=>a.t-b.t);const e=equity(all,1),e2=equity(all,2);const yrs=(Date.now()/1000-all[0].t)/31536000;console.log('PF',side,'trades',all.length,'('+(all.length/yrs).toFixed(1)+'/saal)',`1% risk: +${e.ret.toFixed(0)}% DD ${e.dd.toFixed(1)}% | 2% risk: +${e2.ret.toFixed(0)}% DD ${e2.dd.toFixed(1)}% | avg SL ${(all.reduce((a,x)=>a+x.risk,0)/all.length).toFixed(1)}%`)}
})();
