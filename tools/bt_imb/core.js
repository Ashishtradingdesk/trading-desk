/* IMB CORE START — (1) Volume Imbalance (ICT body gap) (2) FVG (3 candle gap) (3) Order-flow delta (taker buy volume). App + backtest dono yahi code. */
function imbAtr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
function imbEma(a,n){const k=2/(n+1),o=new Array(a.length);let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[i];o[i]=e}return o}
/* gap zones: kind 'vi' ya 'fvg'. P: entry ('top' kinara | 'mid' beech | 'conf' wapas upar close), rr (target R), trend, min (gap size ATR mein), vol (displacement candle vol x avg20), wait (kitni candle tak retest), mh */
function imbZones(B,P){P=Object.assign({kind:'fvg',entry:'top',rr:2,trend:0,min:0.1,vol:0,wait:60,mh:60},P||{});const n=B.length,A=imbAtr(B,14),C=B.map(b=>b.close),E=imbEma(C,200),R=[];
  const V=new Array(n).fill(null);{let s=0;for(let i=0;i<n;i++){s+=B[i].volume||0;if(i>=20)s-=B[i-20].volume||0;V[i]=i>=20?s/20:null}}
  for(let i=2;i<n;i++){const a=A[i];if(!a)continue;let z=null;const b=B[i],p=B[i-1],q=B[i-2];
    if(P.kind==='fvg'){if(b.low>q.high)z={d:1,zb:q.high,zt:b.low,mi:i-1};else if(b.high<q.low)z={d:-1,zb:b.high,zt:q.low,mi:i-1}}
    else{const pt=Math.max(p.open,p.close),pb=Math.min(p.open,p.close),ct=Math.max(b.open,b.close),cb=Math.min(b.open,b.close);
      if(cb>pt&&b.low<=pt)z={d:1,zb:pt,zt:cb,mi:i};else if(ct<pb&&b.high>=pb)z={d:-1,zb:ct,zt:pb,mi:i}}
    if(!z)continue;if(z.zt-z.zb<P.min*a)continue;if(P.trend&&!(z.d*(C[i]-E[i])>0))continue;if(P.vol&&!(V[z.mi-1]&&(B[z.mi].volume||0)>P.vol*V[z.mi-1]))continue;
    const d=z.d,near=d>0?z.zt:z.zb,far=d>0?z.zb:z.zt,mid=(z.zt+z.zb)/2,lvl=P.entry==='mid'?mid:near,sl=far-d*0.1*a;
    const o={kind:P.kind,d,i,t:b.time,zb:z.zb,zt:z.zt,sl,st:'zone'};
    for(let j=i+1;j<n&&j<=i+P.wait;j++){const q2=B[j];
      if(d>0?q2.close<z.zb:q2.close>z.zt){o.st='broken';o.bj=j;break}
      const touch=d>0?q2.low<=lvl:q2.high>=lvl;if(!touch)continue;
      if(P.entry==='conf'){if(!(d>0?q2.close>z.zt:q2.close<z.zb))continue;if(j+1>=n){o.st='wait';o.j=j;o.e=q2.close;break}o.j=j+1;o.e=B[j+1].open}
      else{o.j=j;o.e=d>0?Math.min(q2.open,lvl):Math.max(q2.open,lvl)}
      break}
    if(o.e==null){R.push(o);continue}if(o.st==='wait'){R.push(o);continue}
    if(!(d*(o.e-sl)>0)){o.st='bad';R.push(o);continue}const r=Math.abs(o.e-sl);o.tp=o.e+d*P.rr*r;o.risk=r/o.e*100;
    let k=o.j;const fb=B[o.j];if(P.entry!=='conf'&&(d>0?fb.low<=sl:fb.high>=sl)){o.ex=sl;o.why='SL';k=o.j}else{for(k=o.j+(P.entry==='conf'?0:1);k<n;k++){const q3=B[k];if(d>0?q3.low<=sl:q3.high>=sl){o.ex=d>0?Math.min(q3.open,sl):Math.max(q3.open,sl);o.why='SL';break}if(d>0?q3.high>=o.tp:q3.low<=o.tp){o.ex=d>0?Math.max(q3.open,o.tp):Math.min(q3.open,o.tp);o.why='Target';break}if(k-o.j>=P.mh){o.ex=q3.close;o.why='Time';break}}}
    if(o.ex==null){o.st='open'}else{o.st='done';o.k=k;o.p=d*(o.ex-o.e)/o.e*100}R.push(o)}
  return R}
