// 🧪 NSE intraday report card — app (index.html) ka hi setup code server par: ORB, Gap&Go, PDH/PDL 3x vol, Vande Bharat, TGL-LVB (Low Volume),
// S7 Retest, S7 3★ Breakout, S7 Ulta Pulta, NH/NL, S9, Narrow Range (5-min, branch intra/5m) + C to C (Agni), Positive/Negative N (daily) + Big Money (5-min).
// Usage: node intra_card.js <intra_5m_dir> <daily.json> <out.json>
const fs=require('fs'),path=require('path'),zlib=require('zlib');let acorn;try{acorn=require('acorn')}catch(e){acorn=require(path.join(process.env.ACORN_DIR||'/tmp/acorn','node_modules','acorn'))}
const html=fs.readFileSync(path.join(__dirname,'..','..','index.html'),'utf8');const scr=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);const src=scr[scr.length-1];
const ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'script',allowReturnOutsideFunction:true,allowAwaitOutsideFunction:true});
const FN=new Set(['btSim','btTrig','btAdd','btTri','btSym','vbCalc','tgCalc','s7Calc','s9Lv','dailyOf','tallIdx','c2cFind','pnCalc']);
const VARS=new Set(['btIST','S7K','S7D','S7CONF']);const parts=[];
const TOP=[];ast.body.forEach(n=>{if(n.type==='BlockStatement')TOP.push(...n.body);else TOP.push(n)});
for(const nd of TOP){const t=src.slice(nd.start,nd.end);
  if(nd.type==='FunctionDeclaration'&&FN.has(nd.id.name))parts.push(t);
  else if(nd.type==='VariableDeclaration'&&nd.declarations.some(d=>d.id&&VARS.has(d.id.name)))parts.push(t);
  else if((nd.type==='IfStatement'||nd.type==='ExpressionStatement')&&/^(if\(!S\.(vb|tg|s7|c2c|pn)\)|Object\.keys\(S7K\)|if\(S\.s7\.)/.test(t))parts.push(t)}
// bade-akshar wale constant (TGD, VBD …) jo code mein use hote hain, unke declaration bhi
for(let it=0;it<4;it++){const txt=parts.join('\n'),ids=new Set(txt.match(/\b[A-Z][A-Z0-9_]+\b/g)||[]);let add=0;
  for(const nd of TOP){if(nd.type!=='VariableDeclaration')continue;const t=src.slice(nd.start,nd.end);if(parts.includes(t))continue;if(nd.declarations.some(d=>d.id&&d.id.type==='Identifier'&&ids.has(d.id.name)&&!['S','PX','FD','PD','D5','N5','BT','TGV','APP'].includes(d.id.name)&&t.length<4000)){parts.unshift(t);add++}}if(!add)break}
const STUBN=new Set(['istNow','tgDay','tgIsIdx','isYF','get','put','saveS','pxOK','toast','beep','fyGet','fyOn','tgAllow','tgTop']);
// chhote helper function (inert declarations) jo code mein bulaye gaye — jaise tgAllow
for(let it=0;it<6;it++){const txt=parts.join('\n'),ids=new Set(txt.match(/\b[a-z][A-Za-z0-9_]*(?=\()/g)||[]);let add=0;
  for(const nd of TOP){const t=src.slice(nd.start,nd.end);if(parts.includes(t))continue;
    if(nd.type==='FunctionDeclaration'&&ids.has(nd.id.name)&&!STUBN.has(nd.id.name)&&!/Panel$|^bt(Run|Panel|Cache)/.test(nd.id.name)){parts.push(t);add++}
    else if(nd.type==='VariableDeclaration'&&nd.declarations.length&&nd.declarations.every(d=>d.id&&d.id.type==='Identifier'&&d.init&&/Function/.test(d.init.type))&&nd.declarations.some(d=>ids.has(d.id.name))&&!nd.declarations.some(d=>d.id.name==='$'||STUBN.has(d.id.name))){parts.push(t);add++}}if(!add)break}
const found=new Set(parts.map(p=>(p.match(/^function (\w+)/)||[])[1]).filter(Boolean));const miss=[...FN].filter(f=>!found.has(f));if(miss.length)console.log('code nahi mila:',miss.join(','));
let code=parts.join('\n');code=code.replace('function dailyOf(sym,B){const td=tgDay(istNow())*86400;','function dailyOf(sym,B){const td=B&&B.length?Math.floor(B[B.length-1].time/86400)*86400:tgDay(istNow())*86400;');code=code.replace("['s7r','s7b','s7u','nhl'].forEach(kd=>","['s7r','s7b','s7u','nhl','s9','nr'].forEach(kd=>");
const stub=`var S={},PX={},FD={av:{},bmAl:new Set()},PD={m:{}},D5={m:{}},cur='',wl=[],TGV={sym:'',m:new Map()},APP='nse',BT={cs:''},N5={map:{},set:new Set()};
var istNow=()=>4e9,tgDay=t=>Math.floor(t/86400),tgIsIdx=()=>false,isYF=()=>true,get=(k,d)=>d,put=()=>{},saveS=()=>{},ver=0,pxOK=()=>true,tgAllow=()=>true,tgTop=()=>true,toast=()=>{},beep=()=>{};`;
const m10='for(let k=Math.max(11,n-10);k<n;k++)';if(!code.includes(m10))throw new Error('c2cFind badla — intra_card.js update karo');
code+='\n'+code.match(/function c2cFind[\s\S]*?return out}/)[0].replace('function c2cFind','function c2cFull').replace(m10,'for(let k=11;k<n;k++)');
const API=new Function(stub+code+';return{btSym,c2cFind,c2cFull,pnCalc,S,D5,btIST}')();
// ---- 5-min data
const dir=process.argv[2],files=fs.readdirSync(dir).filter(f=>f.endsWith('.json.gz')).sort();const ST={},NB=[];
for(const f of files){const d=f.slice(0,10),d0=Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))/1000;const M=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,f))).toString());
  for(const s in M){const bars=M[s].map(r=>({time:d0+r[0]*60,open:r[1],high:r[2],low:r[3],close:r[4],volume:r[5]||0}));if(s==='^NIFTY')NB.push(...bars);else(ST[s]=ST[s]||[]).push(...bars)}}
