// CoinDCX slide strategies: (1) 6:30 IST 60m ORB + ATR SL (15m)  (2) 15/5/1 (15m trend, 5m level, 1m breakout)  (3) Williams Alligator + Fractal (Daily)
// Binance data. Kharcha 0.1% har trade (round trip). Partial: 50% T1, baaki SL cost / T2 / trail.
const PART=process.env.PART||'123',COST=+(process.env.COST||0.1);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SEC={'1m':60,'5m':300,'15m':900,'1h':3600,'4h':14400,'1d':86400};
async function kl(sym,iv,days,startMs){const sec=SEC[iv],end=Date.now();let t=startMs||end-days*86400e3,all=[];
  while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}
    if(!Array.isArray(j)||!j.length)break;all=all.concat(j);t=j[j.length-1][0]+sec*1000;await sleep(40)}
  return all.map(k=>({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]})).filter(b=>b.time*1000+sec*1000<=end)}
const ema=(a,n)=>{const k=2/(n+1),o=[];let e=a[0];a.forEach((v,i)=>{e=i?v*k+e*(1-k):v;o.push(e)});return o};
function atr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
const av=a=>a.reduce((x,y)=>x+y,0)/(a.length||1);
function stat(P,days){const p=P.map(x=>x.p-COST),n=p.length;if(!n)return{n:0,avg:0,s:'   0 trade'};const w=p.filter(v=>v>0),l=p.filter(v=>v<=0),pf=w.reduce((a,b)=>a+b,0)/Math.max(1e-9,-l.reduce((a,b)=>a+b,0)),h=Math.floor(n/2);
  // max drawdown (% points, simple sum)
  let eq=0,pk=0,dd=0;p.forEach(v=>{eq+=v;pk=Math.max(pk,eq);dd=Math.min(dd,eq-pk)});
  return{n,avg:av(p),pf,s:`${String(n).padStart(4)}t ${(w.length/n*100).toFixed(1).padStart(5)}% avg ${av(p).toFixed(3).padStart(7)}% PF ${pf.toFixed(2).padStart(5)} kul ${p.reduce((a,b)=>a+b,0).toFixed(1).padStart(6)}% DD ${dd.toFixed(1)}% ${(n/(days/30)).toFixed(1).padStart(5)}/mo [${av(p.slice(0,h)).toFixed(3)} / ${av(p.slice(h)).toFixed(3)}] risk~${av(P.map(x=>x.rk||0)).toFixed(2)}%`}}
/* generic partial manager: from bar j (entry bar, already filled at e). T1 at e+d*R (50%), then SL->cost (or custom), T2 fixed or trail fn. returns {p,k} */
function manage(B,j,d,e,sl,o){const R=Math.abs(e-sl),t1=e+d*R,t2=o.t2r?e+d*o.t2r*R:null;let s=sl,got1=false,parts=[],k=j;const end=o.end||B.length-1;
  const fin=px=>parts.push(d*(px-e)/e*100);
  if(d*(B[j].close-s)<=0){fin(s);fin(s);return{p:av(parts),k:j}}
  for(k=j+1;k<=end&&k<B.length;k++){const q=B[k];
    if(o.trail&&got1){const ns=o.trail(k-1,s);if(ns!=null&&d*(ns-s)>0&&d*(B[k-1].close-ns)>0)s=ns}
    if(!got1){if(d>0?q.low<=s:q.high>=s){fin(s);fin(s);return{p:av(parts),k}}
      if(d>0?q.high>=t1:q.low<=t1){got1=true;fin(t1);s=o.afterT1?o.afterT1(k,e):e;if(t2&&(d>0?q.high>=t2:q.low<=t2)){fin(t2);return{p:av(parts),k}}continue}}
    else{if(d>0?q.low<=s:q.high>=s){fin(s);return{p:av(parts),k}}if(t2&&(d>0?q.high>=t2:q.low<=t2)){fin(t2);return{p:av(parts),k}}}}
  k=Math.min(end,B.length-1);const px=B[k].close;if(!got1){fin(px);fin(px)}else fin(px);return{p:av(parts),k}}
