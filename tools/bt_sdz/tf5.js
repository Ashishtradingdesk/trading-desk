// Ashish ke rules: Leg-Out body >= 2x Leg-In body, 1-2 boring candle (koi bhi colour), retest par entry, SL distal.
const fs=require('fs');const s=fs.readFileSync(__dirname+'/run.js','utf8');eval(s.slice(0,s.indexOf('(async()=>'))+';global.BASE=BASE;');
const toB=a=>a.map(r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4],v:r[5]}));
const g=d=>d.n?`${d.n}/${d.win}%/${d.avgR>0?'+':''}${d.avgR}R`:'0';
const RULE={maxBase:2,ratio:2,outK:0.8,inK:0.4};
function show(mk,tf,Bs,mat,cost,hold){Bs=Bs.filter(B=>B&&B.length>100);if(!Bs.length){console.log('=== '+mk+' '+tf+' DATA NAHI');return}const all=Bs.flatMap(B=>B.map(b=>b.time)).sort((a,b)=>a-b),cut=all[Math.floor(all.length*0.6)];
  console.log(`=== ${mk} ${tf} · cost ${cost}% · ${new Date(all[0]*1000).toISOString().slice(0,10)} → test ${new Date(cut*1000).toISOString().slice(0,10)}`);
  const go=(nm,x)=>{const cnt={z:0,rt:0};let T=[];Bs.forEach(B=>T.push(...run(B,{...BASE,...RULE,cost,hold,cnt,wait:300,...x})));if(x.onlyBuy)T=T.filter(t=>t.dir>0);if(x.onlySell)T=T.filter(t=>t.dir<0);T.sort((a,b)=>a.t-b.t);const r=st(T,cut);
    console.log('ROW',mk,'|',tf,'|',nm,'|',g(r.all),'|',g(r.train),'|',g(r.test),'|',g(r.buy),'|',g(r.sell),'| zones',cnt.z,'| avg%',r.all.avgPct)};
  go('Aapke rules, 1:1',{rr:1});go('Aapke rules, 1:2',{rr:2});go('Aapke rules, 1:3',{rr:3});
  go('1:2 + retest maturity window ke andar',{rr:2,wait:mat});
  go('1:2 + Leg-Out >= 3x Leg-In',{rr:2,ratio:3});
  go('1:2 + Leg-In bhi badi (>=1 ATR)',{rr:2,inK:1});
  go('1:2 + bade TF trend ki disha',{rr:2,htfF:1});
}
(async()=>{
  for(const [sym,nm] of [['BTCUSDT','BTC'],['PAXGUSDT','GOLD']])for(const [tf,days,mat,htf] of [['15m',730,96,96],['1h',3100,168,168],['2h',3100,84,84],['1d',3100,30,30]]){let B=[];try{B=await kl(sym,tf,days)}catch(e){}BASE.htf=htf;show(nm,tf,[B],mat,0.1,tf==='1d'?40:100)}
  const n15=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),nse=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),nx=JSON.parse(fs.readFileSync(process.argv[4],'utf8'));
  const idx=['NIFTY','BANKNIFTY'],isI=k=>idx.includes(k);
  BASE.htf=25;show('NIFTY+BANKNIFTY','15m',idx.map(k=>toB(n15[k]||[])),25,0.03,100);show('NSE 100 STOCKS','15m',Object.keys(n15).filter(k=>!isI(k)).map(k=>toB(n15[k])),25,0.1,100);
  BASE.htf=35;show('NIFTY+BANKNIFTY','1h',idx.map(k=>toB(nse[k]['1h'])),35,0.03,100);show('NSE 50 STOCKS','1h',Object.keys(nse).filter(k=>!isI(k)).map(k=>toB(nse[k]['1h'])),35,0.1,100);
  BASE.htf=18;show('NIFTY+BANKNIFTY','2h',idx.map(k=>agg2(toB(nse[k]['1h']))),20,0.03,100);show('NSE 50 STOCKS','2h',Object.keys(nse).filter(k=>!isI(k)).map(k=>agg2(toB(nse[k]['1h']))),20,0.1,100);
  BASE.htf=21;show('NIFTY+BANKNIFTY','1d',idx.map(k=>toB(nse[k]['1d'])),21,0.03,40);show('NSE 100 STOCKS','1d',[...Object.keys(nse).filter(k=>!isI(k)).map(k=>toB(nse[k]['1d'])),...Object.values(nx).map(toB)],21,0.25,40);
})();
