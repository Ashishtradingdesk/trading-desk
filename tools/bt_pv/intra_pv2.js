// 📊 Price–Volume v2 — 6 sudhar ka test, app ke NSE intraday setup (raw trade) par filter ki tarah + level ke paas palti (akela)
// Usage: node intra_pv2.js <intra_5m_dir> <raw_R.json>
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const dir=process.argv[2],R=JSON.parse(fs.readFileSync(process.argv[3]));const files=fs.readdirSync(dir).filter(f=>f.endsWith('.json.gz')).sort();const ST={};let NF=[];
for(const f of files){const d=f.slice(0,10),d0=Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))/1000;const M=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,f))).toString());
  for(const s in M){const rows=M[s].map(r=>[d0+r[0]*60,r[1],r[2],r[3],r[4],r[5]||0]);if(s==='^NIFTY')NF.push(...rows);else(ST[s]=ST[s]||[]).push(...rows)}}
const DAYS=[...new Set(files.map(f=>f.slice(0,10)))].map(d=>Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))/86400000).sort((a,b)=>a-b),CUT=DAYS[Math.floor(DAYS.length*0.6)];
function prep(B){const n=B.length,day=B.map(b=>Math.floor(b[0]/86400)),pos=[],byDay={};let p=0;for(let i=0;i<n;i++){p=i&&day[i]===day[i-1]?p+1:0;pos.push(p);(byDay[day[i]]=byDay[day[i]]||[]).push(i)}
  const days=Object.keys(byDay).map(Number).sort((a,b)=>a-b),di={};days.forEach((d,i)=>di[d]=i);
  const A=[];let a=null;for(let i=0;i<n;i++){const tr=i&&day[i]===day[i-1]?Math.max(B[i][2]-B[i][3],Math.abs(B[i][2]-B[i-1][4]),Math.abs(B[i][3]-B[i-1][4])):B[i][2]-B[i][3];a=a==null?tr:(a*13+tr)/14;A.push(a)}
  const v3=i=>{let s=0;for(let j=Math.max(0,i-2);j<=i;j++)if(day[j]===day[i])s+=B[j][5];return s};
  const rel=new Array(n).fill(null);for(let i=0;i<n;i++){const k=di[day[i]];if(k<5)continue;let ref=0,c=0;for(let q=Math.max(0,k-10);q<k;q++){const ix=byDay[days[q]][pos[i]];if(ix!=null){ref+=v3(ix);c++}}if(c&&ref>0)rel[i]=v3(i)/(ref/c)}
  // buy/sell volume (hari / laal candle) pichhli 6 candle
  const bsr=new Array(n).fill(null);for(let i=5;i<n;i++){let bu=0,se=0;for(let j=i-5;j<=i;j++){if(B[j][4]>B[j][1])bu+=B[j][5];else if(B[j][4]<B[j][1])se+=B[j][5];else{bu+=B[j][5]/2;se+=B[j][5]/2}}bsr[i]=se>0?bu/se:(bu>0?9:1)}
  // 20-candle std volume
  const cs=[0];for(let i=0;i<n;i++)cs.push(cs[i]+B[i][5]);const std=new Array(n).fill(0);for(let i=20;i<n;i++){const up=B[i][4]>B[i-10][4],dn=B[i][4]<B[i-10][4],x=(cs[i+1]-cs[i-4])/5,y=(cs[i+1]-cs[i-19])/20;if(!(y>0))continue;const r=x/y;std[i]=up&&r>1.1?1:up&&r<0.9?2:dn&&r>1.1?3:dn&&r<0.9?4:0}
  const tod=new Array(n).fill(0);for(let i=6;i<n;i++){if(rel[i]==null)continue;const up=B[i][4]>B[i-6][4],dn=B[i][4]<B[i-6][4],r=rel[i];tod[i]=up&&r>1.2?1:up&&r<0.8?2:dn&&r>1.2?3:dn&&r<0.8?4:0}
  // 15m tod state (pichhli PURI 15m candle)
  const m15=new Array(n).fill(0);{const agg=[];for(const d of days){const ix=byDay[d];for(let q=0;q+2<ix.length;q+=3){const a0=ix[q],a2=ix[q+2];agg.push({d,last:a2,c:B[a2][4],v:B[a0][5]+B[ix[q+1]][5]+B[a2][5],p:q/3})}}
    const byD={};agg.forEach((x,i)=>{(byD[x.d]=byD[x.d]||[]).push(i)});const st=agg.map(()=>0);
    agg.forEach((x,i)=>{if(i<4)return;const k=days.indexOf(x.d);if(k<5)return;let ref=0,c=0;for(let q=Math.max(0,k-10);q<k;q++){const L=byD[days[q]];if(L&&L[x.p]!=null){ref+=agg[L[x.p]].v;c++}}if(!c||!(ref>0))return;const r=x.v/(ref/c),up=x.c>agg[i-4].c,dn=x.c<agg[i-4].c;st[i]=up&&r>1.2?1:up&&r<0.8?2:dn&&r>1.2?3:dn&&r<0.8?4:0});
    const lastOf={};agg.forEach((x,i)=>{lastOf[x.last]=i});let curI=-1;for(let i=0;i<n;i++){m15[i]=curI>=0&&agg[curI].d===day[i]?st[curI]:0;if(lastOf[i]!=null)curI=lastOf[i]}}
  return{n,day,pos,A,rel,bsr,std,tod,m15}}
