#!/usr/bin/env python3
"""🐻 Gold / Nifty / Sensex bear market tracker — ATH se bari girawat ki har cycle + abhi ki girawat → <out_dir>/<asset>_bear.json
Gold: monthly (datasets/gold-prices, 1833+) + daily COMEX GC=F (2000+) · Nifty ^NSEI (2007+) · Sensex ^BSESN (1997+)"""
import json, sys, time, csv, io, urllib.request, datetime as dt
import yfinance as yf
OUT=sys.argv[1]
def yfd(t):
    h=yf.Ticker(t).history(period='max',interval='1d',auto_adjust=False)
    return {i.strftime('%Y-%m-%d'):float(c) for i,c in zip(h.index,h['Close']) if c==c and c>0}
def gold_monthly():
    for u in ['https://raw.githubusercontent.com/datasets/gold-prices/main/data/monthly.csv','https://raw.githubusercontent.com/datasets/gold-prices/master/data/monthly.csv']:
        try:
            t=urllib.request.urlopen(u,timeout=60).read().decode();d={}
            for r in csv.DictReader(io.StringIO(t)):
                k=r.get('Date') or r.get('date');v=r.get('Price') or r.get('price')
                if k and v:d[(k+'-28')[:10] if len(k)==7 else k[:10]]=float(v)
            if d:return d
        except Exception as e:print('gold monthly err',e)
    return {}
D=lambda s:dt.date.fromisoformat(s)
def build(name,d,th,src,note=''):
    ks=sorted(d);rows=[];pk=ks[0];lo=None
    def close(pk,lo,rg):
        if lo and d[lo]/d[pk]-1<=-th:
            rows.append({'pk':pk,'pp':round(d[pk],2),'lo':lo,'lp':round(d[lo],2),'fall':round((d[lo]/d[pk]-1)*100,1),'dl':(D(lo)-D(pk)).days,'rg':rg,'dr':(D(rg)-D(pk)).days if rg else None,'drl':(D(rg)-D(lo)).days if rg else None})
    for k in ks:
        v=d[k]
        if v>=d[pk]:
            if lo:close(pk,lo,k)
            pk=k;lo=None
        elif lo is None or v<d[lo]:lo=k
    if lo:close(pk,lo,None)
    last=ks[-1];now={'date':last,'price':round(d[last],2),'ath':pk,'athp':round(d[pk],2),'dd':round((d[last]/d[pk]-1)*100,1),'days':(D(last)-D(pk)).days}
    if lo:now.update({'low':lo,'lowp':round(d[lo],2),'lowdd':round((d[lo]/d[pk]-1)*100,1),'fromlow':round((d[last]/d[lo]-1)*100,1),'lowdays':(D(last)-D(lo)).days})
    dk=[k for k in ks if k>=ks[-1][:4]+'-00'] ;tail=ks[-200:]
    if len(ks)>250 and (D(ks[-1])-D(ks[-200])).days<400:now['ma200']=round(sum(d[k] for k in tail)/200,2)
    done=[r for r in rows if r['rg']]
    st={'n':len(rows),'dl':[min(r['dl'] for r in done),max(r['dl'] for r in done)] if done else None,'drl':[min(r['drl'] for r in done),max(r['drl'] for r in done)] if done else None,'fall':[r['fall'] for r in done],'avg_fall':round(sum(r['fall'] for r in done)/len(done),1) if done else None,'avg_dl':round(sum(r['dl'] for r in done)/len(done)) if done else None,'avg_drl':round(sum(r['drl'] for r in done)/len(done)) if done else None}
    o={'asset':name,'at':int(time.time()),'src':src,'th':int(th*100),'from':ks[0],'note':note,'rows':rows,'now':now,'stat':st}
    # Yahoo kabhi-kabhi aakhri din chhod deta hai — pichhla file naya ho to use mat bigado
    try:
        old=json.loads(urllib.request.urlopen(f'https://raw.githubusercontent.com/Ashishtradingdesk/trading-desk/btc/{name}_bear.json?t={int(time.time())}',timeout=30).read())
        if old.get('now',{}).get('date','')>last:print('==',name,'purana data naya hai',old['now']['date'],'>',last,'— wahi rakha');json.dump(old,open(f'{OUT}/{name}_bear.json','w'));return old
    except Exception as e:print('old read',name,e)
    json.dump(o,open(f'{OUT}/{name}_bear.json','w'));print('==',name,ks[0],'→',last,len(ks))
    for r in rows:print('ROW',name,r)
    print('NOW',name,now);return o
# GOLD: 2000 se pehle monthly, uske baad daily
g={};gm=gold_monthly();gd=yfd('GC=F')
if gd:
    first=min(gd);g={k:v for k,v in gm.items() if k<first};g.update(gd)
else:g=gm
build('gold',g,0.20,'Gold: 2000 se pehle mahine ka bhav (datasets/gold-prices), 2000 se COMEX GC=F daily close (USD/oz)','2000 se pehle ka data mahine ka hai, isliye din ki ginti andaza hai')
def streak(t):
    # aakhri candle tak lagataar ek hi rang ke kitne din (Daily) + fade trade ke level (backtest: 7+ din ke baad ulta, SL = streak ka high/low, target 38.2% wapas)
    h=yf.Ticker(t).history(period='6mo',interval='1d',auto_adjust=False)[['Open','High','Low','Close']].dropna();h=h[h['Close']>0]
    col=[1 if c>o else -1 if c<o else 0 for o,c in zip(h['Open'],h['Close'])];n=len(col);k=0
    if n and col[-1]!=0:
        k=1
        while k<n and col[-1-k]==col[-1]:k+=1
    o={'n':k,'dir':col[-1] if n else 0,'date':h.index[-1].strftime('%Y-%m-%d') if n else None}
    if k>=2:
        seg=h.iloc[-k:];c=float(seg['Close'].iloc[-1]);o1=float(seg['Open'].iloc[0]);d=o['dir']
        o.update({'close':round(c,2),'sl':round(float(seg['High'].max() if d>0 else seg['Low'].min()),2),'tgt':round(c-d*0.382*abs(c-o1),2),'start':seg.index[0].strftime('%Y-%m-%d')})
    return o
for nm,t,src in [('nifty','^NSEI','Nifty 50 (^NSEI) daily close, Yahoo Finance — 2007 se'),('sensex','^BSESN','Sensex (^BSESN) daily close, Yahoo Finance — 1997 se')]:
    o=build(nm,yfd(t),0.15,src)
    try:
        st=streak(t);old=o['now'].get('streak') or {}
        if (st.get('date') or '')>=(old.get('date') or ''):o['now']['streak']=st
        json.dump(o,open(f'{OUT}/{nm}_bear.json','w'));print('STREAK',nm,o['now'].get('streak'))
    except Exception as e:print('streak err',nm,e)
