const fs=require('fs');const s=fs.readFileSync(__dirname+'/run.js','utf8');eval(s.slice(0,s.indexOf('(async()=>'))+';global.VAR=VAR;global.BASE=BASE;');
const toB=a=>a.map(r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4],v:r[5]}));
const sets=[['N50 (pehle wale)',Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))).filter(([k])=>!/NIFTY/.test(k)).map(([k,v])=>[k,v['1d']]))],['NEXT50 (naye, out-of-sample)',JSON.parse(fs.readFileSync(process.argv[3],'utf8'))]];
for(const [nm,D] of sets){const Bs=Object.values(D).filter(r=>r&&r.length>300).map(toB);const all=Bs.flatMap(B=>B.map(b=>b.time)).sort((a,b)=>a-b),cut=all[Math.floor(all.length*0.6)];
 for(const c of [0.1,0.25])for(const [v,x] of VAR){const T=[];Bs.forEach(B=>T.push(...run(B,{...BASE,htf:21,hold:40,cost:c,...x})));T.sort((a,b)=>a.t-b.t);const r=st(T,cut);
  // saal-dar-saal
  const yr={};T.forEach(t=>{const y=new Date(t.t*1000).getUTCFullYear();(yr[y]=yr[y]||[]).push(t.r)});
  console.log(nm.padEnd(30),('cost '+c+'%').padEnd(10),v.padEnd(58),'ALL',JSON.stringify(r.all),'TRAIN',JSON.stringify(r.train),'TEST',JSON.stringify(r.test),'BUY',JSON.stringify(r.buy),'SELL',JSON.stringify(r.sell),'YR',Object.entries(yr).map(([y,a])=>y.slice(2)+':'+a.length+'/'+(a.reduce((s,x)=>s+x,0)/a.length).toFixed(2)).join(' '))}}
