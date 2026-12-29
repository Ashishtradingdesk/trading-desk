// 🚄 Vande Bharat — entry / SL par BUFFER ka backtest (app ka vbCalc niyam: inside candle, volume < pichhli, rang ulta; cancel agar entry se pehle SL wali taraf toote)
// Usage: node buffer.js <intra_5m_dir>
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const dir=process.argv[2],files=fs.readdirSync(dir).filter(f=>f.endsWith('.json.gz')).sort(),ST={};
for(const f of files){const d=f.slice(0,10),d0=Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))/1000;const M=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,f))).toString());
  for(const s in M){if(s==='^NIFTY')continue;(ST[s]=ST[s]||[]).push(...M[s].map(r=>({time:d0+r[0]*60,open:r[1],high:r[2],low:r[3],close:r[4],volume:r[5]||0})))}}
const DAYS=[...new Set(files.map(f=>f.slice(0,10)))].sort(),CUT=Math.floor(Date.UTC(+DAYS[Math.floor(DAYS.length*0.6)].slice(0,4),+DAYS[Math.floor(DAYS.length*0.6)].slice(5,7)-1,+DAYS[Math.floor(DAYS.length*0.6)].slice(8,10))/86400000);
const COST=+(process.env.COST||0.1),MINRP=+(process.env.MINRP||0.05); // % round trip, kam se kam risk %
// buf: {pct} ya {rng} (setup candle range ka %)
function vb(B,bf){const out=[];let d0=-1,sig=null;const n=B.length;
  const close=(i,why,ex)=>{sig.ex=ex;sig.why=why;sig.xi=i;out.push(sig);sig=null};
  for(let i=1;i<n;i++){const b=B[i],day=Math.floor(b.time/86400),tod=b.time%86400;
    if(day!==d0){if(sig&&sig.st===2)close(i-1,'EOD',B[i-1].close);sig=null;d0=day}
    if(sig){const up=sig.dir>0,bu=sig.buf;
      if(sig.st===1){if(up?b.low<sig.l-bu:b.high>sig.h+bu){sig=null;continue}if(up?b.high>sig.h+bu:b.low<sig.l-bu){sig.st=2;sig.ent=i;sig.e=up?sig.h+bu:sig.l-bu;sig.sl=up?sig.l-bu:sig.h+bu;sig.hit=0;sig.tmax=0}continue}
      if(sig.st===2){if(tod>=15*3600+15*60){close(i,'EOD',b.open);continue}if(i>sig.ent){if(up?b.low<sig.sl:b.high>sig.sl){close(i,'SL',sig.sl);continue}
        for(let k=sig.hit;k<3;k++){if(up?b.high>=sig.T[k]:b.low<=sig.T[k])sig.hit=k+1;else break}sig.hits=sig.hits||[];if(sig.hit>=3){close(i,'T3',sig.T[2]);continue}}continue}}
    if(i>=n-1||tod<9*3600+15*60||tod>=15*3600)continue;const p=B[i-1];if(Math.floor(p.time/86400)!==day)continue;
    if(!(b.volume>0&&b.volume<p.volume))continue;if(!(b.high<=p.high&&b.low>=p.low))continue;
    let dir=0;if(p.close>p.open&&b.close<b.open)dir=1;else if(p.close<p.open&&b.close>b.open)dir=-1;if(!dir)continue;
    const h=b.high,l=b.low,r=Math.max(h-l,1e-9),buf=bf.pct!=null?b.close*bf.pct/100:r*bf.rng/100;
    sig={i,dir,h,l,r,buf,st:1,T:dir>0?[h+r,h+2*r,h+3*r]:[l-r,l-2*r,l-3*r],day}}
  if(sig&&sig.st===2)close(n-1,'END',B[n-1].close);return out}
// har trade ke liye alag exit niyam se R
function R(t,mode){const up=t.dir>0,rk=Math.abs(t.e-t.sl),rp=rk/t.e*100;if(!(rp>=MINRP))return null;let ex;
  if(mode==='T3')ex=t.why==='T3'?t.T[2]:t.ex;
  else if(mode==='T1'||mode==='T2'){const k=mode==='T1'?1:2;ex=t.hit>=k?t.T[k-1]:t.ex}
  else if(mode==='1/3 har target'){const a=t.hit>=1?t.T[0]:t.ex,b=t.hit>=2?t.T[1]:t.ex,c=t.hit>=3?t.T[2]:t.ex;ex=(a+b+c)/3}
  return((up?ex-t.e:t.e-ex)/t.e*100-COST)/rp}
const VAR=[['0 (abhi)',{pct:0}],['0.01%',{pct:0.01}],['0.02%',{pct:0.02}],['0.03%',{pct:0.03}],['0.05%',{pct:0.05}],['0.1%',{pct:0.1}],['range ka 10%',{rng:10}],['range ka 20%',{rng:20}],['range ka 30%',{rng:30}]];
const agg=a=>{const v=a.filter(x=>x[1]!=null);if(!v.length)return null;const tr=v.filter(x=>x[0]<CUT),te=v.filter(x=>x[0]>=CUT),m=z=>z.length?+(z.reduce((p,q)=>p+q[1],0)/z.length).toFixed(3):null;return{n:v.length,win:Math.round(v.filter(x=>x[1]>0).length/v.length*100),avgR:m(v),tr:m(tr),te:m(te),sumR:+v.reduce((p,q)=>p+q[1],0).toFixed(1)}};
console.log('din',DAYS.length,DAYS[0],'→',DAYS[DAYS.length-1],'stocks',Object.keys(ST).length,'test se',new Date(CUT*86400000).toISOString().slice(0,10));
for(const [nm,bf] of VAR){const T=[];let setups=0;for(const s in ST){const L=vb(ST[s],bf);T.push(...L)}
  const line=['T1','T2','T3','1/3 har target'].map(m=>{const a=agg(T.map(t=>[t.day,R(t,m)]));return m+' '+JSON.stringify(a)}).join(' | ');
  const sl=T.filter(t=>t.why==='SL').length;console.log('B',nm.padEnd(14),'entry',T.length,'SL',sl,'|',line)}
