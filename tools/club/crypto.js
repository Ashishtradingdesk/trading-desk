// 📚 Complete Summary (crypto): BTC + Gold — har 15 min, pichhle 45 din ke saare signal (Delta Exchange data, Delta Divergence ke liye Binance BTCUSDT)
const fs=require('fs'),{clubSignals,llbRecords,dszScan}=require('./lib.js');const sleep=ms=>new Promise(r=>setTimeout(r,ms));const now=Math.floor(Date.now()/1000),cut=now-45*86400;
const SEC={'15m':900,'1h':3600,'2h':7200,'4h':14400,'1d':86400};
async function delta(sym,res,bars){const sec=SEC[res];let all=[],end=now;while(all.length<bars){const st=end-sec*Math.min(1900,bars-all.length+5);let j=null;for(let t=0;t<3;t++){try{const r=await fetch(`https://api.india.delta.exchange/v2/history/candles?resolution=${res}&symbol=${sym}&start=${st}&end=${end}`);if(r.ok){j=await r.json();break}}catch(e){}await sleep(800)}
  const a=((j&&j.result)||[]).map(c=>({time:+c.time,open:+c.open,high:+c.high,low:+c.low,close:+c.close,volume:+c.volume||0}));if(!a.length)break;all=a.concat(all);end=Math.min(...a.map(b=>b.time))-1;if(a.length<50)break}
  const m=new Map();all.forEach(b=>m.set(b.time,b));return[...m.values()].sort((a,b)=>a.time-b.time).filter(b=>b.time+sec<=now)}
async function binance(sym,iv,bars){const sec=SEC[iv];let t=(now-bars*sec)*1000,all=[];while(t<now*1000){let j=null;for(let a=0;a<4;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(800)}if(!Array.isArray(j)||!j.length)break;for(const k of j)all.push({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5],tbv:+k[9]});t=j[j.length-1][0]+sec*1000}return all.filter(b=>b.time+sec<=now)}
(async()=>{const L=[];let DSZ=null;
  for(const [sym,nm] of [['BTCUSD','BTC'],['XAUTUSD','GOLD']]){
    const H1=await delta(sym,'1h',1600),H4=await delta(sym,'4h',800),D1=await delta(sym,'1d',600);console.log(nm,'1h',H1.length,'4h',H4.length,'1d',D1.length);
    L.push(...clubSignals(H1,'1H',nm,0.1,cut,{pat:1,eng:1}));
    L.push(...clubSignals(H4,'4H',nm,0.1,cut,{pat:1,imb:['fvg'],eng:1,swing:1}));
    if(nm==='GOLD'){L.push(...clubSignals(H4,'4H',nm,0.1,cut,{erb:{s1:1,s2:1}}));L.push(...clubSignals(D1,'1D',nm,0.1,now-120*86400,{erb:{s1:1,s2:1}}))}
    L.push(...clubSignals(D1,'1D',nm,0.1,cut,{pat:1,imb:['fvg'],sdz:{app:'cx',sec:86400}}));
    L.push(...clubSignals(H1,'1H',nm,0.1,cut,{sdz:{app:'cx',sec:3600}}));
    try{const M15=await delta(sym,'15m',5200),H2=await delta(sym,'2h',1500);console.log(nm,'15m',M15.length,'2h',H2.length);if(nm==='GOLD'){try{const R=dszScan(H4,M15,{});const px=v=>v==null?null:+(+v).toFixed(2),rr=v=>v==null?null:+(+v).toFixed(2);
      R.trades.filter(x=>x.t>=cut-20*86400).forEach(x=>L.push({k:x.k==='t1'?'🎯 D/S 4H Zone · T1 pehla touch (4H)':'🎯 D/S 4H Zone · T2 15m pattern (15m)',tf:x.k==='t1'?'4H':'15m',s:nm,t:x.t,d:x.dir,e:px(x.e),sl:px(x.sl),tp:px(x.tp),res:x.st==='open'||x.st==='naya'?'chalu':x.why==='Target'?'T':x.why==='SL'?'SL':'Time',R:x.st==='done'?rr(x.r):null,pat:x.pat||null}));
      DSZ={at:now,zones:R.zones.filter(z=>!z.te||z.te>=now-25*86400).map(z=>({t:z.t,dir:z.dir,prox:px(z.prox),dist:px(z.dist),e:px(z.e),sl:px(z.sl),st:z.st,te:z.te||null,t1:z.t1||null,t2:z.t2||null}))};console.log('dsz zones',R.zones.length,'trades',R.trades.length)}catch(e){console.log('dsz err',e.message)}}
    L.push(...clubSignals(M15,'15m',nm,0.1,cut,{sdz:{app:'cx',sec:900}}));L.push(...clubSignals(H2,'2H',nm,0.1,cut,{sdz:{app:'cx',sec:7200}}))}catch(e){console.log('sdz data err',nm,e.message)}}
  for(const [sym,nm] of [['BTCUSD','BTC'],['ETHUSD','ETH'],['SOLUSD','SOL']]){try{const P=await delta(sym,'1h',1400),O=await delta('OI:'+sym,'1h',1400);const om=new Map(O.map(c=>[c.time,c.close]));const B=P.filter(c=>om.has(c.time));L.push(...llbRecords(B,B.map(c=>om.get(c.time)),nm,cut));console.log('llb',nm,B.length)}catch(e){console.log('llb err',nm,e.message)}}
  try{const B=await binance('BTCUSDT','4h',800);L.push(...clubSignals(B,'4H','BTC',0.1,cut,{delta:1}))}catch(e){console.log('binance err',e.message)}
  L.sort((a,b)=>b.t-a.t);fs.mkdirSync('club_out',{recursive:true});fs.writeFileSync('club_out/crypto.json',JSON.stringify({at:now,v:1,days:45,list:L,dsz:DSZ}));
  const by={};L.forEach(x=>{by[x.k]=(by[x.k]||0)+1});console.log('signals',L.length,JSON.stringify(by))})();
