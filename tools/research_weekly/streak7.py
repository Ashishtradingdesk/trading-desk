#!/usr/bin/env python3
"""Lagataar N candle (hari/laal) ke baad PULLBACK aata hai? — Nifty, BankNifty, Sensex, BTC, Gold · 5m/15m/1H/4H/1D
Pullback = agli 10 candle mein streak ki chaal ka ≥38.2% wapas. Fade trade: 7vi candle close par ulta entry, SL = streak ka high/low, target = 38.2% wapas, max 10 candle."""
import yfinance as yf, pandas as pd, numpy as np, json, urllib.request, time
def yfd(t,iv,per):
    h=yf.Ticker(t).history(period=per,interval=iv,auto_adjust=False)
    return h[['Open','High','Low','Close']].dropna() if len(h) else None
def bn(sym,iv,days):
    end=int(time.time()*1000);t=end-days*86400000;rows=[]
    while t<end:
        try:j=json.loads(urllib.request.urlopen(f'https://data-api.binance.vision/api/v3/klines?symbol={sym}&interval={iv}&startTime={t}&limit=1000',timeout=30).read())
        except Exception as e:print('bn err',e);break
        if not j:break
        rows+=[[k[0],float(k[1]),float(k[2]),float(k[3]),float(k[4])] for k in j];t=j[-1][0]+1
        if len(j)<1000:break
    d=pd.DataFrame(rows,columns=['t','Open','High','Low','Close']);d.index=pd.to_datetime(d.t,unit='ms');return d.drop(columns='t').iloc[:-1]
def agg4h(d):return d.resample('4h',origin='start_day').agg({'Open':'first','High':'max','Low':'min','Close':'last'}).dropna()
DS=[]
for nm,t,cost in [('Nifty','^NSEI',0.03),('BankNifty','^NSEBANK',0.03),('Sensex','^BSESN',0.03)]:
    for iv,per in [('5m','60d'),('15m','60d'),('1h','730d'),('1d','max')]:
        d=yfd(t,iv,per)
        if d is not None and len(d)>300:DS.append((nm,iv,d,cost))
for nm,sym,cost in [('BTC','BTCUSDT',0.1),('Gold','PAXGUSDT',0.1)]:
    for iv,days in [('15m',365),('1h',1100),('4h',1800),('1d',2600)]:
        d=bn(sym,iv,days)
        if len(d)>300:DS.append((nm,iv,d,cost))
g=yfd('GC=F','1d','max')
if g is not None:DS.append(('Gold (COMEX)','1d',g,0.05))
g=yfd('GC=F','1h','730d')
if g is not None:DS.append(('Gold (COMEX)','1h',g,0.05))
print('datasets',[(a,b,len(c)) for a,b,c,_ in DS])
def run(nm,iv,d,cost):
    O,H,L,C=[d[c].values for c in ['Open','High','Low','Close']];n=len(C);col=np.sign(C-O)
    # baseline: kisi bhi candle ke baad agli candle ulta?
    base_opp=np.mean(col[1:][col[:-1]!=0]!=col[:-1][col[:-1]!=0]) if n>2 else 0
    for N in [5,6,7,8,9]:
        ev=[]
        for i in range(N,n-1):
            seg=col[i-N+1:i+1]
            if abs(seg.sum())!=N:continue
            if i-N>=0 and col[i-N]==seg[0]:continue   # streak theek N par (lambi streak ka 8th/9th nahi)
            ev.append((i,int(seg[0])))
        if len(ev)<8:continue
        opp=[];pb=[];R7=[];Rc=[]
        for i,s in ev:
            o1=O[i-N+1];mv=C[i]-o1;rng=abs(mv)
            if rng<=0:continue
            j=i+1;opp.append(col[j]==-s)
            fut=range(i+1,min(n,i+11));tgt=C[i]-s*0.382*rng
            hit=any((L[k]<=tgt if s>0 else H[k]>=tgt) for k in fut);pb.append(hit)
            # fade trade
            sl=max(H[i-N+1:i+1]) if s>0 else min(L[i-N+1:i+1]);rk=abs(sl-C[i]);rp=rk/C[i]*100
            if rp<=0.02:continue
            ex=None
            for k in fut:
                if (H[k]>=sl if s>0 else L[k]<=sl):ex=sl;break
                if (L[k]<=tgt if s>0 else H[k]>=tgt):ex=tgt;break
            if ex is None:ex=C[min(n-1,i+10)]
            R7.append(((C[i]-ex)*s/C[i]*100-cost)/rp)
            # saath chalna (continuation): same SL distance, target 1R
            ex2=None;t2=C[i]+s*rk;s2=C[i]-s*rk
            for k in fut:
                if (L[k]<=s2 if s>0 else H[k]>=s2):ex2=s2;break
                if (H[k]>=t2 if s>0 else L[k]<=t2):ex2=t2;break
            if ex2 is None:ex2=C[min(n-1,i+10)]
            Rc.append(((ex2-C[i])*s/C[i]*100-cost)/rp)
        R7=np.array(R7);Rc=np.array(Rc);half=len(R7)//2
        print(f"R {nm:12} {iv:4} N={N} n={len(ev):5} | agli candle ulta {np.mean(opp)*100:4.0f}% (aam {base_opp*100:.0f}%) | 10 candle mein 38.2% pullback {np.mean(pb)*100:4.0f}% | FADE: jeet {np.mean(R7>0)*100:3.0f}% avg {R7.mean():+.2f}R (pehla aadha {R7[:half].mean():+.2f} / baad ka {R7[half:].mean():+.2f}) | SAATH: avg {Rc.mean():+.2f}R")
    # baseline pullback: koi bhi 7 candle ke baad (streak ho ya na ho)
    hits=[];idx=range(7,n-11,3)
    for i in idx:
        mv=C[i]-O[i-6];rng=abs(mv)
        if rng<=0:continue
        s=np.sign(mv);tgt=C[i]-s*0.382*rng;hits.append(any((L[k]<=tgt if s>0 else H[k]>=tgt) for k in range(i+1,i+11)))
    print(f"BASE {nm:12} {iv:4} koi bhi 7 candle ke baad 38.2% pullback {np.mean(hits)*100:.0f}%")
for x in DS:
    try:run(*x)
    except Exception as e:print('err',x[0],x[1],e)
