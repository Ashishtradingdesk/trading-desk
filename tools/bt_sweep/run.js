// Liquidity sweep backtest — NSE (15m / 1H / 1D) + BTC / Gold(PAXG) (1h / 4h / 1d)
// Sweep: candle pichhla level (swing high/low, PDH/PDL, 20-din high/low) todti hai par CLOSE wapas andar.
// Entry = sweep candle close, SL = wick + 0.1 ATR, target 1R/2R/3R, ek bar mein SL+TP dono → SL. Cost kaata.
const fs=require('fs'),zlib=require('zlib');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function kl(sym,iv,days){const sec={'1h':3600,'4h':14400,'1d':86400}[iv],end=Date.now();let t=end-days*864e5,all=[];while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}if(!Array.isArray(j)||!j.length)break;for(const k of j)all.push([k[0]/1000,+k[1],+k[2],+k[3],+k[4],+k[5]]);t=j[j.length-1][0]+sec*1000;await sleep(20)}return all.filter(b=>b[0]+sec<=end/1000)}
const IST=19800,dayOf=(t,tz)=>Math.floor((t+tz)/86400);
function ema(a,n){const k=2/(n+1),o=[];let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[i];o.push(i<n?null:e)}return o}
function atr(B,n=14){const o=[];let a=null;for(let i=0;i<B.length;i++){const tr=i?Math.max(B[i][2]-B[i][3],Math.abs(B[i][2]-B[i-1][4]),Math.abs(B[i][3]-B[i-1][4])):B[i][2]-B[i][3];a=a==null?tr:(a*(n-1)+tr)/n;o.push(a)}return o}
// cfg: {tz, eod(bool: NSE intraday exit same day), H(max bars), maxRisk%, cost%, lv:[...]}
function scan(B,cfg){const n=B.length;if(n<260)return[];const C=B.map(b=>b[4]),E=ema(C,200),A=atr(B),V=B.map(b=>b[5]),out=[];
  const vavg=i=>{let s=0;for(let j=i-20;j<i;j++)s+=V[j];return s/20};
  for(const lv of cfg.lv){let act=[];let busyUntil=-1,dayDone={};
    for(let k=210;k<n-1;k++){const [t,o,h,l,c,v]=B[k];let hiL=null,loL=null;
      if(lv==='swing'){// pivot N=3, confirmed by k-1
        const p=k-4;if(p>=3){const ph=B[p][2],pl=B[p][3];let isH=true,isL=true;for(let q=p-3;q<=p+3;q++){if(q===p)continue;if(B[q][2]>=ph)isH=false;if(B[q][3]<=pl)isL=false}if(isH)act.push({d:-1,v:ph,i:p});if(isL)act.push({d:1,v:pl,i:p})}
        act=act.filter(x=>k-x.i<=60);
        const sh=act.filter(x=>x.d<0&&h>x.v),sl=act.filter(x=>x.d>0&&l<x.v);
        if(sh.length)hiL=Math.min(...sh.map(x=>x.v));if(sl.length)loL=Math.max(...sl.map(x=>x.v));
        act=act.filter(x=>!((x.d<0&&h>x.v)||(x.d>0&&l<x.v)))}
      else if(lv==='pdhl'){// previous day / (1D TF: previous week) high-low, pehla sweep hi
        const dk=cfg.tf==='1d'?Math.floor((t+cfg.tz+3*86400)/(7*86400)):dayOf(t,cfg.tz);if(cfg._dk!==dk){cfg._ph=cfg._ch;cfg._pl=cfg._cl;cfg._ch=-1e18;cfg._cl=1e18;cfg._dk=dk;dayDone={}}
        if(cfg._ph!=null&&cfg._ph>-1e18){if(h>cfg._ph&&!dayDone.h){hiL=cfg._ph;dayDone.h=1}if(l<cfg._pl&&!dayDone.l){loL=cfg._pl;dayDone.l=1}}
        cfg._ch=Math.max(cfg._ch,h);cfg._cl=Math.min(cfg._cl,l)}
      else if(lv==='hl20'){let mh=-1e18,ml=1e18;for(let j=k-20;j<k;j++){mh=Math.max(mh,B[j][2]);ml=Math.min(ml,B[j][3])}if(h>mh)hiL=mh;if(l<ml)loL=ml}
      if(k<=busyUntil)continue;
      for(const [d,L] of [[-1,hiL],[1,loL]]){if(L==null)continue;if(d<0?!(c<L):!(c>L))continue;// close wapas andar
        if(cfg.eod){const nx=B[k+1];if(!nx||dayOf(nx[0],cfg.tz)!==dayOf(t,cfg.tz))continue;const hm=((t+cfg.tz)%86400)/60;if(hm>=14*60+45)continue}
        const ext=d<0?h:l,sl=ext-d*0.1*A[k],e=c,risk=Math.abs(e-sl),rp=risk/e*100;if(!(rp>0.05&&rp<=cfg.maxRisk))continue;
        const rng=h-l,wick=d<0?h-Math.max(o,c):Math.min(o,c)-l,beyond=d<0?h-L:L-l;
        const f={trend:E[k]!=null&&(d<0?c<E[k]:c>E[k]),vol:V[k]>0&&vavg(k)>0&&V[k]>=1.5*vavg(k),strong:rng>0&&wick/rng>=0.5&&(d<0?c<o:c>o),deep:beyond>=0.3*A[k]};
        const res={};let endK=k;
        for(const R of [1,2,3]){const tp=e+d*R*risk;let ex=null,j=k+1;
          for(;j<n&&j<=k+cfg.H;j++){const b=B[j];if(cfg.eod&&dayOf(b[0],cfg.tz)!==dayOf(t,cfg.tz)){ex=B[j-1][4];j--;break}
            if(d<0?b[2]>=sl:b[3]<=sl){ex=sl;break}if(d<0?b[3]<=tp:b[2]>=tp){ex=tp;break}}
          if(ex==null){j=Math.min(j,n-1);ex=B[j][4]}endK=Math.max(endK,j);
          res[R]=(d*(ex-e)/e*100-cfg.cost)/rp}
        out.push({lv,t,d,f,rp:+rp.toFixed(3),r:res});busyUntil=endK;break}}}
  return out}
