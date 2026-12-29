#!/usr/bin/env python3
"""Oil chadhe → Gold/Silver girte hain? Usi din/hafte aur AGLE din/hafte ka test (10 saal + 1 saal, train/test)"""
import yfinance as yf, pandas as pd, numpy as np
T={'Oil':'CL=F','Gold':'GC=F','Silver':'SI=F','DXY':'DX-Y.NYB'}
P={}
for k,t in T.items():
    h=yf.Ticker(t).history(period='max',interval='1d',auto_adjust=False)['Close'];h.index=h.index.tz_localize(None).normalize();P[k]=h[h>0]
df=pd.DataFrame(P).dropna();end=df.index.max();df=df[df.index>end-pd.Timedelta(days=3650)]
def run(fr,lbl,th):
    d=df if fr=='D' else df.resample('W-FRI').last()
    r=d.pct_change()*100;nx=r.shift(-1)
    for per,mask in [('10 saal',r.index>=r.index.min()),('pehle 6 saal (train)',r.index<r.index.min()+pd.Timedelta(days=int(3650*0.6))),('baad ke 4 saal (test)',r.index>=r.index.min()+pd.Timedelta(days=int(3650*0.6))),('pichhla 1 saal',r.index>end-pd.Timedelta(days=365))]:
        R=r[mask].dropna();N=nx[mask].dropna();ix=R.index.intersection(N.index);R=R.loc[ix];N=N.loc[ix]
        for nm,cond in [('Oil chadha',R['Oil']>0),(f'Oil bahut chadha (>{th}%)',R['Oil']>th),('Oil gira',R['Oil']<0),(f'Oil bahut gira (<-{th}%)',R['Oil']<-th)]:
            n=int(cond.sum())
            if n<10:continue
            g,s=R.loc[cond,'Gold'],R.loc[cond,'Silver'];gn,sn=N.loc[cond,'Gold'],N.loc[cond,'Silver']
            print(f"{lbl} | {per:22} | {nm:24} n={n:4} | USI: Gold {g.mean():+.2f}% (gira {(g<0).mean()*100:.0f}%) Silver {s.mean():+.2f}% (gira {(s<0).mean()*100:.0f}%) | AGLE: Gold {gn.mean():+.2f}% (gira {(gn<0).mean()*100:.0f}%) Silver {sn.mean():+.2f}% (gira {(sn<0).mean()*100:.0f}%)")
        base=N[['Gold','Silver']].mean();print(f"{lbl} | {per:22} | BASE (sab din) agle: Gold {base['Gold']:+.2f}% Silver {base['Silver']:+.2f}% · Gold gira {(N['Gold']<0).mean()*100:.0f}%")
run('D','DIN',2);run('W','HAFTA',5)
# Dollar + Oil saath: Oil up & DXY up
d=(df.pct_change()*100).dropna();nx=d.shift(-1)
for nm,c in [('Oil⬆ + Dollar⬆',(d['Oil']>0)&(d['DXY']>0)),('Oil⬆ + Dollar⬇',(d['Oil']>0)&(d['DXY']<0)),('Oil⬇ + Dollar⬆',(d['Oil']<0)&(d['DXY']>0))]:
    g=d.loc[c,'Gold'];print(f"DXY | {nm:16} n={int(c.sum())} | USI din Gold {g.mean():+.2f}% (gira {(g<0).mean()*100:.0f}%) | AGLE din Gold {nx.loc[c,'Gold'].mean():+.2f}%")
