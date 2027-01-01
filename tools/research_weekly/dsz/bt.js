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
rep('A  AAPKE RULE (buffer 0.15%, RR 1:2, zone strict, pehle zone se 1 height door jaye)',{pat:1});
rep('B  RR 1:1.5',{rr:1.5,rr2:1.5});
rep('C  RR 1:3',{rr:3,rr2:3});
rep('D  "door jaane" ki shart nahi',{away:0});
rep('E  buffer 0.1%',{buf:0.1});
rep('F  buffer 0.25%',{buf:0.25});
rep('G  zone dheela (Leg-Out ≥0.8 ATR, Leg-In ≥0.4 ATR)',{outK:0.8,inK:0.4});
rep('H  zone kada (Leg-Out ≥2 ATR)',{outK:2});
rep('I  sirf BUY (Demand)',{sell:0});
rep('J  sirf SELL (Supply)',{buy:0});
rep('K  T2 ka RR 1:3 (T1 1:2)',{rr2:3});
console.log('\nDONE');
