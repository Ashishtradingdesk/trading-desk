#!/usr/bin/env python3
"""💪 Gold Taakat — Dollar chadha phir bhi Gold chadha => Gold BUY (sirf band candle par).
Daily: DXY >= +0.3% aur Gold >= +0.2% aur Gold EMA50 ke upar -> agle din BUY, SL 1.5 ATR, Target 3 ATR, max 10 din.
4H  : DXY >= +0.12% aur Gold >= +0.3% (4H candle, UTC 00/04/08/12/16/20) -> agli candle BUY, SL 1 ATR, Target 2 ATR, max 6 candle.
Backtest (tools/research_weekly/gold_dxy2.py, 30-12-2026): Daily 76 trade 59% +0.42R (test +0.65R) · 4H 62 trade 60% +0.38R (test +0.28R).
Output: out/gtk.json (app ke liye DXY series + signal list) + naye signal par ntfy push.
"""
import json, os, sys, time, urllib.request
import numpy as np, pandas as pd, yfinance as yf

OUT = sys.argv[1] if len(sys.argv) > 1 else 'gtk.json'
RAW = 'https://raw.githubusercontent.com/Ashishtradingdesk/trading-desk/macro/gtk.json'
CFG = {'D': dict(xt=0.3, gt=0.2, sl=1.5, tp=3.0, hold=10, ema=50, nm='Daily', bt='76 trade · 59% jeet · +0.42R'),
       '4H': dict(xt=0.12, gt=0.3, sl=1.0, tp=2.0, hold=6, ema=0, nm='4H', bt='62 trade · 60% jeet · +0.38R')}
now = pd.Timestamp.utcnow().tz_localize(None)

def hist(t, period, iv):
    for k in range(3):
        try:
            h = yf.Ticker(t).history(period=period, interval=iv, auto_adjust=False)
            if h is not None and not h.empty:
                h.index = h.index.tz_convert('UTC').tz_localize(None) if h.index.tz is not None else h.index
                return h[['Open', 'High', 'Low', 'Close']].replace(0, np.nan).dropna()
        except Exception as e:
            print('retry', t, iv, e)
        time.sleep(3)
    return None

def atr(h, n=14):
    pc = h['Close'].shift()
    return pd.concat([h['High'] - h['Low'], (h['High'] - pc).abs(), (h['Low'] - pc).abs()], axis=1).max(axis=1).rolling(n).mean()

def signals(G, X, tf):
    c = CFG[tf]; d = G.join(X['Close'].rename('X'), how='inner').copy()
    d['A'] = atr(d); d['gr'] = d['Close'].pct_change() * 100; d['xr'] = d['X'].pct_change() * 100
    d['E'] = d['Close'].ewm(span=50, adjust=False).mean()
    ok = (d['xr'] >= c['xt']) & (d['gr'] >= c['gt']) & d['A'].notna()
    if c['ema']: ok &= d['Close'] > d['E']
    out = []; i = 0; idx = d.index; n = len(d)
    while i < n:
        if not ok.iloc[i]: i += 1; continue
        a = float(d['A'].iloc[i]); s = dict(tf=tf, t=int(idx[i].timestamp()), xr=round(float(d['xr'].iloc[i]), 2), gr=round(float(d['gr'].iloc[i]), 2),
                                             close=round(float(d['Close'].iloc[i]), 1), atr=round(a, 1))
        if i + 1 >= n:
            s.update(st='naya', e=None, sl=round(s['close'] - c['sl'] * a, 1), tp=round(s['close'] + c['tp'] * a, 1)); out.append(s); break
        e = float(d['Open'].iloc[i + 1]); sl = e - c['sl'] * a; tp = e + c['tp'] * a; st = 'chalu'; ex = None; j = i + 1
        last = min(n - 1, i + c['hold'])
        while j <= last:
            if d['Low'].iloc[j] <= sl: st, ex = 'SL', sl; break
            if d['High'].iloc[j] >= tp: st, ex = 'Target', tp; break
            j += 1
        if ex is None:
            j = last
            if i + c['hold'] <= n - 1: st, ex = 'Time', float(d['Close'].iloc[j])
            else: ex = float(d['Close'].iloc[n - 1])
        s.update(st=st, e=round(e, 1), sl=round(sl, 1), tp=round(tp, 1), x=round(ex, 1), r=round((ex - e) / (c['sl'] * a), 2), te=int(idx[j].timestamp()))
        out.append(s); i = j + 1 if st != 'chalu' else n
    return out

