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
    return yf.download(tk,period='3y',interval='1d',group_by='ticker',auto_adjust=True,threads=True,progress=False)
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
nx=yf.download('^NSEI',period='3y',interval='1d',auto_adjust=True,progress=False)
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
PICK=['Aaj 3%+ gira (tez girawat)', 'Nifty bhi oversold (RSI2<30)', '200DMA se 10%+ upar (mazboot stock)', 'Bullish FVG zone par (3 din)', '3 mahine mein Nifty se mazboot', 'Stock 50DMA ke upar', 'Lower Bollinger ke neeche']
T=[];OPEN=[]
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
            if x is None:
                OPEN.append({'t':int(d[i].astype('datetime64[s]').astype(int)),'s':s,'e':round(float(e),2),'now':round(float(c[-1]),2),'p':round((c[-1]/e-1)*100-0.25,3),'rsi':round(float(R[i]),2),'days':int(len(c)-1-i)}); break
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
            nv=sum(1 for k in ['NEW Market: Nifty aaj hara','NEW Sector: sector aaj hara','NEW VWAP: close din ke VWAP (H+L+C)/3 ke upar'] if not F[k])+(1 if F['NEW Volume: aaj volume 20-din avg se zyada'] else 0)
            core=sum(1 for k in PICK if F[k])
            T.append({'t':int(d[i].astype('datetime64[s]').astype(int)),'x':int(d[j].astype('datetime64[s]').astype(int)),'s':s,'e':round(float(e),2),'xp':round(float(x),2),'p':round(float(p),3),'rsi':round(float(R[i]),2),'why':why,'core':core,'s11':core+nv,'days':int(j-i)})
            i=j+1
        # open (abhi chalu) candidates: aakhri din signal (exit abhi nahi)

import collections
now=time.time()
json.dump({'T':T,'OPEN':OPEN,'last':max(x['t'] for x in T)},open('rsi2_report.json','w'))
def pick(byd,mode):
    out=[]
    for t in sorted(byd):
        v=byd[t]
        if mode=='old': out.append(min(v,key=lambda x:x['rsi']))
        else: out.append(sorted(v,key=lambda x:(-x['core'],-x['s11'],x['rsi']))[0])
    return out
byd=collections.defaultdict(list)
for x in T: byd[x['t']].append(x)
for x in OPEN: byd[x['t']].append({**x,'open':1,'core':None})
print('trades',len(T),'open',len(OPEN),'last signal',time.strftime('%Y-%m-%d',time.gmtime(max(byd))))
