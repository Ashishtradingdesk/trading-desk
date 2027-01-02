const fs=require('fs'),{obfScan}=require('./core.js');
const st=(L,lite)=>{const d=L.filter(t=>t.st==='done');if(!d.length)return'n=0';const w=d.filter(t=>t.r>0).length,s=d.reduce((a,t)=>a+t.r,0),g=d.reduce((a,t)=>a+t.g,0);
  return lite?`n=${d.length} ${(s/d.length>=0?'+':'')+(s/d.length).toFixed(2)}R`:`n=${String(d.length).padStart(5)} jeet ${String(Math.round(w/d.length*100)).padStart(3)}% NET ${(s/d.length>=0?'+':'')+(s/d.length).toFixed(2)}R (gross ${(g/d.length>=0?'+':'')+(g/d.length).toFixed(2)}R) risk ${(d.reduce((a,t)=>a+t.risk,0)/d.length).toFixed(2)}%`};
const V=[['A  AAPKA RULE: FVG pehli candle (ulte rang) OB + AVOID, RR 1:2',{}],
 ['B  AVOID filter hata kar (tulna)',{avoid:0}],
 ['C  pehli candle koi bhi rang (+avoid)',{opp:0}],
 ['D  + EMA200 trend ki disha',{ema:1}],
 ['E  entry OB ke beech (50%)',{entry:'mid'}],
 ['F  RR 1:1.5',{rr:1.5}],
 ['G  RR 1:3',{rr:3}],
 ['H  FVG kam se kam 0.3 ATR',{minFvgAtr:0.3}],
 ['I  EMA200 + FVG ≥0.3 ATR + RR 1:3',{ema:1,minFvgAtr:0.3,rr:3}],
 ['J  EMA200 + RR 1:3',{ema:1,rr:3}]];
for(const [sym,nm] of [['BTCUSDT','BTC'],['PAXGUSDT','Gold']])for(const iv of ['3m','5m','15m','1h','4h']){
  const B=JSON.parse(fs.readFileSync(`/tmp/${sym}_${iv}.json`)).map(r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4]}));
  const t0=B[0].time,t1=B[B.length-1].time,cut=t0+(t1-t0)*0.6,d=t=>new Date(t*1000).toISOString().slice(0,10);
  console.log(`\n=== ${nm} ${iv} · ${B.length} candle · ${d(t0)} → ${d(t1)} · kharcha 0.1% ===`);
  for(const [lbl,o] of V){const R=obfScan(B,o),T=R.trades;console.log(`  ${lbl.padEnd(52)} | ${st(T)} | train ${st(T.filter(t=>t.t<cut),1)} | test ${st(T.filter(t=>t.t>=cut),1)} | BUY ${st(T.filter(t=>t.dir>0),1)} SELL ${st(T.filter(t=>t.dir<0),1)}`)}}
console.log('\nDONE');
