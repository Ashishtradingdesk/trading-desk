#!/usr/bin/env python3
"""🧪 Backtest Scorecard — saari strategy ka chalu (forward) hisaab, roz.
Complete Summary (crypto: branch club/crypto.json, NSE: data/yf/_club.json) ke 45-din ke signal ko yahan HAMESHA ke liye jama karte hain
(branch 'score' / all.json), phir har strategy ka 30 din / 90 din / shuru se hisaab. Intraday paper (branch intra) bhi.
Weekly RSI2 backtest summary (rsi2.json) bhi saath. Sunday ko phone par report.
Usage: python3 score.py <score_dir>"""
import json, os, sys, time, urllib.request, collections
D=sys.argv[1]; REPO=os.environ.get('GITHUB_REPOSITORY','Ashishtradingdesk/trading-desk'); TOK=os.environ.get('GH_TOKEN','')
def gh(path,ref):
    req=urllib.request.Request(f'https://api.github.com/repos/{REPO}/contents/{path}?ref={ref}',headers={'Accept':'application/vnd.github.raw','Authorization':'Bearer '+TOK})
    try: return json.loads(urllib.request.urlopen(req,timeout=30).read().decode())
    except Exception as e: print('fetch err',path,ref,e); return None
now=int(time.time())
ALL=json.load(open(os.path.join(D,'all.json'))) if os.path.exists(os.path.join(D,'all.json')) else {}
src={'cx':gh('crypto.json','club'),'nse':gh('yf/_club.json','data')}
new=upd=0
for app,J in src.items():
    for x in (J or {}).get('list',[]):
        k=x.get('k','')
        if k.startswith('📈 Swing'):k=k+' (4H)' if '(' not in k else k
        id='|'.join(str(v) for v in [app,x.get('k'),x.get('s'),x.get('t'),x.get('d')])
        rec={'app':app,'k':k,'s':x.get('s'),'tf':x.get('tf'),'t':x.get('t'),'d':x.get('d'),'res':x.get('res'),'R':x.get('R'),'pc':x.get('pc'),'q':x.get('q')}
        if id not in ALL: ALL[id]=rec; new+=1
        elif ALL[id].get('res')!=rec['res'] or ALL[id].get('R')!=rec['R']:
            if rec['res']!='chalu' or ALL[id].get('res')=='chalu': ALL[id]=rec; upd+=1
# 🌅 Subah ka Gold Bias + 💪 Gold Taakat (macro branch)
GB=gh('gbias.json','macro')
for h in (GB or {}).get('hist',[]):
    if not h.get('b') or h.get('pc') is None: continue
    id=f"cx|🌅 Subah ka Gold Bias|{h['d']}"
    ALL[id]={'app':'cx','k':'🌅 Subah ka Gold Bias (Dollar divergence, 9→5 IST)','s':'GC=F','tf':'1D','t':int(time.mktime(time.strptime(h['d'],'%Y-%m-%d'))),'d':h['b'],'res':h.get('res'),'R':None,'pc':h['pc'],'q':None}
GT=gh('gtk.json','macro')
for g in (GT or {}).get('sig',[]):
    if g.get('st') not in ('Target','SL','Time') or g.get('r') is None: continue
    id=f"cx|💪 Gold Taakat|{g['tf']}|{g['t']}"
    ALL[id]={'app':'cx','k':f"💪 Gold Taakat BUY ({g['tf']})",'s':'GC=F','tf':g['tf'],'t':g['t'],'d':1,'res':g['st'],'R':g['r'],'pc':None,'q':None}
# intraday paper (har trade)
P=gh('_paper.json','intra')
if P:
    for dd in P.get('days',[]):
        t0=int(time.mktime(time.strptime(dd['d'],'%Y-%m-%d')))
        for i,t in enumerate(dd['T']):
            id=f"nse|⚡ Intraday {t['k']}|{t['s']}|{dd['d']}|{i}"
            ALL[id]={'app':'nse','k':f"⚡ Intraday {t['k']} (5m, pehle 3)",'s':t['s'],'tf':'5m','t':t0,'d':t['d'],'res':'T' if t['r']>0 else 'SL','R':t['r'],'pc':None,'q':None}
json.dump(ALL,open(os.path.join(D,'all.json'),'w'),separators=(',',':'),ensure_ascii=False)
print('jama signal',len(ALL),'naye',new,'badle',upd)
def val(x):  # R mein (jahan R nahi, % ko ~R maan kar alag)
    if x.get('R') is not None: return float(x['R']),'R'
    if x.get('pc') is not None: return float(x['pc']),'%'
    return None,None
def stats(a):
    v=[val(x) for x in a]; v=[q for q in v if q[0] is not None]
    if not v: return None
    u=v[0][1]; r=[q[0] for q in v if q[1]==u]
    return {'n':len(r),'win':round(sum(1 for q in r if q>0)/len(r)*100),'avg':round(sum(r)/len(r),3),'sum':round(sum(r),1),'unit':u}
