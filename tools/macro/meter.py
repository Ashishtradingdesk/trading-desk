#!/usr/bin/env python3
"""🌐 Dollar–Oil Meter — Dollar Index, US Oil (WTI), Gold, Silver: aaj ka badlav, pichhle 60 din ka rishta, ratio → macro.json
Backtest (10 saal): Gold ko Oil nahi, DOLLAR chalata hai — Dollar⬆ din Gold 59–63% gira, Dollar⬇ din sirf 29%."""
import json, sys, time, yfinance as yf, pandas as pd, numpy as np
T={'dxy':('DX-Y.NYB','💵 Dollar Index'),'oil':('CL=F','🛢 US Oil (WTI)'),'gold':('GC=F','🥇 Gold'),'silver':('SI=F','🥈 Silver')}
D={};L={}
for k,(t,_) in T.items():
    tk=yf.Ticker(t);h=tk.history(period='15y',interval='1d',auto_adjust=False)['Close'];h.index=h.index.tz_localize(None).normalize();D[k]=h[h>0]
    try:
        i=tk.history(period='5d',interval='15m',auto_adjust=False)['Close'].dropna()
        if len(i):
            ts=[int(x.timestamp()) for x in i.index];lt=ts[-1];last=float(i.iloc[-1])
            # 24 ghante pehle (ya usse pehle ka sabse paas wala bar) — futures/Dollar lagbhag 24 ghante chalte hain, isliye "aaj" = pichhle 24 ghante
            j=max([q for q,t in enumerate(ts) if t<=lt-86400] or [0]);L[k]=(last,lt,float(i.iloc[j]),ts[j])
    except Exception as e:print('intra err',k,e)
df=pd.DataFrame(D).dropna()
out={'at':int(time.time()),'a':{}}
TH={'dxy':0.15,'oil':0.5,'gold':0.3,'silver':0.5}
for k,(t,nm) in T.items():
    s=D[k].dropna()
    if k in L and L[k][1]-L[k][3]>=20*3600:last,lt,prev,pt=L[k]
    else:
        # intraday na mile: daily ke aakhri do alag close
        last=float(s.iloc[-1]);lt=int(pd.Timestamp(s.index[-1]).timestamp());q=-2
        while q>-len(s) and abs(float(s.iloc[q])-last)<1e-9:q-=1
        prev=float(s.iloc[q])
    print('DBG',k,'last',pd.Timestamp(lt,unit='s'),last,'prev (24h)',prev)
    chg=(last/prev-1)*100;w5=(last/float(s.iloc[-6])-1)*100 if len(s)>6 else None;m1=(last/float(s.iloc[-22])-1)*100 if len(s)>22 else None
    out['a'][k]={'nm':nm,'p':round(last,3),'t':lt,'chg':round(chg,2),'w5':round(w5,2) if w5 is not None else None,'m1':round(m1,2) if m1 is not None else None,'dir':1 if chg>TH[k] else -1 if chg<-TH[k] else 0}
r=np.log(df).diff().dropna()
c60=r.tail(60).corr();c250=r.tail(250).corr()
out['corr']={'oil_gold_60':round(c60.loc['oil','gold'],2),'dxy_gold_60':round(c60.loc['dxy','gold'],2),'gold_silver_60':round(c60.loc['gold','silver'],2),'oil_gold_1y':round(c250.loc['oil','gold'],2),'dxy_gold_1y':round(c250.loc['dxy','gold'],2),'oil_dxy_60':round(c60.loc['oil','dxy'],2)}
gs=(df['gold']/df['silver']);go=(df['gold']/df['oil']);g10=gs[gs.index>gs.index.max()-pd.Timedelta(days=3650)];o10=go[go.index>go.index.max()-pd.Timedelta(days=3650)]
gsn=out['a']['gold']['p']/out['a']['silver']['p'];gon=out['a']['gold']['p']/out['a']['oil']['p']
out['ratio']={'gs':round(gsn,1),'gs_avg10':round(g10.mean(),1),'gs_pct':int((g10<gsn).mean()*100),'go':round(gon,1),'go_avg10':round(o10.mean(),1),'go_pct':int((o10<gon).mean()*100)}
d=out['a']['dxy']['dir'];out['gold_bias']=-d   # Dollar⬆ → Gold/Silver BUY ke khilaf
out['stat']={'dxy_up_gold_fall':61,'dxy_dn_gold_fall':29,'note':'10 saal: Dollar⬆ wale din Gold ~61% gira (Oil⬆+Dollar⬆ 59%, Oil⬇+Dollar⬆ 63%); Dollar⬇ wale din sirf 29%. Oil se agle din ka andaza nahi lagta.'}
json.dump(out,open(sys.argv[1],'w'),ensure_ascii=False);print(json.dumps(out,ensure_ascii=False)[:1500])
