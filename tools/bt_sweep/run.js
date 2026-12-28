// Liquidity sweep backtest — NSE (15m / 1H / 1D) + BTC / Gold(PAXG) (1h / 4h / 1d)
// Sweep: candle pichhla level (swing high/low, PDH/PDL, 20-din high/low) todti hai par CLOSE wapas andar.
// Entry = sweep candle close, SL = wick + 0.1 ATR, target 1R/2R/3R, ek bar mein SL+TP dono → SL. Cost kaata.
const fs=require('fs'),zlib=require('zlib');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function kl(sym,iv,days){const sec={'30m':1800,'1h':3600,'4h':14400,'1d':86400}[iv],end=Date.now();let t=end-days*864e5,all=[];while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}if(!Array.isArray(j)||!j.length)break;for(const k of j)all.push([k[0]/1000,+k[1],+k[2],+k[3],+k[4],+k[5]]);t=j[j.length-1][0]+sec*1000;await sleep(20)}return all.filter(b=>b[0]+sec<=end/1000)}
const path=require('path');const IH=fs.readFileSync(path.join(__dirname,'..','..','index.html'),'utf8'),SC=IH.slice(IH.indexOf('/* SDZ CORE START */'),IH.indexOf('/* SDZ CORE END */'));const {sdzScan}=new Function(SC+';return{sdzScan}')();
const SDZO={outK:0.8,inK:0.4,maxBase:2,ratio:2,boringBody:0.5,baseMaxR:1.2,awayZ:2,buf:0.05,rr:2,wait:300,hold:100,htf:0,buy:true,sell:true,cost:0};
function zonesOf(B){let Z=[];try{Z=sdzScan(B.map(b=>({time:b[0],open:b[1],high:b[2],low:b[3],close:b[4]})),SDZO)}catch(e){console.log('sdz err',e.message);return[]}
  return Z.map(z=>{let brk=null;for(let j=z.i+1;j<B.length;j++){if(z.dir>0?B[j][4]<z.dist:B[j][4]>z.dist){brk=j;break}}return{i:z.i,d:z.dir,prox:z.prox,dist:z.dist,brk}})}
