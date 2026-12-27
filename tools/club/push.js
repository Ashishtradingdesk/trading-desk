// 🔔 Complete Summary se phone push (ntfy): Flag / Cup & Handle / Head & Shoulders (1H/4H/1D) + FVG 1D — BTC, Gold aur NSE priority list.
// (BB Pullback 4H ka push Swing Alert pehle se bhejta hai.) Pehli baar chalne par sirf yaad rakhta hai, push nahi.
const fs=require('fs');const TOPIC=process.env.NTFY_TOPIC,SF='club_push_state.json',now=Math.floor(Date.now()/1000),TFS={'1H':3600,'4H':14400,'1D':86400};
const WANT=k=>/^📐 (Bull Flag|Bear Flag|Cup & Handle|Head & Shoulders|Ulta H&S) \(/.test(k)||/^🧱 FVG \(1D\)/.test(k);
const pf=v=>(+v).toLocaleString('en-IN',{maximumFractionDigits:Math.abs(v)<10?4:2}),tm=t=>new Date(t*1000).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hour12:false});
const G={idx:'📊 Index',gain:'🚀 Top Gainer',lose:'🔻 Top Loser',n50:'🏦 Nifty 50'};
async function push(title,body,click,pri){if(!TOPIC){console.log('[no topic]',title);return}try{const r=await fetch('https://ntfy.sh/'+TOPIC,{method:'POST',body,headers:{Title:title,Priority:String(pri||4),Tags:'bar_chart',Click:click}});console.log('push',r.status,title)}catch(e){console.log('push err',e.message)}}
(async()=>{let S={sent:{},init:0};try{S=JSON.parse(fs.readFileSync(SF,'utf8'))}catch(e){}const first=!S.init;const L=[];
  try{const J=JSON.parse(fs.readFileSync('club_out/crypto.json','utf8'));J.list.forEach(x=>L.push({...x,app:'cx'}))}catch(e){console.log('crypto file err',e.message)}
  try{const r=await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/contents/yf/_club.json?ref=data`,{headers:{Accept:'application/vnd.github.raw',Authorization:'Bearer '+process.env.GH_TOKEN}});if(r.ok){const J=await r.json();J.list.forEach(x=>L.push({...x,app:'nse'}));console.log('nse',J.list.length)}else console.log('nse fetch',r.status)}catch(e){console.log('nse err',e.message)}
  let n=0;const F=L.filter(x=>WANT(x.k)).sort((a,b)=>a.t-b.t);
  for(const x of F){const id=[x.app,x.k,x.s,x.t,x.d].join('|');if(S.sent[id])continue;S.sent[id]=now;const age=now-(x.t+(TFS[x.tf]||3600));if(first||age>4*3600)continue;if(n>=12)continue;n++;
    const side=x.d>0?'BUY':'SELL',nm=String(x.s).replace(/^[A-Z]+:/,''),st=x.k.replace(/^(📐|🧱) /,'');
    await push(`${side} · ${st} — ${nm}`,`${x.k.slice(0,2)} ${nm} ${side}${x.g?' · '+(G[x.g]||''):''}\nEntry ~${pf(x.e)} · SL ${pf(x.sl)}${x.tp?' · 🎯 '+pf(x.tp):''}\nSignal: ${tm(x.t)} (${x.tf} candle)${x.res&&x.res!=='chalu'?'\nAbhi tak: '+(x.res==='SL'?'❌ SL':x.res==='Time'?'⏱ Time':'✅ '+x.res):''}\n— Ashish Trading Desk`,`https://ashishtradingdesk.github.io/trading-desk/${x.app==='nse'?'?app=nse':''}`,x.tf==='1D'||x.tf==='4H'?5:4)}
  if(n>=12)console.log('limit: 12 push');S.init=1;const ks=Object.keys(S.sent).sort((a,b)=>S.sent[b]-S.sent[a]).slice(0,5000),o={};ks.forEach(k=>o[k]=S.sent[k]);S.sent=o;fs.writeFileSync(SF,JSON.stringify(S));console.log('state',ks.length,'first',first,'pushed',n)})();
