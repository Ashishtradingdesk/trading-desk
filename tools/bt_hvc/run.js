// BTC 5m: upar ki high-volume (green) candle ke baad SELL, SL = candle high, TG = 2R. Variants: volume multiple, location (N-bar high), entry (next open / low break), wick.
// Ek bar mein SL+TG dono → SL. Max hold 48 bar (4 ghante). Cost % round trip. Train = pehla aadha, Test = doosra aadha.
const fs=require('fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function kl(sym,iv,days){const sec=300,end=Date.now();let t=end-days*864e5,all=[];while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}if(!Array.isArray(j)||!j.length)break;for(const k of j)all.push({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],v:+k[5]});t=j[j.length-1][0]+sec*1000;await sleep(15)}return all.filter(b=>b.time+sec<=end/1000)}
function run(B,o){const n=B.length,T=[];let vs=0;const VA=new Array(n).fill(0);for(let i=0;i<n;i++){vs+=B[i].v;if(i>=20)vs-=B[i-20].v;VA[i]=i>=20?(vs-B[i].v)/19:0}
  let i=Math.max(50,(o.loc||0)+1);while(i<n-2){const b=B[i],body=b.close-b.open,rng=b.high-b.low;let ok=VA[i]>0&&b.v>=o.vm*VA[i]&&rng>0;
    if(ok&&o.green)ok=body>0;if(ok&&o.wick)ok=(b.high-Math.max(b.open,b.close))/rng>=0.4;if(ok&&o.loc){let hh=-1e18;for(let k=i-o.loc;k<i;k++)hh=Math.max(hh,B[k].high);ok=b.high>=hh}
    if(ok&&o.minR)ok=rng/b.close>=o.minR/100;
    if(!ok){i++;continue}
    const dir=o.dir||-1;let e,ei;if(o.entry==='open'){ei=i+1;e=B[ei].open}else{ /* low break (sell) / high break (buy) within 6 bars */ ei=-1;for(let j=i+1;j<=i+6&&j<n;j++){if(dir<0&&B[j].high>b.high)break;if(dir>0&&B[j].low<b.low)break;if(dir<0?B[j].low<b.low:B[j].high>b.high){ei=j;e=dir<0?b.low:b.high;break}}if(ei<0){i++;continue}}
    const sl=dir<0?b.high*(1+o.buf/100):b.low*(1-o.buf/100),R=Math.abs(sl-e);if(R<=e*0.0005||(dir<0?e>=sl:e<=sl)){i++;continue}/* SL kam se kam 0.05% (warna cost hi kha jaye) */const tp=e+dir*o.rr*R;let res=null,xj=ei;
    for(let j=ei;j<n&&j<ei+48;j++){const c=B[j];const hs=dir<0?c.high>=sl:c.low<=sl,ht=dir<0?c.low<=tp:c.high>=tp;xj=j;if(j===ei&&o.entry==='open'){if(hs){res=-1;break}if(ht){res=o.rr;break}continue}
      if(j===ei){if(hs){res=-1;break}continue}if(hs){res=-1;break}if(ht){res=o.rr;break}}
    if(res===null)res=(B[xj].close-e)*dir/R;const cR=e*o.cost/100/R;T.push({t:b.time,r:res-cR,g:res,rp:R/e*100});i=xj+1}
  return T}
function st(T){const n=T.length;if(!n)return{n:0};const h=Math.floor(n/2),A=T.slice(0,h),Bb=T.slice(h),av=a=>a.length?+(a.reduce((s,x)=>s+x.r,0)/a.length).toFixed(3):0;let eq=0,pk=0,dd=0;T.forEach(x=>{eq+=x.r;pk=Math.max(pk,eq);dd=Math.min(dd,eq-pk)});
  return{n,win:Math.round(T.filter(x=>x.g>0).length/n*100),grossR:+(T.reduce((s,x)=>s+x.g,0)/n).toFixed(3),netR:av(T),totR:+eq.toFixed(1),maxDD:+dd.toFixed(1),trainR:av(A),testR:av(Bb),slPct:+(T.reduce((s,x)=>s+x.rp,0)/n).toFixed(3)}}
(async()=>{const B=await kl('BTCUSDT','5m',730);console.log('bars',B.length,new Date(B[0].time*1e3).toISOString(),'→',new Date(B[B.length-1].time*1e3).toISOString());const out=[];
  const V=(nm,o)=>{for(const c of [0,0.04,0.1]){const s=st(run(B,{vm:3,green:1,wick:0,loc:0,entry:'open',buf:0,rr:2,dir:-1,cost:c,...o}));out.push({nm,c,...s});console.log((nm+' | cost '+c+'%').padEnd(72),JSON.stringify(s))}};
  V('SELL: green candle vol>=3x avg, next open',{});
  V('SELL: green vol>=2x, next open',{vm:2});
  V('SELL: green vol>=5x, next open',{vm:5});
  V('SELL: green vol>=3x + 50-bar high par, next open',{loc:50});
  V('SELL: green vol>=3x + 288-bar (1 din) high par, next open',{loc:288});
  V('SELL: green vol>=3x + 50-bar high, candle low break par entry',{loc:50,entry:'brk'});
  V('SELL: vol>=3x + upper wick 40%+ (rejection) + 50-bar high',{green:0,wick:1,loc:50});
  V('SELL: green vol>=3x + 50-bar high, RR 1:1',{loc:50,rr:1});
  V('SELL: green vol>=3x + 50-bar high, range>=0.3%',{loc:50,minR:0.3});
  V('ULTA BUY (continuation): green vol>=3x + 50-bar high, high break',{loc:50,entry:'brk',dir:1});
  fs.mkdirSync('bt_out',{recursive:true});fs.writeFileSync('bt_out/hvc.json',JSON.stringify(out,null,1))})();
