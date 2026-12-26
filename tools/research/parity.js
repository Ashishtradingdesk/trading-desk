// Parity: app (index.html swSim 'st') vs research (refine.js strat) — same Binance 4H data par trade milte hain?
const fs=require('fs'),html=fs.readFileSync('index.html','utf8');const a=html.indexOf('function swInd(B){'),b=html.indexOf('async function swScan(){');
const {swSim,swInd}=new Function(html.slice(a,b)+';return{swSim,swInd}')();
const rs=fs.readFileSync(__dirname+'/refine.js','utf8').split('(async()=>{const SY')[0];const M={};new Function('module','require',rs+';module.strat=strat;module.kl=kl;module.st=st')(M,require);
(async()=>{for(const [sym,st0] of [['BTCUSDT',Date.UTC(2019,0,1)],['PAXGUSDT',Date.UTC(2020,8,1)]]){const B=await M.kl(sym,'4h',st0);
  const R=M.strat(B,{n:14,m:4,ef:200,side:'L'},{st:{},e:{},used:true});const A=swSim(B,'st',swInd(B),{sts:0});
  const ra=new Map(R.map(x=>[x.t,x])),aa=A.filter(x=>x.st!=='chalu');let same=0,diff=[];aa.forEach(x=>{const r=ra.get(x.et);if(r&&Math.abs(r.ret-x.pct)<0.02)same++;else diff.push([new Date(x.et*1000).toISOString().slice(0,13),x.pct.toFixed(2),r?r.ret.toFixed(2):'-'])});
  const rAfter=R.filter(x=>x.t>=B[210].time);console.log(sym,'research',rAfter.length,'app band',aa.length,'chalu',A.length-aa.length,'same',same,'diff',diff.length,JSON.stringify(diff.slice(0,5)));
  const s=M.st(aa.map(x=>({t:x.et,R:x.pct/x.risk})));console.log('  app stats',s.n,'t',s.wr.toFixed(0)+'%',s.avgR.toFixed(2)+'R','PF',s.pf.toFixed(2));
  const L=A[A.length-1];console.log('  last',JSON.stringify({et:new Date(L.et*1000).toISOString(),d:L.d,e:L.e,sl:L.sl,st:L.st,pct:L.pct.toFixed(2)}))}})();
