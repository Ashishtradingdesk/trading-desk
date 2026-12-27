// Backtest: (A) 15m EMA200 neeche cross + candle high/low break  (B) 1m RSI35 Put setup (low mark → bounce high → last low break, SL 10 / TG 20 point)
// Crypto: BTCUSDT + PAXGUSDT (Gold) Binance; NSE: NIFTY + BANKNIFTY yfinance (nse.json). Ek bar mein SL aur Target dono → SL maana (conservative).
const fs=require('fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));const SEC={'1m':60,'15m':900};
async function kl(sym,iv,days){const sec=SEC[iv],end=Date.now();let t=end-days*864e5,all=[];while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}if(!Array.isArray(j)||!j.length)break;for(const k of j)all.push({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4]});t=j[j.length-1][0]+sec*1000;await sleep(20)}return all.filter(b=>b.time+sec<=end/1000)}
const ema=(a,n)=>{const k=2/(n+1),o=[];let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[i];o.push(e)}return o};
function rsi(c,n){const o=new Array(c.length).fill(50);let au=0,ad=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],u=Math.max(d,0),w=Math.max(-d,0);if(i<=n){au+=u/n;ad+=w/n;if(i===n)o[i]=ad?100-100/(1+au/ad):100;continue}au=(au*(n-1)+u)/n;ad=(ad*(n-1)+w)/n;o[i]=ad?100-100/(1+au/ad):100}return o}
const istMin=t=>((t+19800)%86400)/60, istDay=t=>Math.floor((t+19800)/86400);
// generic exit sim: dir +1/-1, entry e at bar i (entry happens inside bar i), sl, tp; returns {p (in price units, net of cost), r, why}
function sim(B,i,dir,e,sl,tp,maxBars,nse,costPx){const d0=istDay(B[i].time);for(let j=i;j<B.length&&j<i+maxBars;j++){const b=B[j];if(nse&&(istDay(b.time)!==d0||istMin(b.time)>=15*60+15)){const x=B[j-1].close;return{x,p:(x-e)*dir-costPx,why:'time'}}
    const hitSL=dir>0?b.low<=sl:b.high>=sl,hitTP=tp!=null&&(dir>0?b.high>=tp:b.low<=tp);
    if(j===i){/* entry bar: sirf SL check (tp bhi isi bar mein ho sakta, conservative: agar SL bhi chhua to SL) */if(hitSL)return{x:sl,p:(sl-e)*dir-costPx,why:'SL'};if(hitTP&&dir>0?b.close>=tp:hitTP&&b.close<=tp)return{x:tp,p:(tp-e)*dir-costPx,why:'TP'};continue}
    if(hitSL)return{x:sl,p:(sl-e)*dir-costPx,why:'SL'};if(hitTP)return{x:tp,p:(tp-e)*dir-costPx,why:'TP'}}
  const j=Math.min(B.length-1,i+maxBars-1);return{x:B[j].close,p:(B[j].close-e)*dir-costPx,why:'time'}}
// ---------- A: EMA200 cross ----------
function stratA(B,o){const C=B.map(b=>b.close),E=ema(C,200),T=[];const nse=o.nse;let i=201;
  while(i<B.length-2){const crossDn=C[i-1]>=E[i-1]&&C[i]<E[i],crossUp=C[i-1]<=E[i-1]&&C[i]>E[i];const ok=o.side==='dn'?crossDn:o.side==='up'?crossUp:(crossDn||crossUp);
    if(!ok||(nse&&istMin(B[i].time)>=15*60)){i++;continue}
    const H=B[i].high,L=B[i].low,R=H-L;if(R<=0){i++;continue}let done=false;
    for(let j=i+1;j<B.length&&j<=i+o.wait;j++){const b=B[j];if(nse&&istDay(b.time)!==istDay(B[i].time))break;const up=b.high>H,dn=b.low<L;if(!up&&!dn)continue;
      if(up&&dn){T.push({t:B[j].time,dir:0,p:-R-o.cost(H),r:-1,why:'both'});i=j+1;done=true;break}
      const dir=up?1:-1;if(o.only&&o.only!==dir){i=j+1;done=true;break}const e=up?H:L,sl=up?L:H,tp=o.tR?e+dir*o.tR*R:null;const s=sim(B,j,dir,e,sl,tp,o.hold,nse,o.cost(e));T.push({t:B[j].time,dir,p:s.p,r:s.p/R,why:s.why,pct:s.p/e*100});
      let k=j;while(k<B.length&&B[k].time<=B[j].time+o.hold*o.sec)k++;i=Math.max(j+1,Math.min(k,B.length));/* trade khatam hone tak naya nahi */ done=true;break}
    if(!done)i++}
  return T}
