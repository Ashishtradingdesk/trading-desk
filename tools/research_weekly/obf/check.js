// Ek din ka check: har FVG OB (avoid/opp flag ke saath) aur uska trade, IST time mein
const {obfScan}=require('./core.js');
(async()=>{const sym=process.env.SYM||'BTCUSDT',iv=process.env.IV||'5m';
 const u=`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&limit=1000`;
 const B=(await (await fetch(u)).json()).map(k=>({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4]}));
 const ist=t=>new Date((t+19800)*1000).toISOString().slice(5,16).replace('T',' ');
 const from=Date.parse((process.env.DAY||'2027-01-02')+'T00:00:00+05:30')/1000-3600*6, to=from+3600*30;
 console.log(sym,iv,B.length,'candle',ist(B[0].time),'→',ist(B[B.length-1].time),'IST');
 const all=obfScan(B,{avoid:0,opp:0}),mine=obfScan(B,{});
 const key=z=>z.i;const M=new Map(mine.trades.map(t=>[key(t.z),t]));
 for(const z of all.zones){if(z.t<from||z.t>to)continue;const c1=B[z.i-2],g1=c1.close>c1.open,opp=z.dir>0?!g1:g1;
  const t=M.get(z.i),ta=all.trades.find(x=>x.z===z);
  console.log(`${z.dir>0?'BUY ':'SELL'} OB candle ${ist(z.t)} | ${z.lo.toFixed(0)}–${z.hi.toFixed(0)} | pehli candle ${g1?'green':'red'} ${opp?'✔ulta rang':'✘same rang'} | ${z.avoid?'AVOID ✘':'avoid nahi'} | aapke rule mein: ${(!z.avoid&&opp)?'HAAN':'nahi'} | ${ta?`touch ${ist(ta.t)} entry ${ta.e.toFixed(0)} SL ${ta.sl.toFixed(0)} TP ${ta.tp.toFixed(0)} → ${ta.why||'chalu'} ${ta.r.toFixed(2)}R`:'touch nahi / '+z.st}`)}
})();
