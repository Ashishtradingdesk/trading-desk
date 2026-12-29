#!/usr/bin/env python3
"""BTC bear market table cross-check — daily UTC close: CoinMetrics (2010+), Bitstamp (2011-09+), Yahoo (2014-09+), Binance (2017-08+)"""
import json, urllib.request, time, datetime as dt
def get(u):
    for a in range(3):
        try:
            r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60);return json.loads(r.read())
        except Exception as e: print('err',u[:80],e);time.sleep(3)
S={}
# CoinMetrics community
try:
    u='https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2010-07-01&page_size=10000';d={};
    while u:
        j=get(u);
        if not j: break
        for x in j.get('data',[]):
            if x.get('PriceUSD'): d[x['time'][:10]]=float(x['PriceUSD'])
        u=j.get('next_page_url')
    S['CoinMetrics']=d;print('CoinMetrics',len(d),min(d) if d else '')
except Exception as e: print('cm',e)
# Bitstamp
try:
    d={};t=int(dt.datetime(2011,8,1).timestamp())
    while True:
        j=get(f'https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=1000&start={t}')
        L=(j or {}).get('data',{}).get('ohlc',[])
        if not L: break
        for x in L: d[dt.datetime.utcfromtimestamp(int(x['timestamp'])).strftime('%Y-%m-%d')]=float(x['close'])
        nt=int(L[-1]['timestamp'])+86400
        if nt<=t or len(L)<1000: break
        t=nt
    S['Bitstamp']=d;print('Bitstamp',len(d),min(d) if d else '')
except Exception as e: print('bs',e)
try:
    import yfinance as yf
    h=yf.Ticker('BTC-USD').history(period='max',interval='1d',auto_adjust=False)
    S['Yahoo']={i.strftime('%Y-%m-%d'):float(c) for i,c in zip(h.index,h['Close'])};print('Yahoo',len(S['Yahoo']))
except Exception as e: print('yf',e)
try:
    d={};t=int(dt.datetime(2017,8,1).timestamp()*1000)
    while True:
        j=get(f'https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1d&startTime={t}&limit=1000')
        if not j: break
        for k in j: d[dt.datetime.utcfromtimestamp(k[0]/1000).strftime('%Y-%m-%d')]=float(k[4])
        if len(j)<1000: break
        t=j[-1][0]+86400000
    S['Binance']=d;print('Binance',len(d))
except Exception as e: print('bn',e)
ROWS=[('2011-06-08',29.03,'2011-11-18',2.11,163,622),('2013-04-09',231,'2013-07-06',66.34,88,210),('2013-12-04',1135,'2015-01-14',176,406,1177),
      ('2017-12-16',19641,'2018-12-15',3185,364,1080),('2021-04-13',63446,'2021-07-20',29767,98,189),('2021-11-08',67542,'2022-11-09',15758,366,847)]
D=lambda s:dt.date.fromisoformat(s)
for src,d in S.items():
    if not d: continue
    ks=sorted(d);print('=====',src,ks[0],'→',ks[-1])
    for pk,pp,lo,lp,dl,dr in ROWS:
        if pk not in d and lo not in d: print(f'  {pk}: data nahi');continue
        a=d.get(pk);b=d.get(lo)
        # asli peak = pk ke ±40 din mein sabse uncha close; asli low = peak se low date +40 din tak sabse neecha
        win=[k for k in ks if D(pk)-dt.timedelta(40)<=D(k)<=D(pk)+dt.timedelta(40)]
        mp=max(win,key=lambda k:d[k]) if win else None
        win2=[k for k in ks if D(mp or pk)<D(k)<=D(lo)+dt.timedelta(40)]
        ml=min(win2,key=lambda k:d[k]) if win2 else None
        rg=next((k for k in ks if ml and D(k)>D(ml) and d[k]>=d[mp]),None) if mp else None
        f=lambda v:'-' if v is None else f'{v:,.2f}'
        print(f'  ROW {pk} {pp} → {lo} {lp} | data: peak-din close {f(a)}, low-din close {f(b)}'+(f', fall {(b/a-1)*100:.1f}%' if a and b else ''))
        if mp and ml: print(f'     data ka asli: peak {mp} {f(d[mp])} → low {ml} {f(d[ml])} fall {(d[ml]/d[mp]-1)*100:.1f}% · low tak {(D(ml)-D(mp)).days} din · peak wapas {rg or "abhi nahi"}'+(f' ({(D(rg)-D(mp)).days} din peak se, {(D(rg)-D(ml)).days} din low se)' if rg else ''))
# ---- abhi ki girawat (2025 ke ATH ke baad) + sab 50%+ girawat auto
for src in ['CoinMetrics','Binance','Yahoo']:
    d=S.get(src)
    if not d: continue
    ks=sorted(d);ath=None;dd=[];pk=ks[0]
    for k in ks:
        if d[k]>=d[pk]: pk=k
    # current cycle: ATH overall
    last=ks[-1];mn=min((k for k in ks if k>pk),key=lambda k:d[k],default=None)
    print(f'NOW {src}: ATH {pk} {d[pk]:,.2f} · low baad mein {mn} {d[mn]:,.2f} ({(d[mn]/d[pk]-1)*100:.1f}%, {(D(mn)-D(pk)).days} din) · aaj {last} {d[last]:,.2f} ({(d[last]/d[pk]-1)*100:.1f}% ATH se, low se {(d[last]/d[mn]-1)*100:+.1f}%, low ko {(D(last)-D(mn)).days} din)' if mn else f'NOW {src}: ATH {pk} aaj')
    # 2024+ ke saare 20%+ drawdown
    pkv=None;pkd=None;lo=None
    for k in ks:
        if k<'2024-01-01':continue
        v=d[k]
        if pkv is None or v>pkv:
            if pkd and lo and d[lo]/pkv-1<=-0.2:print(f'  DD {src} {pkd} {pkv:,.0f} → {lo} {d[lo]:,.0f} {(d[lo]/pkv-1)*100:.1f}% ({(D(lo)-D(pkd)).days} din)')
            pkv=v;pkd=k;lo=None
        elif lo is None or v<d[lo]: lo=k
    if lo and d[lo]/pkv-1<=-0.2:print(f'  DD {src} {pkd} {pkv:,.0f} → {lo} {d[lo]:,.0f} {(d[lo]/pkv-1)*100:.1f}% ({(D(lo)-D(pkd)).days} din) [chalu]')
    m={}
    for k in ks[-400:]:m[k[:7]]=d[k]
    if src=='CoinMetrics':print('  MONTH-END',' '.join(f'{a}:{b:,.0f}' for a,b in list(m.items())[-15:]))
