#!/usr/bin/env python3
"""NSE intraday setups (Nifty 100, 5m, ~59 din yfinance): ORB 15/30, Gap fill, Gap & Go, VWAP pullback. Long + Short, 1:2 / 1:3.
Ek bar mein SL aur Target dono → SL. 15:15 par band. Kharcha 0.05% aur 0.10% (brokerage+STT+slippage). Pehle 60% din train, baaki test."""
import json, os, time, numpy as np, yfinance as yf, collections
HERE=os.path.dirname(os.path.abspath(__file__))
n50=json.load(open(os.path.join(HERE,'..','nse_symbols.json')))['n50']
nx='ABB ADANIENSOL ADANIGREEN ADANIPOWER AMBUJACEM BAJAJHLDNG BANKBARODA BHEL BOSCHLTD CANBK CHOLAFIN DABUR DLF DMART GAIL GODREJCP HAL HAVELLS HINDZINC ICICIGI ICICIPRULI INDHOTEL IOC IRCTC JINDALSTEL JSWENERGY MOTHERSON NAUKRI PFC PIDILITIND PNB RECLTD SHREECEM SIEMENS TATAPOWER TORNTPHARM TVSMOTOR UNITDSPR VBL VEDL ZYDUSLIFE COLPAL MARICO BERGEPAINT MUTHOOTFIN LUPIN AUROPHARMA'.split()
SY=list(dict.fromkeys(n50+[x for x in nx if x not in n50]))
def days_of(df):
    df=df.dropna(); df=df[df['Close']>0]
    if df.index.tz is None: df.index=df.index.tz_localize('UTC')
    df.index=df.index.tz_convert('Asia/Kolkata')
    D=collections.OrderedDict()
    for t,r in df.iterrows():
        m=t.hour*60+t.minute
        if m<555 or m>=930: continue
        D.setdefault(t.strftime('%Y-%m-%d'),[]).append((m,float(r['Open']),float(r['High']),float(r['Low']),float(r['Close']),float(r['Volume'])))
    return {d:v for d,v in D.items() if len(v)>=60}
def dl(tks):
    return yf.download(tks,period='59d',interval='5m',group_by='ticker',auto_adjust=False,threads=True,progress=False)
nf=yf.download('^NSEI',period='59d',interval='5m',auto_adjust=False,progress=False)
if hasattr(nf.columns,'levels'): nf.columns=nf.columns.get_level_values(0)
NF=days_of(nf)
DATA={}
for k in range(0,len(SY),40):
    ch=SY[k:k+40]; df=dl([s+'.NS' for s in ch])
    for s in ch:
        try: DATA[s]=days_of(df[s+'.NS'])
        except Exception as e: pass
    time.sleep(1)
print('stocks',len(DATA),'nifty days',len(NF))
ALLD=sorted(set(d for v in DATA.values() for d in v)); cutD=ALLD[int(len(ALLD)*0.6)]
print('days',len(ALLD),ALLD[0],ALLD[-1],'test from',cutD)
def vwap(B):
    pv=vv=0;o=[]
    for b in B:
        tp=(b[2]+b[3]+b[4])/3; pv+=tp*b[5]; vv+=b[5]; o.append(pv/vv if vv else tp)
    return o
def nifty_dir(d,m):
    """Nifty us samay apne VWAP ke upar (+1) / neeche (-1)"""
    B=NF.get(d)
    if not B: return 0
    V=vwap(B) if sum(b[5] for b in B)>0 else None
    k=max(i for i,b in enumerate(B) if b[0]<=m) if any(b[0]<=m for b in B) else 0
    if V is None or sum(b[5] for b in B[:k+1])==0:
        return 1 if B[k][4]>B[0][1] else -1   # index volume nahi: open se upar/neeche
    return 1 if B[k][4]>V[k] else -1
def run_trade(B,i,dr,e,sl,rr):
    """entry bar i (stop/limit fill e); returns R"""
    R=abs(e-sl); tp=e+dr*rr*R
    for j in range(i,len(B)):
        m,o,h,l,c,v=B[j]
        if m>=915:  # 15:15 band
            return ((o-e)*dr)/R
        hs=(l<=sl) if dr>0 else (h>=sl); ht=(h>=tp) if dr>0 else (l<=tp)
        if hs: return -1.0
        if ht and j>i: return float(rr)
        if ht and j==i and ((c>=tp) if dr>0 else (c<=tp)): return float(rr)
    return ((B[-1][4]-e)*dr)/R
