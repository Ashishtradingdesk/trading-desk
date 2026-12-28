#!/usr/bin/env python3
"""Nifty 100 ka 3 saal daily (C to C Agni, Positive/Negative N, S9 / Narrow Range ke liye) → json {sym:[[t,o,h,l,c,v],...]}"""
import json, os, sys, time, yfinance as yf
HERE=os.path.dirname(os.path.abspath(__file__))
n50=json.load(open(os.path.join(HERE,'..','nse_symbols.json')))['n50']
nx='ABB ADANIENSOL ADANIGREEN ADANIPOWER AMBUJACEM BAJAJHLDNG BANKBARODA BHEL BOSCHLTD CANBK CHOLAFIN DABUR DLF DMART GAIL GODREJCP HAL HAVELLS HINDZINC ICICIGI ICICIPRULI INDHOTEL IOC IRCTC JINDALSTEL JSWENERGY MOTHERSON NAUKRI PFC PIDILITIND PNB RECLTD SHREECEM SIEMENS TATAPOWER TORNTPHARM TVSMOTOR UNITDSPR VBL VEDL ZYDUSLIFE COLPAL MARICO BERGEPAINT MUTHOOTFIN LUPIN AUROPHARMA'.split()
SY=list(dict.fromkeys(n50+[x for x in nx if x not in n50])); out={}
for k in range(0,len(SY),50):
    ch=SY[k:k+50]; df=yf.download([s+'.NS' for s in ch],period='3y',interval='1d',group_by='ticker',auto_adjust=True,threads=True,progress=False)
    for s in ch:
        try:
            d=df[s+'.NS'].dropna(); out[s]=[[int(t.timestamp())+19800,round(float(r.Open),2),round(float(r.High),2),round(float(r.Low),2),round(float(r.Close),2),float(r.Volume)] for t,r in d.iterrows()]
        except Exception: pass
    time.sleep(1)
json.dump(out,open(sys.argv[1],'w')); print('daily',len(out))
