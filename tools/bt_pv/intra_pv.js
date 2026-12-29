// 📊 Price–Volume filter — app ke NSE intraday setup (intra_card.js ke raw trade) par: entry ke waqt 5-min state kya thi
// Usage: node intra_pv.js <intra_5m_dir> <raw_R.json>
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const dir=process.argv[2],R=JSON.parse(fs.readFileSync(process.argv[3]));const files=fs.readdirSync(dir).filter(f=>f.endsWith('.json.gz')).sort();const ST={};
for(const f of files){const d=f.slice(0,10),d0=Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))/1000;const M=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,f))).toString());
  for(const s in M){if(s==='^NIFTY')continue;(ST[s]=ST[s]||[]).push(...M[s].map(r=>[d0+r[0]*60,r[1],r[2],r[3],r[4],r[5]||0]))}}
function stStd(B,N=10,vs=5,vl=20,th=0.1){const n=B.length,cs=[0];for(let i=0;i<n;i++)cs.push(cs[i]+B[i][5]);const o=new Array(n).fill(0);for(let i=Math.max(N,vl);i<n;i++){const up=B[i][4]>B[i-N][4],dn=B[i][4]<B[i-N][4],a=(cs[i+1]-cs[i+1-vs])/vs,b=(cs[i+1]-cs[i+1-vl])/vl;if(!(b>0))continue;const r=a/b;o[i]=up&&r>1+th?1:up&&r<1-th?2:dn&&r>1+th?3:dn&&r<1-th?4:0}return o}
// din ke usi samay ke volume se tulna (subah ka volume hamesha zyada hota hai — isliye): pichhle 10 din ke usi waqt ke 3 candle volume ka average
function stTod(B,N=6,th=0.2){const n=B.length,o=new Array(n).fill(0),day=B.map(b=>Math.floor(b[0]/86400)),pos=[],byDay={};let p=0;for(let i=0;i<n;i++){p=i&&day[i]===day[i-1]?p+1:0;pos.push(p);(byDay[day[i]]=byDay[day[i]]||[]).push(i)}const days=Object.keys(byDay).map(Number).sort((a,b)=>a-b),di={};days.forEach((d,i)=>di[d]=i);
  const v3=i=>{let s=0;for(let j=Math.max(0,i-2);j<=i;j++)if(day[j]===day[i])s+=B[j][5];return s};
  for(let i=N;i<n;i++){const k=di[day[i]];if(k<5)continue;let ref=0,c=0;for(let q=Math.max(0,k-10);q<k;q++){const ix=byDay[days[q]][pos[i]];if(ix!=null){ref+=v3(ix);c++}}if(!c||!(ref>0))continue;ref/=c;const r=v3(i)/ref,up=B[i][4]>B[i-N][4],dn=B[i][4]<B[i-N][4];o[i]=up&&r>1+th?1:up&&r<1-th?2:dn&&r>1+th?3:dn&&r<1-th?4:0}return o}
const IDX={},S1={},S2={};for(const s in ST){const B=ST[s];IDX[s]=new Map(B.map((b,i)=>[b[0],i]));S1[s]=stStd(B);S2[s]=stTod(B)}
const agg=a=>a.length?{n:a.length,win:Math.round(a.filter(x=>x>0).length/a.length*100),avgR:+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(3)}:null;
const OUT=[];for(const [k,A] of Object.entries(R)){if(/daily/.test(k))continue;for(const [vn,SS] of [['std',S1],['tod',S2]]){const G={sab:[],saath:[],ulta:[],kamzor_ulta:[],baaki:[]};
  for(const x of A){const m=String(x[4]).match(/^(\S+)\s*([▲▼])/);if(!m)continue;const s=m[1],d=m[2]==='▲'?1:-1,i=IDX[s]&&IDX[s].get(x[1]);if(i==null)continue;const sv=SS[s][i];G.sab.push(x[3]);
    (d>0?sv===1:sv===3)?G.saath.push(x[3]):(d>0?sv===3:sv===1)?G.ulta.push(x[3]):(d>0?sv===4:sv===2)?G.kamzor_ulta.push(x[3]):G.baaki.push(x[3])}
  const o={k,vn};for(const g in G)o[g]=agg(G[g]);OUT.push(o);console.log('I',vn,k.padEnd(34),Object.entries(G).map(([g,a])=>g+' '+JSON.stringify(agg(a))).join(' | '))}}
const b=zlib.gzipSync(JSON.stringify(OUT)).toString('base64');for(let i=0;i<b.length;i+=8000)console.log('IRES'+String(i/8000).padStart(4,'0')+' '+b.slice(i,i+8000));
