// 📚 Complete Club Summary — server par saare signal (app band ho tab bhi). App (index.html) ka hi strategy code use hota hai.
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','..','index.html'),'utf8');
const sl=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<0)throw new Error('code nahi mila: '+a);return html.slice(i,j)};
const {patScan}=new Function(sl('/* PAT CORE START','/* PAT CORE END */')+';return{patScan}')();
const {imbZones,imbDelta}=new Function(sl('/* IMB CORE START','/* IMB CORE END */')+';return{imbZones,imbDelta}')();
const {engRun}=new Function(sl('/* ENG CORE START','/* ENG CORE END */')+';return{engRun}')();
const {llbSigs}=new Function(sl('/* OI CORE START','/* OI CORE END */')+';return{llbSigs}')();
const {swSim,swInd}=new Function(sl('function swInd(B){','async function swScan(){')+';return{swSim,swInd}')();
const PN={hs:'Head & Shoulders',ihs:'Ulta H&S',bflag:'Bull Flag',sflag:'Bear Flag',cup:'Cup & Handle'},IN={fvg:'FVG',vi:'Vol Imbalance',delta:'Delta Divergence'},SWN={st:'Supertrend Trend',bb:'BB Pullback',ema:'EMA Trend'};
const r2=v=>v==null?null:+(+v).toFixed(2),px=v=>+(+v).toPrecision(7);
/* B: candles (time = UTC unix sec), tf: '1H'|'4H'|'1D', cost %, cut: is time se naye signal. what: {pat,imb:[kinds],delta,eng,swing,vol} */
function clubSignals(B,tf,sym,cost,cut,what){const out=[],n=B.length;if(n<80)return out;const add=o=>{if(o.t>=cut)out.push(o)};
  if(what.pat){try{patScan(B,{trend:1,vol:what.vol?1.5:0}).forEach(o=>{if(!(o.st==='done'||o.st==='open'))return;const res=o.st==='open'?'chalu':o.why==='Target'?'T':o.why==='SL'?'SL':'Time';
    add({k:`📐 ${PN[o.type]} (${tf})`,tf,s:sym,t:B[o.k].time,d:o.d,e:px(o.e),sl:px(o.sl),tp:px(o.tp),res,R:o.st==='done'?r2((o.p-cost)/o.risk):null})})}catch(e){console.log('pat err',sym,tf,e.message)}}
  for(const kind of (what.imb||[])){try{imbZones(B,{kind,entry:'mid',trend:1,min:.3,wait:60}).forEach(z=>{if(!(z.st==='done'||z.st==='open')||z.j==null)return;const res=z.st==='open'?'chalu':z.why==='Target'?'T':z.why==='SL'?'SL':'Time';
    add({k:`🧱 ${IN[kind]} (${tf})`,tf,s:sym,t:B[Math.min(z.j,n-1)].time,d:z.d,e:px(z.e),sl:px(z.sl),tp:px(z.tp),res,R:z.st==='done'?r2((z.p-cost)/z.risk):null})})}catch(e){console.log('imb err',sym,tf,e.message)}}
  if(what.delta){try{imbDelta(B,{m:'div',trend:1}).forEach(z=>{if(!(z.st==='done'||z.st==='open'))return;const res=z.st==='open'?'chalu':z.why==='Target'?'T':z.why==='SL'?'SL':'Time';
    add({k:`🧱 Delta Divergence (${tf})`,tf,s:sym,t:B[z.i].time,d:z.d,e:px(z.e),sl:px(z.sl),tp:px(z.tp),res,R:z.st==='done'?r2((z.p-cost)/z.risk):null})})}catch(e){console.log('delta err',e.message)}}
  if(what.eng){try{engRun(B,{os:30}).T.forEach(g=>{if(!(g.st==='done'||g.st==='open'))return;const rk=Math.abs(g.e-g.sl)/g.e*100,res=g.st==='open'?'chalu':g.why==='SL'?'SL':g.why==='T1 + cost'?'T1':/EMA|T\d/.test(g.why||'')?'T2':'Time';
    add({k:`🕯 Engulf (${tf})`,tf,s:sym,t:B[g.i].time,d:g.d,e:px(g.e),sl:px(g.sl),tp:px(g.tp1),res,R:g.st==='done'?r2((g.p-cost)/rk):null})})}catch(e){console.log('eng err',e.message)}}
  if(what.swing){try{const X=swInd(B);for(const kind of ['st','bb','ema'])swSim(B,kind,X,{sts:0}).forEach(g=>{const res=g.st==='chalu'?'chalu':g.st==='SL'?'SL':g.pct>0?'T':'Time';
    add({k:`📈 Swing ${SWN[kind]}`,tf,s:sym,t:g.et||g.t,d:g.d,e:px(g.e),sl:px(g.sl),tp:null,res,R:res==='chalu'||!g.risk?null:r2(g.pct/g.risk)})})}catch(e){console.log('swing err',e.message)}}
  return out}
function llbRecords(B,OI,sym,cut){return llbSigs(B,OI,0.1).filter(g=>g.t+3600>=cut).map(g=>({k:'📊 Crypto: Long Liquidation Bounce',tf:'1H',s:sym,t:g.t+3600,d:1,e:px(g.e),sl:null,tp:null,res:g.st==='open'?'chalu':g.p>0?'T':'SL',R:null,pc:r2(g.p)}))}
module.exports={clubSignals,llbRecords};
