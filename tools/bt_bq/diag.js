// Diagnostic: kisi coin par BB Squeeze signal kyun aaya / nahi aaya (app ka hi code). SYM env (Binance), default DIAUSDT
const fs=require('fs');const html=fs.readFileSync('index.html','utf8');const i0=html.indexOf('const BQMIX='),i1=html.indexOf('/* ---- chart par ---- */',i0);
const S={bq:{htf:'1h',ltf:'5m',len:20,mult:2,lb:100,pct:20,minB:6,grace:2,sl:'mid',rr:1,vol:0,fp:'ABC'}};eval(html.slice(i0,i1)+';globalThis.BQFP=BQFP;globalThis.bqInd=bqInd;');
const SYM=process.env.SYM||'DIAUSDT';
async function kl(iv,lim){const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${SYM}&interval=${iv}&limit=${lim}`);const j=await r.json();if(!Array.isArray(j))throw new Error(JSON.stringify(j));return j.map(k=>({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]}))}
const ist=t=>new Date((t+19800)*1000).toISOString().slice(5,16).replace('T',' ');
(async()=>{const H=await kl('1h',500),L0=await kl('5m',1000),H4=await kl('4h',300);const L=L0.filter(b=>b.time+300<=Date.now()/1000);console.log(SYM,'1h',H.length,'5m',L.length,'from',ist(L[0].time));
 const P=S.bq,Bd=bqBands(H,P),I=bqInd(H,H4);
 console.log('\n--- 1H candles (IST) : close | BB width% | squeeze? | run | upper | lower | EMA200 | MACD>sig | TTM ---');
 const Bt=bqBands(H,{...P,sqm:'ttm'});for(let k=H.length-30;k<H.length;k++){const ttm=Bd.up[k]<I.e20[k]+1.5*I.At[k]&&Bd.lo[k]>I.e20[k]-1.5*I.At[k];console.log(ist(H[k].time),H[k].close,(Bd.bw[k]*100).toFixed(2)+'%',Bd.sq[k]?'SQ':'--',Bd.run[k],Bd.up[k]&&Bd.up[k].toPrecision(5),Bd.lo[k]&&Bd.lo[k].toPrecision(5),I.e200[k].toPrecision(5),I.mac[k]>I.sg[k]?'up':'dn',ttm?'TTM✓':'TTM✗','appTTM',Bt.sq[k],Bt.run[k],'At',I.At[k]&&I.At[k].toPrecision(3))}
 for(const sqm of ['pct','ttm'])for(const [nm,opt,fp] of [['APP (ABC)',{},'ABC'],['A',{f:BQFP.A},'A'],['B',{f:BQFP.B},'B'],['C',{f:BQFP.C},'C'],['BINA FILTER',{noF:1},'A'],['BINA SQUEEZE (sirf band tootna)',{noSq:1,noF:1},'A']]){
  const Q=bqSigs(H,L,{...P,fp,sqm},{...opt,H4});console.log(`\n=== [squeeze=${sqm}] ${nm}: ${Q.sigs.length} signal (pichhle ~3 din) ===`);Q.sigs.slice(-8).forEach(g=>{const hk=g.hc;console.log(ist(L[g.j].time),g.dir>0?'BUY':'SELL','@',g.e,'| squeeze run',g.sqN,'| tag',g.tag||'-','| EMA200',g.dir*(H[hk].close-I.e200[hk])>0?'✓':'✗','MACD',g.dir*(I.mac[hk]-I.sg[hk])>0?'✓':'✗','ST',I.st[hk]===g.dir?'✓':'✗')})}
})();
