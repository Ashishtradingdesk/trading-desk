#!/usr/bin/env python3
"""RSI2 Swing (NSE) ka 'favour score' — kaun si cheezein trade ko behtar banati hain? Nifty 500, 10 saal daily.
Niyam (app jaisa): Nifty > 200DMA, stock > 200DMA, RSI2 < 5 → close par BUY; SL 3xATR; EXIT close > 5DMA ya 10 din. Kharcha 0.25%.
Har candidate trade par ~15 factor check, train (pehla 60%) / test (baaki) mein alag."""
import json, sys, time, urllib.request, numpy as np, yfinance as yf
REPO='Ashishtradingdesk/trading-desk'
L=json.loads(urllib.request.urlopen(f'https://raw.githubusercontent.com/{REPO}/data/yf/_n500.json',timeout=20).read().decode()).get('l',[])
syms=[x['s'] for x in L]; sec={x['s']:x.get('i') or x.get('sec') or '' for x in L}
print('stocks',len(syms))
def dl(tk):
    return yf.download(tk,period='10y',interval='1d',group_by='ticker',auto_adjust=True,threads=True,progress=False)
def arr(df):
    df=df.dropna(); df=df[df['Close']>0]
    return df.index.values, df['Open'].values.astype(float), df['High'].values.astype(float), df['Low'].values.astype(float), df['Close'].values.astype(float), df['Volume'].values.astype(float)
def rsi(c,n=2):
    o=np.full(len(c),50.0); au=ad=None
    for i in range(1,len(c)):
        d=c[i]-c[i-1]; up,dn=max(d,0),max(-d,0)
        if i<n: continue
        if au is None:
            ds=np.diff(c[:n+1]); au=np.clip(ds,0,None).mean(); ad=np.clip(-ds,0,None).mean()
        else: au=(au*(n-1)+up)/n; ad=(ad*(n-1)+dn)/n
        o[i]=100 if ad<=0 else 100-100/(1+au/ad)
    return o
def sma(x,n):
    o=np.full(len(x),np.nan); cs=np.cumsum(np.insert(x,0,0)); o[n-1:]=(cs[n:]-cs[:-n])/n; return o
def atr(h,l,c,n=14):
    tr=np.maximum(h-l,np.maximum(abs(h-np.roll(c,1)),abs(l-np.roll(c,1)))); tr[0]=h[0]-l[0]
    o=np.zeros(len(c)); a=0
    for i in range(1,len(c)): a=(a*(i-1)+tr[i])/i if i<=n else (a*(n-1)+tr[i])/n; o[i]=a
    return o
def demand_retest(o,h,l,c,A):
    """Leg In-UOC-Leg Out (strict) demand zone: retest wala din index set (app jaise niyam)"""
    n=len(c); hits=set()
    for i in range(20,n):
        a=A[i-1]
        if not a: continue
        bd=c[i]-o[i]; r=h[i]-l[i]
        if not(bd>0 and r>0 and bd>=1.5*a and bd>=0.5*r): continue
        nb=0
        while nb<3 and i-1-nb>0:
            k=i-1-nb; rr=h[k]-l[k]
            if rr>0 and abs(c[k]-o[k])<=0.5*rr and rr<=1.2*a: nb+=1
            else: break
        if nb<1: continue
        li=i-nb-1; b1=abs(c[li]-o[li]); r1=h[li]-l[li]
        if not(r1>0 and b1>=1.0*a and b1>=0.5*r1): continue
        if c[i]<=max(h[i-nb:i]): continue
        prox=max(max(o[k],c[k]) for k in range(i-nb,i)); dist=min(l[li:i+1]); zh=prox-dist
        if zh<=0: continue
        away=False
        for j in range(i+1,min(n,i+300)):
            if h[j]>=prox+2*zh: away=True
            if c[j]<dist: break
            if l[j]<=prox and away: hits.add(j); break
    return hits
def fvg_bull_touch(h,l,c):
    """bullish FVG (candle i-2 high < candle i low) ka zone, baad mein price wapas zone mein aaye (pehli baar) → wo din"""
    n=len(c); hits=set()
    for i in range(2,n):
        if l[i]>h[i-2]:
            top,bot=l[i],h[i-2]
            for j in range(i+1,min(n,i+120)):
                if c[j]<bot: break
                if l[j]<=top: hits.add(j); break
    return hits
# Nifty
nx=yf.download('^NSEI',period='10y',interval='1d',auto_adjust=True,progress=False)
if hasattr(nx.columns,'levels'): nx.columns=nx.columns.get_level_values(0)
nt,no,nh,nl,nc,nv=arr(nx); nR=rsi(nc); n200=sma(nc,200); n50=sma(nc,50); nmap={t:i for i,t in enumerate(nt)}
DATA={}
for k in range(0,len(syms),80):
    ch=syms[k:k+80]; tk=[s+'.NS' for s in ch]
    try: df=dl(tk)
    except Exception as e: print('err',e); continue
    for s_,t in zip(ch,tk):
        try:
            d,o,h,l,c,v=arr(df[t])
            if len(c)>=300: DATA[s_]=(d,o,h,l,c,v)
        except Exception: pass
    print('dl',k+len(ch),len(DATA)); time.sleep(1)
