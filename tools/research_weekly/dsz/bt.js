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
rep('FINAL (app default): zone 1.2/0.6 ATR + 4H EMA200 trend + buffer 0.15% + RR 1:2',{pat:1});
rep('FINAL bina trend (tulna)',{trend:0});
rep('Aapka strict zone (1.5/1.0) + trend',{outK:1.5,inK:1.0});
console.log('\nDONE');