# ---------- data ----------
gD, xD = hist('GC=F', '1y', '1d'), hist('DX-Y.NYB', '1y', '1d')
g1, x1 = hist('GC=F', '60d', '1h'), hist('DX-Y.NYB', '60d', '1h')
J = {'upd': int(time.time()), 'cfg': CFG, 'dxyD': [], 'dxy4': [], 'sig': [], 'note': 'Bhav GC=F (Gold futures) ke hain — app apne chart ke bhav se khud hisaab karta hai'}
if gD is not None and xD is not None:
    gD.index = gD.index.normalize(); xD.index = xD.index.normalize()
    # aaj ka daily candle tabhi band maana jab 22:05 UTC (3:35 IST) nikal jaye
    cutD = now.normalize() if now < now.normalize() + pd.Timedelta(hours=22, minutes=5) else now.normalize() + pd.Timedelta(days=1)
    gD, xD = gD[gD.index < cutD], xD[xD.index < cutD]
    J['dxyD'] = [[d.strftime('%Y-%m-%d'), round(float(v), 3)] for d, v in xD['Close'].iloc[-260:].items()]
    J['sig'] += signals(gD.iloc[-260:], xD, 'D')[-12:]
if g1 is not None and x1 is not None:
    def h4(h): return h.resample('4h', offset='0h').agg({'Open': 'first', 'High': 'max', 'Low': 'min', 'Close': 'last'}).dropna()
    G4, X4 = h4(g1), h4(x1)
    done = lambda h: h[h.index + pd.Timedelta(hours=4) <= now - pd.Timedelta(minutes=3)]
    G4, X4 = done(G4), done(X4)
    J['dxy4'] = [[int(t.timestamp()), round(float(v), 3)] for t, v in X4['Close'].iloc[-400:].items()]
    J['sig'] += signals(G4, X4, '4H')[-12:]
J['sig'].sort(key=lambda s: s['t'])

# ---------- naye signal par phone push (pehle wale dobara nahi) ----------
prev = {}
try:
    prev = json.load(urllib.request.urlopen(RAW + '?t=' + str(int(time.time())), timeout=20))
except Exception as e:
    print('pichhla gtk.json nahi mila', e)
sent = set(prev.get('sent', []))
if not prev: sent = {f"{s['tf']}|{s['t']}" for s in J['sig']}  # pehli baar: purane signal push mat karo
topic = os.environ.get('NTFY_TOPIC', '')
for s in J['sig']:
    k = f"{s['tf']}|{s['t']}"
    if k in sent: continue
    fresh = (now - pd.Timestamp(s['t'], unit='s')).total_seconds() < (3 * 86400 if s['tf'] == 'D' else 12 * 3600)
    sent.add(k)
    if not fresh or not topic or s['st'] not in ('naya', 'chalu'): continue
    c = CFG[s['tf']]
    msg = (f"Dollar {s['xr']:+.2f}% chadha phir bhi Gold {s['gr']:+.2f}% chadha{' (EMA50 ke upar)' if c['ema'] else ''} → Gold mein dum\n"
           f"Entry: agli {c['nm']} candle ke open par{(' ~$' + format(s['e'], ',.0f')) if s.get('e') else ''}\n"
           f"SL {c['sl']} ATR (~${c['sl'] * s['atr']:,.0f} neeche) · Target {c['tp']} ATR (~${c['tp'] * s['atr']:,.0f} upar) · max {c['hold']} candle\n"
           f"Backtest: {c['bt']} — guarantee nahi\n(Bhav GC=F futures; app mein apne chart ke bhav dekho)\n— Ashish Trading Desk")
    b = json.dumps({'topic': topic, 'title': f"💪 Gold Taakat BUY · {c['nm']}", 'message': msg, 'priority': 4, 'tags': ['muscle'],
                    'click': 'https://ashishtradingdesk.github.io/trading-desk/'}).encode()
    try:
        urllib.request.urlopen(urllib.request.Request('https://ntfy.sh/', data=b, headers={'Content-Type': 'application/json'}), timeout=20); print('pushed', k)
    except Exception as e:
        print('push fail', e)
J['sent'] = sorted(sent)[-200:]
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
json.dump(J, open(OUT, 'w'), separators=(',', ':'))
print('signals:', [(s['tf'], pd.Timestamp(s['t'], unit='s').strftime('%m-%d %H:%M'), s['st'], s.get('r')) for s in J['sig']])
print('dxyD', len(J['dxyD']), 'dxy4', len(J['dxy4']))