const P={},IDX={};for(const s in ST){P[s]=prep(ST[s]);IDX[s]=new Map(ST[s].map((b,i)=>[b[0],i]))}
const NI=new Map(NF.map((b,i)=>[b[0],i]));const nfDir=t=>{const i=NI.get(t);if(i==null||i<6)return 0;return NF[i][4]>NF[i-6][4]?1:NF[i][4]<NF[i-6][4]?-1:0};
// har variant: (s,i,d) => +1 saath / -1 ulta / 0 baaki
const al=(st,d)=>d>0?(st===1?1:st===3||st===4?-1:0):(st===3?1:st===1||st===2?-1:0);
const V={
 'V0 purana (20 candle avg)':(s,i,d)=>al(P[s].std[i],d),
 'V1 din ke usi samay se':(s,i,d)=>al(P[s].tod[i],d),
 'V2 buy/sell volume':(s,i,d)=>{const B=ST[s],x=P[s].bsr[i];if(x==null||i<6)return 0;const up=B[i][4]>B[i-6][4];return d>0?(up&&x>=1.5?1:x<=0.67?-1:0):(!up&&x<=0.67?1:x>=1.5?-1:0)},
 'V2b usi samay + buy/sell':(s,i,d)=>{const g=al(P[s].tod[i],d),x=P[s].bsr[i];if(g<=0||x==null)return g;return(d>0?x>=1.2:x<=0.83)?1:0},
 'V3 taakat (≥0.5 ATR + vol ≥1.5x)':(s,i,d)=>{const B=ST[s],Q=P[s];if(i<6||Q.rel[i]==null)return 0;const mv=(B[i][4]-B[i-6][4])/Q.A[i];if(d*mv>=0.5&&Q.rel[i]>=1.5)return 1;return al(Q.tod[i],d)<0?-1:0},
 'V4 lagataar 2 candle':(s,i,d)=>{const t=P[s].tod;const a=al(t[i],d),b=i>0?al(t[i-1],d):0;return a>0&&b>0?1:a<0?-1:0},
 'V5 15m bhi saath':(s,i,d)=>{const a=al(P[s].tod[i],d),b=al(P[s].m15[i],d);return a>0&&b>0?1:a<0||b<0?-1:0},
 'V6 Nifty bhi saath':(s,i,d)=>{const a=al(P[s].tod[i],d),nd=nfDir(ST[s][i][0]);return a>0&&nd===d?1:a<0||nd===-d?-1:0},
 'V7 usi samay + Nifty + buy/sell':(s,i,d)=>{const a=V['V2b usi samay + buy/sell'](s,i,d),nd=nfDir(ST[s][i][0]);return a>0&&nd===d?1:a<0||nd===-d?-1:0}};