function rsi(C,n=14){const o=new Array(C.length).fill(50);let g=0,l=0;for(let i=1;i<C.length;i++){const ch=C[i]-C[i-1],u=Math.max(ch,0),dn=Math.max(-ch,0);if(i<=n){g+=u/n;l+=dn/n}else{g=(g*(n-1)+u)/n;l=(l*(n-1)+dn)/n}o[i]=l===0?100:100-100/(1+g/l)}return o}
function bbLo(C,n=20){const lo=[],hi=[];for(let i=0;i<C.length;i++){if(i<n){lo.push(null);hi.push(null);continue}let m=0;for(let j=i-n+1;j<=i;j++)m+=C[j];m/=n;let v=0;for(let j=i-n+1;j<=i;j++)v+=(C[j]-m)**2;const sd=Math.sqrt(v/n);lo.push(m-2*sd);hi.push(m+2*sd)}return{lo,hi}}
function aggTF(B,keyFn){const o=[];let cur=null,ck=null;for(const b of B){const k=keyFn(b[0]);if(k!==ck){if(cur)o.push(cur);cur=[b[0],b[1],b[2],b[3],b[4],b[5]];ck=k}else{cur[2]=Math.max(cur[2],b[2]);cur[3]=Math.min(cur[3],b[3]);cur[4]=b[4];cur[5]+=b[5]}}if(cur)o.push(cur);return o}
const wkKey=(t,tz)=>Math.floor((t+tz+3*86400)/(7*86400)),moKey=(t,tz)=>{const d=new Date((t+tz)*1000);return d.getUTCFullYear()*12+d.getUTCMonth()};
const IST=19800,dayOf=(t,tz)=>Math.floor((t+tz)/86400);
function ema(a,n){const k=2/(n+1),o=[];let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[i];o.push(i<n?null:e)}return o}
function atr(B,n=14){const o=[];let a=null;for(let i=0;i<B.length;i++){const tr=i?Math.max(B[i][2]-B[i][3],Math.abs(B[i][2]-B[i-1][4]),Math.abs(B[i][3]-B[i-1][4])):B[i][2]-B[i][3];a=a==null?tr:(a*(n-1)+tr)/n;o.push(a)}return o}
// cfg: {tz, eod(bool: NSE intraday exit same day), H(max bars), maxRisk%, cost%, lv:[...]}
function scan(B,cfg){const n=B.length;if(n<(cfg.tf==='1w'?150:260))return[];const K0=cfg.tf==='1w'?60:210;const C=B.map(b=>b[4]),E=ema(C,200),A=atr(B),V=B.map(b=>b[5]),RS=rsi(C),BB=bbLo(C),ZN=zonesOf(B),out=[];
  const vavg=i=>{let s=0;for(let j=i-20;j<i;j++)s+=V[j];return s/20};
  for(const lv of cfg.lv){let act=[];let busyUntil=-1,dayDone={};
    for(let k=K0;k<n-1;k++){const [t,o,h,l,c,v]=B[k];let hiL=null,loL=null,hiI=null,loI=null;
      if(lv==='swing'){// pivot N=3, confirmed by k-1
        const p=k-4;if(p>=3){const ph=B[p][2],pl=B[p][3];let isH=true,isL=true;for(let q=p-3;q<=p+3;q++){if(q===p)continue;if(B[q][2]>=ph)isH=false;if(B[q][3]<=pl)isL=false}if(isH)act.push({d:-1,v:ph,i:p});if(isL)act.push({d:1,v:pl,i:p})}
        act=act.filter(x=>k-x.i<=60);
        const sh=act.filter(x=>x.d<0&&h>x.v),sl=act.filter(x=>x.d>0&&l<x.v);
        if(sh.length){const x=sh.reduce((a,b)=>b.v<a.v?b:a);hiL=x.v;hiI=x.i}if(sl.length){const x=sl.reduce((a,b)=>b.v>a.v?b:a);loL=x.v;loI=x.i}
        act=act.filter(x=>!((x.d<0&&h>x.v)||(x.d>0&&l<x.v)))}
      else if(lv==='pdhl'){// previous day / (1D TF: previous week) high-low, pehla sweep hi
        const dk=cfg.tf==='1d'?wkKey(t,cfg.tz):cfg.tf==='1w'?moKey(t,cfg.tz):dayOf(t,cfg.tz);if(cfg._dk!==dk){cfg._ph=cfg._ch;cfg._pl=cfg._cl;cfg._phi=cfg._chi;cfg._pli=cfg._cli;cfg._ch=-1e18;cfg._cl=1e18;cfg._dk=dk;dayDone={}}
        if(cfg._ph!=null&&cfg._ph>-1e18){if(h>cfg._ph&&!dayDone.h){hiL=cfg._ph;hiI=cfg._phi;dayDone.h=1}if(l<cfg._pl&&!dayDone.l){loL=cfg._pl;loI=cfg._pli;dayDone.l=1}}
        if(h>cfg._ch){cfg._ch=h;cfg._chi=k}if(l<cfg._cl){cfg._cl=l;cfg._cli=k}}
      else if(lv==='hl20'){let mh=-1e18,ml=1e18,mi=0,ni=0;for(let j=k-20;j<k;j++){if(B[j][2]>mh){mh=B[j][2];mi=j}if(B[j][3]<ml){ml=B[j][3];ni=j}}if(h>mh){hiL=mh;hiI=mi}if(l<ml){loL=ml;loI=ni}}
      if(k<=busyUntil)continue;
      for(const [d,L,LI] of [[-1,hiL,hiI],[1,loL,loI]]){if(L==null)continue;if(d<0?!(c<L):!(c>L))continue;// close wapas andar
        if(cfg.eod){const nx=B[k+1];if(!nx||dayOf(nx[0],cfg.tz)!==dayOf(t,cfg.tz))continue;const hm=((t+cfg.tz)%86400)/60;if(hm>=14*60+45)continue}
        const ext=d<0?h:l,sl=ext-d*0.1*A[k],e=c,risk=Math.abs(e-sl),rp=risk/e*100;if(!(rp>0.05&&rp<=cfg.maxRisk))continue;
        const rng=h-l,wick=d<0?h-Math.max(o,c):Math.min(o,c)-l,beyond=d<0?h-L:L-l;
        const f={trend:E[k]!=null&&(d<0?c<E[k]:c>E[k]),vol:V[k]>0&&vavg(k)>0&&V[k]>=1.5*vavg(k),strong:rng>0&&wick/rng>=0.5&&(d<0?c<o:c>o),deep:beyond>=0.3*A[k],
          rsi_ext:d>0?RS[k]<=40:RS[k]>=60,
          rsi_div:LI!=null&&LI<k&&(d>0?RS[k]>RS[LI]+2:RS[k]<RS[LI]-2),
          bb:BB.lo[k]!=null&&(d>0?l<BB.lo[k]&&c>BB.lo[k]:h>BB.hi[k]&&c<BB.hi[k]),
          sdz:ZN.some(z=>z.d===d&&z.i<k&&k-z.i<=150&&(z.brk==null||z.brk>k)&&(d>0?l<=z.prox&&c>z.dist:h>=z.prox&&c<z.dist))};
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
  const m30={};for(const s in n15)m30[s]=aggTF(n15[s],t=>Math.floor((t+IST-33300)/1800));
  DS.push({nm:'NSE 30m (59 din, Nifty100)',tf:'30m',tz:IST,eod:1,H:16,maxRisk:2.5,cost:0.1,data:m30});
  const h1={},d1={};for(const s in nse){h1[s]=nse[s]['1h'];d1[s]=nse[s]['1d']}
  DS.push({nm:'NSE 1H (2 saal, Nifty50)',tf:'1h',tz:IST,eod:1,H:8,maxRisk:3,cost:0.1,data:h1});
  DS.push({nm:'NSE 1H swing (max 2 din)',tf:'1h',tz:IST,eod:0,H:14,maxRisk:3,cost:0.25,data:h1});
  DS.push({nm:'NSE 1D (10 saal, Nifty50)',tf:'1d',tz:IST,eod:0,H:10,maxRisk:8,cost:0.25,data:d1});
  const w1={};for(const s in d1)w1[s]=aggTF(d1[s],t=>wkKey(t,IST));
  DS.push({nm:'NSE 1W (10 saal, Nifty50)',tf:'1w',tz:IST,eod:0,H:8,maxRisk:15,cost:0.25,data:w1});
  const cx={};if(!process.env.NOCX)for(const [s,nm] of [['BTCUSDT','BTC'],['PAXGUSDT','GOLD']])for(const iv of ['30m','1h','4h','1d']){cx[nm+iv]=await kl(s,iv,iv==='30m'?1100:iv==='1h'?1100:iv==='4h'?1800:2600);console.log('dl',nm,iv,cx[nm+iv].length)}
  if(!process.env.NOCX){for(const nm of ['BTC','GOLD'])cx[nm+'1w']=aggTF(cx[nm+'1d'],t=>wkKey(t,0));
    for(const iv of ['30m','1h','4h','1d','1w'])for(const nm of ['BTC','GOLD'])DS.push({nm:`${nm} ${iv}`,tf:iv,tz:0,eod:0,H:{'30m':48,'1h':24,'4h':30,'1d':10,'1w':8}[iv],maxRisk:{'30m':2,'1h':3,'4h':6,'1d':12,'1w':25}[iv],cost:0.1,data:{[nm]:cx[nm+iv]}})}
  const FIL={sdz:f=>f.sdz,'sdz+vol':f=>f.sdz&&f.vol,'sdz+trend':f=>f.sdz&&f.trend,'sdz+rsi_div':f=>f.sdz&&f.rsi_div,'sdz+strong':f=>f.sdz&&f.strong,rsi_div:f=>f.rsi_div,'rsi_div+vol':f=>f.rsi_div&&f.vol,'trend+rsi_div':f=>f.trend&&f.rsi_div,rsi_ext:f=>f.rsi_ext,'rsi_ext+vol':f=>f.rsi_ext&&f.vol,bb:f=>f.bb,'bb+vol':f=>f.bb&&f.vol,'vol+deep':f=>f.vol&&f.deep,sab:()=>1,trend:f=>f.trend,ulta_trend:f=>!f.trend,vol:f=>f.vol,strong:f=>f.strong,deep:f=>f.deep,'trend+strong':f=>f.trend&&f.strong,'trend+vol':f=>f.trend&&f.vol,'trend+deep':f=>f.trend&&f.deep};
  const OUT=[];
  for(const ds of DS){let T=[];for(const s in ds.data){const B=ds.data[s];if(!B||B.length<(ds.tf==='1w'?150:300))continue;const lv=ds.tf==='1d'||ds.tf==='1w'?['swing','pdhl','hl20']:['swing','pdhl'];const MINB=ds.tf==='1w'?150:300;T.push(...scan(B,{tz:ds.tz,eod:ds.eod,H:ds.H,maxRisk:ds.maxRisk,cost:ds.cost,lv,tf:ds.tf}).map(x=>({...x,s})))}
    const ts=[...new Set(T.map(x=>x.t))].sort((a,b)=>a-b),cut=ts[Math.floor(ts.length*0.6)]||0;
    for(const lv of [...new Set(T.map(x=>x.lv))])for(const [fk,ff] of Object.entries(FIL))for(const side of ['both','buy','sell']){const A=T.filter(x=>x.lv===lv&&ff(x.f)&&(side==='both'||(side==='buy'?x.d>0:x.d<0)));if(A.length<(ds.tf==='1w'?8:10))continue;
      for(const R of [1,2,3]){const g=a=>agg(a.map(x=>x.r[R]));OUT.push({ds:ds.nm,lv,fk,side,R,all:g(A),train:g(A.filter(x=>x.t<cut)),test:g(A.filter(x=>x.t>=cut))})}}
    console.log('DS',ds.nm,'signals',T.length)}
  const pr=o=>`${o.ds} | ${o.lv} | ${o.fk} | ${o.side} | ${o.R}R | n ${o.all.n} jeet ${o.all.win}% avg ${o.all.avgR}R | train ${o.train?o.train.avgR:'-'} test ${o.test?o.test.avgR:'-'} (n ${o.test?o.test.n:0})`;
  console.log('==== BASE (sab, both) ====');OUT.filter(o=>o.fk==='sab'&&o.side==='both').forEach(o=>console.log('B',pr(o)));
  console.log('==== FILTER x DS (best R, n>=20) ====');const bestBy={};for(const o of OUT){if(o.all.n<20)continue;const k=o.ds+'|'+o.lv+'|'+o.fk+'|'+o.side;if(!bestBy[k]||o.all.avgR>bestBy[k].all.avgR)bestBy[k]=o}
  Object.values(bestBy).filter(o=>/sdz|rsi|bb/.test(o.fk)&&o.side!=='both'||o.fk==='sab'&&o.side==='both').forEach(o=>console.log('F',pr(o)));
  console.log('==== TOP (n>=40, train>0, test>0) ====');OUT.filter(o=>o.all.n>=40&&o.train&&o.test&&o.train.avgR>0&&o.test.avgR>0&&o.test.n>=15).sort((a,b)=>b.all.avgR-a.all.avgR).slice(0,60).forEach(o=>console.log('T',pr(o)));
  {const b=zlib.gzipSync(JSON.stringify(OUT.filter(o=>o.all.n>=8))).toString('base64');for(let i=0;i<b.length;i+=8000)console.log('RES'+String(i/8000).padStart(4,'0')+' '+b.slice(i,i+8000))}
})();
