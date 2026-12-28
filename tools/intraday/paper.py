#!/usr/bin/env python3
"""⚡ Intraday ORB 15 + Gap fill — roz ka 5-min data save (branch 'intra') + paper hisaab (app jaise niyam).
Niyam: Nifty ki disha (Nifty abhi open se upar → sirf BUY, neeche → sirf SELL).
 ORB 15: 9:15–9:30 ka high/low (range 0.2–2.5%), 11:00 tak pehla break; entry break level, SL range ka doosra sira, target 1:3.
 Gap fill: gap 1–5%, pehli 5-min candle gap ke ulte (gap up + laal → SELL), entry 9:20 open, SL pehli candle ka high/low, target 1:3.
 Roz sirf pehle 3 signal. 15:15 par band. Ek candle mein SL aur target dono → SL. Kharcha 0.1% maana.
Usage: python3 paper.py <intra_dir> [period]  (intra_dir = 'intra' branch ka checkout)"""
import json, os, sys, gzip, time, collections, urllib.request
import yfinance as yf
D=sys.argv[1]; PER=sys.argv[2] if len(sys.argv)>2 else '5d'; os.makedirs(os.path.join(D,'5m'),exist_ok=True)
HERE=os.path.dirname(os.path.abspath(__file__))
n50=json.load(open(os.path.join(HERE,'..','nse_symbols.json')))['n50']
nx='ABB ADANIENSOL ADANIGREEN ADANIPOWER AMBUJACEM BAJAJHLDNG BANKBARODA BHEL BOSCHLTD CANBK CHOLAFIN DABUR DLF DMART GAIL GODREJCP HAL HAVELLS HINDZINC ICICIGI ICICIPRULI INDHOTEL IOC IRCTC JINDALSTEL JSWENERGY MOTHERSON NAUKRI PFC PIDILITIND PNB RECLTD SHREECEM SIEMENS TATAPOWER TORNTPHARM TVSMOTOR UNITDSPR VBL VEDL ZYDUSLIFE COLPAL MARICO BERGEPAINT MUTHOOTFIN LUPIN AUROPHARMA'.split()
SY=list(dict.fromkeys(n50+[x for x in nx if x not in n50]))
COST=0.10; RR=3
def days_of(df):
    df=df.dropna(); df=df[df['Close']>0]
    if df.index.tz is None: df.index=df.index.tz_localize('UTC')
    df.index=df.index.tz_convert('Asia/Kolkata'); out=collections.OrderedDict()
    for t,r in df.iterrows():
        m=t.hour*60+t.minute
        if 555<=m<930: out.setdefault(t.strftime('%Y-%m-%d'),[]).append([m,round(float(r['Open']),2),round(float(r['High']),2),round(float(r['Low']),2),round(float(r['Close']),2),int(r['Volume'])])
    return out
# 1) download + save new full days
ist=time.gmtime(time.time()+19800); today=time.strftime('%Y-%m-%d',ist); done_today=ist.tm_hour*60+ist.tm_min>=15*60+35
new={}
nf=yf.download('^NSEI',period=PER,interval='5m',auto_adjust=False,progress=False)
if hasattr(nf.columns,'levels'): nf.columns=nf.columns.get_level_values(0)
for d,v in days_of(nf).items(): new.setdefault(d,{})['^NIFTY']=v
for k in range(0,len(SY),40):
    ch=SY[k:k+40]
    try: df=yf.download([s+'.NS' for s in ch],period=PER,interval='5m',group_by='ticker',auto_adjust=False,threads=True,progress=False)
    except Exception as e: print('dl err',e); continue
    for s in ch:
        try:
            for d,v in days_of(df[s+'.NS']).items(): new.setdefault(d,{})[s]=v
        except Exception: pass
    time.sleep(1)
saved=0
for d,M in new.items():
    if d==today and not done_today: continue
    if len(M)<50 or len(M.get('^NIFTY',[]))<60: continue
    f=os.path.join(D,'5m',d+'.json.gz')
    if os.path.exists(f): continue
    with gzip.open(f,'wt') as g: json.dump(M,g,separators=(',',':'))
    saved+=1
print('naye din save',saved)
# 2) paper hisaab: saare save din
def ndir(N,m):
    k=[b for b in N if b[0]<=m]
    if not k: return 0
    return 1 if k[-1][4]>N[0][1] else -1 if k[-1][4]<N[0][1] else 0
