/* ENG CORE START — Engulfing + RSI(14) + EMA100 (mean reversion to EMA100). App aur backtest dono yahi code use karte hain. */
function engEma(a,n){const k=2/(n+1),o=new Array(a.length);let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[i];o[i]=e}return o}
function engRsi(c,n){const o=new Array(c.length).fill(50);let au=0,ad=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],u=Math.max(d,0),w=Math.max(-d,0);if(i<=n){au+=u/n;ad+=w/n;if(i===n)o[i]=ad?100-100/(1+au/ad):100;continue}au=(au*(n-1)+u)/n;ad=(ad*(n-1)+w)/n;o[i]=ad?100-100/(1+au/ad):100}return o}
function engAtr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
/* P: ema(100) rsiB(40) rsiS(60) rw (RSI cross kitni candle pehle tak, 0=usi candle) buf (ATR ka hissa) vb (entry order kitni candle valid)
      minRR (EMA100 tak doori / SL doori; 1 = slide wala niyam) tr ('none'|'e200': BUY sirf EMA200 ke upar, SELL neeche)
      tp ('orig' 50% 1R + 50% EMA100 | 'ema' poora EMA100 tak, 1R par SL cost | 'r15' 1.5R poora) mh (max candle) */
function engRun(B,P){P=Object.assign({ema:100,rsiB:40,rsiS:60,rw:0,buf:.1,vb:3,minRR:1,tr:'none',tp:'orig',mh:150,side:'rev',os:0,osN:10,dist:0,vol:0,slb:null},P||{});const n=B.length;if(n<P.ema+20)return{T:[],I:null};
  const C=B.map(b=>b.close),E=engEma(C,P.ema),E2=engEma(C,200),R=engRsi(C,14),A=engAtr(B,14),T=[];let busy=-1;
  const V20=[];{let sv=0;for(let i=0;i<n;i++){sv+=B[i].volume||0;if(i>=20)sv-=B[i-20].volume||0;V20.push(i>=20?sv/20:null)}}
  const xUp=(k,l)=>R[k-1]<l&&R[k]>=l,xDn=(k,l)=>R[k-1]>l&&R[k]<=l;
  for(let i=Math.max(P.ema,201);i<n;i++){if(i<=busy)continue;const b=B[i],p=B[i-1];
    const bull=b.close>b.open&&p.close<p.open&&b.close>=p.open&&b.open<=p.close,bear=b.close<b.open&&p.close>p.open&&b.close<=p.open&&b.open>=p.close;let d=0;
    const tr=P.side==='trend',bz=tr?b.close>E[i]:b.close<E[i],sz=tr?b.close<E[i]:b.close>E[i];
    if(bull&&bz){for(let k=i;k>=i-P.rw;k--)if(xUp(k,P.rsiB)){d=1;break}}else if(bear&&sz){for(let k=i;k>=i-P.rw;k--)if(xDn(k,P.rsiS)){d=-1;break}}
    if(d&&P.os){let ok=0;for(let k=i;k>=i-P.osN;k--)if(d>0?R[k]<=P.os:R[k]>=100-P.os){ok=1;break}if(!ok)d=0}
    if(d&&P.dist&&!tr&&!(Math.abs(E[i]-b.close)>=P.dist*A[i]))d=0;
    if(d&&P.vol&&!(V20[i-1]&&(b.volume||0)>P.vol*V20[i-1]))d=0;
    if(!d)continue;if(P.tr==='e200'&&!(d*(b.close-E2[i])>0))continue;
    const bf=P.buf*A[i],sb=(P.slb==null?P.buf:P.slb)*A[i],en=d>0?b.high+bf:b.low-bf,sl=d>0?b.low-sb:b.high+sb,rk=Math.abs(en-sl),toE=d*(E[i]-en);
    const sig={i,t:b.time,d,en,sl,tp1:en+d*rk,emaAt:E[i],rk,st:'wait'};
    if(!tr&&(!(toE>0)||toE<P.minRR*rk)){sig.st='skip';T.push(sig);continue}
    // entry order
    let j=-1,e=en;for(let k=i+1;k<n&&k<=i+P.vb;k++){const q=B[k];if(d>0?q.low<=sl:q.high>=sl){break}if(d>0?q.high>=en:q.low<=en){j=k;e=d>0?Math.max(en,q.open):Math.min(en,q.open);break}}
    if(j<0){sig.st=i+P.vb<n?'cancel':'wait';T.push(sig);if(sig.st==='wait')busy=n;continue}
    sig.j=j;sig.e=e;const r=Math.abs(e-sl),tp1=e+d*r,tpF=P.tp==='r15'?e+d*1.5*r:P.tp==='r2'?e+d*2*r:P.tp==='r1'?e+d*r:null;sig.tp1=tp1;
    let t1=false,s=sl,parts=[],k=j,why='';const fin=(px,w)=>{parts.push(d*(px-e)/e*100);why=w};
    if(d*(B[j].close-sl)<=0){fin(sl,'SL');k=j}else{
      for(k=j+1;k<n;k++){const q=B[k],ek=E[k];
        if(tpF!=null){if(d>0?q.low<=s:q.high>=s){fin(s,'SL');break}if(d>0?q.high>=tpF:q.low<=tpF){fin(tpF,'T'+P.tp.slice(1)+'R');break}}
        else{
          if(!t1){if(d>0?q.low<=s:q.high>=s){fin(s,'SL');if(P.tp==='orig')parts.push(parts[0]);break}
            const hitT=d>0?q.high>=tp1:q.low<=tp1,hitE=d>0?q.high>=ek:q.low<=ek;
            if(hitE&&(!hitT||d*(ek-tp1)<=0)){const px=d>0?Math.max(ek,Math.min(q.open,q.high)):Math.min(ek,Math.max(q.open,q.low));fin(d*(q.open-ek)>0?q.open:ek,'EMA100');if(P.tp==='orig')parts.push(parts[0]);break}
            if(hitT){t1=true;s=e;if(P.tp==='orig'){parts.push(d*(tp1-e)/e*100)}if(hitE){fin(ek,'T1 + EMA100');break}continue}}
          else{if(d>0?q.low<=s:q.high>=s){fin(s,'T1 + cost');break}if(d>0?q.high>=ek:q.low<=ek){fin(d*(q.open-ek)>0?q.open:ek,'T1 + EMA100');break}}}
        if(k-j>=P.mh){fin(q.close,'time');if(P.tp==='orig'&&parts.length<2)parts.push(parts[0]);break}}
      if(k>=n){sig.st='open';sig.t1=t1;sig.sl2=s;T.push(sig);busy=n;continue}}
    sig.k=k;sig.why=why;sig.p=parts.reduce((a,v)=>a+v,0)/parts.length;sig.R=sig.p/(r/e*100);sig.st='done';T.push(sig);busy=k}
  return{T,I:{E,E2,R}}}
/* ENG CORE END */
if(typeof module!=='undefined')module.exports={engRun};
