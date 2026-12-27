// 📐 NSE pattern scan (1H / 4H / 1D) — app ka hi pattern code (index.html PAT CORE). Output: out/yf/_pat.json
const fs=require('fs'),path=require('path');const OUT=path.join(process.argv[2]||'out','yf');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),a=html.indexOf('/* PAT CORE START'),b=html.indexOf('/* PAT CORE END */');if(a<0||b<0)throw new Error('pattern code nahi mila');
const {patScan}=new Function(html.slice(a,b)+';return{patScan}')();
const I=JSON.parse(fs.readFileSync('/tmp/pat_in.json','utf8')),now=Date.now()/1000,res=[];
const cv=r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4],volume:r[5]||0});
const istMin=t=>{const d=new Date((t+19800)*1000);return d.getUTCHours()*60+d.getUTCMinutes()};
function agg4(H){const o=[];for(const b of H){const m=istMin(b.time),day=Math.floor((b.time+19800)/86400),half=m<13*60+15?0:1,key=day*2+half,l=o[o.length-1];if(l&&l.key===key){l.high=Math.max(l.high,b.high);l.low=Math.min(l.low,b.low);l.close=b.close;l.volume+=b.volume;l.n++}else o.push({...b,key,n:1,end:day*86400-19800+(half?15*3600+30*60:13*3600+15*60)})}return o}
for(const [sym,y,g] of I.list){const H=(I.h1[y]||[]).map(cv),D=(I.d1[y]||[]).map(cv);
  const sets=[];if(H.length){let h=H.filter(b=>b.time+3600<=now||istMin(b.time)>=15*60+15&&b.time+900<=now);sets.push(['1H',h]);let f=agg4(H).filter(b=>b.end<=now);sets.push(['4H',f])}
  if(D.length){const d=D.filter(b=>{const day=Math.floor((b.time+19800)/86400),close=day*86400-19800+15*3600+30*60;return close<=now});sets.push(['1D',d])}
  for(const [tf,B] of sets){if(B.length<80)continue;const L=patScan(B,{trend:1,vol:1.5});const n=B.length;
    const MX={'1H':6,'4H':10,'1D':18}[tf],best={};for(const o of L){if(!(o.st==='open'||o.st==='wait'||o.k>=n-2))continue;if(n-1-o.k>20)continue;if(!(o.risk>0&&o.risk<=MX)&&o.st!=='wait')continue;if(o.st==='wait'&&Math.abs(o.e-o.sl)/o.e*100>MX)continue;best[o.type]=o}for(const o of Object.values(best)){res.push({s:sym,g,tf,type:o.type,d:o.d,st:o.st,e:+o.e.toPrecision(7),sl:+o.sl.toPrecision(7),tp:+o.tp.toPrecision(7),bt:B[o.k].time,fresh:o.k>=n-1?1:0,p:B[n-1].close,why:o.why||null,pc:o.st==='done'?+(o.p.toFixed(2)):o.pnow!=null?+o.pnow.toFixed(2):null})}}}
fs.writeFileSync(path.join(OUT,'_pat.json'),JSON.stringify({at:Math.floor(now),n:I.list.length,list:res}));console.log('patterns',res.length,'fresh',res.filter(x=>x.fresh).length);