/* order flow delta: B[i].tbv = taker buy volume. ratio = tbv/volume. P.m: 'cont' | 'abs' | 'stack' | 'div'; th (ratio), vm (vol x avg20), rr, trend, mh */
function imbDelta(B,P){P=Object.assign({m:'cont',th:0.65,vm:1.5,rr:2,trend:0,mh:48},P||{});const n=B.length,A=imbAtr(B,14),C=B.map(b=>b.close),E=imbEma(C,200),R=[];
  const V=new Array(n).fill(null);{let s=0;for(let i=0;i<n;i++){s+=B[i].volume||0;if(i>=20)s-=B[i-20].volume||0;V[i]=i>=20?s/20:null}}
  const rt=i=>B[i].volume>0&&B[i].tbv!=null?B[i].tbv/B[i].volume:0.5,dl=i=>B[i].tbv!=null?2*B[i].tbv-B[i].volume:0;
  let busy=-1;
  for(let i=25;i<n-1;i++){if(i<=busy)continue;const b=B[i],a=A[i];if(!a||!V[i-1])continue;const rg=b.high-b.low;if(rg<=0)continue;const pos=(b.close-b.low)/rg,r=rt(i),hv=b.volume>P.vm*V[i-1];let d=0,sl=null;
    if(P.m==='cont'){if(hv&&r>=P.th&&pos>=0.7){d=1;sl=b.low-0.1*a}else if(hv&&r<=1-P.th&&pos<=0.3){d=-1;sl=b.high+0.1*a}}
    else if(P.m==='abs'){if(hv&&r<=1-P.th&&b.close>=b.open&&pos>=0.5){d=1;sl=b.low-0.1*a}else if(hv&&r>=P.th&&b.close<=b.open&&pos<=0.5){d=-1;sl=b.high+0.1*a}}
    else if(P.m==='stack'){const ok=k=>rt(k)>=0.6,ok2=k=>rt(k)<=0.4;if(ok(i)&&ok(i-1)&&ok(i-2)&&C[i]>C[i-1]&&C[i-1]>C[i-2]){d=1;sl=Math.min(B[i].low,B[i-1].low,B[i-2].low)-0.1*a}else if(ok2(i)&&ok2(i-1)&&ok2(i-2)&&C[i]<C[i-1]&&C[i-1]<C[i-2]){d=-1;sl=Math.max(B[i].high,B[i-1].high,B[i-2].high)+0.1*a}}
    else if(P.m==='div'){let lo=1e18,hi=-1e18,sd=0;for(let k=i-20;k<i;k++){lo=Math.min(lo,B[k].low);hi=Math.max(hi,B[k].high)}for(let k=i-19;k<=i;k++)sd+=dl(k);if(b.low<lo&&b.close>lo&&sd>0){d=1;sl=b.low-0.1*a}else if(b.high>hi&&b.close<hi&&sd<0){d=-1;sl=b.high+0.1*a}}
    if(!d)continue;if(P.trend&&!(d*(C[i]-E[i])>0))continue;const e=B[i+1].open;if(!(d*(e-sl)>0))continue;const rr=Math.abs(e-sl),tp=e+d*P.rr*rr,o={kind:'delta',m:P.m,d,i,t:b.time,e,sl,tp,risk:rr/e*100,ratio:r};
    let k;for(k=i+1;k<n;k++){const q=B[k];if(d>0?q.low<=sl:q.high>=sl){o.ex=d>0?Math.min(q.open,sl):Math.max(q.open,sl);o.why='SL';break}if(d>0?q.high>=tp:q.low<=tp){o.ex=d>0?Math.max(q.open,tp):Math.min(q.open,tp);o.why='Target';break}if(k-i>=P.mh){o.ex=q.close;o.why='Time';break}}
    if(o.ex==null){o.st='open';busy=n}else{o.st='done';o.p=d*(o.ex-e)/e*100;busy=k}R.push(o)}
  return R}
/* IMB CORE END */
if(typeof module!=='undefined')module.exports={imbZones,imbDelta};
