const fs=require('fs'),{obfScan}=require('./core.js');
const st=(L,lite)=>{const d=L.filter(t=>t.st==='done');if(!d.length)return'n=0';const w=d.filter(t=>t.r>0).length,s=d.reduce((a,t)=>a+t.r,0),g=d.reduce((a,t)=>a+t.g,0);
  return lite?`n=${d.length} ${(s/d.length>=0?'+':'')+(s/d.length).toFixed(2)}R`:`n=${String(d.length).padStart(5)} jeet ${String(Math.round(w/d.length*100)).padStart(3)}% NET ${(s/d.length>=0?'+':'')+(s/d.length).toFixed(2)}R (gross ${(g/d.length>=0?'+':'')+(g/d.length).toFixed(2)}R) risk ${(d.reduce((a,t)=>a+t.risk,0)/d.length).toFixed(2)}%`};
const V=[['C  koi bhi rang, har FVG (pichhla)',{opp:0}],
 ['K  bada move: beech candle ≥1.5 ATR',{opp:0,disp:1.5}],
 ['L  bada move ≥2 ATR',{opp:0,disp:2}],
 ['M  OB swing high/low (20 candle)',{opp:0,swing:20}],
 ['N  ≥1.5 ATR + swing 20',{opp:0,disp:1.5,swing:20}],
 ['O  ≥2 ATR + swing 20',{opp:0,disp:2,swing:20}],
 ['P  ≥1.5 ATR + swing 20 + RR 3',{opp:0,disp:1.5,swing:20,rr:3}],
 ['Q  ≥1.5 ATR + swing 20 + EMA200',{opp:0,disp:1.5,swing:20,ema:1}],
 ['R  ≥1.5 ATR + swing 50',{opp:0,disp:1.5,swing:50}],
 ['S  N jaisa, kharcha 0.05%',{opp:0,disp:1.5,swing:20,cost:0.05}],
 ['T  N jaisa, avoid bina',{opp:0,disp:1.5,swing:20,avoid:0}]];
for(const [sym,nm] of [['BTCUSDT','BTC'],['PAXGUSDT','Gold']])for(const iv of ['3m','5m','15m','1h','4h']){
  const B=JSON.parse(fs.readFileSync(`/tmp/${sym}_${iv}.json`)).map(r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4]}));
  const t0=B[0].time,t1=B[B.length-1].time,cut=t0+(t1-t0)*0.6,d=t=>new Date(t*1000).toISOString().slice(0,10);
  console.log(`\n=== ${nm} ${iv} · ${B.length} candle · ${d(t0)} → ${d(t1)} · kharcha 0.1% ===`);
  for(const [lbl,o] of V){const R=obfScan(B,o),T=R.trades;console.log(`  ${lbl.padEnd(52)} | ${st(T)} | train ${st(T.filter(t=>t.t<cut),1)} | test ${st(T.filter(t=>t.t>=cut),1)} | BUY ${st(T.filter(t=>t.dir>0),1)} SELL ${st(T.filter(t=>t.dir<0),1)}`)}}
console.log('\nDONE');
