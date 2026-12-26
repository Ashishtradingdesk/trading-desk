// 📈 Swing Trade alert (app band ho tab bhi): har 15 min GitHub Action chalta hai, BTC + Gold 4H par app ka hi swing code chalata hai,
// naya BUY/SELL ya trade band hone par ntfy.sh se phone par push bhejta hai. Topic = repo secret NTFY_TOPIC (public repo mein nahi likha).
const fs=require('fs');const html=fs.readFileSync(__dirname+'/../../index.html','utf8');
const a=html.indexOf('function swInd(B){'),b=html.indexOf('async function swScan(){');if(a<0||b<0)throw new Error('swing code nahi mila');
const {swSim,swInd}=new Function(html.slice(a,b)+';return{swSim,swInd}')();
const TOPIC=process.env.NTFY_TOPIC,SF=process.env.STATE||'swing_state.json',SYMS=[['BTCUSD','BTC'],['XAUTUSD','GOLD']],N={bb:'BB Pullback',ema:'EMA Trend'};
const pf=v=>(+v).toLocaleString('en-IN',{maximumFractionDigits:Math.abs(v)<10?4:2});
async function hist(sym){const sec=14400,end=Math.floor(Date.now()/1000),st=end-sec*700;for(let t=0;t<3;t++){try{const r=await fetch(`https://api.india.delta.exchange/v2/history/candles?resolution=4h&symbol=${sym}&start=${st}&end=${end}`);if(r.ok){const j=await r.json();return(j.result||[]).map(c=>({time:+c.time,open:+c.open,high:+c.high,low:+c.low,close:+c.close,volume:+c.volume||0})).sort((x,y)=>x.time-y.time)}}catch(e){}await new Promise(z=>setTimeout(z,1500))}return[]}
async function push(title,body,pri){if(!TOPIC){console.log('NTFY_TOPIC nahi hai — push skip:',title,body);return}try{const r=await fetch('https://ntfy.sh/'+TOPIC,{method:'POST',body,headers:{Title:title,Priority:String(pri||5),Tags:'chart_with_upwards_trend',Click:'https://ashishtradingdesk.github.io/trading-desk/'}});console.log('push',r.status,title)}catch(e){console.log('push err',e.message)}}
(async()=>{if(process.env.TEST==='1')await push('ATD test alert','✅ Swing alert chalu hai! BTC + Gold 4H swing trade bante hi yahan turant notification aayegi.\n— Ashish Trading Desk',4);
 let S={sent:{},init:0};try{S=JSON.parse(fs.readFileSync(SF,'utf8'))}catch(e){}const first=!S.init,now=Date.now()/1000;
 for(const [sym,nm] of SYMS){const B=await hist(sym);console.log(sym,B.length,'bars');if(B.length<260)continue;const X=swInd(B);
  for(const kind of ['bb','ema']){for(const g of swSim(B,kind,X).slice(-6)){const ide=`${sym}|${kind}|${g.t}|E`,idx=`${sym}|${kind}|${g.t}|X`,side=g.d>0?'BUY':'SELL';
    if(!S.sent[ide]){S.sent[ide]=now;if(!first||now-g.et<3600)if(now-g.et<12*3600)await push(`SWING ${side} ${nm} (${N[kind]})`,`📈 ${nm} ${side} @ ${pf(g.e)}\nSL ${pf(g.sl)} (${g.risk.toFixed(1)}%)\nNikalna: ${kind==='bb'?'4H close BB ke beech (20 SMA) ke paar':'EMA20/50 ulta cross'}\nStrategy: ${N[kind]} 4H`,5)}
    if(g.st!=='chalu'&&!S.sent[idx]){S.sent[idx]=now;if(!first&&g.xt&&now-g.xt<12*3600)await push(`SWING BAND ${nm}: ${g.st==='SL'?'SL hit':'Exit'} ${g.pct>0?'+':''}${g.pct.toFixed(2)}%`,`📈 ${nm} ${side} ${pf(g.e)} → ${pf(g.ex)} (${g.st==='SL'?'❌ SL':'✅ Exit'}) ${g.pct>0?'+':''}${g.pct.toFixed(2)}%\nStrategy: ${N[kind]} 4H`,4)}}}}
 S.init=1;const ks=Object.keys(S.sent).sort((x,y)=>S.sent[y]-S.sent[x]).slice(0,400),n={};ks.forEach(k=>n[k]=S.sent[k]);S.sent=n;fs.writeFileSync(SF,JSON.stringify(S));console.log('state',ks.length)})();