# sector ka roz ka average % (Nifty 500 ke peers se) — app ka "Sector" jaisa
from collections import defaultdict
SR=defaultdict(lambda: defaultdict(list))
for s_,(d,o,h,l,c,v) in DATA.items():
    g=sec.get(s_) or ''
    for i in range(1,len(c)): SR[g][d[i]].append(c[i]/c[i-1]-1)
SAVG={g:{t:sum(a)/len(a) for t,a in m.items() if len(a)>=3} for g,m in SR.items()}
T=[]
for s,(d,o,h,l,c,v) in DATA.items():
    if True:
        if len(c)<300: continue
        R=rsi(c); m200=sma(c,200); m50=sma(c,50); m5=sma(c,5); m20=sma(c,20); sd20=np.array([np.std(c[max(0,i-19):i+1]) for i in range(len(c))]); A=atr(h,l,c); v20=sma(v,20)
        DZ=demand_retest(o,h,l,c,A); FV=fvg_bull_touch(h,l,c); hi252=np.array([c[max(0,i-251):i+1].max() for i in range(len(c))])
        i=210
        while i<len(c)-1:
            ni=nmap.get(d[i])
            if ni is None or not(nc[ni]>n200[ni]) or not(c[i]>m200[i] and R[i]<5): i+=1; continue
            e=c[i]; sl=e-3*A[i]; x=None; j=i+1; why=''
            while j<len(c):
                if l[j]<=sl: x=sl if o[j]>sl else o[j]; why='SL'; break
                if c[j]>m5[j]: x=c[j]; why='5DMA'; break
                if j-i>=10: x=c[j]; why='10d'; break
                j+=1
            if x is None: break
            p=(x/e-1)*100-0.25
            dn=0
            while dn<10 and c[i-dn]<c[i-dn-1]: dn+=1
            F={
             'Nifty 50DMA ke upar': nc[ni]>n50[ni],
             'Nifty bhi oversold (RSI2<30)': nR[ni]<30,
             'Stock 50DMA ke upar': c[i]>m50[i],
             '50DMA > 200DMA (lamba trend)': m50[i]>m200[i],
             'RSI2 < 2 (bahut gehra)': R[i]<2,
             'Volume 1.5x se zyada (bechne wale thake)': v20[i-1]>0 and v[i]>=1.5*v20[i-1],
             'Volume avg se kam (halki bikwali)': v20[i-1]>0 and v[i]<v20[i-1],
             'Chhota SL (ATR% < 2.5)': A[i]/c[i]*100<2.5,
             '3+ din lagatar girawat': dn>=3,
             'Lower Bollinger ke neeche': c[i]<m20[i]-2*sd20[i],
             'Close din ke upar aadhe mein (hammer jaisa)': (h[i]-l[i])>0 and (c[i]-l[i])/(h[i]-l[i])>=0.5,
             '3 mahine mein Nifty se mazboot': i>=63 and ni>=63 and c[i]/c[i-63]>nc[ni]/nc[ni-63],
             '52-week high se 15% ke andar': c[i]>=0.85*hi252[i],
             'Demand zone (Leg In-UOC) par (3 din)': any(q in DZ for q in range(i-2,i+1)),
             'Bullish FVG zone par (3 din)': any(q in FV for q in range(i-2,i+1)),
             'Aaj 3%+ gira (tez girawat)': c[i]/c[i-1]-1<=-0.03,
             '200DMA se 10%+ upar (mazboot stock)': c[i]>=1.10*m200[i],
             'NEW Market: Nifty aaj hara': nc[ni]>nc[ni-1],
             'NEW Sector: sector aaj hara': SAVG.get(sec.get(s) or '',{}).get(d[i],0)>0,
             'NEW VWAP: close din ke VWAP (H+L+C)/3 ke upar': c[i]>=(h[i]+l[i]+c[i])/3,
             'NEW Volume: aaj volume 20-din avg se zyada': v20[i-1]>0 and v[i]>=v20[i-1],
            }
            T.append({'t':int(d[i].astype('datetime64[s]').astype(int)),'s':s,'p':p,'rsi':R[i],'why':why,'F':{k:bool(v) for k,v in F.items()}})
            i=j+1
json.dump(T,open('rsi2_trades.json','w'))
T.sort(key=lambda x:x['t']); cut=T[int(len(T)*0.6)]['t']
def st(a):
    if not a: return '0'
    p=[x['p'] for x in a]; return f"{len(a)} tr / {round(sum(1 for q in p if q>0)/len(a)*100)}% jeet / {np.mean(p):+.2f}%"
