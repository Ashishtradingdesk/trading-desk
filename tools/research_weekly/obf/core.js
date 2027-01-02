/* OBF CORE START — 🧱 FVG Order Block: FVG ki PEHLI candle = OB (Ashish ke chart jaise)
   Bullish FVG: candle3.low > candle1.high → OB = candle1 (high–low), BUY jab price pehli baar OB mein wapas aaye (entry OB high, SL OB low − buffer).
   Bearish FVG: candle3.high < candle1.low → OB = candle1, SELL (entry OB low, SL OB high + buffer).
   AVOID OB: teesri candle ulte rang ki ho aur move ke khilaaf lambi wick (≥ wickK × body) — rejection. Opt: pehli candle move se ulte rang ki ho (classic OB).
   OB tootna: touch se pehle close OB ke door wale sire ke paar. o: {avoid, opp, buf(%), rr, wait, hold, cost(%), ema(200 trend), minFvgAtr, buy, sell, entry:'edge'|'mid'} */
function obfScan(B,o){o=Object.assign({disp:0,swing:0,avoid:1,opp:1,wickK:1.5,buf:0.05,rr:2,wait:100,hold:100,cost:0.1,ema:0,minFvgAtr:0,buy:1,sell:1,entry:'edge'},o||{});
  const N=B.length,T=[],Z=[],A=new Array(N).fill(0),E=new Array(N);let a=0;{let v=B[0]?B[0].close:0;for(let i=0;i<N;i++){if(i){const b=B[i],p=B[i-1],tr=Math.max(b.high-b.low,Math.abs(b.high-p.close),Math.abs(b.low-p.close));a=i<=14?(a*(i-1)+tr)/i:(a*13+tr)/14;A[i]=a}v=i?B[i].close*2/201+v*(1-2/201):B[i].close;E[i]=v}}
  const f=o.buf/100;
  for(let i=2;i<N;i++){const c1=B[i-2],c2=B[i-1],c3=B[i];let dir=0;if(c3.low>c1.high)dir=1;else if(c3.high<c1.low)dir=-1;if(!dir)continue;if(dir>0&&!o.buy||dir<0&&!o.sell)continue;
    const gap=dir>0?c3.low-c1.high:c1.low-c3.high;if(o.minFvgAtr&&gap<o.minFvgAtr*A[i])continue;
    if(o.disp&&Math.abs(c2.close-c2.open)<o.disp*A[i-1])continue;if(o.swing){let ok=1;for(let k=Math.max(0,i-2-o.swing);k<i-2;k++){if(dir<0?B[k].high>c1.high:B[k].low<c1.low){ok=0;break}}if(!ok)continue}
    const g1=c1.close>c1.open,g3=c3.close>c3.open,bd3=Math.abs(c3.close-c3.open),wk3=dir>0?c3.high-Math.max(c3.open,c3.close):Math.min(c3.open,c3.close)-c3.low;
    const avoid=(dir>0?!g3:g3)&&wk3>=o.wickK*Math.max(bd3,1e-9);if(o.avoid&&avoid)continue;
    if(o.opp&&(dir>0?g1:!g1))continue;if(o.ema&&i>=200&&(dir>0?c3.close<E[i]:c3.close>E[i]))continue;
    const hi=c1.high,lo=c1.low;if(!(hi>lo))continue;const e0=o.entry==='mid'?(hi+lo)/2:(dir>0?hi:lo),sl=dir>0?lo*(1-f):hi*(1+f),risk=Math.abs(e0-sl);
    const z={i,dir,hi,lo,t:c1.time,tf:c3.time,st:'fresh',e:e0,sl,avoid};Z.push(z);
    let j=i+1;for(;j<N&&j<=i+o.wait;j++){const b=B[j];
      if(dir>0?b.low<=e0:b.high>=e0){if(dir>0?b.open<=sl:b.open>=sl){z.st='broken';z.te=b.time;break}
        const e=dir>0?Math.min(e0,b.open):Math.max(e0,b.open),R=Math.abs(e-sl),tp=e+dir*o.rr*R,t={z,dir,e,sl,tp,t:b.time,st:'open',risk:R/e*100};z.st='used';z.te=b.time;
        for(let k=j;k<N&&k<j+o.hold;k++){const q=B[k],hs=dir>0?q.low<=sl:q.high>=sl,ht=dir>0?q.high>=tp:q.low<=tp;
          if(hs){t.st='done';t.why='SL';t.x=sl;break}if(ht&&(k>j||(dir>0?q.close>=tp:q.close<=tp))){t.st='done';t.why='Target';t.x=tp;break}if(k===j+o.hold-1){t.st='done';t.why='Time';t.x=q.close}}
        t.r=t.st==='done'?((t.x-e)*dir-e*o.cost/100)/R:((B[N-1].close-e)*dir)/R;t.g=t.st==='done'?((t.x-e)*dir)/R:null;T.push(t);break}
      if(dir>0?b.close<lo:b.close>hi){z.st='broken';z.te=b.time;break}}
    if(z.st==='fresh'&&j>i+o.wait){z.st='expired';z.te=B[Math.min(N-1,i+o.wait)].time}}
  return{zones:Z,trades:T}}
/* OBF CORE END */
if(typeof module!=='undefined')module.exports={obfScan};
