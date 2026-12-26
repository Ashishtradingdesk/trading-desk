// Engulfing + RSI + EMA100 strategy: BTC + Gold (PAXG), Binance, 15m/1h/4h, ~2 saal. Original niyam + sudhar.
const {engRun}=require('./core.js');const COST=0.1,DAYS=+(process.env.DAYS||730);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function kl(sym,iv,days){const sec={'15m':900,'1h':3600,'4h':14400}[iv],end=Date.now(),st0=end-days*86400e3;let all=[],t=st0;
  while(t<end){let j=null;for(let a=0;a<4;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(800)}
    if(!Array.isArray(j)||!j.length)break;all=all.concat(j);t=j[j.length-1][0]+sec*1000;await sleep(60)}
  return all.map(k=>({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]})).filter(b=>b.time*1000+sec*1000<=end)}
const V=[['1 ORIGINAL (slide jaisa)',{}],
 ['A Oversold: RSI pichhle 10 me <30',{os:30}],
 ['B EMA100 se 2 ATR door',{dist:2}],
 ['C Volume engulf > 1.5x',{vol:1.5}],
 ['D SL 0.5 ATR chauda',{slb:.5}],
 ['E = A + D',{os:30,slb:.5}],
 ['F = A + B',{os:30,dist:2}],
 ['G = A + B + D',{os:30,dist:2,slb:.5}],
 ['H = A + C',{os:30,vol:1.5}],
 ['T1 TREND: EMA100 ke upar BUY, T1.5R',{side:'trend',tp:'r15'}],
 ['T2 TREND: T2R',{side:'trend',tp:'r2'}],
 ['T3 TREND + EMA200 disha, T2R',{side:'trend',tp:'r2',tr:'e200'}],
 ['T4 TREND + EMA200 + volume 1.5x, T2R',{side:'trend',tp:'r2',tr:'e200',vol:1.5}],
 ['T5 TREND + EMA200 + SL 0.5ATR, T1.5R',{side:'trend',tp:'r15',tr:'e200',slb:.5}]];
const av=a=>a.reduce((x,y)=>x+y,0)/(a.length||1);
function st(T,days){const D=T.filter(x=>x.st==='done');const p=D.map(x=>x.p-COST),n=p.length;if(!n)return{n:0,s:'0 trade'};const w=p.filter(v=>v>0),l=p.filter(v=>v<=0),pf=w.reduce((a,b)=>a+b,0)/Math.max(1e-9,-l.reduce((a,b)=>a+b,0)),h=Math.floor(n/2);
  return{n,avg:av(p),pf,s:`${String(n).padStart(4)}t ${(w.length/n*100).toFixed(1).padStart(5)}% avg ${av(p).toFixed(3).padStart(7)}% R ${av(D.map(x=>x.R)).toFixed(2).padStart(5)} PF ${pf.toFixed(2)} kul ${p.reduce((a,b)=>a+b,0).toFixed(1).padStart(6)}% ${(n/(days/30)).toFixed(1).padStart(4)}/mo [${av(p.slice(0,h)).toFixed(3)} / ${av(p.slice(h)).toFixed(3)}] | SL ${D.filter(x=>x.why==='SL').length} T1+cost ${D.filter(x=>x.why==='T1 + cost').length} EMA ${D.filter(x=>/EMA/.test(x.why)).length} skip ${T.filter(x=>x.st==='skip').length}`}}
(async()=>{const G={};for(const sym of ['BTCUSDT','PAXGUSDT'])for(const tf of ['15m','1h','4h']){const B=await kl(sym,tf,DAYS);const days=(B[B.length-1].time-B[0].time)/86400;console.log(`\n##### ${sym} ${tf}  bars ${B.length}  ${new Date(B[0].time*1000).toISOString().slice(0,10)} se  (${days.toFixed(0)} din)`);
  for(const [nm,P] of V){const {T}=engRun(B,P);const r=st(T,days);console.log('RES',nm.padEnd(36),r.s);(G[nm]=G[nm]||[]).push([sym+' '+tf,r])}}
  console.log('\n##### SAAR (har strategy: kitne sym/TF par avg>0, PF)');for(const [nm,a] of Object.entries(G))console.log('SUM',nm.padEnd(36),a.filter(x=>x[1].avg>0).length+'/'+a.length,a.map(x=>x[0].replace('USDT','')+':'+(x[1].n?x[1].avg.toFixed(2)+'%/'+x[1].pf.toFixed(2):'-')).join('  '))})();
