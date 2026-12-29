#!/usr/bin/env python3
"""US Oil / Gold / Silver / BTC (+ Dollar index, Nasdaq) — aapas ka rishta: daily & weekly return correlation, ratios"""
import yfinance as yf, pandas as pd, numpy as np
T={'Oil (WTI)':'CL=F','Gold':'GC=F','Silver':'SI=F','BTC':'BTC-USD','Dollar (DXY)':'DX-Y.NYB','Nasdaq':'^IXIC'}
P={}
for k,t in T.items():
    h=yf.Ticker(t).history(period='max',interval='1d',auto_adjust=False)['Close'];h.index=h.index.tz_localize(None).normalize();P[k]=h[h>0]
df=pd.DataFrame(P).dropna(subset=['Gold','Silver','Oil (WTI)'])
end=df.index.max();print('data till',end.date())
def corr(days,freq='D'):
    d=df[df.index>end-pd.Timedelta(days=days)]
    if freq=='W':d=d.resample('W-FRI').last()
    r=np.log(d).diff();return r.corr(min_periods=30).round(2)
for lbl,days,fq in [('1 saal daily',365,'D'),('3 saal weekly',3*365,'W'),('5 saal weekly',5*365,'W'),('10 saal weekly',10*365,'W')]:
    c=corr(days,fq);print('\n== CORR',lbl);print(c.to_string())
# rolling 1y correlation of BTC-Gold, Gold-Silver, Gold-Oil by year
w=df.resample('W-FRI').last();lr=np.log(w).diff()
print('\n== YEARLY CORR (weekly returns)')
for y in range(2015,end.year+1):
    s=lr[lr.index.year==y]
    if len(s)<20:continue
    c=s.corr()
    print('Y',y,'Gold-Silver',round(c.loc['Gold','Silver'],2),'Gold-Oil',round(c.loc['Gold','Oil (WTI)'],2),'Gold-BTC',round(c.loc['Gold','BTC'],2),'BTC-Nasdaq',round(c.loc['BTC','Nasdaq'],2),'Gold-DXY',round(c.loc['Gold','Dollar (DXY)'],2),'Oil-Silver',round(c.loc['Oil (WTI)','Silver'],2))
# volatility & beta
r=np.log(df[df.index>end-pd.Timedelta(days=3*365)]).diff()
print('\n== VOL (3 saal, saalana %)',(r.std()*np.sqrt(252)*100).round(1).to_dict())
b=r['Silver'].cov(r['Gold'])/r['Gold'].var();print('Silver beta vs Gold (3y)',round(b,2))
# ratios
gs=(df['Gold']/df['Silver']).dropna();go=(df['Gold']/df['Oil (WTI)']).dropna();go=go[go>0]
def pct(s,v):return round((s<v).mean()*100)
print('\n== RATIO Gold/Silver aaj',round(gs.iloc[-1],1),'avg 10y',round(gs[gs.index>end-pd.Timedelta(days=3650)].mean(),1),'avg all',round(gs.mean(),1),'min',round(gs.min(),1),gs.idxmin().date(),'max',round(gs.max(),1),gs.idxmax().date(),'percentile',pct(gs,gs.iloc[-1]))
print('== RATIO Gold/Oil aaj',round(go.iloc[-1],1),'avg 10y',round(go[go.index>end-pd.Timedelta(days=3650)].mean(),1),'avg all',round(go.mean(),1),'percentile',pct(go,go.iloc[-1]))
bg=(df['BTC']/df['Gold']).dropna();print('== RATIO BTC/Gold (oz) aaj',round(bg.iloc[-1],1),'max',round(bg.max(),1),bg.idxmax().date(),'avg 3y',round(bg[bg.index>end-pd.Timedelta(days=1095)].mean(),1))
print('== LAST',{k:round(float(df[k].dropna().iloc[-1]),2) for k in df.columns})
# 1 saal ka % badlav
y1=df[df.index>=end-pd.Timedelta(days=365)].ffill();print('== 1Y CHG %',((y1.iloc[-1]/y1.iloc[0]-1)*100).round(1).to_dict())
