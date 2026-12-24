// +N / -N (app ka asli pnCalc) x 52 Week High/Low — Nifty 500 daily backtest
const fs=require('fs');const html=fs.readFileSync(process.argv[2],'utf8'),D=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const i0=html.indexOf('function pnCalc(B){'),i1=html.indexOf('/* chart (sirf 1D)',i0);const dm=/const D=(\{on:1,al:1,pivL[^}]*\})/.exec(html);
const S={pn:eval('('+dm[1]+')')};eval(html.slice(i0,i1));
const COST=0.2; /* % round trip (brokerage+STT+slippage andaza) */
const G={},add=(k,r)=>{(G[k]=G[k]||[]).push(r)};
for(const sym in D){const B=D[sym].map(([t,o,h,l,c,v])=>({time:t,open:o,high:h,low:l,close:c,volume:v}));if(B.length<300)continue;if(B[B.length-1].close<100)continue;
  let c;try{c=pnCalc(B)}catch(e){continue}
  for(const g of c.sig){if(g.only||g.e==null)continue;const t=g.t;if(t<252||t>=B.length-1)continue;
    let H=-1e18,Lo=1e18;for(let k=t-252;k<t;k++){if(B[k].high>H)H=B[k].high;if(B[k].low<Lo)Lo=B[k].low}const b=B[t];
    /* trade: entry close, SL, T1=1R (aadha, SL cost par), T2=2R, max 30 din */
    const dir=g.dir,e=g.e,risk=Math.abs(e-g.sl);if(!(risk>0)||risk/e>0.25)continue;const t1=e+dir*risk,t2=e+dir*2*risk;let sl=g.sl,half=false,R=0,res='',days=0;
    for(let k=t+1;k<B.length;k++){const x=B[k];days=k-t;if(dir>0?x.low<=sl:x.high>=sl){R+=(half?0.5:1)*dir*(sl-e)/risk;res=half?'CTC':'SL';break}
      if(!half&&(dir>0?x.high>=t1:x.low<=t1)){half=true;R+=0.5;sl=e}if(half&&(dir>0?x.high>=t2:x.low<=t2)){R+=1;res='T2';break}
      if(days>=30){R+=(half?0.5:1)*dir*(x.close-e)/risk;res='30d';break}}
    if(!res)continue;const Rn=R-COST/100*e/risk;
    const f20=B[Math.min(t+20,B.length-1)].close/e*100-100;
    const rec={R,Rn,res,f20:dir*f20,riskp:risk/e*100,time:b.time};
    const nearH=b.close>=H*0.98,newH=b.high>H,nearL=b.close<=Lo*1.02,newL=b.low<Lo,farH=b.close<H*0.8,farL=b.close>Lo*1.25;
    if(dir>0){add('BUY +N: sab',rec);if(newH)add('BUY +N: aaj naya 52W HIGH',rec);if(nearH)add('BUY +N: 52W High ke 2% andar',rec);if(farH)add('BUY +N: 52W High se 20%+ neeche',rec);if(nearL)add('BUY +N: 52W Low ke paas (reversal)',rec)}
    else{add('SELL -N: sab',rec);if(newL)add('SELL -N: aaj naya 52W LOW',rec);if(nearL)add('SELL -N: 52W Low ke 2% andar',rec);if(farL)add('SELL -N: 52W Low se 25%+ upar',rec);if(nearH)add('SELL -N: 52W High ke paas',rec)}}}
const st=A=>{A=A.slice().sort((a,b)=>a.time-b.time);const yr={};A.forEach(x=>{const y=new Date(x.time*1000).getUTCFullYear();(yr[y]=yr[y]||[]).push(x.Rn)});const n=A.length,s=k=>A.reduce((t,x)=>t+x[k],0),win=A.filter(x=>x.Rn>0).length;let eq=0,pk=0,dd=0;A.forEach(x=>{eq+=x.Rn;pk=Math.max(pk,eq);dd=Math.max(dd,pk-eq)});
  return{n,winPct:+(win/n*100).toFixed(1),avgR:+(s('R')/n).toFixed(3),avgRnet:+(s('Rn')/n).toFixed(3),totRnet:+s('Rn').toFixed(1),t2Pct:+(A.filter(x=>x.res==='T2').length/n*100).toFixed(1),slPct:+(A.filter(x=>x.res==='SL').length/n*100).toFixed(1),avg20dPct:+(s('f20')/n).toFixed(2),avgRiskPct:+(s('riskp')/n).toFixed(2),maxDDR:+dd.toFixed(1),byYear:Object.fromEntries(Object.entries(yr).map(([y,a])=>[y,a.length+'t '+(a.reduce((t,v)=>t+v,0)/a.length).toFixed(2)+'R']))}};
const R={};Object.keys(G).sort().forEach(k=>R[k]=st(G[k]));
console.log('RESULT_JSON '+JSON.stringify({stocks:Object.keys(D).length,cost:COST,res:R}));
Object.entries(R).forEach(([k,v])=>console.log(k.padEnd(42),JSON.stringify(v)));
