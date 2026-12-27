// Sirf 15m / 2H / Daily. Maturity (photo): 15m→Day, 2H→Week, Daily→Month.
const fs=require('fs');const s=fs.readFileSync(__dirname+'/run.js','utf8');eval(s.slice(0,s.indexOf('(async()=>'))+';global.BASE=BASE;');
const toB=a=>a.map(r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4],v:r[5]}));
const V=[['Aapka concept 1:2',{}],['Sirf 1 UOC candle',{maxBase:1}],['Maturity filter',{htfF:1}],['Maturity + sirf BUY/Demand',{htfF:1,onlyBuy:1}],['Target 1:3',{rr:3}]];
const R=(Bs,o,cut)=>{let T=[];Bs.forEach(B=>T.push(...run(B,o)));if(o.onlyBuy)T=T.filter(t=>t.dir>0);T.sort((a,b)=>a.t-b.t);return st(T,cut)};
const g=d=>d.n?`${d.n}/${d.win}%/${d.avgR>0?'+':''}${d.avgR}R`:'0';
const show=(mk,tf,Bs,htf,cost,hold)=>{const all=Bs.flatMap(B=>B.map(b=>b.time)).sort((a,b)=>a-b),cut=all[Math.floor(all.length*0.6)];console.log(`=== ${mk} ${tf} cost ${cost}% · ${new Date(all[0]*1000).toISOString().slice(0,10)} → test ${new Date(cut*1000).toISOString().slice(0,10)}`);
  for(const [nm,x] of V){const r=R(Bs,{...BASE,htf,cost,hold,...x},cut);console.log('ROW',mk,'|',tf,'|',nm,'|',g(r.all),'|',g(r.train),'|',g(r.test),'|',g(r.buy),'|',g(r.sell),'|',r.all.avgPct)}};
(async()=>{
  for(const [sym,nm] of [['BTCUSDT','BTC'],['PAXGUSDT','GOLD']])for(const [tf,days,htf] of [['15m',730,96],['2h',3100,84],['1d',3100,21]]){const B=await kl(sym,tf,days);show(nm,tf,[B],htf,0.1,tf==='1d'?40:100)}
  const n15=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),nse=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),nx=JSON.parse(fs.readFileSync(process.argv[4],'utf8'));
  const idx=['NIFTY','BANKNIFTY'];const stk=Object.keys(n15).filter(k=>!idx.includes(k));
  show('NIFTY+BANKNIFTY','15m',idx.map(k=>toB(n15[k]||[])).filter(b=>b.length>200),25,0.03,100);
  show('NSE 100 STOCKS','15m',stk.map(k=>toB(n15[k])).filter(b=>b.length>200),25,0.1,100);
  show('NIFTY+BANKNIFTY','2h',idx.map(k=>agg2(toB(nse[k]['1h']))),18,0.03,100);
  show('NSE 100 STOCKS','2h',Object.keys(nse).filter(k=>!idx.includes(k)).map(k=>agg2(toB(nse[k]['1h']))).filter(b=>b.length>300),18,0.1,100);
  show('NIFTY+BANKNIFTY','1d',idx.map(k=>toB(nse[k]['1d'])),21,0.03,40);
  show('NSE 100 STOCKS','1d',[...Object.keys(nse).filter(k=>!idx.includes(k)).map(k=>toB(nse[k]['1d'])),...Object.values(nx).map(toB)].filter(b=>b.length>300),21,0.25,40);
})();
