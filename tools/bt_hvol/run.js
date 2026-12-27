// BTC 5m: upar ki taraf HIGH VOLUME green candle → SELL, SL candle high ke upar, Target 2R (1:2). 2 saal Binance BTCUSDT.
// Ek bar mein SL+TP dono → SL. Max hold 48 candle (4 ghante) phir close. Train = pehla 60%, Test = baaki 40%.
const fs=require('fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function kl(sym,iv,days){const sec={'5m':300,'1h':3600,'4h':14400}[iv],end=Date.now();let t=end-days*864e5,all=[];while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}if(!Array.isArray(j)||!j.length)break;for(const k of j)all.push({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],v:+k[5]});t=j[j.length-1][0]+sec*1000;await sleep(20)}return all.filter(b=>b.time+sec<=end/1000)}
const sma=(a,n)=>{const o=new Array(a.length).fill(null);let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(i>=n)s-=a[i-n];if(i>=n-1)o[i]=s/n}return o};
function atr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
function run(B,o){const V=sma(B.map(b=>b.v),20),A=atr(B,14),T=[];let i=60;const N=B.length;
  while(i<N-2){const b=B[i],vr=V[i-1]?b.v/V[i-1]:0,body=b.close-b.open,rng=b.high-b.low;
    let ok=body>0&&vr>=o.vm;
    if(ok&&o.big)ok=rng>=o.big*A[i-1];
    if(ok&&o.top){let h=-1;for(let k=i-o.top;k<i;k++)h=Math.max(h,B[k].high);ok=b.high>=h}   // naya high (resistance todte hue)
    if(ok&&o.run){ok=b.close/B[i-12].close-1>=o.run}                                         // pichhle 1 ghante mein tezi
    if(ok&&o.wick)ok=(b.high-b.close)>=o.wick*rng;                                            // upar lambi wick (rejection)
    if(!ok){i++;continue}
    let j=i+1,e,sl=b.high+o.buf*A[i];
    if(o.ent==='low'){/* candle ka low tootne par sell */let f=-1;for(let k=i+1;k<=i+6&&k<N;k++){if(B[k].high>=sl){f=-2;break}if(B[k].low<b.low){f=k;break}}if(f<0){i++;continue}j=f;e=b.low}
    else e=B[j].open;
    const R=sl-e;if(R<=0){i++;continue}const tp=e-o.rr*R,cost=e*o.cost/100;let x=null,why='time',k=j;
    for(;k<N&&k<j+48;k++){const c=B[k];const hs=c.high>=sl,ht=c.low<=tp;if(hs){x=sl;why='SL';break}if(ht){x=tp;why='TP';break}}
    if(x==null){k=Math.min(N-1,j+47);x=B[k].close}
    const p=e-x-cost;T.push({t:b.time,r:p/R,pct:p/e*100,why});i=k+1}
  return T}
function st(T,cut){const f=a=>{const n=a.length;if(!n)return{n:0};const w=a.filter(x=>x.r>0).length;let eq=0,pk=0,dd=0;a.forEach(x=>{eq+=x.r;pk=Math.max(pk,eq);dd=Math.min(dd,eq-pk)});return{n,win:Math.round(w/n*100),avgR:+(a.reduce((s,x)=>s+x.r,0)/n).toFixed(3),totR:+eq.toFixed(1),dd:+dd.toFixed(1),avgPct:+(a.reduce((s,x)=>s+x.pct,0)/n).toFixed(3)}};
  return{all:f(T),train:f(T.filter(x=>x.t<cut)),test:f(T.filter(x=>x.t>=cut))}}
(async()=>{const TF=(process.env.TFS||'1h,4h').split(','),DAYS=+(process.env.DAYS||3100),res=[];
 for(const tf of TF){const B=await kl('BTCUSDT',tf,DAYS);const cut=B[Math.floor(B.length*0.6)].time;console.log('=== BTC',tf,'bars',B.length,new Date(B[0].time*1000).toISOString().slice(0,10),'test from',new Date(cut*1000).toISOString().slice(0,10));
  const go=(nm,x)=>{for(const c of [0,0.1]){const s=st(run(B,{vm:3,buf:0.1,rr:2,ent:'next',cost:c,...x}),cut);res.push({tf,nm,cost:c,...s});console.log((tf+' '+nm+' | cost '+c+'%').padEnd(72),'ALL',JSON.stringify(s.all),'TEST',JSON.stringify(s.test))}};
  go('Vol 2x green → next open SELL',{vm:2});
  go('Vol 3x green → next open SELL',{vm:3});
  go('Vol 2x + naya 20-candle high',{vm:2,top:20});
  go('Vol 3x + naya 20-candle high',{vm:3,top:20});
  go('Vol 3x + naya 50-candle high',{vm:3,top:50});
  go('Vol 2x + naya 50-candle high',{vm:2,top:50});
  go('Vol 3x + naya 20 high + wick>=40%',{vm:3,top:20,wick:0.4});
  go('Vol 2x + naya 20 high + wick>=40%',{vm:2,top:20,wick:0.4});
  go('Vol 3x → LOW tootne par SELL',{vm:3,ent:'low'});
  go('Vol 3x + naya 20 high → LOW tootne par SELL',{vm:3,top:20,ent:'low'});
  go('Vol 2x + naya 20 high → LOW tootne par SELL',{vm:2,top:20,ent:'low'});
  go('Vol 3x + naya 50 high → LOW tootne par SELL',{vm:3,top:50,ent:'low'});
  go('Vol 2x + naya 50 high → LOW tootne par SELL',{vm:2,top:50,ent:'low'});}
 fs.mkdirSync('bt_out',{recursive:true});fs.writeFileSync('bt_out/hvol.json',JSON.stringify(res,null,1))})();