const NF={};{let d=-1,o=0;NB.forEach(b=>{const dd=Math.floor(b.time/86400);if(dd!==d){d=dd;o=b.open}if(API.btIST(b.time)===9*3600+25*60)NF[dd]=b.close-o})}
let daily={};try{daily=JSON.parse(fs.readFileSync(process.argv[3],'utf8'))}catch(e){console.log('daily nahi',e.message)}
const DD={};for(const s in daily){DD[s]=daily[s].map(r=>({time:Math.floor(r[0]/86400)*86400,open:r[1],high:r[2],low:r[3],close:r[4],volume:r[5]||0}));API.D5.m['NSE:'+s]=DD[s]}
const R={};let ok=0;for(const s in ST){try{API.btSym('NSE:'+s,ST[s],NF,R);ok++}catch(e){console.log('err',s,e.message)}}
console.log('5m din',files.length,'stocks',ok,'setups',Object.keys(R).length);
// ---- Big Money (app jaisa: volume avg se 2x+ aur price VWAP ki taraf) — pehli baar 9:45–11:30, entry close, 3:15 exit; SL = din ka low/high tab tak
for(const s in ST){const B=ST[s],days={};B.forEach((b,i)=>{const d=Math.floor(b.time/86400);(days[d]=days[d]||[]).push(b)});const dk=Object.keys(days).map(Number).sort((a,b)=>a-b),vols=dk.map(d=>days[d].reduce((a,b)=>a+b.volume,0));
  for(let i=5;i<dk.length;i++){const vs=vols.slice(Math.max(0,i-20),i),av=vs.reduce((a,b)=>a+b,0)/vs.length,D=days[dk[i]];if(!av)continue;let cv=0,pv=0,hi=-1e18,lo=1e18;const o=D[0].open,pc=days[dk[i-1]].slice(-1)[0].close;
    for(let k=0;k<D.length;k++){const b=D[k],tod=b.time%86400;cv+=b.volume;pv+=(b.high+b.low+b.close)/3*b.volume;hi=Math.max(hi,b.high);lo=Math.min(lo,b.low);if(tod<9*3600+45*60)continue;if(tod>11*3600+30*60)break;
      const fr=Math.max(.08,Math.min(1,(tod+300-33300)/22500)),rv=cv/(av*fr),vw=cv?pv/cv:b.close,ch=b.close/pc-1,dr=b.close>vw&&ch>0?1:b.close<vw&&ch<0?-1:0;
      if(rv>=2&&dr){const e=b.close,sl=dr>0?lo:hi,rp=Math.abs(e-sl)/e*100;let x=D[D.length-1].close,hit=0;for(let j=k+1;j<D.length;j++){const q=D[j];if(q.time%86400>=55*60+15*3600){x=q.open;break}if(dr>0?q.low<=sl:q.high>=sl){x=sl;hit=1;break}}
        const pct=(x-e)/e*100*dr-0.1;(R['Big Money (EOD, SL din ka low/high)']=R['Big Money (EOD, SL din ka low/high)']||[]).push([dk[i],b.time,pct,rp>0?pct/rp:0,s+(dr>0?' ▲':' ▼')]);break}}}}