by=collections.defaultdict(list)
for x in ALL.values():
    if x.get('res') in (None,'chalu'): continue
    by[(x['app'],x['k'])].append(x)
    # ⏰ NSE 1H FVG ka subah wala filter (9:15 + 10:15 IST candle) — app/push mein yahi chalta hai, alag line mein hisaab
    if x['app']=='nse' and x['k']=='🧱 FVG (1H)' and time.strftime('%H:%M',time.gmtime(x['t']+19800)) in ('09:15','10:15'):
        by[('nse','🧱 FVG (1H) ⏰ sirf 9:15+10:15')].append(x)
first=min([x['t'] for x in ALL.values() if x.get('t')] or [now])
OUT=[]
for (app,k),a in sorted(by.items()):
    s_all=stats(a); s30=stats([x for x in a if x['t']>=now-30*86400]); s90=stats([x for x in a if x['t']>=now-90*86400])
    st=s90 or s_all
    if not st: continue
    good=st['avg']>(0.1 if st['unit']=='R' else 0.2); bad=st['avg']<(-0.1 if st['unit']=='R' else -0.2)
    badge='✅' if good and st['n']>=15 else '❌' if bad and st['n']>=15 else '⚠' if st['n']>=15 else '⏳'
    OUT.append({'app':app,'k':k,'all':s_all,'d30':s30,'d90':s90,'badge':badge,'chalu':sum(1 for x in ALL.values() if x['app']==app and x['k']==k and x.get('res')=='chalu')})
# history (har hafte ek snapshot)
H=json.load(open(os.path.join(D,'history.json'))) if os.path.exists(os.path.join(D,'history.json')) else []
wk=time.strftime('%G-W%V',time.gmtime(now+19800))
H=[h for h in H if h['w']!=wk]+[{'w':wk,'at':now,'s':{f"{o['app']}|{o['k']}":(o['d90'] or o['all'])['avg'] for o in OUT}}]
H=H[-104:]; json.dump(H,open(os.path.join(D,'history.json'),'w'),separators=(',',':'),ensure_ascii=False)
R2=json.load(open(os.path.join(D,'rsi2.json'))) if os.path.exists(os.path.join(D,'rsi2.json')) else None
CARD=json.load(open(os.path.join(D,'card.json'))) if os.path.exists(os.path.join(D,'card.json')) else None
SC={'at':now,'since':first,'n_signals':len(ALL),'rules':'✅ avg > +0.1R (90 din, kam se kam 15 trade) · ❌ avg < −0.1R · ⚠ beech mein · ⏳ 15 se kam trade','list':OUT,'rsi2':R2,'card':CARD}
json.dump(SC,open(os.path.join(D,'scorecard.json'),'w'),separators=(',',':'),ensure_ascii=False)
print('strategies',len(OUT),collections.Counter(o['badge'] for o in OUT))
# Sunday phone report (IST Sunday, ek baar)
TOPIC=os.environ.get('NTFY_TOPIC'); ist=time.gmtime(now+19800)
if TOPIC and (ist.tm_wday==6 or os.environ.get('FORCE_PUSH')):
    prev=H[-2]['s'] if len(H)>=2 else {}
    rows=sorted([o for o in OUT if (o['d90'] or o['all'])['n']>=5],key=lambda o:-(o['d90'] or o['all'])['avg'])
    f=lambda o:(o['d90'] or o['all']); line=lambda o:f"{o['badge']} {'₿' if o['app']=='cx' else '🇮🇳'} {o['k']}: {f(o)['n']} trade, {f(o)['win']}% jeet, {f(o)['avg']:+.2f}{f(o)['unit']}"
    ch=[]
    for o in OUT:
        key=f"{o['app']}|{o['k']}"
        if key in prev and prev[key] is not None:
            a,b=prev[key],f(o)['avg']
            if (a>0)!=(b>0) and f(o)['n']>=10: ch.append(f"{'📈' if b>a else '📉'} {o['k']}: {a:+.2f} → {b:+.2f}")
    body='🏆 Sabse achhe (90 din):\n'+'\n'.join(line(o) for o in rows[:5])+'\n\n⚠ Sabse kamzor:\n'+'\n'.join(line(o) for o in rows[-4:][::-1])+(('\n\n🔄 Badlav:\n'+'\n'.join(ch[:6])) if ch else '')
    if CARD and CARD.get('list'):
        cl=[c for c in CARD['list'] if c['sab'] and c['sab']['n']>=20]
        if cl: body+='\n\n🧪 NSE intraday report card ('+str(CARD.get('days5m'))+' din): best '+', '.join(f"{c['k']} {c['sab']['avgR']:+.2f}R" for c in cl[:3])+' · worst '+', '.join(f"{c['k']} {c['sab']['avgR']:+.2f}R" for c in cl[-2:])
    if R2: body+=f"\n\n🎯 RSI2 swing (12 mahine backtest): {R2.get('n')} trade, {R2.get('win')}% jeet, {R2.get('avg'):+.2f}%/trade"
    body+='\n— Ashish Trading Desk (Backtest Scorecard)'
    req=urllib.request.Request('https://ntfy.sh/',data=json.dumps({'topic':TOPIC,'title':'🧪 Hafte ka Backtest Scorecard','message':body,'priority':3,'tags':['test_tube'],'click':'https://ashishtradingdesk.github.io/trading-desk/'}).encode(),headers={'Content-Type':'application/json'})
    try: print('push',urllib.request.urlopen(req,timeout=15).status)
    except Exception as e: print('push err',e)
