/* DSZ CORE START — 🎯 4H Demand / Supply (Gold): Trade 1 = 4H zone ka PEHLA touch · Trade 2 = usi 4H zone ka DOOSRA touch 15m par + reversal candle
   Zone (app ke Leg In-UOC-Leg Out jaisa, strict): Leg-In ≥1 ATR → 1-3 boring (UOC) → Leg-Out ≥1.5 ATR, base ke bahar close.
   Entry/SL par 0.15% buffer: Demand → entry = zone top +0.15%, SL = zone bottom −0.15% · Supply → entry = zone bottom −0.15%, SL = zone top +0.15%.
   Zone tootna: 4H close zone ke door wale sire ke paar. 15m pattern: Engulfing, Hammer, Inverted Hammer, Morning/Evening Star (zone ke andar). */
function dszZones(B,o){const N=B.length,A=new Array(N).fill(0),Z=[],E=new Array(N);let a=0;{let v=B[0]?B[0].close:0;for(let i=0;i<N;i++){v=i?B[i].close*2/201+v*(1-2/201):B[i].close;E[i]=v}}
  for(let i=1;i<N;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=14?(a*(i-1)+tr)/i:(a*13+tr)/14;A[i]=a}
  const boring=(b,a)=>{const r=b.high-b.low,bd=Math.abs(b.close-b.open);return r>0&&bd<=0.5*r&&r<=1.2*a},leg=(b,a,k,d)=>{const r=b.high-b.low,bd=b.close-b.open;return r>0&&Math.abs(bd)>=k*a&&Math.abs(bd)>=0.5*r&&(d==null||Math.sign(bd)===d)};
  for(let i=20;i<N;i++){const out=B[i],a=A[i-1];if(!a)continue;const dir=out.close>out.open?1:-1;if(!leg(out,a,o.outK,dir))continue;
    let nb=0;while(nb<3&&i-1-nb>0&&boring(B[i-1-nb],a))nb++;if(nb<1)continue;const b0=i-nb,li=b0-1;if(!leg(B[li],a,o.inK,null))continue;
    const base=B.slice(b0,i);if(dir<0?out.close>=Math.min(...base.map(b=>b.low)):out.close<=Math.max(...base.map(b=>b.high)))continue;
    const pat=B.slice(li,i+1),prox=dir<0?Math.min(...base.map(b=>Math.min(b.open,b.close))):Math.max(...base.map(b=>Math.max(b.open,b.close))),dist=dir<0?Math.max(...pat.map(b=>b.high)):Math.min(...pat.map(b=>b.low));
    if(Math.abs(dist-prox)<=0)continue;const tr=i>=200?(B[i].close>E[i]?1:-1):0;if(o.trend&&tr!==dir)continue;Z.push({i,li,dir,prox,dist,tr,t:B[li].time,tf:B[i].time})}
  return Z}
function dszPat(C,k,dir){const b=C[k],p=C[k-1],q=C[k-2];if(!b||!p)return null;const r=b.high-b.low;if(r<=0)return null;const bd=Math.abs(b.close-b.open),up=b.high-Math.max(b.open,b.close),lo=Math.min(b.open,b.close)-b.low,g=b.close>b.open,pg=p.close>p.open;
  if(dir>0){if(g&&!pg&&b.close>=p.open&&b.open<=p.close&&bd>Math.abs(p.close-p.open))return'Bullish Engulfing';
    if(q&&q.close<q.open&&Math.abs(q.close-q.open)>=0.5*(q.high-q.low)&&Math.abs(p.close-p.open)<=0.35*Math.abs(q.close-q.open)&&g&&b.close>(q.open+q.close)/2)return'Morning Star';
    if(lo>=2*bd&&up<=Math.max(bd,0.15*r)&&bd>0)return'Hammer';if(up>=2*bd&&lo<=Math.max(bd,0.15*r)&&bd>0)return'Inverted Hammer'}
  else{if(!g&&pg&&b.close<=p.open&&b.open>=p.close&&bd>Math.abs(p.close-p.open))return'Bearish Engulfing';
    if(q&&q.close>q.open&&Math.abs(q.close-q.open)>=0.5*(q.high-q.low)&&Math.abs(p.close-p.open)<=0.35*Math.abs(q.close-q.open)&&!g&&b.close<(q.open+q.close)/2)return'Evening Star';
    if(up>=2*bd&&lo<=Math.max(bd,0.15*r)&&bd>0)return'Shooting Star (Inv. Hammer)';if(lo>=2*bd&&up<=Math.max(bd,0.15*r)&&bd>0)return'Hanging Man (Hammer)'}
  return null}