function agg(a){if(!a.length)return null;const s=a.reduce((x,y)=>x+y,0);return{n:a.length,win:+(a.filter(x=>x>0).length/a.length*100).toFixed(1),avgR:+(s/a.length).toFixed(3)}}
(async()=>{const DS=[];
  const nse=JSON.parse(fs.readFileSync(process.argv[2])),n15=JSON.parse(fs.readFileSync(process.argv[3]));
  DS.push({nm:'NSE 15m (59 din, Nifty100)',tf:'15m',tz:IST,eod:1,H:30,maxRisk:2,cost:0.1,data:n15});
  const h1={},d1={};for(const s in nse){h1[s]=nse[s]['1h'];d1[s]=nse[s]['1d']}
  DS.push({nm:'NSE 1H (2 saal, Nifty50)',tf:'1h',tz:IST,eod:1,H:8,maxRisk:3,cost:0.1,data:h1});
  DS.push({nm:'NSE 1H swing (max 2 din)',tf:'1h',tz:IST,eod:0,H:14,maxRisk:3,cost:0.25,data:h1});
  DS.push({nm:'NSE 1D (10 saal, Nifty50)',tf:'1d',tz:IST,eod:0,H:10,maxRisk:8,cost:0.25,data:d1});
  const cx={};if(!process.env.NOCX)for(const [s,nm] of [['BTCUSDT','BTC'],['PAXGUSDT','GOLD']])for(const iv of ['1h','4h','1d']){cx[nm+iv]=await kl(s,iv,iv==='1h'?1100:iv==='4h'?1800:2600);console.log('dl',nm,iv,cx[nm+iv].length)}
  if(!process.env.NOCX)for(const iv of ['1h','4h','1d'])for(const nm of ['BTC','GOLD'])DS.push({nm:`${nm} ${iv}`,tf:iv,tz:0,eod:0,H:{'1h':24,'4h':30,'1d':10}[iv],maxRisk:{'1h':3,'4h':6,'1d':12}[iv],cost:0.1,data:{[nm]:cx[nm+iv]}});
  const FIL={sab:()=>1,trend:f=>f.trend,ulta_trend:f=>!f.trend,vol:f=>f.vol,strong:f=>f.strong,deep:f=>f.deep,'trend+strong':f=>f.trend&&f.strong,'trend+vol':f=>f.trend&&f.vol,'trend+deep':f=>f.trend&&f.deep};
  const OUT=[];
  for(const ds of DS){let T=[];for(const s in ds.data){const B=ds.data[s];if(!B||B.length<300)continue;const lv=ds.tf==='1d'?['swing','pdhl','hl20']:['swing','pdhl'];T.push(...scan(B,{tz:ds.tz,eod:ds.eod,H:ds.H,maxRisk:ds.maxRisk,cost:ds.cost,lv,tf:ds.tf}).map(x=>({...x,s})))}
    const ts=[...new Set(T.map(x=>x.t))].sort((a,b)=>a-b),cut=ts[Math.floor(ts.length*0.6)]||0;
    for(const lv of [...new Set(T.map(x=>x.lv))])for(const [fk,ff] of Object.entries(FIL))for(const side of ['both','buy','sell']){const A=T.filter(x=>x.lv===lv&&ff(x.f)&&(side==='both'||(side==='buy'?x.d>0:x.d<0)));if(A.length<10)continue;
      for(const R of [1,2,3]){const g=a=>agg(a.map(x=>x.r[R]));OUT.push({ds:ds.nm,lv,fk,side,R,all:g(A),train:g(A.filter(x=>x.t<cut)),test:g(A.filter(x=>x.t>=cut))})}}
    console.log('DS',ds.nm,'signals',T.length)}
  const pr=o=>`${o.ds} | ${o.lv} | ${o.fk} | ${o.side} | ${o.R}R | n ${o.all.n} jeet ${o.all.win}% avg ${o.all.avgR}R | train ${o.train?o.train.avgR:'-'} test ${o.test?o.test.avgR:'-'} (n ${o.test?o.test.n:0})`;
  console.log('==== BASE (sab, both) ====');OUT.filter(o=>o.fk==='sab'&&o.side==='both').forEach(o=>console.log('B',pr(o)));
  console.log('==== TOP (n>=40, train>0, test>0) ====');OUT.filter(o=>o.all.n>=40&&o.train&&o.test&&o.train.avgR>0&&o.test.avgR>0&&o.test.n>=15).sort((a,b)=>b.all.avgR-a.all.avgR).slice(0,60).forEach(o=>console.log('T',pr(o)));
  console.log('RESB64 '+zlib.gzipSync(JSON.stringify(OUT)).toString('base64'));
})();