const IST=19800,ist=t=>((t+IST)%86400)/3600;
/* ═══════ 1) 6:30 ORB ═══════ */
function orb(B,H1,P){P=Object.assign({body:.6,slA:2,win:23.5,buf:.0003,vb:4,trend:0,maxR:0,both:0,t2r:2,mode:'slide'},P);const n=B.length,A=atr(B,14),E=ema(H1.map(b=>b.close),50),hIdx=new Map();H1.forEach((b,i)=>hIdx.set(b.time,i));const T=[];
  let i=0;while(i<n){const t=B[i].time;if(Math.abs(ist(t)-6.5)>1e-6){i++;continue}
    const hi=hIdx.get(t);if(hi==null||!H1[hi]){i++;continue}const rh=H1[hi].high,rl=H1[hi].low,dayEnd=t+86400-3600; // agle din 05:30 tak
    const winEnd=t-6.5*3600+P.win*3600;let j=i+4,taken=0;const dirs=new Set();
    const trendD=hi>0?(H1[hi].close>E[hi]?1:-1):0;
    if(P.maxR&&(rh-rl)>P.maxR*A[i+3]){i+=4;continue}
    while(j<n&&B[j].time<winEnd&&B[j].time<dayEnd){const q=B[j],body=Math.abs(q.close-q.open),rg=q.high-q.low;let d=0;
      if(q.close>rh&&B[j-1].close<=rh)d=1;else if(q.close<rl&&B[j-1].close>=rl)d=-1;
      if(d&&!dirs.has(d)&&rg>0&&body/rg>=P.body&&(d>0?q.close>q.open:q.close<q.open)&&(!P.trend||d===trendD)){dirs.add(d);
        const lvl=d>0?rh:rl,sl=lvl-d*P.slA*A[j],en=P.mode==='close'?q.close:(d>0?q.high*(1+P.buf):q.low*(1-P.buf));let k=-1,e=en;
        if(P.mode==='close'){k=j+1;e=B[j+1]?B[j+1].open:null}else for(let m=j+1;m<=j+P.vb&&m<n;m++){const b=B[m];if(d>0?b.low<=sl:b.high>=sl)break;if(d>0?b.high>=en:b.low<=en){k=m;e=d>0?Math.max(en,b.open):Math.min(en,b.open);break}}
        if(k>0&&e&&d*(e-sl)>0){let endK=k;while(endK+1<n&&B[endK+1].time<dayEnd)endK++;const r=manage(B,k,d,e,sl,{t2r:P.t2r,end:endK});T.push({p:r.p,rk:Math.abs(e-sl)/e*100,t:q.time,d});taken++;j=r.k+1;if(!P.both||taken>=2)break;continue}}
      j++}
    i+=4}
  return T}