// ---------- B: RSI 35 put (aur mirror call) ----------
function stratB(B,o){const C=B.map(b=>b.close),R=rsi(C,14),T=[];const nse=o.nse;let st=0,low=0,bh=0,armI=0;
  for(let i=20;i<B.length-1;i++){const b=B[i];if(nse){const m=istMin(b.time);if(m<9*60+20||m>=15*60){st=0;continue}if(i&&istDay(b.time)!==istDay(B[i-1].time))st=0}
    const r=R[i];
    if(st===0){if(r<35&&R[i-1]>=35){st=1;low=b.low;armI=i}continue}
    if(i-armI>o.maxArm){st=0;continue}
    if(st===1){ /* low mark update jab tak naya low */ if(b.low<low){low=b.low;continue} if(b.high-low>=o.bounce(low)){st=2;bh=b.high} if(o.rsiReset&&r>o.rsiReset){st=0}continue}
    if(st===2){if(b.high>bh)bh=b.high;if(o.rsiReset&&r>o.rsiReset){st=0;continue}
      if(b.low<low){const rOk=o.rsiAtBreak?R[i]<35:true;if(!rOk){st=0;continue}const e=low-o.tick,sl=e+o.sl(e),tp=e-o.tp(e);const s=sim(B,i,-1,e,sl,tp,o.hold,nse,o.cost(e));T.push({t:b.time,dir:-1,p:s.p,r:s.p/o.sl(e),why:s.why,pct:s.p/e*100});st=0;let k=i;while(k<B.length&&B[k].time<b.time+o.hold*60)k++;i=k}}}
  return T}
function stats(T){const n=T.length;if(!n)return{n:0};const w=T.filter(x=>x.p>0).length,sr=T.reduce((a,x)=>a+(x.r||0),0);let eq=0,pk=0,dd=0;T.forEach(x=>{eq+=x.r;pk=Math.max(pk,eq);dd=Math.min(dd,eq-pk)});
  const half=T.filter(x=>x.t<T[Math.floor(n/2)].t),h2=T.slice(half.length);const avg=a=>a.length?a.reduce((s,x)=>s+x.r,0)/a.length:0;
  return{n,win:Math.round(w/n*100),avgR:+(sr/n).toFixed(3),totR:+sr.toFixed(1),maxDD_R:+dd.toFixed(1),h1R:+avg(half).toFixed(3),h2R:+avg(h2).toFixed(3),avgPct:+(T.reduce((a,x)=>a+(x.pct||0),0)/n).toFixed(3),sumPts:+T.reduce((a,x)=>a+x.p,0).toFixed(1),tp:T.filter(x=>x.why==='TP').length,sl:T.filter(x=>x.why==='SL'||x.why==='both').length}}
