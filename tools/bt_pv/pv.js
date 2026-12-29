// 📊 Price–Volume relationship backtest
// State: 1 = price ⬆ + volume ⬆ (asli tezi) · 2 = price ⬆ + volume ⬇ (kamzor tezi) · 3 = price ⬇ + volume ⬆ (asli girawat) · 4 = price ⬇ + volume ⬇ (kamzor girawat) · 0 = volume normal
// A) Akela: state 1 shuru → BUY, state 3 → SELL (aur ulta: 4 → BUY bounce, 2 → SELL). SL 1.5 ATR, target 2R/3R.
// B) Filter: Liquidity Sweep (app core) aur Leg-In/UOC Demand zone (app core) — entry ke waqt state ke hisaab se nateeja.
const fs=require('fs'),path=require('path'),zlib=require('zlib');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const IH=fs.readFileSync(path.join(__dirname,'..','..','index.html'),'utf8'),core=(a,b,n)=>new Function(IH.slice(IH.indexOf(a),IH.indexOf(b))+';return '+n)();
const lswScan=core('/* LSW CORE START','/* LSW CORE END */','lswScan'),sdzScan=core('/* SDZ CORE START */','/* SDZ CORE END */','sdzScan');
async function kl(sym,iv,days){const sec={'1h':3600,'4h':14400,'1d':86400}[iv],end=Date.now();let t=end-days*864e5,all=[];while(t<end){let j=null;for(let a=0;a<5;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(1000)}if(!Array.isArray(j)||!j.length)break;for(const k of j)all.push([k[0]/1000,+k[1],+k[2],+k[3],+k[4],+k[5]]);t=j[j.length-1][0]+sec*1000;await sleep(20)}return all.filter(b=>b[0]+sec<=end/1000)}
function atr(B){const o=[];let a=null;for(let i=0;i<B.length;i++){const tr=i?Math.max(B[i][2]-B[i][3],Math.abs(B[i][2]-B[i-1][4]),Math.abs(B[i][3]-B[i-1][4])):B[i][2]-B[i][3];a=a==null?tr:(a*13+tr)/14;o.push(a)}return o}
// N = price lookback, vs/vl = chhota/bada volume average, th = kitna farak
function states(B,N=10,vs=5,vl=20,th=0.1){const n=B.length,C=B.map(b=>b[4]),V=B.map(b=>b[5]),cs=[0];for(let i=0;i<n;i++)cs.push(cs[i]+V[i]);const o=new Array(n).fill(0);
  for(let i=Math.max(N,vl);i<n;i++){const up=C[i]>C[i-N],dn=C[i]<C[i-N],a=(cs[i+1]-cs[i+1-vs])/vs,b=(cs[i+1]-cs[i+1-vl])/vl;if(!(b>0))continue;const r=a/b,vu=r>1+th,vd=r<1-th;o[i]=up&&vu?1:up&&vd?2:dn&&vu?3:dn&&vd?4:0}return o}
function sim(B,k,d,sl,R,H){const e=B[k][4],risk=Math.abs(e-sl),tp=e+d*R*risk;for(let j=k+1;j<B.length&&j<=k+H;j++){const b=B[j];if(d>0?b[3]<=sl:b[2]>=sl)return{ex:sl,j};if(d>0?b[2]>=tp:b[3]<=tp)return{ex:tp,j}}const j=Math.min(B.length-1,k+H);return{ex:B[j][4],j}}
const agg=a=>a.length?{n:a.length,win:+(a.filter(x=>x>0).length/a.length*100).toFixed(1),avgR:+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(3)}:null;
const OUT=[];const P=(...a)=>{console.log(a.join(' '))};
function standalone(nm,data,cost,H,maxRisk,par){const T={};for(const s in data){const B=data[s];if(!B||B.length<120)continue;const st=states(B,...par),A=atr(B);let busy=-1;
    for(let k=30;k<B.length-1;k++){if(k<=busy)continue;const x=st[k],px=st[k-1];if(x===px||!x)continue;
      const d=x===1||x===4?1:-1,kind=x===1?'1→BUY (tezi+vol)':x===3?'3→SELL (girawat+vol)':x===4?'4→BUY (girawat, vol kam = bounce)':'2→SELL (tezi, vol kam = palat)';const e=B[k][4],sl=e-d*1.5*A[k],rp=Math.abs(e-sl)/e*100;if(!(rp>0.05&&rp<=maxRisk))continue;
      let jmax=k;for(const R of [2,3]){const r=sim(B,k,d,sl,R,H);jmax=Math.max(jmax,r.j);(T[kind+' '+R+'R']=T[kind+' '+R+'R']||[]).push([B[k][0],(d*(r.ex-e)/e*100-cost)/rp])}busy=jmax}}
  for(const [k,a] of Object.entries(T)){const ts=a.map(x=>x[0]).sort((p,q)=>p-q),cut=ts[Math.floor(ts.length*0.6)];const o={t:'A',ds:nm,par:par.join('/'),k,all:agg(a.map(x=>x[1])),train:agg(a.filter(x=>x[0]<cut).map(x=>x[1])),test:agg(a.filter(x=>x[0]>=cut).map(x=>x[1]))};OUT.push(o);P('A',nm,par.join('/'),k.padEnd(36),JSON.stringify(o.all),'test',JSON.stringify(o.test))}}