// ---- daily: C to C (Agni) + Positive/Negative N (3 saal)

const DR={c2c:[],pn:[]};
for(const s in DD){const D=DD[s];if(D.length<60)continue;
  API.D5.m['NSE:'+s]=D;let L=[];try{L=API.c2cFull('NSE:'+s)}catch(e){console.log('c2c err',s,e.message)}
  L.forEach(x=>{const rp=(x.e-x.sl)/x.e*100;if(!(rp>0))return;let ex=x.ex;if(x.st==='in')ex=D[D.length-1].close;else if(x.st!=='tgt'&&x.st!=='sl')return;const pct=(ex-x.e)/x.e*100-0.25;DR.c2c.push([Math.floor(x.t/86400),x.t,pct,pct/rp,s])});
  try{const c=API.pnCalc(D);(c.sig||[]).forEach(g=>{if(g.only||g.res==null&&g.r==null)return});DR.pnSt=DR.pnSt||[];DR.pnSt.push(c.st)}catch(e){console.log('pn err',s,e.message);}}
if(DR.c2c.length)R['C to C (Agni) · daily, 20% target']=DR.c2c;
let pnTot=null;if(DR.pnSt&&DR.pnSt.length){pnTot={};DR.pnSt.forEach(st=>{for(const k in st)pnTot[k]=(pnTot[k]||0)+(+st[k]||0)})}
if(process.env.DUMP_R)fs.writeFileSync(process.env.DUMP_R,JSON.stringify(R));
// ---- stats
const cutOf=a=>{const d=[...new Set(a.map(x=>x[0]))].sort((p,q)=>p-q);return d[Math.floor(d.length*0.6)]||0};const d5=[...new Set(files.map(f=>Math.floor(Date.UTC(+f.slice(0,4),+f.slice(5,7)-1,+f.slice(8,10))/86400000)))].sort((p,q)=>p-q),cut5=d5[Math.floor(d5.length*0.6)]||0;
const sum=a=>{if(!a.length)return null;const n=a.length,w=a.filter(x=>x[2]>0).length,av=a.reduce((p,x)=>p+x[2],0)/n,ar=a.reduce((p,x)=>p+x[3],0)/n;return{n,win:Math.round(w/n*100),avg:+av.toFixed(3),avgR:+ar.toFixed(3)}};
const OUT=[];for(const [k,a] of Object.entries(R)){const CUT=/daily/.test(k)?cutOf(a):cut5;const first={};a.forEach(x=>{if(!first[x[0]]||x[1]<first[x[0]][1])first[x[0]]=x});const f1=Object.values(first);
  OUT.push({k,sab:sum(a),pehla1:sum(f1),train:sum(a.filter(x=>x[0]<CUT)),test:sum(a.filter(x=>x[0]>=CUT)),days:new Set(a.map(x=>x[0])).size})}
OUT.forEach(r=>['sab','pehla1','train','test'].forEach(k=>{if(r[k]&&!isFinite(r[k].avgR))r[k].avgR=0}));OUT.sort((x,y)=>(y.sab.avgR)-(x.sab.avgR));
const o={at:Math.floor(Date.now()/1000),days5m:files.length,from:files[0]&&files[0].slice(0,10),to:files.length?files[files.length-1].slice(0,10):null,cost:'0.1% intraday, 0.25% daily',pn:pnTot,list:OUT};
fs.writeFileSync(process.argv[4],JSON.stringify(o));OUT.forEach(r=>console.log('CARD',r.k.padEnd(40),'sab',JSON.stringify(r.sab),'pehla1',JSON.stringify(r.pehla1),'test',JSON.stringify(r.test)));console.log('PN',JSON.stringify(pnTot));