(async()=>{const res=[];const add=(mk,name,T)=>{const s=stats(T);res.push({mk,name,...s});console.log(mk.padEnd(16),name.padEnd(46),JSON.stringify(s))};
  const nse=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const toB=a=>a.map(r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4]}));
  const MK=[];for(const s of ['BTCUSDT','PAXGUSDT']){const b15=await kl(s,'15m',730),b1=await kl(s,'1m',180);console.log(s,b15.length,b1.length);for(const c of [0,0.04,0.1])MK.push({nm:s.replace('USDT','')+(s==='PAXGUSDT'?'(Gold)':'')+' cost'+c+'%',b15,b1,nse:false,cost:e=>e*c/100})}
  for(const k of ['NIFTY','BANKNIFTY'])for(const [cn,cp] of [['0',0],['3pt',3]])MK.push({nm:k+' cost'+cn,b15:toB(nse[k]['15m']),b1:toB(nse[k]['1m']),nse:true,cost:()=>cp,pts:k==='NIFTY'?1:2.3});
  for(const m of MK){console.log('==',m.nm,'15m bars',m.b15.length,'1m bars',m.b1.length);
    const A=(nm,x)=>add(m.nm,'A 15m '+nm,stratA(m.b15,{nse:m.nse,cost:m.cost,sec:900,wait:8,hold:m.nse?25:32,...x}));
    A('neeche cross, dono break, TG 1R',{side:'dn',tR:1});A('neeche cross, dono break, TG 2R',{side:'dn',tR:2});A('neeche cross, dono break, TG 3R',{side:'dn',tR:3});
    A('neeche cross, sirf PUT (low break), TG 2R',{side:'dn',tR:2,only:-1});A('neeche cross, sirf CALL (high break), TG 2R',{side:'dn',tR:2,only:1});
    A('neeche cross, dono, no target (SL / time exit)',{side:'dn',tR:null});A('upar+neeche dono cross, TG 2R',{side:'both',tR:2});
    const sc=m.nse?(e=>10*m.pts):(e=>e*10/24200),tc=m.nse?(e=>20*m.pts):(e=>e*20/24200),tick=m.nse?0.05:0;
    const Bq=(nm,x)=>add(m.nm,'B 1m '+nm,stratB(m.b1,{nse:m.nse,cost:m.cost,tick,sl:sc,tp:tc,hold:30,maxArm:45,bounce:e=>sc(e)*1,...x}));
    Bq('RSI35 put, SL10/TG20 (photo jaisa)',{});Bq('RSI35 put, break par RSI<35 zaroori',{rsiAtBreak:1});Bq('RSI35 put, RSI 50 cross to cancel',{rsiReset:50});
    Bq('RSI35 put, SL10/TG30',{tp:m.nse?(e=>30*m.pts):(e=>e*30/24200)});Bq('RSI35 put, SL15/TG20',{sl:m.nse?(e=>15*m.pts):(e=>e*15/24200)})}
  const SK=Object.keys(nse).filter(k=>k.startsWith('STK:'));for(const c of [0,0.05]){const cost=e=>e*c/100,pc=e=>e/24200,pool={};
    const run=(nm,f)=>{const T=[];SK.forEach(k=>{try{T.push(...f(nse[k]))}catch(e){}});T.sort((a,b)=>a.t-b.t);add('N50 stocks c'+c+'%',nm,T)};
    run('A 15m neeche cross, dono break, TG 2R',d=>stratA(toB(d['15m']),{nse:true,cost,sec:900,wait:8,hold:25,side:'dn',tR:2}));
    run('A 15m neeche cross, sirf PUT, TG 2R',d=>stratA(toB(d['15m']),{nse:true,cost,sec:900,wait:8,hold:25,side:'dn',tR:2,only:-1}));
    run('A 15m neeche cross, dono, no target',d=>stratA(toB(d['15m']),{nse:true,cost,sec:900,wait:8,hold:25,side:'dn',tR:null}));
    run('B 1m RSI35 put, SL0.041%/TG0.083% (10/20 pt jaisa)',d=>stratB(toB(d['1m']),{nse:true,cost,tick:0.05,sl:e=>10*pc(e),tp:e=>20*pc(e),hold:30,maxArm:45,bounce:e=>10*pc(e)}));
    run('B 1m RSI35 put, break par RSI<35',d=>stratB(toB(d['1m']),{nse:true,cost,tick:0.05,sl:e=>10*pc(e),tp:e=>20*pc(e),hold:30,maxArm:45,bounce:e=>10*pc(e),rsiAtBreak:1}))}
  fs.mkdirSync('bt_out',{recursive:true});fs.writeFileSync('bt_out/ema_rsi.json',JSON.stringify(res,null,1))})();