/* ═══════ 2) 15/5/1 ═══════ */
function swings(B,L){const n=B.length,sh=new Array(n).fill(null),sl=new Array(n).fill(null);let lh=null,ll=null;for(let i=0;i<n;i++){const k=i-L;if(k>=L){let h=true,l=true;for(let m=1;m<=L;m++){if(!(B[k].high>B[k-m].high&&B[k].high>=B[k+m].high))h=false;if(!(B[k].low<B[k-m].low&&B[k].low<=B[k+m].low))l=false}if(h)lh=B[k].high;if(l)ll=B[k].low}sh[i]=lh;sl[i]=ll}return{sh,sl}}
function f151(M1,M5,M15,P){P=Object.assign({lvl:'swing5',trend:1,buf:.0003,vb:3,t2:'trail',minRisk:0,maxRisk:1,sess:null},P);const n=M1.length,c15=M15.map(b=>b.close),E15=ema(c15,50),S5=swings(M5,2),S1=swings(M1,2),T=[];
  let i15=0,i5=0,busy=-1;const dayRange={};
  // 6:30 pehla 15m range
  M15.forEach(b=>{if(Math.abs(ist(b.time)-6.5)<1e-6){const d=Math.floor((b.time+IST)/86400);dayRange[d]=[b.high,b.low,b.time+900]}});
  const used=new Set();
  for(let i=3;i<n-1;i++){const t=M1[i].time;while(i15+1<M15.length&&M15[i15+1].time+900<=t+60)i15++;while(i5+1<M5.length&&M5[i5+1].time+300<=t+60)i5++;if(i<=busy)continue;
    if(P.sess){const h=ist(t);if(!(h>=P.sess[0]&&h<P.sess[1]))continue}
    const tr=M15[i15]&&M15[i15].time+900<=t+60?(c15[i15]>E15[i15]?1:-1):0;let up,dn,key;
    if(P.lvl==='swing5'){up=S5.sh[i5];dn=S5.sl[i5];key=up+'|'+dn}else{const d=Math.floor((t+IST)/86400),r=dayRange[d];if(!r||t<r[2])continue;up=r[0];dn=r[1];key='d'+d}
    if(up==null||dn==null)continue;const q=M1[i],pc=M1[i-1].close;let d=0;
    if(q.close>up&&pc<=up)d=1;else if(q.close<dn&&pc>=dn)d=-1;if(!d)continue;if(P.trend&&d!==tr)continue;const uk=key+'|'+d;if(used.has(uk))continue;used.add(uk);
    const en=d>0?q.high*(1+P.buf):q.low*(1-P.buf);const swl=d>0?S1.sl[i]:S1.sh[i];if(swl==null)continue;const sl=d>0?swl*(1-P.buf):swl*(1+P.buf);if(d*(en-sl)<=0)continue;const rk=Math.abs(en-sl)/en*100;if(rk<P.minRisk||rk>P.maxRisk)continue;
    let k=-1,e=en;for(let m=i+1;m<=i+P.vb&&m<n;m++){const b=M1[m];if(d>0?b.low<=sl:b.high>=sl)break;if(d>0?b.high>=en:b.low<=en){k=m;e=d>0?Math.max(en,b.open):Math.min(en,b.open);break}}if(k<0)continue;
    const trail=(m,s)=>{const v=d>0?S1.sl[m]:S1.sh[m];return v==null?null:(d>0?v*(1-P.buf):v*(1+P.buf))};
    const r=manage(M1,k,d,e,sl,P.t2==='trail'?{trail,end:Math.min(n-1,k+600)}:{t2r:+P.t2,end:Math.min(n-1,k+600)});T.push({p:r.p,rk,t,d});busy=r.k}
  return T}
