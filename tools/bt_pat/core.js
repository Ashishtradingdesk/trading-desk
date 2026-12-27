/* PAT CORE START — Chart patterns: Head & Shoulders (+ulta), Flag (bull/bear), Cup & Handle. Sirf peeche ka data (lookahead nahi). App + backtest dono yahi code. */
function patAtr(B,n){const o=new Array(B.length).fill(0);let a=0;for(let i=1;i<B.length;i++){const tr=Math.max(B[i].high-B[i].low,Math.abs(B[i].high-B[i-1].close),Math.abs(B[i].low-B[i-1].close));a=i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;o[i]=a}return o}
function patEma(a,n){const k=2/(n+1),o=new Array(a.length);let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[i];o[i]=e}return o}
/* zigzag pivots: L candle dono taraf; confirm = i+L. Lagatar same type ho to extreme rakho. */
function patPivots(B,L){const P=[],n=B.length;for(let i=L;i<n-L;i++){let h=true,l=true;for(let m=1;m<=L;m++){if(!(B[i].high>B[i-m].high&&B[i].high>=B[i+m].high))h=false;if(!(B[i].low<B[i-m].low&&B[i].low<=B[i+m].low))l=false}
    const add=(t,p)=>{const q=P[P.length-1];if(q&&q.t===t){if(t==='H'?p>q.p:p<q.p){q.i=i;q.p=p;q.c=i+L}return}P.push({t,i,p,c:i+L})};
    if(h&&l){/* dono: chhod do */}else if(h)add('H',B[i].high);else if(l)add('L',B[i].low)}return P}