print('\nSAARE candidate:',st(T),'| train',st([x for x in T if x['t']<cut]),'| test',st([x for x in T if x['t']>=cut]),'| test from',time.strftime('%Y-%m-%d',time.gmtime(cut)))
keys=list(T[0]['F'].keys()); res=[]
for k in keys:
    Y=[x for x in T if x['F'][k]]; N=[x for x in T if not x['F'][k]]
    ytr=[x['p'] for x in Y if x['t']<cut]; yte=[x['p'] for x in Y if x['t']>=cut]; ntr=[x['p'] for x in N if x['t']<cut]; nte=[x['p'] for x in N if x['t']>=cut]
    d1=(np.mean(ytr) if ytr else 0)-(np.mean(ntr) if ntr else 0); d2=(np.mean(yte) if yte else 0)-(np.mean(nte) if nte else 0)
    res.append((k,d1,d2,st(Y),st(N)))
    print(f"FACTOR | {k:42} | HAAN {st(Y):32} | NAHI {st(N):32} | fark train {d1:+.2f}% test {d2:+.2f}%")
good=[r for r in res if r[1]>0.05 and r[2]>0.05]; good.sort(key=lambda r:-(r[1]+r[2]))
pick=['Aaj 3%+ gira (tez girawat)', 'Nifty bhi oversold (RSI2<30)', '200DMA se 10%+ upar (mazboot stock)', 'Bullish FVG zone par (3 din)', '3 mahine mein Nifty se mazboot', 'Stock 50DMA ke upar', 'Lower Bollinger ke neeche']
NEW=[k for k in keys if k.startswith('NEW ')]
print('\nCHUNE GAYE 7:',pick)
for x in T: x['sc']=sum(1 for k in pick if x['F'][k])
for sc in range(len(pick),-1,-1):
    a=[x for x in T if x['sc']==sc]; print(f"SCORE {sc}/{len(pick)} | saare {st(a):32} | train {st([x for x in a if x['t']<cut]):30} | test {st([x for x in a if x['t']>=cut])}")
for th in range(1,len(pick)+1):
    a=[x for x in T if x['sc']>=th]; print(f"SCORE >= {th} | {st(a):32} | train {st([x for x in a if x['t']<cut]):30} | test {st([x for x in a if x['t']>=cut])}")
# roz 1 trade: top pick by (score desc, rsi asc) vs (rsi asc) — app jaisa
from collections import defaultdict
byd=defaultdict(list)
for x in T: byd[x['t']].append(x)
A1=[min(v,key=lambda x:x['rsi']) for v in byd.values()]; A2=[sorted(v,key=lambda x:(-x['sc'],x['rsi']))[0] for v in byd.values()]
print('\nROZ 1 TRADE (purana: sabse kam RSI2):',st(A1),'| test',st([x for x in A1 if x['t']>=cut]))
print('ROZ 1 TRADE (naya: sabse zyada score, phir kam RSI2):',st(A2),'| test',st([x for x in A2 if x['t']>=cut]))
INV={'NEW Market: Nifty aaj hara','NEW Sector: sector aaj hara','NEW VWAP: close din ke VWAP (H+L+C)/3 ke upar'}  # RSI2 (girawat mein kharido) ke liye ulta: laal din / VWAP ke neeche achha
for x in T: x['s11']=x['sc']+sum(1 for k in NEW if (not x['F'][k] if k in INV else x['F'][k]))
print()
for th in range(4,12):
    a=[x for x in T if x['s11']>=th]; print(f"SCORE11 >= {th} | {st(a):32} | train {st([x for x in a if x['t']<cut]):30} | test {st([x for x in a if x['t']>=cut])}")
for sc in range(11,-1,-1):
    a=[x for x in T if x['s11']==sc]
    if a: print(f"SCORE11 {sc}/11 | saare {st(a):32} | train {st([x for x in a if x['t']<cut]):30} | test {st([x for x in a if x['t']>=cut])}")
# naye 4 kis tarah asar karte hain jab purana score same ho
for k in NEW:
    for lo,hi in [(0,2),(3,4),(5,7)]:
        a=[x for x in T if lo<=x['sc']<=hi]; Y=[x for x in a if x['F'][k]]; N=[x for x in a if not x['F'][k]]
        print(f"WITHIN old {lo}-{hi} | {k:48} | HAAN {st(Y):30} | NAHI {st(N)}")
json.dump({'pick':pick},open('rsi2_pick.json','w'),ensure_ascii=False)

A3=[sorted(v,key=lambda x:(-x['s11'],x['rsi']))[0] for v in byd.values()]
print('ROZ1 s7 :',st(A2),'| test',st([x for x in A2 if x['t']>=cut]))
print('ROZ1 s11:',st(A3),'| test',st([x for x in A3 if x['t']>=cut]))