V['V8 taakat + Nifty + buy/sell']=(s,i,d)=>{const a=V['V3 taakat (≥0.5 ATR + vol ≥1.5x)'](s,i,d),x=P[s].bsr[i],nd=nfDir(ST[s][i][0]);if(a<0||nd===-d)return -1;return a>0&&nd===d&&x!=null&&(d>0?x>=1.2:x<=0.83)?1:0};
V['V9 taakat + Nifty']=(s,i,d)=>{const a=V['V3 taakat (≥0.5 ATR + vol ≥1.5x)'](s,i,d),nd=nfDir(ST[s][i][0]);if(a<0||nd===-d)return -1;return a>0&&nd===d?1:0};
const agg=a=>a.length?{n:a.length,win:Math.round(a.filter(x=>x[1]>0).length/a.length*100),avgR:+(a.reduce((x,y)=>x+y[1],0)/a.length).toFixed(3),tr:+(a.filter(x=>x[0]<CUT).reduce((x,y)=>x+y[1],0)/Math.max(1,a.filter(x=>x[0]<CUT).length)).toFixed(3),te:+(a.filter(x=>x[0]>=CUT).reduce((x,y)=>x+y[1],0)/Math.max(1,a.filter(x=>x[0]>=CUT).length)).toFixed(3),nte:a.filter(x=>x[0]>=CUT).length}:null;
const OUT=[];const TOT={};
for(const [k,A] of Object.entries(R)){if(/daily/.test(k))continue;for(const [vn,fn] of Object.entries(V)){const G={sab:[],saath:[],ulta:[],baaki:[]};
  for(const x of A){const m=String(x[4]).match(/^(\S+)\s*([▲▼])/);if(!m)continue;const s=m[1],d=m[2]==='▲'?1:-1,i=IDX[s]&&IDX[s].get(x[1]);if(i==null)continue;const day=Math.floor(x[1]/86400),g=fn(s,i,d),e=[day,x[3]];G.sab.push(e);(g>0?G.saath:g<0?G.ulta:G.baaki).push(e)}
  const o={k,vn};for(const g in G)o[g]=agg(G[g]);OUT.push(o);const T=k.match(/T=1R|T=2R|EOD/);if(T){const key=vn+'|'+T[0];TOT[key]=TOT[key]||{sab:[],saath:[],ulta:[],baaki:[]};for(const g in G)TOT[key][g].push(...G[g])}}}
console.log('=== Saare setup milakar ===');for(const [k,G] of Object.entries(TOT))console.log('TOT',k.padEnd(40),Object.entries(G).map(([g,a])=>g+' '+JSON.stringify(agg(a))).join(' | '));
// ---- 6) Level ke paas palti (akela): state 4→1 PDL ke paas BUY, 2→3 PDH ke paas SELL (usi samay wala volume)
const LV={};for(const s in ST){const B=ST[s],Q=P[s];let pdh=null,pdl=null,ch=-1e9,cl=1e9;
  for(let i=7;i<B.length-1;i++){if(Q.day[i]!==Q.day[i-1]){pdh=ch;pdl=cl;ch=-1e9;cl=1e9}ch=Math.max(ch,B[i][2]);cl=Math.min(cl,B[i][3]);if(pdh==null||pdh<0)continue;
    const mins=Math.round((B[i][0]%86400)/60);if(mins<9*60+45||mins>14*60+30)continue;const t0=Q.tod[i],t1=Q.tod[i-1];
    for(const [nm,d,ok] of [['4→1 BUY',1,t1===4&&t0===1],['2→3 SELL',-1,t1===2&&t0===3],['4→1 BUY PDL ke paas',1,t1===4&&t0===1&&Math.min(...B.slice(i-6,i+1).map(b=>b[3]))<=pdl*1.003],['2→3 SELL PDH ke paas',-1,t1===2&&t0===3&&Math.max(...B.slice(i-6,i+1).map(b=>b[2]))>=pdh*0.997]]){if(!ok)continue;
      const e=B[i][4],ext=d>0?Math.min(...B.slice(i-5,i+1).map(b=>b[3])):Math.max(...B.slice(i-5,i+1).map(b=>b[2])),sl=ext-d*0.1*Q.A[i],rk=Math.abs(e-sl),rp=rk/e*100;if(!(rp>0.15&&rp<2))continue;
      for(const RR of [1,2,'EOD']){let ex=null;let j=i+1;for(;j<B.length&&Q.day[j]===Q.day[i];j++){const mm=Math.round((B[j][0]%86400)/60);if(mm>=15*60+15){ex=B[j][1];break}if(d>0?B[j][3]<=sl:B[j][2]>=sl){ex=sl;break}if(RR!=='EOD'&&(d>0?B[j][2]>=e+RR*rk:B[j][3]<=e-RR*rk)){ex=e+d*RR*rk;break}}if(ex==null)ex=B[j-1][4];
        (LV[nm+' '+RR]=LV[nm+' '+RR]||[]).push([Q.day[i],(d*(ex-e)/e*100-0.1)/rp])}}}}
for(const [k,a] of Object.entries(LV))console.log('LV',k.padEnd(30),JSON.stringify(agg(a)));
const b=zlib.gzipSync(JSON.stringify(OUT)).toString('base64');for(let i=0;i<b.length;i+=8000)console.log('JRES'+String(i/8000).padStart(4,'0')+' '+b.slice(i,i+8000));