/* P: hs,flag,cup (1/0) · L (pivot size) · tgt ('mm' measured move | 'r2' 2R | 'mmh' aadha measured) · vol (breakout vol > x*avg20, 0=off) · trend (flag/cup: EMA200 disha) · retr (flag max retrace) · hdl (cup handle max gehrai) */
function patScan(B,P){P=Object.assign({hs:1,flag:1,cup:1,L:5,tgt:'mm',vol:0,trend:0,retr:.5,hdl:.5,poleA:4,fmin:3,fmax:20,pmax:15},P||{});const n=B.length,R=[];if(n<60)return R;
  const A=patAtr(B,14),C=B.map(b=>b.close),E=patEma(C,200),V=new Array(n).fill(null);{let s=0;for(let i=0;i<n;i++){s+=B[i].volume||0;if(i>=20)s-=B[i-20].volume||0;V[i]=i>=20?s/20:null}}
  const vok=k=>!P.vol||!V[k-1]||(B[k].volume||0)>P.vol*V[k-1];
  const PV=patPivots(B,P.L),used=new Set();let pc=0;const conf=[];// pivots confirmed by k
  const push=(o)=>{if(used.has(o.key))return;used.add(o.key);R.push(o)};
  for(let k=30;k<n;k++){while(pc<PV.length&&PV[pc].c<=k){conf.push(PV[pc]);pc++}const a=A[k];if(!a)continue;const c=C[k],pcl=C[k-1];
    /* ---------- Head & Shoulders ---------- */
    if(P.hs&&conf.length>=5){for(const dir of [-1,1]){// -1: H&S (SELL) top par; +1: ulta H&S (BUY)
        const top=dir<0?'H':'L';let j=conf.length-1;if(conf[j].t!==top)j--;if(j<4)continue;const s1=conf[j-4],t1=conf[j-3],hd=conf[j-2],t2=conf[j-1],s2=conf[j];if(s1.t!==top||hd.t!==top||s2.t!==top)continue;
        const sg=dir<0?1:-1;// sg*price: upar = bada
        const nk=x=>t1.p+(t2.p-t1.p)*(x-t1.i)/(t2.i-t1.i);const ht=sg*(hd.p-nk(hd.i));if(!(ht>=2*a))continue;
        if(!(sg*(hd.p-s1.p)>=0.3*a&&sg*(hd.p-s2.p)>=0.3*a))continue;
        if(!(sg*(s1.p-nk(s1.i))>=0.35*ht&&sg*(s2.p-nk(s2.i))>=0.35*ht))continue;
        if(Math.abs(s1.p-s2.p)>0.6*ht)continue;const w1=hd.i-s1.i,w2=s2.i-hd.i;if(w1/w2>2.5||w2/w1>2.5)continue;if(Math.abs(t2.p-t1.p)>0.6*ht)continue;
        const W=s2.i-s1.i;if(k-s2.i>W||k<=s2.i)continue;
        // pehle trend: pattern se pehle W candle mein bhav neckline ke us paar tha
        let pre=dir<0?1e18:-1e18;for(let m=Math.max(0,s1.i-W);m<s1.i;m++)pre=dir<0?Math.min(pre,B[m].low):Math.max(pre,B[m].high);if(!(sg*(Math.min(sg*t1.p,sg*t2.p)*sg-pre)>0))continue;
        // right shoulder ke baad shoulder se upar nahi gaya
        let bad=false;for(let m=s2.i+1;m<=k;m++)if(sg*(dir<0?B[m].high:B[m].low)>sg*s2.p){bad=true;break}if(bad)continue;
        const nv=nk(k),nv1=nk(k-1),brk=dir<0?(c<nv&&pcl>=nv1):(c>nv&&pcl<=nv1);if(!brk||!vok(k))continue;
        const sl=s2.p+sg*0.1*a;push({type:dir<0?'hs':'ihs',d:dir,key:'hs|'+hd.i,k,sl,mm:ht,pts:[s1,t1,hd,t2,s2].map(x=>({i:x.i,p:x.p})),nk:[{i:t1.i,p:t1.p},{i:k,p:nv}],W,mh:2*W})}}
    /* ---------- Flag ---------- */
    if(P.flag){for(const dir of [1,-1]){// +1 bull flag (BUY), -1 bear flag (SELL)
        let h=-1,hv=dir>0?-1e18:1e18;for(let m=k-1-P.fmax;m<=k-1;m++){if(m<1)continue;const v=dir>0?B[m].high:B[m].low;if(dir>0?v>hv:v<hv){hv=v;h=m}}if(h<0||k-1-h<P.fmin)continue;
        let s=-1,sv=dir>0?1e18:-1e18;for(let m=Math.max(0,h-P.pmax);m<h;m++){const v=dir>0?B[m].low:B[m].high;if(dir>0?v<sv:v>sv){sv=v;s=m}}if(s<0||h-s<2)continue;
        const pole=dir*(hv-sv);if(!(pole>=P.poleA*A[h]))continue;
        let fl=dir>0?1e18:-1e18;for(let m=h+1;m<k;m++)fl=dir>0?Math.min(fl,B[m].low):Math.max(fl,B[m].high);if(dir*(hv-fl)>P.retr*pole)continue;
        // flag channel: regression (closes) dhalaan trend ke ulta ya flat
        const nf=k-1-h;let sx=0,sy=0,sxx=0,sxy=0;for(let m=h+1;m<k;m++){const x=m-h;sx+=x;sy+=C[m];sxx+=x*x;sxy+=x*C[m]}const cnt=nf,sl_=(cnt*sxy-sx*sy)/Math.max(1e-9,cnt*sxx-sx*sx);if(dir*sl_*nf>0.15*pole)continue;
        // breakout line: flag ke highs (bull) ki regression + max residual
        let hx=0,hy=0,hxx=0,hxy=0;for(let m=h+1;m<k;m++){const x=m-h,v=dir>0?B[m].high:B[m].low;hx+=x;hy+=v;hxx+=x*x;hxy+=x*v}const hs_=(cnt*hxy-hx*hy)/Math.max(1e-9,cnt*hxx-hx*hx),hi_=(hy-hs_*hx)/cnt;let res=0;for(let m=h+1;m<k;m++){const v=dir>0?B[m].high:B[m].low,r=dir*(v-(hi_+hs_*(m-h)));if(r>res)res=r}
        const line=x=>hi_+hs_*(x-h)+dir*res,lk=line(k);if(!(dir*(c-lk)>0&&dir*(pcl-line(k-1))<=0))continue;if(P.trend&&!(dir*(c-E[k])>0))continue;if(!vok(k))continue;
        const sl=fl-dir*0.1*a;push({type:dir>0?'bflag':'sflag',d:dir,key:'fl|'+dir+'|'+h,k,sl,mm:pole,pts:[{i:s,p:sv},{i:h,p:hv}],ch:[{i:h+1,p:line(h+1)},{i:k,p:lk}],flo:fl,W:k-s,mh:3*(k-s)})}}
    /* ---------- Cup & Handle (BUY) ---------- */
    if(P.cup&&conf.length>=3){for(let jc=conf.length-1;jc>=Math.max(0,conf.length-4);jc--){const r2=conf[jc];if(r2.t!=='H'||k-r2.i<2||k-r2.i>40)continue;if(!(c>r2.p&&pcl<=r2.p))continue;
        for(let ja=jc-2;ja>=Math.max(0,jc-12);ja--){const r1=conf[ja];if(r1.t!=='H')continue;const W=r2.i-r1.i;if(W<12||W>220)continue;
          let bi=r1.i,bv=1e18,mx=-1e18;for(let m=r1.i+1;m<r2.i;m++){if(B[m].low<bv){bv=B[m].low;bi=m}if(B[m].high>mx)mx=B[m].high}const rim=Math.max(r1.p,r2.p),dep=Math.min(r1.p,r2.p)-bv;
          if(mx>rim||!(dep>=3*A[r2.i])||dep/rim>0.5)continue;if(r2.p<r1.p-0.15*dep||r2.p>r1.p+0.12*dep)continue;const pos=(bi-r1.i)/W;if(pos<0.25||pos>0.75)continue;
          let low3=0;for(let m=r1.i;m<=r2.i;m++)if(C[m]<bv+0.33*dep)low3++;if(low3<0.18*W)continue;// U shape, V nahi
          let hl=1e18,hh=-1e18;for(let m=r2.i+1;m<k;m++){hl=Math.min(hl,B[m].low);hh=Math.max(hh,B[m].high)}if(k-1-r2.i<2||k-r2.i>Math.max(6,0.5*W))continue;if(hh>r2.p||r2.p-hl>P.hdl*dep||hl<bv+0.5*dep)continue;
          if(!(c>r2.p&&pcl<=r2.p))continue;if(P.trend&&!(c>E[k]))continue;if(!vok(k))continue;
          push({type:'cup',d:1,key:'cup|'+r2.i,k,sl:hl-0.1*a,mm:dep,pts:[{i:r1.i,p:r1.p},{i:bi,p:bv},{i:r2.i,p:r2.p}],hdl:{i:r2.i,lo:hl},W,mh:W});break}}}
  }
  // entry agli candle open par, target, nateeja
  R.forEach(o=>{const e0=o.k+1<n?B[o.k+1].open:null;o.t=B[o.k].time;if(e0==null){o.st='wait';o.e=C[o.k];}else o.e=e0;const r=Math.abs(o.e-o.sl);o.tp=P.tgt==='r2'?o.e+o.d*2*r:P.tgt==='mmh'?o.e+o.d*0.5*o.mm:o.e+o.d*o.mm;
    if(o.st==='wait'||o.d*(o.e-o.sl)<=0){if(!o.st)o.st='bad';return}o.risk=r/o.e*100;
    for(let j=o.k+1;j<n;j++){const q=B[j];if(o.d>0?q.low<=o.sl:q.high>=o.sl){o.ex=o.d>0?Math.min(q.open,o.sl):Math.max(q.open,o.sl);o.why='SL';o.j=j;break}if(o.d>0?q.high>=o.tp:q.low<=o.tp){o.ex=o.d>0?Math.max(q.open,o.tp):Math.min(q.open,o.tp);o.why='Target';o.j=j;break}if(j-o.k>=o.mh){o.ex=q.close;o.why='Time';o.j=j;break}}
    if(o.ex==null){o.st='open';o.pnow=o.d*(C[n-1]-o.e)/o.e*100}else{o.st='done';o.p=o.d*(o.ex-o.e)/o.e*100;o.R=o.p/o.risk}});
  return R}
/* PAT CORE END */
if(typeof module!=='undefined')module.exports={patScan,patPivots};