/* ═══════ 3) Williams Alligator + Fractal ═══════ */
function smma(a,n){const o=new Array(a.length).fill(null);let s=0;for(let i=0;i<a.length;i++){if(i<n){s+=a[i];if(i===n-1)o[i]=s/n;continue}o[i]=(o[i-1]*(n-1)+a[i])/n}return o}
function allig(B,P){P=Object.assign({buf:.002,trail:'fractal',t1:1,both:1,lips:1,filt:0},P);const n=B.length,md=B.map(b=>(b.high+b.low)/2),j13=smma(md,13),t8=smma(md,8),l5=smma(md,5),A=atr(B,14);
  const jaw=i=>i>=8?j13[i-8]:null,teeth=i=>i>=5?t8[i-5]:null,lips=i=>i>=3?l5[i-3]:null;
  const fh=new Array(n).fill(null),fl=new Array(n).fill(null);let lh=null,ll=null,lhk=-1,llk=-1;
  for(let i=0;i<n;i++){const k=i-2;if(k>=2){const b=B[k];if(b.high>B[k-1].high&&b.high>B[k-2].high&&b.high>B[k+1].high&&b.high>B[k+2].high){lh=b.high;lhk=k}if(b.low<B[k-1].low&&b.low<B[k-2].low&&b.low<B[k+1].low&&b.low<B[k+2].low){ll=b.low;llk=k}}fh[i]={v:lh,k:lhk};fl[i]={v:ll,k:llk}}
  const T=[];let i=30;
  while(i<n-1){const J=jaw(i),Te=teeth(i),Li=lips(i),c=B[i].close;if(J==null||Te==null||Li==null){i++;continue}
    let d=0;if(c>Li&&Li>Te&&Te>J)d=1;else if(P.both&&c<Li&&Li<Te&&Te<J)d=-1;
    if(P.filt==='gap'&&d&&Math.abs(Li-J)<0.5*A[i])d=0;
    if(!d){i++;continue}
    const F=d>0?fh[i]:fl[i],G=d>0?fl[i]:fh[i];if(F.v==null||G.v==null){i++;continue}
    // fractal abhi tak toota nahi ho
    let broken=false;for(let m=F.k+1;m<=i;m++){if(d>0?B[m].high>F.v*(1+P.buf):B[m].low<F.v*(1-P.buf)){broken=true;break}}if(broken){i++;continue}
    const en=d>0?F.v*(1+P.buf):F.v*(1-P.buf),sl=d>0?G.v*(1-P.buf):G.v*(1+P.buf);if(d*(en-sl)<=0){i++;continue}
    const b=B[i+1];if(!(d>0?b.high>=en:b.low<=en)){i++;continue}
    const e=d>0?Math.max(en,b.open):Math.min(en,b.open);if(d*(e-sl)<=0){i++;continue}
    const tr=(m,s)=>{const f=d>0?fl[m]:fh[m];return f.v==null?null:(d>0?f.v*(1-P.buf):f.v*(1+P.buf))};
    let r;if(P.trail==='fractal')r=manage(B,i+1,d,e,sl,{trail:tr,afterT1:(m,ee)=>{const v=tr(m);return v!=null&&d*(v-sl)>0?v:sl}});
    else if(P.trail==='teeth')r=manage(B,i+1,d,e,sl,{trail:(m)=>teeth(m),afterT1:(m,ee)=>ee});
    else r=manage(B,i+1,d,e,sl,{t2r:+P.trail});
    T.push({p:r.p,rk:Math.abs(e-sl)/e*100,t:B[i+1].time,d});i=r.k+1}
  return T}
