// BB Squeeze + doosre indicators: kaun sa filter sach mein madad karta hai? (1h squeeze -> 5m trade, 180 din, 15 coins)
const fs=require('fs');const html=fs.readFileSync('index.html','utf8');const i0=html.indexOf('function bqBands'),i1=html.indexOf('/* ---- chart par ---- */',i0);
const S={bq:{htf:'1h',ltf:'5m',len:20,mult:2,lb:100,pct:20,minB:6,grace:2,sl:'mid',rr:2,vol:0}};eval(html.slice(i0,i1));
const COINS=['BTCUSD','ETHUSD','SOLUSD','XRPUSD','DOGEUSD','BNBUSD','ADAUSD','AVAXUSD','LINKUSD','SUIUSD','LTCUSD','DOTUSD','TRXUSD','BCHUSD','NEARUSD'],DAYS=+(process.env.DAYS||180),COST=0.1;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function hist(sym,res,days){const sec={'1m':60,'5m':300,'1h':3600,'4h':14400,'15m':900}[res],end=Math.floor(Date.now()/1000),st0=end-days*86400,step=sec*1900;let all=[];
  for(let a=st0;a<end;a+=step){for(let t=0;t<3;t++){try{const r=await fetch(`https://api.india.delta.exchange/v2/history/candles?resolution=${res}&symbol=${sym}&start=${a}&end=${Math.min(end,a+step)}`);if(r.ok){const j=await r.json();all=all.concat(j.result||[]);break}}catch(e){}await sleep(500)}await sleep(100)}
  const m=new Map();all.forEach(c=>m.set(+c.time,{time:+c.time,open:+c.open,high:+c.high,low:+c.low,close:+c.close,volume:+c.volume||0}));return[...m.values()].sort((a,b)=>a.time-b.time)}
const ema=(a,n)=>{const k=2/(n+1),o=[];let e=a[0];a.forEach((v,i)=>{e=i?v*k+e*(1-k):v;o.push(e)});return o};
function rsi(c,n){const o=new Array(c.length).fill(50);let au=0,ad=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],u=Math.max(d,0),w=Math.max(-d,0);if(i<=n){au+=u/n;ad+=w/n;continue}au=(au*(n-1)+u)/n;ad=(ad*(n-1)+w)/n;o[i]=ad?100-100/(1+au/ad):100}return o}
function atr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
function adx(B,n){const L=B.length,o=new Array(L).fill(0);let tr=0,pd=0,md=0,ad=0;for(let i=1;i<L;i++){const up=B[i].high-B[i-1].high,dn=B[i-1].low-B[i].low,t=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));
  tr=tr-tr/n+t;pd=pd-pd/n+(up>dn&&up>0?up:0);md=md-md/n+(dn>up&&dn>0?dn:0);const pdi=tr?100*pd/tr:0,mdi=tr?100*md/tr:0,dx=pdi+mdi?100*Math.abs(pdi-mdi)/(pdi+mdi):0;ad=i<2*n?(ad*(i-1)+dx)/i:(ad*(n-1)+dx)/n;o[i]=ad}return o}
