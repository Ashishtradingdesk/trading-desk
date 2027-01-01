// 🎯 4H Demand/Supply (Gold) backtest — core.js wahi jo app + server chalayenge
const fs=require('fs'),{dszScan}=require('./core.js');
const B4=JSON.parse(fs.readFileSync('/tmp/paxg_4h.json')),B15=JSON.parse(fs.readFileSync('/tmp/paxg_15m.json'));
const t0=B4[0].time,t1=B4[B4.length-1].time,cut=t0+(t1-t0)*0.6,dt=t=>new Date(t*1000).toISOString().slice(0,10);
console.log(`PAXG 4H ${B4.length} · 15m ${B15.length} · ${dt(t0)} → ${dt(t1)} · test shuru ${dt(cut)} · kharcha 0.1% har trade`);
const st=(L)=>{const d=L.filter(t=>t.st==='done');if(!d.length)return'n=0';const w=d.filter(t=>t.r>0).length,s=d.reduce((a,t)=>a+t.r,0),g=d.filter(t=>t.r>0).reduce((a,t)=>a+t.r,0),l=-d.filter(t=>t.r<0).reduce((a,t)=>a+t.r,0);
  return `n=${String(d.length).padStart(4)} jeet ${String(Math.round(w/d.length*100)).padStart(3)}% avg ${(s/d.length>=0?'+':'')+(s/d.length).toFixed(2)}R kul ${(s>=0?'+':'')+s.toFixed(0)}R PF ${(l?g/l:0).toFixed(2)}`};
const rep=(nm,o)=>{const R=dszScan(B4,B15,o),T=R.trades;const part=(f)=>{const a=T.filter(f);return `${st(a)} | train ${st(a.filter(t=>t.t<cut)).replace(/ kul.*$/,'')} | test ${st(a.filter(t=>t.t>=cut)).replace(/ kul.*$/,'')}`};
  console.log(`\n${nm}  [zone ${R.zones.length}]`);console.log('   T1 4H pehla touch   : '+part(t=>t.k==='t1'));console.log('   T2 15m doosra touch : '+part(t=>t.k==='t2'));
  console.log('   T1 BUY / SELL       : '+st(T.filter(t=>t.k==='t1'&&t.dir>0))+'  ||  '+st(T.filter(t=>t.k==='t1'&&t.dir<0)));console.log('   T2 BUY / SELL       : '+st(T.filter(t=>t.k==='t2'&&t.dir>0))+'  ||  '+st(T.filter(t=>t.k==='t2'&&t.dir<0)));
  if(o&&o.pat){const P={};T.filter(t=>t.k==='t2'&&t.st==='done').forEach(t=>(P[t.pat]=P[t.pat]||[]).push(t));console.log('   T2 pattern wise     : '+Object.entries(P).map(([k,a])=>k+' '+st(a).replace(/ kul.*$/,'')).join(' · '))}
  return R};
const EMA=(()=>{const e=[];let v=B4[0].close;for(let i=0;i<B4.length;i++){v=i?B4[i].close*2/201+v*(1-2/201):v;e.push(v)}return e})(),tmap=new Map(B4.map((b,i)=>[b.time,i]));
const trendF=(R)=>{R.trades=R.trades.filter(t=>{const z=t.z,e=EMA[z.i];return z.dir>0?B4[z.i].close>e:B4[z.i].close<e});return R};
const rep2=(nm,o,f)=>{const R0=dszScan(B4,B15,o),R=f?f(R0):R0,T=R.trades;const part=(g)=>{const a=T.filter(g);return `${st(a)} | train ${st(a.filter(t=>t.t<cut)).replace(/ kul.*$/,'')} | test ${st(a.filter(t=>t.t>=cut)).replace(/ kul.*$/,'')}`};
  console.log(`\n${nm}  [zone ${R0.zones.length}]`);console.log('   T1 4H pehla touch   : '+part(t=>t.k==='t1'));console.log('   T2 15m doosra touch : '+part(t=>t.k==='t2'));
  console.log('   T1 BUY / SELL       : '+st(T.filter(t=>t.k==='t1'&&t.dir>0))+'  ||  '+st(T.filter(t=>t.k==='t1'&&t.dir<0)));console.log('   T2 BUY / SELL       : '+st(T.filter(t=>t.k==='t2'&&t.dir>0))+'  ||  '+st(T.filter(t=>t.k==='t2'&&t.dir<0)))};
for(const [ok,ik] of [[1.0,0.5],[1.2,0.6],[1.2,0.8],[1.0,0.8],[1.5,0.5],[1.3,0.7]]){
  rep2(`Z Leg-Out ≥${ok} ATR, Leg-In ≥${ik} ATR`,{outK:ok,inK:ik});
  rep2(`Z Leg-Out ≥${ok}, Leg-In ≥${ik} + 4H EMA200 trend ki disha`,{outK:ok,inK:ik},trendF);}
rep2('Z 0.8/0.4 + EMA200 trend',{outK:0.8,inK:0.4},trendF);
rep2('Z 0.8/0.4 + EMA200 + RR 3',{outK:0.8,inK:0.4,rr:3,rr2:3},trendF);
rep2('Z 1.0/0.5 + EMA200 + RR 3',{outK:1.0,inK:0.5,rr:3,rr2:3},trendF);
console.log('\nDONE');
