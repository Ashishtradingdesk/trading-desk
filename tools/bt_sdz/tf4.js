// MATURITY = retest ka samay: 3/5m→75 min, 10/15m→1 din, 1/2H→1 hafta, Day→1 mahina.
// Teen tarah: (A) purana: 300 candle tak koi bhi retest (B) sirf maturity window ke ANDAR retest (C) window ke BAAD wala retest
const fs=require('fs');const s=fs.readFileSync(__dirname+'/run.js','utf8');eval(s.slice(0,s.indexOf('(async()=>'))+';global.BASE=BASE;');
const toB=a=>a.map(r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4],v:r[5]}));
const g=d=>d.n?`${d.n}/${d.win}%/${d.avgR>0?'+':''}${d.avgR}R`:'0';
function show(mk,tf,Bs,mat,cost,hold){Bs=Bs.filter(B=>B&&B.length>100);if(!Bs.length){console.log('=== '+mk+' '+tf+' DATA NAHI MILA');return}const all=Bs.flatMap(B=>B.map(b=>b.time)).sort((a,b)=>a-b),cut=all[Math.floor(all.length*0.6)];
  console.log(`=== ${mk} ${tf} · maturity window ${mat} candle · cost ${cost}% · ${new Date(all[0]*1000).toISOString().slice(0,10)} → test ${new Date(cut*1000).toISOString().slice(0,10)}`);
  const go=(nm,x)=>{const cnt={z:0,rt:0};let T=[];Bs.forEach(B=>T.push(...run(B,{...BASE,cost,hold,cnt,...x})));T.sort((a,b)=>a.t-b.t);const r=st(T,cut);
    const inW=T.filter(t=>t.wt<=mat).length;const med=T.length?T.map(t=>t.wt).sort((a,b)=>a-b)[Math.floor(T.length/2)]:0;
    console.log('ROW',mk,'|',tf,'|',nm,'|',g(r.all),'|',g(r.train),'|',g(r.test),'|',g(r.buy),'|',g(r.sell),'| zones',cnt.z,'retest',cnt.rt,'| window ke andar',T.length?Math.round(inW/T.length*100)+'%':'-','| median wait',med)};
  go('A: purana (300 candle tak)',{wait:300});
  go('B: sirf maturity ke ANDAR retest',{wait:mat});
  go('C: maturity ke BAAD retest',{wait:300,minWait:mat});
  go('B + 1 UOC candle',{wait:mat,maxBase:1});
  go('B + target 1:3',{wait:mat,rr:3})}
(async()=>{
  // crypto: 5m 75min=15, 15m 1din=96, 2h 1hafta=84, 1d 1mahina=30
  for(const [sym,nm] of [['BTCUSDT','BTC'],['PAXGUSDT','GOLD']])for(const [tf,days,mat] of [['5m',730,15],['15m',730,96],['1h',3100,168],['2h',3100,84],['1d',3100,30]]){let B=[];try{B=await kl(sym,tf,days)}catch(e){console.log('kl err',e.message)}show(nm,tf,[B],mat,0.1,tf==='1d'?40:100)}
  const n5=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),n15=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),nse=JSON.parse(fs.readFileSync(process.argv[4],'utf8')),nx=JSON.parse(fs.readFileSync(process.argv[5],'utf8'));
  const idx=['NIFTY','BANKNIFTY'],isI=k=>idx.includes(k);
  // NSE: 5m 75min=15, 15m 1din=25, 2h 1hafta=~20, 1d 1mahina=21
  show('NIFTY+BANKNIFTY','5m',idx.map(k=>toB(n5[k]||[])).filter(b=>b.length>200),15,0.03,75);
  show('NSE STOCKS','5m',Object.keys(n5).filter(k=>!isI(k)).map(k=>toB(n5[k])).filter(b=>b.length>200),15,0.1,75);
  show('NIFTY+BANKNIFTY','15m',idx.map(k=>toB(n15[k]||[])).filter(b=>b.length>200),25,0.03,100);
  show('NSE STOCKS','15m',Object.keys(n15).filter(k=>!isI(k)).map(k=>toB(n15[k])).filter(b=>b.length>200),25,0.1,100);
  show('NIFTY+BANKNIFTY','1h',idx.map(k=>toB(nse[k]['1h'])),35,0.03,100);
  show('NSE STOCKS','1h',Object.keys(nse).filter(k=>!isI(k)).map(k=>toB(nse[k]['1h'])).filter(b=>b.length>300),35,0.1,100);
  show('NIFTY+BANKNIFTY','2h',idx.map(k=>agg2(toB(nse[k]['1h']))),20,0.03,100);
  show('NSE STOCKS','2h',Object.keys(nse).filter(k=>!isI(k)).map(k=>agg2(toB(nse[k]['1h']))).filter(b=>b.length>300),20,0.1,100);
  show('NSE STOCKS','1d',[...Object.keys(nse).filter(k=>!isI(k)).map(k=>toB(nse[k]['1d'])),...Object.values(nx).map(toB)].filter(b=>b.length>300),21,0.25,40);
})();
