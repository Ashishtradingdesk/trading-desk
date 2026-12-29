#!/usr/bin/env python3
"""₿ BTC bear market tracker — CoinMetrics daily UTC close (fallback Binance). ATH se 50%+ ki har girawat + abhi ki girawat → btc_bear.json"""
import json, sys, urllib.request, time, datetime as dt
def get(u):
    for a in range(4):
        try:return json.loads(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read())
        except Exception as e:print('err',e);time.sleep(4)
d={};u='https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2010-07-01&page_size=10000'
while u:
    j=get(u)
    if not j:break
    for x in j.get('data',[]):
        if x.get('PriceUSD'):d[x['time'][:10]]=float(x['PriceUSD'])
    u=j.get('next_page_url')
src='CoinMetrics'
# aaj ka bhav Binance se (CoinMetrics 1 din peeche rehta hai)
try:
    k=get('https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=3')
    for x in k:
        day=dt.datetime.utcfromtimestamp(x[0]/1000).strftime('%Y-%m-%d')
        if day not in d:d[day]=float(x[4]);src='CoinMetrics + Binance (aakhri din)'
except Exception as e:print('bn',e)
if len(d)<3000:print('data kam',len(d));sys.exit(1)
ks=sorted(d);D=lambda s:dt.date.fromisoformat(s)
rows=[];pk=ks[0];lo=None
def close(pk,lo,rg):
    if lo and d[lo]/d[pk]-1<=-0.5 and pk>='2011-01-01':
        rows.append({'pk':pk,'pp':round(d[pk],2),'lo':lo,'lp':round(d[lo],2),'fall':round((d[lo]/d[pk]-1)*100,1),'dl':(D(lo)-D(pk)).days,'rg':rg,'dr':(D(rg)-D(pk)).days if rg else None,'drl':(D(rg)-D(lo)).days if rg else None})
for k in ks:
    v=d[k]
    if v>=d[pk]:
        if lo:close(pk,lo,k)
        pk=k;lo=None
    elif lo is None or v<d[lo]:lo=k
cur=None
if lo:
    close(pk,lo,None);cur=rows[-1] if rows and rows[-1]['pk']==pk else None
last=ks[-1];now={'date':last,'price':round(d[last],2),'ath':pk,'athp':round(d[pk],2),'dd':round((d[last]/d[pk]-1)*100,1),'days':(D(last)-D(pk)).days}
if lo:now.update({'low':lo,'lowp':round(d[lo],2),'lowdd':round((d[lo]/d[pk]-1)*100,1),'fromlow':round((d[last]/d[lo]-1)*100,1),'lowdays':(D(last)-D(lo)).days})
# 200 din ka average
if len(ks)>200:now['ma200']=round(sum(d[k] for k in ks[-200:])/200,2)
big=[r for r in rows if r['rg'] and r['dl']>=300]
out={'at':int(time.time()),'src':src,'rows':rows,'now':now,'stat':{'big_dl':[min(r['dl'] for r in big),max(r['dl'] for r in big)] if big else None,'big_drl':[min(r['drl'] for r in big),max(r['drl'] for r in big)] if big else None,'big_fall':[r['fall'] for r in big]}}
json.dump(out,open(sys.argv[1],'w'))
for r in rows:print('ROW',r)
print('NOW',now)