def run(B,i,dr,e,sl):
    R=abs(e-sl); tp=e+dr*RR*R
    for j in range(i,len(B)):
        m,o,h,l,c,v=B[j]
        if m>=915: return ((o-e)*dr)/R,'15:15',o
        hs=(l<=sl) if dr>0 else (h>=sl); ht=(h>=tp) if dr>0 else (l<=tp)
        if hs: return -1.0,'SL',sl
        if ht and (j>i or ((c>=tp) if dr>0 else (c<=tp))): return float(RR),'Target',tp
    return ((B[-1][4]-e)*dr)/R,'close',B[-1][4]
files=sorted(x[:-8] for x in os.listdir(os.path.join(D,'5m')) if x.endswith('.json.gz'))
prev={}; DAYS=[]
for d in files:
    M=json.load(gzip.open(os.path.join(D,'5m',d+'.json.gz'),'rt')); N=M.get('^NIFTY',[])
    sig=[]
    for s,B in M.items():
        if s=='^NIFTY' or len(B)<20: continue
        hi=max(b[2] for b in B[:3]); lo=min(b[3] for b in B[:3]); rng=(hi-lo)/B[0][1]*100
        if 0.2<=rng<=2.5:
            for i in range(3,len(B)):
                m,o,h,l,c,v=B[i]
                if m>660: break
                if h>hi and l<lo: break
                if h>hi or l<lo:
                    dr=1 if h>hi else -1; e=max(hi,o) if dr>0 else min(lo,o); sl=lo if dr>0 else hi
                    if ndir(N,m)==dr: sig.append((m,s,'ORB 15',dr,e,sl,i))
                    break
        pc=prev.get(s)
        if pc and len(B)>1:
            g=(B[0][1]/pc-1)*100; b=B[0]
            if 1<=abs(g)<=5:
                dr=-1 if (g>0 and b[4]<b[1]) else 1 if (g<0 and b[4]>b[1]) else 0
                if dr and ndir(N,B[1][0])==dr: sig.append((B[1][0],s,'Gap fill',dr,B[1][1],b[2] if dr<0 else b[3],1))
    for s,B in M.items(): prev[s]=B[-1][4]
    sig.sort(key=lambda x:(x[0],x[1])); T=[]
    for (m,s,nm,dr,e,sl,i) in sig[:3]:
        R=abs(e-sl)
        if R<=0: continue
        r,why,x=run(M[s],i,dr,e,sl); r-=COST/100*e/R
        T.append({'s':s,'k':nm,'d':dr,'t':f'{m//60:02d}:{m%60:02d}','e':round(e,2),'sl':round(sl,2),'tp':round(e+dr*RR*R,2),'x':round(x,2),'why':why,'r':round(r,2)})
    DAYS.append({'d':d,'n':len(sig),'T':T,'r':round(sum(t['r'] for t in T),2)})
tot=[t['r'] for x in DAYS for t in x['T']]
out={'at':int(time.time()),'rules':'ORB 15 + Gap fill · Nifty ki disha · roz pehle 3 · 1:3 · kharcha 0.1%','days':DAYS,
     'sum':{'days':len(DAYS),'trades':len(tot),'win':round(sum(1 for r in tot if r>0)/len(tot)*100,1) if tot else 0,'avgR':round(sum(tot)/len(tot),3) if tot else 0,'totR':round(sum(tot),1),'plus_days':sum(1 for x in DAYS if x['r']>0)}}
json.dump(out,open(os.path.join(D,'_paper.json'),'w'),separators=(',',':'))
print('paper',json.dumps(out['sum']))
L=DAYS[-1] if DAYS else None
if L: print('LAST',L['d'],L['r'],[(t['s'],t['k'],t['why'],t['r']) for t in L['T']])
# 3) phone push: aaj ka paper nateeja (sirf naya din save hua ho tab)
TOPIC=os.environ.get('NTFY_TOPIC')
if TOPIC and saved and L:
    body='\n'.join(f"{'🟢 BUY' if t['d']>0 else '🔴 SELL'} {t['s']} · {t['k']} {t['t']} · {t['e']} → {t['why']} {t['r']:+.2f}R" for t in L['T']) or 'Aaj koi signal nahi'
    s=out['sum']; body+=f"\nAaj: {L['r']:+.2f}R · Ab tak {s['days']} din: {s['trades']} trade, {s['win']}% jeet, kul {s['totR']:+.1f}R (paper)\n— Ashish Trading Desk"
    req=urllib.request.Request('https://ntfy.sh/',data=json.dumps({'topic':TOPIC,'title':f"⚡ Intraday paper {L['d']}: {L['r']:+.2f}R",'message':body,'priority':3,'tags':['zap'],'click':'https://ashishtradingdesk.github.io/trading-desk/?app=nse'}).encode(),headers={'Content-Type':'application/json'})
    try: print('push',urllib.request.urlopen(req,timeout=15).status)
    except Exception as e: print('push err',e)
