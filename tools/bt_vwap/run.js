// BTC: 2 VWAP (source CLOSE aur source HIGH, roz 00:00 UTC = 05:30 IST reset, TradingView default jaisa).
// BUY: candle dono VWAP ke upar close + Bullish Engulfing ya Hammer. SELL: dono ke neeche close + Bearish Engulfing ya Shooting Star (ulta hammer).
// Entry agli candle open, SL pattern candle ka low/high, target RR. Ek bar mein SL+TP dono → SL. Max 48 candle hold.
const fs=require('fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));const SEC={'5m':300,'15m':900,'1h':3600};
async function kl(sym,iv,days){const sec=SEC[iv],end=Date.now();let t=end-days*864e5,all=[];while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}if(!Array.isArray(j)||!j.length)break;for(const k of j)all.push({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],v:+k[5]});t=j[j.length-1][0]+sec*1000;await sleep(20)}return all.filter(b=>b.time+sec<=end/1000)}
function vwaps(B){const VC=[],VH=[],VL=[];let d=-1,pv=0,ph=0,pl=0,vv=0;for(const b of B){const dd=Math.floor(b.time/86400);if(dd!==d){d=dd;pv=ph=pl=vv=0}pv+=b.close*b.v;ph+=b.high*b.v;pl+=b.low*b.v;vv+=b.v;VC.push(vv?pv/vv:b.close);VH.push(vv?ph/vv:b.high);VL.push(vv?pl/vv:b.low)}return{VC,VH,VL}}
function atr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
const bullEng=(p,c)=>p.close<p.open&&c.close>c.open&&c.close>=p.open&&c.open<=p.close;
const bearEng=(p,c)=>p.close>p.open&&c.close<c.open&&c.close<=p.open&&c.open>=p.close;
const hammer=c=>{const r=c.high-c.low,bd=Math.abs(c.close-c.open),lw=Math.min(c.open,c.close)-c.low,uw=c.high-Math.max(c.open,c.close);return r>0&&lw>=2*bd&&uw<=0.3*r&&bd>0};
const star=c=>{const r=c.high-c.low,bd=Math.abs(c.close-c.open),lw=Math.min(c.open,c.close)-c.low,uw=c.high-Math.max(c.open,c.close);return r>0&&uw>=2*bd&&lw<=0.3*r&&bd>0};
function run(B,W,A,o){const T=[],N=B.length;let i=30;
  while(i<N-2){const p=B[i-1],c=B[i];const up=Math.max(W.VC[i],W.VH[i]),dn=o.lowV?Math.min(W.VC[i],W.VL[i]):Math.min(W.VC[i],W.VH[i]);
    let dir=0;const pB=(o.pat!=='ham'&&bullEng(p,c))||(o.pat!=='eng'&&hammer(c)),pS=(o.pat!=='ham'&&bearEng(p,c))||(o.pat!=='eng'&&star(c));
    if(c.close>up&&pB&&o.side!==-1)dir=1;else if(c.close<dn&&pS&&o.side!==1)dir=-1;
    if(dir&&o.cross){const pu=Math.max(W.VC[i-1],W.VH[i-1]),pd=o.lowV?Math.min(W.VC[i-1],W.VL[i-1]):Math.min(W.VC[i-1],W.VH[i-1]);if(dir>0?p.close>pu:p.close<pd)dir=0}  // sirf pehli baar upar/neeche
    if(dir&&o.utcSkip){const h=(c.time%86400)/3600;if(h<o.utcSkip)dir=0}  // din ke shuru mein VWAP kachcha
    if(!dir){i++;continue}
    const j=i+1,e=B[j].open,buf=0.05*A[i];let sl=dir>0?c.low-buf:c.high+buf;if(o.minR){const m=o.minR*A[i];if(Math.abs(e-sl)<m)sl=e-dir*m}
    const R=(e-sl)*dir;if(R<=0){i++;continue}const tp=e+dir*o.rr*R,cost=e*o.cost/100;let x=null,k=j;
    for(;k<N&&k<j+48;k++){const b=B[k];const hs=dir>0?b.low<=sl:b.high>=sl,ht=dir>0?b.high>=tp:b.low<=tp;if(hs){x=sl;break}if(ht){x=tp;break}}
    if(x==null){k=Math.min(N-1,j+47);x=B[k].close}
    const pnl=(x-e)*dir-cost;T.push({t:c.time,dir,r:pnl/R,pct:pnl/e*100});i=k+1}
  return T}
function st(T,cut){const f=a=>{const n=a.length;if(!n)return{n:0};const w=a.filter(x=>x.r>0).length;return{n,win:Math.round(w/n*100),avgR:+(a.reduce((s,x)=>s+x.r,0)/n).toFixed(3),avgPct:+(a.reduce((s,x)=>s+x.pct,0)/n).toFixed(3)}};
  return{all:f(T),train:f(T.filter(x=>x.t<cut)),test:f(T.filter(x=>x.t>=cut)),buy:f(T.filter(x=>x.dir>0)),sell:f(T.filter(x=>x.dir<0))}}
(async()=>{const res=[];for(const [tf,days] of [['5m',730],['15m',1460]]){const B=await kl('BTCUSDT',tf,days),W=vwaps(B),A=atr(B,14),cut=B[Math.floor(B.length*0.6)].time;
  console.log('=== BTC',tf,B.length,'bars',new Date(B[0].time*1000).toISOString().slice(0,10),'test from',new Date(cut*1000).toISOString().slice(0,10));
  const go=(nm,x)=>{for(const c of [0,0.04,0.1]){const s=st(run(B,W,A,{rr:2,cost:c,...x}),cut);res.push({tf,nm,cost:c,...s});console.log((tf+' '+nm+' | cost '+c+'%').padEnd(66),'ALL',JSON.stringify(s.all),'TRAIN',JSON.stringify(s.train),'TEST',JSON.stringify(s.test),'BUY',JSON.stringify(s.buy),'SELL',JSON.stringify(s.sell))}};
  go('Engulf ya Hammer, 1:2 (aapka setup)',{});
  go('Sirf Engulfing, 1:2',{pat:'eng'});
  go('Sirf Hammer/Star, 1:2',{pat:'ham'});
  go('Engulf/Hammer, 1:1',{rr:1});
  go('Engulf/Hammer, 1:3',{rr:3});
  go('Engulf/Hammer + pehli baar VWAP ke upar/neeche',{cross:1});
  go('Engulf/Hammer + SL kam se kam 1 ATR',{minR:1});
  go('Engulf/Hammer + din ke pehle 2 ghante skip',{utcSkip:2});
  go('Engulf/Hammer, SELL ke liye VWAP(low) use',{lowV:1});}
 fs.mkdirSync('bt_out',{recursive:true});fs.writeFileSync('bt_out/vwap.json',JSON.stringify(res,null,1))})();