/* B4 = 4H candles, B15 = 15m candles (dono same time base, seconds). o: {buf(%),rr,rr2,hold4(4H candle),hold15(15m candle),away(zone height),wait(4H candle),cost(%),t2(bool),buy,sell,outK,inK} */
function dszScan(B4,B15,o){o=Object.assign({buf:0.15,rr:2,rr2:2,hold4:60,hold15:160,away:1,wait:180,cost:0.1,t2:1,buy:1,sell:1,outK:1.2,inK:0.6,trend:1,sec:14400},o||{});
  const Z=dszZones(B4,o),T=[],N=B4.length,f=o.buf/100;
  const sim=(C,j0,dir,e,sl,tp,hold,k,z,extra)=>{const risk=(e-sl)*dir,rk=risk/e*100;if(!(risk>0))return null;let t={k,z,dir,e,sl,tp,t:C[j0].time,st:'open',why:null,x:null,r:null,risk:rk,...extra};
    for(let j=j0;j<C.length&&j<j0+hold;j++){const b=C[j],hs=dir>0?b.low<=sl:b.high>=sl,ht=dir>0?b.high>=tp:b.low<=tp;
      if(hs){t.st='done';t.why='SL';t.x=sl;t.tx=b.time;break}
      if(ht&&(j>j0||(dir>0?b.close>=tp:b.close<=tp))){t.st='done';t.why='Target';t.x=tp;t.tx=b.time;break}
      if(j===j0+hold-1){t.st='done';t.why='Time';t.x=b.close;t.tx=b.time}}
    const last=C[C.length-1].close;t.r=t.st==='done'?((t.x-e)*dir-e*o.cost/100)/risk:((last-e)*dir)/risk;T.push(t);return t};
  let p15=0;
  for(const z of Z){if(z.dir>0&&!o.buy||z.dir<0&&!o.sell)continue;const dir=z.dir,zh=Math.abs(z.dist-z.prox);
    const eL=dir>0?z.prox*(1+f):z.prox*(1-f),sL=dir>0?z.dist*(1-f):z.dist*(1+f);z.e=eL;z.sl=sL;z.st='fresh';
    let away=!o.away,j=z.i+1,t1=null;
    for(;j<N&&j<=z.i+o.wait;j++){const b=B4[j];
      if(dir>0){if(b.high>=z.prox+o.away*zh)away=true;if(b.low<=eL&&away){if(b.open<=sL){z.st='broken';z.j=j;z.te=b.time;break}const e=Math.min(eL,b.open);z.st='t1';z.j=j;t1=sim(B4,j,dir,e,sL,e+o.rr*(e-sL),o.hold4,'t1',z);z.t1=b.time;break}if(b.close<z.dist){z.st='broken';z.j=j;z.te=b.time;break}}
      else{if(b.low<=z.prox-o.away*zh)away=true;if(b.high>=eL&&away){if(b.open>=sL){z.st='broken';z.j=j;z.te=b.time;break}const e=Math.max(eL,b.open);z.st='t1';z.j=j;t1=sim(B4,j,dir,e,sL,e-o.rr*(sL-e),o.hold4,'t1',z);z.t1=b.time;break}if(b.close>z.dist){z.st='broken';z.j=j;z.te=b.time;break}}}
    if(!t1){if(z.st==='fresh'&&j>z.i+o.wait){z.st='expired';z.te=B4[Math.min(N-1,z.i+o.wait)].time}continue}
    if(!o.t2||!B15||!B15.length)continue;
    /* Trade 2: pehla touch ke baad price zone se door gaya (≥1 zone height) → phir 15m par zone mein wapas + reversal candle. Zone tab tak valid jab tak 4H close door wale sire ke paar na ho. */
    const t0=B4[z.j].time+(o.sec||14400);let bk=-1,k4=z.j;const brokeAt=(()=>{for(let q=z.j;q<N&&q<=z.i+o.wait+400;q++){const b=B4[q];if(dir>0?b.close<z.dist:b.close>z.dist)return b.time+(o.sec||14400)}return Infinity})();
    while(p15<B15.length&&B15[p15].time<t0)p15++;let q=p15;while(q>0&&B15[q-1].time>=t0)q--;
    let left=false,done=false;const lim=Math.min(B15.length,q+o.wait*16);
    if(brokeAt<Infinity){z.te=brokeAt;z.st='broken'}
    for(let k=q;k<lim&&!done;k++){const b=B15[k];if(b.time>=brokeAt)break;
      if(!left){if(dir>0?b.low>=z.prox+zh:b.high<=z.prox-zh)left=true;continue}
      const inz=dir>0?(b.low<=eL&&b.close>z.dist):(b.high>=eL&&b.close<z.dist);if(!inz)continue;
      const pn=dszPat(B15,k,dir);if(!pn)continue;if(k+1>=B15.length){T.push({k:'t2',z,dir,e:B15[k].close,sl:sL,tp:null,t:B15[k].time,st:'naya',pat:pn,r:0,risk:0});done=true;break}
      const e=B15[k+1].open;if(dir>0?e<=sL:e>=sL)continue;sim(B15,k+1,dir,e,sL,e+dir*o.rr2*Math.abs(e-sL),o.hold15,'t2',z,{pat:pn,pt:B15[k].time});z.t2=B15[k+1].time;if(!z.te||z.te>B15[k+1].time)z.te=z.te||null;z.st=z.st==='broken'?'broken':'t2';done=true}}
  return{zones:Z,trades:T}}
/* DSZ CORE END */
if(typeof module!=='undefined')module.exports={dszScan,dszZones,dszPat};