SIG=[]  # each: day, s, setup, dir, m(entry minute), e, sl, extra quality
for s,D in DATA.items():
    days=list(D)
    for di,d in enumerate(days):
        B=D[d]; pc=D[days[di-1]][-1][4] if di>0 else None
        V=vwap(B) if sum(b[5] for b in B)>0 else None
        # ORB
        for nm,nb in [('ORB15',3),('ORB30',6)]:
            hi=max(b[2] for b in B[:nb]); lo=min(b[3] for b in B[:nb]); rng=(hi-lo)/B[0][1]*100
            if not(0.2<=rng<=2.5): continue
            for i in range(nb,len(B)):
                m,o,h,l,c,v=B[i]
                if m>660: break
                if h>hi and l<lo: break
                if h>hi:
                    e=max(hi,o); SIG.append((d,s,nm,1,m,e,lo,rng,(hi+lo)/2,i)); break
                if l<lo:
                    e=min(lo,o); SIG.append((d,s,nm,-1,m,e,hi,rng,(hi+lo)/2,i)); break
        if pc:
            g=(B[0][1]/pc-1)*100
            # Gap fill (fade): gap >=1%, pehli 5m candle ulti (gap up + laal) → fade, SL din ka high
            if abs(g)>=1 and abs(g)<=5:
                b=B[0]
                if g>0 and b[4]<b[1] and len(B)>1: SIG.append((d,s,'GAPFILL',-1,B[1][0],B[1][1],b[2],abs(g),pc,1))
                if g<0 and b[4]>b[1] and len(B)>1: SIG.append((d,s,'GAPFILL',1,B[1][0],B[1][1],b[3],abs(g),pc,1))
            # Gap & Go: gap >=1%, pehle 15 min gap ki disha mein, phir 15m high/low ka break
            if abs(g)>=1 and abs(g)<=5:
                hi=max(b[2] for b in B[:3]); lo=min(b[3] for b in B[:3]); dr=1 if g>0 else -1
                if (B[2][4]-B[0][1])*dr>0:
                    for i in range(3,len(B)):
                        m,o,h,l,c,v=B[i]
                        if m>660: break
                        if dr>0 and h>hi: SIG.append((d,s,'GAPGO',1,m,max(hi,o),lo,abs(g),0,i)); break
                        if dr<0 and l<lo: SIG.append((d,s,'GAPGO',-1,m,min(lo,o),hi,abs(g),0,i)); break
        # VWAP pullback: 10:00 ke baad, pichhle 6 candle VWAP ke ek taraf, VWAP choo kar wapas close → entry agli candle open, SL candle low/high
        if V:
            for i in range(9,len(B)-1):
                m,o,h,l,c,v=B[i]
                if m<600 or m>840: continue
                up=all(B[k][4]>V[k] for k in range(i-6,i)); dn=all(B[k][4]<V[k] for k in range(i-6,i))
                if up and l<=V[i] and c>V[i] and V[i]>V[i-6]:
                    SIG.append((d,s,'VWAPPB',1,B[i+1][0],B[i+1][1],l,0,0,i+1)); break
                if dn and h>=V[i] and c<V[i] and V[i]<V[i-6]:
                    SIG.append((d,s,'VWAPPB',-1,B[i+1][0],B[i+1][1],h,0,0,i+1)); break
print('signals',len(SIG),collections.Counter(x[2] for x in SIG))
def evalset(rows,rr,cost,slmode='full'):
    out=[]
    for (d,s,nm,dr,m,e,sl,q,mid,i) in rows:
        B=DATA[s][d]
        slv=mid if (slmode=='mid' and nm.startswith('ORB')) else sl
        R=abs(e-slv)
        if R<=0 or R/e*100<0.1: continue
        r=run_trade(B,i,dr,e,slv,rr)-cost/100*e/R
        out.append((d,s,nm,dr,m,r,R/e*100,q))
    return out
def st(a):
    if not a: return '0'
    r=[x[5] for x in a]; return f"{len(r)} tr / {sum(1 for q in r if q>0)/len(r)*100:.0f}% jeet / avg {np.mean(r):+.3f}R / kul {sum(r):+.1f}R / avg SL {np.mean([x[6] for x in a]):.2f}%"
def rep(nm,a):
    tr=[x for x in a if x[0]<cutD]; te=[x for x in a if x[0]>=cutD]
    print(f"RES | {nm:58} | ALL {st(a):60} | TRAIN {st(tr):52} | TEST {st(te)}")
for cost in [0.05,0.10]:
    print(f'===== kharcha {cost}%')
    for setup in ['ORB15','ORB30','GAPFILL','GAPGO','VWAPPB']:
        rows=[x for x in SIG if x[2]==setup]
        for rr in [2,3]:
            a=evalset(rows,rr,cost); rep(f'{setup} 1:{rr}',a)
            if setup.startswith('ORB'): rep(f'{setup} 1:{rr} SL=range ka beech',evalset(rows,rr,cost,'mid'))
            nfa=[x for x in a if nifty_dir(x[0],x[4])==x[3]]; rep(f'{setup} 1:{rr} + Nifty ki disha mein',nfa)
            rep(f'{setup} 1:{rr} sirf LONG',[x for x in a if x[3]>0]); rep(f'{setup} 1:{rr} sirf SHORT',[x for x in a if x[3]<0])
# roz ke best 3/5: sab setup, Nifty ki disha mein, pehle aane wale (time) ya chhote SL wale
for cost in [0.05,0.10]:
    for rr in [2,3]:
        A=[x for x in evalset(SIG,rr,cost) if nifty_dir(x[0],x[4])==x[3]]
        byd=collections.defaultdict(list)
        for x in A: byd[x[0]].append(x)
        for N in [3,5]:
            for key,nm in [(lambda x:x[4],'sabse pehle aaye'),(lambda x:x[6],'sabse chhota SL'),(lambda x:-x[6],'sabse bada SL')]:
                P=[y for v in byd.values() for y in sorted(v,key=key)[:N]]
                days=collections.defaultdict(float)
                for y in P: days[y[0]]+=y[5]
                dv=list(days.values())
                print(f"DAILY | kharcha {cost}% 1:{rr} roz {N} trade ({nm}) | {st(P)} | din plus {sum(1 for q in dv if q>0)}/{len(dv)} | TEST {st([y for y in P if y[0]>=cutD])}")
