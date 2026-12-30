// 🔔 Phone push (ntfy) — server par, app khula ho ya band, 24x7.
// Har 15 min: Complete Summary (crypto.json + NSE _club.json) mein jo bhi NAYA trade bana, uska push.
// Saari strategy: Chart Patterns, Imbalance (FVG / VI / Delta), Engulf, 🧩 Leg In-UOC-Leg Out, 💧 Liquidity Sweep, OI / PCR, Liquidation Bounce.
// (📈 Swing / BB Pullback / Supertrend 4H ka push "Swing Alert" workflow pehle se bhejta hai, isliye yahan dobara nahi.)
// Sirf CHALU trade ka push (jo pehle hi Target/SL par khatam ho gaye, unka nahi). NSE 15m/1H/2H/4H ka push sirf market time (09:15–15:30) mein.
// 1-4 naye signal → har ek ka alag push. Zyada → ek hi push mein list (kuch chhootta nahi).
// Roz subah ~9 baje "✅ system chalu hai" wala push — ye na aaye to samjho kuch gadbad hai.
const fs=require('fs');const TOPIC=process.env.NTFY_TOPIC,SF='club_push_state.json',now=Math.floor(Date.now()/1000),TFS={'15m':900,'1H':3600,'2H':7200,'4H':14400,'1D':86400,'1W':604800};
const SKIP=k=>/^📈 Swing/.test(k);   // swing-alert.yml bhejta hai
const pf=v=>(+v).toLocaleString('en-IN',{maximumFractionDigits:Math.abs(v)<10?4:2}),tm=t=>new Date(t*1000).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hour12:false});
const G={idx:'📊 Index',gain:'🚀 Top Gainer',lose:'🔻 Top Loser',n50:'🏦 Nifty 50'};
const APPURL=a=>`https://ashishtradingdesk.github.io/trading-desk/${a==='nse'?'?app=nse':''}`;
// ntfy JSON publish (emoji / Hindi title bhi theek jata hai)
async function push(title,body,click,pri,tags){if(!TOPIC){console.log('[no topic]',title);return true}
  for(let a=0;a<3;a++){try{const r=await fetch('https://ntfy.sh/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic:TOPIC,title,message:body,priority:pri||4,tags:[tags||'bar_chart'],click})});console.log('push',r.status,title);if(r.ok)return true}catch(e){console.log('push err',e.message)}await new Promise(r=>setTimeout(r,2000))}return false}
const note0=x=>/^📊/.test(x.k)?'\n💬 '+(/Liquidation/.test(x.k)?'Crypto mein 1–3 din tak bounce back accha milta hai':/PCR/.test(x.k)?'PCR bahut upar → BankNifty mein agle 3 din tezi ka mauka':'Short covering → Nifty mein agle 3 din tezi aage chalti hai'):/^🧩/.test(x.k)?'\n💬 '+(x.d>0?'Demand':'Supply')+' zone ka retest'+(x.q?' · ⭐ backtest mein achha (is market/TF par)':' · ⚠ is market/TF par backtest kamzor'):'';
const note=x=>/^💧/.test(x.k)?`\n💬 ${x.why?x.why+' sweep (wick neeche, close wapas upar)':'Liquidity sweep'} · target 1:3, ${x.tf==='1W'?'max 8 hafte':'max 10 din'}`:note0(x);
const line=x=>{const side=x.d>0?'BUY':'SELL',nm=String(x.s).replace(/^[A-Z]+:/,'');return`${x.d>0?'🟢':'🔴'} ${side} ${nm} · ${x.k.replace(/^\S+ /,'')} · ${pf(x.e)}${x.sl!=null?' SL '+pf(x.sl):''}${x.tp?' 🎯 '+pf(x.tp):''} · ${tm(x.t)}`};
(async()=>{let S={sent:{},init:0,hb:'',log:[]};try{S={...S,...JSON.parse(fs.readFileSync(SF,'utf8'))}}catch(e){}const first=!S.init;const L=[];let okC=0,okN=0;
  try{const J=JSON.parse(fs.readFileSync('club_out/crypto.json','utf8'));J.list.forEach(x=>L.push({...x,app:'cx'}));okC=J.list.length}catch(e){console.log('crypto file err',e.message)}
  try{const r=await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/contents/yf/_club.json?ref=data`,{headers:{Accept:'application/vnd.github.raw',Authorization:'Bearer '+process.env.GH_TOKEN}});if(r.ok){const J=await r.json();J.list.forEach(x=>L.push({...x,app:'nse'}));okN=J.list.length;S.nseAt=J.at;console.log('nse',J.list.length)}else console.log('nse fetch',r.status)}catch(e){console.log('nse err',e.message)}
  let MAC=null;try{const r=await fetch('https://raw.githubusercontent.com/'+(process.env.GITHUB_REPOSITORY||'Ashishtradingdesk/trading-desk')+'/macro/macro.json?t='+now);if(r.ok)MAC=await r.json()}catch(e){}
  const macLine=x=>{if(!MAC||!/XAU|PAXG|GOLD|XAG|SILVER/i.test(String(x.s)))return'';const d=MAC.a.dxy,b=MAC.gold_bias;return`\n💵 Dollar aaj ${d.chg>=0?'+':''}${d.chg}% — ${!b?'seedha':b===x.d?'is trade ke saath ✅':'is trade ke ulta ⚠'}`};
  const NEW={cx:[],nse:[]};
  // NSE market khula hai? (Mon–Fri 09:15–15:30 IST)
  const istD=new Date((now+19800)*1000),istM=istD.getUTCHours()*60+istD.getUTCMinutes(),nseOpen=istD.getUTCDay()>=1&&istD.getUTCDay()<=5&&istM>=9*60+15&&istM<15*60+30;let skipped=0;
  for(const x of L.filter(x=>!SKIP(x.k)).sort((a,b)=>a.t-b.t)){const id=[x.app,x.k,x.s,x.t,x.d].join('|');if(S.sent[id])continue;S.sent[id]=now;const age=now-(x.t+(TFS[x.tf]||3600));if(first||age>8*3600)continue;
    // jo trade pehle hi Target / SL / Time par khatam ho chuka — uska push bekaar (purani khabar)
    if(x.res&&x.res!=='chalu'){skipped++;continue}
    // ⏰ NSE 1H FVG: sirf 9:15 + 10:15 IST candle (forward: subah +0.44R/+0.31R, 12:15 ke baad −0.08R/−0.41R) — baaki ka push nahi
    if(x.app==='nse'&&x.tf==='1H'&&/FVG/.test(x.k)){const hm=new Date((x.t+19800)*1000).toISOString().slice(11,16);if(hm!=='09:15'&&hm!=='10:15'){skipped++;continue}}
    // NSE intraday TF (15m/1H/2H/4H): sirf market khula ho tab, aur signal 2 ghante se purana na ho. 1D/1W (agle din ke liye) shaam ko bhi aa sakta hai.
    if(x.app==='nse'&&!['1D','1W'].includes(x.tf)&&(!nseOpen||age>2*3600)){skipped++;continue}
    x._late=age>30*60?Math.round(age/60):0;NEW[x.app].push(x)}
  console.log('skip (purana / market band / khatam)',skipped);
  let n=0;
  for(const app of ['cx','nse']){const A=NEW[app];if(!A.length)continue;const AP=app==='nse'?'🇮🇳 NSE':'₿ Crypto/Gold';
    if(A.length<=4){for(const x of A){const side=x.d>0?'BUY':'SELL',nm=String(x.s).replace(/^[A-Z]+:/,''),st=x.k.replace(/^\S+ /,'');
        const ok=await push(`${side} · ${st} — ${nm}`,`${x.k.split(' ')[0]} ${nm} ${side}${x.g?' · '+(G[x.g]||''):''}\nEntry ~${pf(x.e)}${x.sl!=null?' · SL '+pf(x.sl):''}${x.tp?' · 🎯 '+pf(x.tp):''}${note(x)}${macLine(x)}\nSignal: ${tm(x.t)} (${x.tf} candle)${x._late?' · ⚠ '+x._late+' min pehle bana':''}${x.app==='nse'&&['1D','1W'].includes(x.tf)?' · agle trading din ke liye':''}${x.res&&x.res!=='chalu'?'\nAbhi tak: '+(x.res==='SL'?'❌ SL':x.res==='Time'?'⏱ Time':'✅ '+x.res):''}\n— Ashish Trading Desk`,APPURL(app),x.tf==='1D'||x.tf==='4H'||x.q?5:4,x.d>0?'green_circle':'red_circle');if(ok)n++}}
    else{const top=A.slice().sort((a,b)=>(b.q||0)-(a.q||0)||({'1W':5,'1W':5,'1D':4,'4H':3,'2H':2,'1H':1}[b.tf]||0)-({'1W':5,'1W':5,'1D':4,'4H':3,'2H':2,'1H':1}[a.tf]||0)||b.t-a.t);
      const body=top.slice(0,18).map(line).join('\n')+(A.length>18?`\n…aur ${A.length-18} signal — app ke 📚 Complete Summary mein`:'')+'\n— Ashish Trading Desk';
      const ok=await push(`${AP}: ${A.length} naye trade signal`,body,APPURL(app),5,'bell');if(ok)n+=A.length}}
  // roz subah ~9 baje IST: system chalu hai
  const ist=new Date((now+19800)*1000),day=ist.toISOString().slice(0,10),h=ist.getUTCHours();
  S.log=(S.log||[]).filter(t=>t>now-86400);for(let i=0;i<n;i++)S.log.push(now);
  if(!first&&h>=9&&S.hb!==day){const nseAge=S.nseAt?Math.round((now-S.nseAt)/3600):null;
    const ok=await push('✅ Signal system chalu hai',`Pichhle 24 ghante: ${S.log.length} signal push hue.\nCrypto data: ${okC?'✅':'❌'} · NSE data: ${okN?'✅':'❌'}${nseAge!=null?' ('+nseAge+' ghante purana)':''}\nApp band ho tab bhi har 15 min check hota hai.\nAgar ye roz subah wala message na aaye → system mein dikkat, Claude ko batao.`,APPURL('cx'),2,'white_check_mark');if(ok)S.hb=day}
  S.init=1;const ks=Object.keys(S.sent).sort((a,b)=>S.sent[b]-S.sent[a]).slice(0,8000),o={};ks.forEach(k=>o[k]=S.sent[k]);S.sent=o;fs.writeFileSync(SF,JSON.stringify(S));console.log('state',ks.length,'first',first,'new',NEW.cx.length,NEW.nse.length,'pushed',n);
  if(!okC&&!okN)process.exitCode=1})();
