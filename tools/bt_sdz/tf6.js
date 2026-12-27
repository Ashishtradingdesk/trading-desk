// Volume "pending order" = LegOut vol − LegIn vol − Boring vol. Positive → zone mein order baaki.
const fs=require('fs');const s=fs.readFileSync(__dirname+'/run.js','utf8');eval(s.slice(0,s.indexOf('(async()=>'))+';global.BASE=BASE;');
const toB=a=>a.map(r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4],v:r[5]}));
const g=d=>d.n?`${d.n}/${d.win}%/${d.avgR>0?'+':''}${d.avgR}R`:'0';
const RULE={maxBase:2,ratio:2,inK:0.4,rr:2};
function show(mk,tf,Bs,cost,hold){Bs=Bs.filter(B=>B&&B.length>100&&B.some(b=>b.v>0));if(!Bs.length){console.log('=== '+mk+' '+tf+' DATA/VOLUME NAHI');return}const all=Bs.flatMap(B=>B.map(b=>b.time)).sort((a,b)=>a-b),cut=all[Math.floor(all.length*0.6)];
  console.log(`=== ${mk} ${tf} · cost ${cost}% · ${new Date(all[0]*1000).toISOString().slice(0,10)} → test ${new Date(cut*1000).toISOString().slice(0,10)}`);
  const go=(nm,x)=>{let T=[];Bs.forEach(B=>T.push(...run(B,{...BASE,...RULE,cost,hold,wait:300,...x})));T.sort((a,b)=>a.t-b.t);const r=st(T,cut);console.log('ROW',mk,'|',tf,'|',nm,'|',g(r.all),'|',g(r.train),'|',g(r.test),'|',g(r.buy),'|',g(r.sell))};
  for(const [pre,ok] of [['Aapke rules',0.8],['Aapke rules + LegOut>=1.5ATR',1.5]]){
    go(pre,{outK:ok});go(pre+' + pending order > 0',{outK:ok,vol:'pos'});go(pre+' + pending order <= 0 (ulta, compare)',{outK:ok,vol:'neg'});
    go(pre+' + pending >= 1x avg volume',{outK:ok,vol:'k',volK:1});go(pre+' + pending >= 2x avg volume',{outK:ok,vol:'k',volK:2});go(pre+' + pending > 0, target 1:3',{outK:ok,vol:'pos',rr:3})}}
(async()=>{
  for(const [sym,nm] of [['BTCUSDT','BTC'],['PAXGUSDT','GOLD']])for(const [tf,days] of [['15m',730],['1h',3100],['2h',3100],['1d',3100]]){let B=[];try{B=await kl(sym,tf,days)}catch(e){}show(nm,tf,[B],0.1,tf==='1d'?40:100)}
  const n15=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),nse=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),nx=JSON.parse(fs.readFileSync(process.argv[4],'utf8'));const isI=k=>/NIFTY/.test(k);
  show('NSE 100 STOCKS','15m',Object.keys(n15).filter(k=>!isI(k)).map(k=>toB(n15[k])),0.1,100);
  show('NSE 50 STOCKS','1h',Object.keys(nse).filter(k=>!isI(k)).map(k=>toB(nse[k]['1h'])),0.1,100);
  show('NSE 50 STOCKS','2h',Object.keys(nse).filter(k=>!isI(k)).map(k=>agg2(toB(nse[k]['1h']))),0.1,100);
  show('NSE 100 STOCKS','1d',[...Object.keys(nse).filter(k=>!isI(k)).map(k=>toB(nse[k]['1d'])),...Object.values(nx).map(toB)],0.25,40);
  show('NIFTY+BANKNIFTY','1h',['NIFTY','BANKNIFTY'].map(k=>toB(nse[k]['1h'])),0.03,100);
})();
