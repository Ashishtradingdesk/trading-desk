// Alt coins Top Gainer/Loser: kis IST ghante par trade karna behtar? Binance 1h, ~40 coin, 1 saal. 24h change se rank, agle 1h/4h ka nateeja.
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const COST=0.1,DAYS=365;
const C=['ETH','SOL','XRP','BNB','DOGE','ADA','AVAX','LINK','DOT','TRX','LTC','BCH','NEAR','APT','ARB','OP','SUI','INJ','TIA','SEI','FIL','ATOM','UNI','AAVE','ETC','ICP','HBAR','RENDER','FET','WIF','PEPE','BONK','SHIB','ENA','JUP','TON','ORDI','STX','IMX','LDO'].map(x=>x+'USDT');
async function kl(sym){const end=Date.now();let t=end-(DAYS+2)*86400e3,all=[];while(t<end){let j=null;for(let a=0;a<4;a++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=1h&startTime=${t}&limit=1000`);j=await r.json();if(Array.isArray(j))break}catch(e){}await sleep(800)}if(!Array.isArray(j)||!j.length)break;for(const k of j)all.push([k[0]/1000,+k[1],+k[2],+k[3],+k[4],+k[7]]);t=j[j.length-1][0]+3600e3;await sleep(20)}return all}
(async()=>{const D={};for(const s of C){const a=await kl(s);if(a.length>2000){D[s]=new Map(a.map(r=>[r[0],r]))}}const syms=Object.keys(D);console.log('coins',syms.length);
  const times=[...D[syms[0]].keys()].sort((a,b)=>a-b);const H={};for(let h=0;h<24;h++)H[h]={g1:[],g4:[],l1:[],l4:[],rg:[],n:0};
  for(const t of times){const rows=[];for(const s of syms){const m=D[s],c=m.get(t),p=m.get(t-86400),f1=m.get(t+3600),f4=m.get(t+4*3600);if(!c||!p||!f1||!f4)continue;// t = candle open; is ghante ke close par faisla, agli candle open par entry
      const ch=(c[4]/p[4]-1)*100,e=f1[1],x1=f1[4],x4=f4[4];let hi=-1e9,lo=1e9;for(let k=1;k<=4;k++){const q=m.get(t+k*3600);if(q){hi=Math.max(hi,q[2]);lo=Math.min(lo,q[3])}}rows.push({s,ch,r1:(x1/e-1)*100,r4:(x4/e-1)*100,rg:(hi-lo)/e*100})}
    if(rows.length<20)continue;rows.sort((a,b)=>b.ch-a.ch);const h=Math.floor(((t+3600+19800)%86400)/3600);// entry ka IST ghanta
    const G=rows.slice(0,5),L=rows.slice(-5),av=a=>a.reduce((x,y)=>x+y,0)/a.length;H[h].g1.push(av(G.map(x=>x.r1)));H[h].g4.push(av(G.map(x=>x.r4)));H[h].l1.push(av(L.map(x=>x.r1)));H[h].l4.push(av(L.map(x=>x.r4)));H[h].rg.push(av([...G,...L].map(x=>x.rg)));H[h].n++}
  const av=a=>a.reduce((x,y)=>x+y,0)/(a.length||1),wr=a=>a.filter(v=>v>0).length/(a.length||1)*100;
  console.log('\n=== IST ghanta (entry) | Top5 GAINER kharido: 1h / 4h avg% (jeet%) | Top5 LOSER kharido: 1h / 4h avg% (jeet%) | 4h range% (mauka) — kharcha 0.1% jod kar ===');
  for(let h=0;h<24;h++){const x=H[h],f=a=>(av(a)-COST).toFixed(2).padStart(6)+'% ('+wr(a.map(v=>v-COST)).toFixed(0)+'%)';console.log('HR',String(h).padStart(2,'0')+':00',x.n,'| G',f(x.g1),f(x.g4),'| L',f(x.l1),f(x.l4),'| range',av(x.rg).toFixed(2)+'%')}
  // ulta (short) bhi: gainer bechna = -g
  console.log('\n=== Gainer SHORT karna (palatne par daav), 4h: ===');for(let h=0;h<24;h++){const a=H[h].g4.map(v=>-v-COST);console.log('SH',String(h).padStart(2,'0')+':00',av(a).toFixed(2)+'%','jeet',wr(a).toFixed(0)+'%')}
})();