function stDir(B,n,m){const A=atr(B,n),o=new Array(B.length).fill(1);let ub=0,lb=0,d=1;for(let i=1;i<B.length;i++){const h=(B[i].high+B[i].low)/2,u=h+m*A[i],l=h-m*A[i];ub=(u<ub||B[i-1].close>ub)?u:ub;lb=(l>lb||B[i-1].close<lb)?l:lb;if(d===1&&B[i].close<lb)d=-1;else if(d===-1&&B[i].close>ub)d=1;o[i]=d}return o}
const at=(H,t)=>{let lo=0,hi=H.length-1;if(t<H[0].time)return -1;while(hi-lo>1){const m=(lo+hi)>>1;if(H[m].time<=t)lo=m;else hi=m}return H[hi].time<=t?hi:lo};
function exitTrail(L,j,dir,e,sl,mid){const t0=L[j].time;for(let k=j+1;k<L.length;k++){const b=L[k];if(dir>0?b.low<=sl:b.high>=sl)return dir*(sl-e)/e*100;if(dir>0?b.close<mid(k):b.close>mid(k))return dir*(b.close-e)/e*100;if(b.time-t0>=86400)return dir*(b.close-e)/e*100}return null}
(async()=>{const T=[];const BTC={};
  for(const sym of COINS){const H=await hist(sym,'1h',DAYS+20),L=await hist(sym,'5m',DAYS),H4=await hist(sym,'4h',DAYS+60);if(H.length<300||L.length<2000){console.log('skip',sym);continue}if(sym==='BTCUSD'){BTC.H=H;BTC.e=ema(H.map(b=>b.close),50)}
    const hc=H.map(b=>b.close),e20=ema(hc,20),e50=ema(hc,50),e200=ema(hc,200),A=adx(H,14),At=atr(H,20),ST=stDir(H,10,3),m12=ema(hc,12),m26=ema(hc,26),mac=m12.map((v,i)=>v-m26[i]),sig=ema(mac,9),R14=rsi(L.map(b=>b.close),14),h4c=H4.map(b=>b.close),h4e=ema(h4c,50);
    const Q=bqSigs(H,L,S.bq),Bd=Q.Bd,midAt=k=>{const h=at(H,L[k].time)-1;return Bd.mid[Math.max(0,h)]};
    // retest variant ke liye: breakout ke baad 24 candle (2 ghante) mein band tak wapas aaye to wahan entry
    Q.sigs.forEach(g=>{const j=g.j,b=L[j],dir=g.dir,h=g.hc,sl=g.slm,r=Math.abs(g.e-sl),rp=r/g.e*100;if(!(rp>=.1&&rp<=8))return;
      let s20=0;for(let k=j-20;k<j;k++)s20+=L[k].volume;const vr=s20?b.volume*20/s20:1,rng=b.high-b.low,body=rng?dir*(b.close-b.open)/rng:0,uh=new Date(b.time*1000).getUTCHours();
      const kc=Bd.up[h]<e20[h]+1.5*At[h]&&Bd.lo[h]>e20[h]-1.5*At[h],i4=at(H4,b.time)-1,bi=BTC.H?at(BTC.H,b.time)-1:-1;
      const f={trend50:dir*(hc[h]-e50[h])>0,trend200:dir*(hc[h]-e200[h])>0,ema20x50:dir*(e20[h]-e50[h])>0,adx20:A[h]>20,adx25:A[h]>25,adxUp:A[h]>A[h-1],st:ST[h]===dir,macd:dir*(mac[h]-sig[h])>0,rsi55:dir>0?R14[j]>55:R14[j]<45,rsi65:dir>0?R14[j]>65:R14[j]<35,
        vol2:vr>=2,vol3:vr>=3,body60:body>=.6,us:uh>=12&&uh<20,asia:uh<8,eu:uh>=7&&uh<13,ttm:kc,sqLong:g.sqN>=12,h4trend:i4>=0&&dir*(h4c[i4]-h4e[i4])>0,btc:sym==='BTCUSD'||(bi>=0&&dir*(BTC.H[bi].close-BTC.e[bi])>0)};
      const sim=rr=>{const s=bqSim(L,j,dir,g.e,sl,rr,86400);return s?s.p-COST:null},tr=exitTrail(L,j,dir,g.e,sl,midAt);
      // retest
      let rt=null;{const lv=dir>0?Bd.up[h]:Bd.lo[h];for(let k=j+1;k<Math.min(L.length,j+25);k++){const x=L[k];if(dir>0?x.low<=sl:x.high>=sl)break;if(dir>0?x.low<=lv:x.high>=lv){const s=bqSim(L,k,dir,lv,sl,2,86400);if(s)rt=s.p-COST;break}}}
      T.push({sym,t:b.time,rp,f,p1:sim(1),p2:sim(2),p3:sim(3),pt:tr!=null?tr-COST:null,prt:rt})})
    console.log('done',sym,Q.sigs.length)}
  T.sort((a,b)=>a.t-b.t);const mid=T.length?T[Math.floor(T.length/2)].t:0;
  const st=(A,k)=>{const a=A.filter(x=>x[k]!=null);if(a.length<8)return null;const p=a.map(x=>x[k]),R=a.map(x=>x[k]/x.rp),av=v=>v.reduce((t,x)=>t+x,0)/(v.length||1),h1=a.filter(x=>x.t<mid).map(x=>x[k]),h2=a.filter(x=>x.t>=mid).map(x=>x[k]);
    return{n:a.length,win:+(p.filter(v=>v>0).length/a.length*100).toFixed(1),avg:+av(p).toFixed(3),R:+av(R).toFixed(3),h1:+av(h1).toFixed(3),h2:+av(h2).toFixed(3)}};
  const rep=(name,A)=>{const o={};['p1','p2','p3','pt','prt'].forEach(k=>o[k]=st(A,k));console.log('BQF',name.padEnd(22),JSON.stringify(o))};
  console.log('=== total signals',T.length,'===');rep('BASE (koi filter nahi)',T);
  const keys=Object.keys(T[0].f);keys.forEach(k=>rep('+'+k,T.filter(x=>x.f[k])));
  // jodi: har filter ke saath best singles
  const score=k=>{const s=st(T.filter(x=>x.f[k]),'p2');return s&&s.n>=40?s.avg:-9},top=keys.slice().sort((a,b)=>score(b)-score(a)).slice(0,7);console.log('TOP singles (T2R):',top.join(','));
  for(let a=0;a<top.length;a++)for(let b=a+1;b<top.length;b++){const A=T.filter(x=>x.f[top[a]]&&x.f[top[b]]);rep('+'+top[a]+'+'+top[b],A)}
  for(let a=0;a<4;a++)for(let b=a+1;b<5;b++)for(let c=b+1;c<6;c++){const A=T.filter(x=>x.f[top[a]]&&x.f[top[b]]&&x.f[top[c]]);rep('+'+[top[a],top[b],top[c]].join('+'),A)}
})();