function filt(nm,data,mk,par){const G={};const add=(g,t,r)=>{(G[g]=G[g]||[]).push([t,r])};
  for(const s in data){const B=data[s];if(!B||B.length<120)continue;const st=states(B,...par),O=B.map(b=>({time:b[0],open:b[1],high:b[2],low:b[3],close:b[4],volume:b[5]}));
    for(const x of mk(O)){const sv=st[x.k];add('sab',B[x.k][0],x.r);add('state '+sv,B[x.k][0],x.r);const al=x.d>0?sv===1:sv===3,ag=x.d>0?sv===3:sv===1,wk=x.d>0?sv===4:sv===2;add(al?'saath (BUY+1 / SELL+3)':ag?'ulta (BUY+3 / SELL+1)':wk?'kamzor ulta (BUY+4 / SELL+2)':'baaki',B[x.k][0],x.r)}}
  for(const [g,a] of Object.entries(G).sort()){const ts=a.map(x=>x[0]).sort((p,q)=>p-q),cut=ts[Math.floor(ts.length*0.6)];const o={t:'B',ds:nm,par:par.join('/'),k:g,all:agg(a.map(x=>x[1])),test:agg(a.filter(x=>x[0]>=cut).map(x=>x[1]))};OUT.push(o);P('B',nm,par.join('/'),g.padEnd(32),JSON.stringify(o.all),'test',JSON.stringify(o.test))}}
const SDZO={outK:0.8,inK:0.4,maxBase:2,ratio:2,boringBody:0.5,baseMaxR:1.2,awayZ:2,buf:0.05,rr:2,wait:300,hold:100,htf:0,buy:true,sell:true,cost:0.25};
(async()=>{const nse=JSON.parse(fs.readFileSync(process.argv[2])),n15=JSON.parse(fs.readFileSync(process.argv[3]));const d1={},h1={};for(const s in nse){d1[s]=nse[s]['1d'];h1[s]=nse[s]['1h']}
  const wk=D=>{const o=[];let c=null,ck=null;for(const b of D){const k=Math.floor((b[0]+19800+3*86400)/604800);if(k!==ck){if(c)o.push(c);c=b.slice();ck=k}else{c[2]=Math.max(c[2],b[2]);c[3]=Math.min(c[3],b[3]);c[4]=b[4];c[5]+=b[5]}}if(c)o.push(c);return o};const w1={};for(const s in d1)w1[s]=wk(d1[s]);
  for(const par of [[10,5,20,0.1],[5,3,20,0.15],[20,10,50,0.1]]){
    standalone('NSE 1D (Nifty50, 10 saal)',d1,0.25,10,8,par);standalone('NSE 1H (2 saal)',h1,0.1,7,3,par);standalone('NSE 15m (59 din)',n15,0.1,20,2,par)}
  const cx={};for(const [s,nm] of [['BTCUSDT','BTC'],['PAXGUSDT','GOLD']])for(const iv of ['4h','1d']){cx[nm+iv]=await kl(s,iv,iv==='4h'?1800:2600);P('dl',nm,iv,cx[nm+iv].length)}
  for(const iv of ['4h','1d'])standalone('BTC+GOLD '+iv,{BTC:cx['BTC'+iv],GOLD:cx['GOLD'+iv]},0.1,iv==='4h'?30:10,iv==='4h'?6:12,[10,5,20,0.1]);
  for(const par of [[10,5,20,0.1],[5,3,20,0.15]]){
    filt('Sweep 1D (sab sweep)',d1,O=>lswScan(O,{tf:'1d',tz:19800,buy:1,sell:1,R:3,hold:10,maxRisk:8,cost:0.25,mode:'all'}).filter(z=>z.st==='done').map(z=>({k:z.k,d:z.d,r:z.r})),par);
    filt('Sweep 1D (app Auto)',d1,O=>lswScan(O,{tf:'1d',tz:19800,buy:1,sell:0,R:3,hold:10,maxRisk:8,cost:0.25,mode:'auto'}).filter(z=>z.st==='done').map(z=>({k:z.k,d:z.d,r:z.r})),par);
    filt('Sweep 1W (app Auto)',w1,O=>lswScan(O,{tf:'1w',tz:19800,buy:1,sell:0,R:3,hold:8,maxRisk:15,cost:0.25,mode:'auto'}).filter(z=>z.st==='done').map(z=>({k:z.k,d:z.d,r:z.r})),par);
    filt('Demand/Supply zone 1D',d1,O=>{let Z=[];try{Z=sdzScan(O,SDZO)}catch(e){}return Z.filter(z=>z.j!=null&&z.r!=null&&z.st==='done').map(z=>({k:Math.max(0,z.j-1),d:z.dir,r:z.r}))},par)}
  {const b=zlib.gzipSync(JSON.stringify(OUT)).toString('base64');for(let i=0;i<b.length;i+=8000)console.log('RES'+String(i/8000).padStart(4,'0')+' '+b.slice(i,i+8000))}})();