if(require.main!==module)module.exports={orb,f151,allig,manage};else (async()=>{
 if(PART.includes('1')){console.log('\n################ 1) 6:30 IST ORB (60m range, 15m trade, SL 2 ATR, T1 1R 50%, T2 2R SL cost) — 2 saal ################');
  const SY=['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','BNBUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT','LINKUSDT'],V=[
   ['1 ORIGINAL (body 60%, poora din)',{}],['2 body 50%',{body:.5}],['3 body 70%',{body:.7}],['4 SL 1 ATR',{slA:1}],['5 SL 1.5 ATR',{slA:1.5}],
   ['6 sirf 1H EMA50 trend disha',{trend:1}],['7 window sirf 13:30 IST tak',{win:13.5}],['8 range > 3 ATR to chhodo',{maxR:3}],['9 entry close par',{mode:'close'}],
   ['10 T2 3R',{t2r:3}],['11 = 6 + 7',{trend:1,win:13.5}],['12 = 4 + 6',{slA:1,trend:1}],['13 = 6 + 8',{trend:1,maxR:3}]],G={};
  for(const sym of SY){const B=await kl(sym,'15m',730),H=await kl(sym,'1h',735);if(B.length<5000){console.log('skip',sym);continue}const days=(B[B.length-1].time-B[0].time)/86400;console.log(`\n## ${sym} 15m ${B.length} bars (${days.toFixed(0)} din)`);
   for(const [nm,P] of V){const T=orb(B,H,P),r=stat(T,days);console.log('ORB',sym.replace('USDT','').padEnd(5),nm.padEnd(34),r.s);(G[nm]=G[nm]||[]).push(...T.map(x=>({...x,sym})))}}
  console.log('\n## SAB COIN MILA KE');for(const [nm,T] of Object.entries(G)){T.sort((a,b)=>a.t-b.t);console.log('ORBALL',nm.padEnd(34),stat(T,730).s)}}
 if(PART.includes('2')){console.log('\n################ 2) 15/5/1 (15m trend EMA50, 5m swing level, 1m breakout, SL 1m swing, T1 1R, trail 1m swing) — 180 din ################');
  const V=[['1 MAANA HUA (5m swing level, 15m trend)',{}],['2 bina 15m trend',{trend:0}],['3 level = 6:30 ka pehla 15m candle',{lvl:'orb'}],['4 = 3 bina trend',{lvl:'orb',trend:0}],
   ['5 risk >= 0.25% (chhote SL chhodo)',{minRisk:.25}],['6 risk >= 0.4%',{minRisk:.4}],['7 T2 fix 2R',{t2:2}],['8 = 5 + T2 2R',{minRisk:.25,t2:2}],['9 sirf 18:00-24:00 IST',{sess:[18,24]}],['10 = 5 + 9',{minRisk:.25,sess:[18,24]}]],G={};
  for(const sym of ['BTCUSDT','ETHUSDT','SOLUSDT']){const M1=await kl(sym,'1m',180),M5=await kl(sym,'5m',182),M15=await kl(sym,'15m',185);const days=(M1[M1.length-1].time-M1[0].time)/86400;console.log(`\n## ${sym} 1m ${M1.length} bars (${days.toFixed(0)} din)`);
   for(const [nm,P] of V){const T=f151(M1,M5,M15,P),r=stat(T,days);console.log('F151',sym.replace('USDT','').padEnd(5),nm.padEnd(40),r.s);(G[nm]=G[nm]||[]).push(...T)}}
  console.log('\n## SAB MILA KE');for(const [nm,T] of Object.entries(G)){T.sort((a,b)=>a.t-b.t);console.log('F151ALL',nm.padEnd(40),stat(T,180).s)}}
 if(PART.includes('3')){console.log('\n################ 3) WILLIAMS ALLIGATOR + FRACTAL (buffer 0.2%, T1 1R 50%, SL fractal par, trail fractal) ################');
  const SY=['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT','ADAUSDT','LINKUSDT','DOGEUSDT','AVAXUSDT','PAXGUSDT'],V=[['1 ORIGINAL daily (BUY+SELL)',{}],['2 sirf BUY',{both:0}],['3 trail Teeth line se',{trail:'teeth'}],['4 T2 fix 3R',{trail:'3'}],['5 Lips-Jaw gap > 0.5 ATR',{filt:'gap'}],['6 = 2 + 5',{both:0,filt:'gap'}]],G={},G4={};
  for(const sym of SY){for(const [tf,lab,days] of [['1d','DAILY',2600],['4h','4H',1100]]){const B=await kl(sym,tf,days);if(B.length<300){console.log('skip',sym,tf);continue}const dd=(B[B.length-1].time-B[0].time)/86400;console.log(`\n## ${sym} ${lab} ${B.length} bars ${new Date(B[0].time*1000).toISOString().slice(0,10)} se`);
   for(const [nm,P] of V){const T=allig(B,P),r=stat(T,dd);console.log('ALG',lab.padEnd(5),sym.replace('USDT','').padEnd(5),nm.padEnd(30),r.s);((tf==='1d'?G:G4)[nm]=(tf==='1d'?G:G4)[nm]||[]).push(...T)}}}
  console.log('\n## SAB MILA KE');for(const [g,lab] of [[G,'DAILY'],[G4,'4H']])for(const [nm,T] of Object.entries(g)){T.sort((a,b)=>a.t-b.t);console.log('ALGALL',lab.padEnd(5),nm.padEnd(30),stat(T,lab==='DAILY'?2600:1100).s)}}
})();
