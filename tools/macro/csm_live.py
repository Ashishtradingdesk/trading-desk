#!/usr/bin/env python3
"""💱 Currency Strength Meter (8 currency) — live, har 15 min → csm.json
Strength = currency ka USD mein badlav − sab 8 ka average (log %, isliye sab ka jod 0).
Mahaul: AUD/NZD (josh) − JPY/CHF (darr) => risk-on / risk-off; USD rank => Gold par dabaav.
Research (tools/research_weekly/csm.py, 30-12-2026): agli candle ka andaza nahi lagta — sirf usi waqt ka mahaul.
Usi candle: Gold↔USD −0.27 daily / −0.40 1H; BTC 1H ↔ AUD +0.31, NZD +0.23, JPY −0.20, CHF −0.16.
"""
import json, sys, time
import numpy as np, pandas as pd, yfinance as yf

PAIRS = {'EUR': ('EURUSD=X', 1), 'GBP': ('GBPUSD=X', 1), 'AUD': ('AUDUSD=X', 1), 'NZD': ('NZDUSD=X', 1), 'JPY': ('JPY=X', -1), 'CAD': ('CAD=X', -1), 'CHF': ('CHF=X', -1)}
CUR = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'AUD', 'NZD', 'CAD']
NM = {'USD': '🇺🇸 US Dollar', 'EUR': '🇪🇺 Euro', 'GBP': '🇬🇧 Pound', 'JPY': '🇯🇵 Yen', 'CHF': '🇨🇭 Swiss Franc', 'AUD': '🇦🇺 Aussie $', 'NZD': '🇳🇿 Kiwi $', 'CAD': '🇨🇦 Canada $'}

def get(t, per, iv):
    for _ in range(3):
        try:
            h = yf.Ticker(t).history(period=per, interval=iv, auto_adjust=False)['Close']
            if len(h):
                h.index = h.index.tz_convert('UTC').tz_localize(None) if h.index.tz is not None else h.index
                return h[h > 0]
        except Exception as e:
            print('retry', t, iv, e)
        time.sleep(2)
    return None

def frame(per, iv):
    V = {}
    for c, (t, s) in PAIRS.items():
        x = get(t, per, iv)
        if x is None: return None
        V[c] = x if s == 1 else 1 / x
    F = pd.DataFrame(V).ffill().dropna(); F['USD'] = 1.0
    return np.log(F[CUR]) * 100

def strength(L, back):
    if L is None or len(L) <= back: return None
    d = L.iloc[-1] - L.iloc[-1 - back]
    return (d - d.mean()).round(3)

H = frame('10d', '1h'); D = frame('3mo', '1d')
out = {'at': int(time.time()), 'cur': CUR, 'nm': NM, 'w': {}}
if H is not None:
    out['t'] = int(H.index[-1].timestamp())
    out['w']['4h'] = strength(H, 4).to_dict()
    out['w']['24h'] = strength(H, 24).to_dict()
    # 48 ghante ki line (har ghante ki 24h strength) — panel ki chhoti chart
    S = []
    for k in range(48, 0, -1):
        if len(H) > 24 + k:
            d = H.iloc[-k] - H.iloc[-k - 24]; S.append([int(H.index[-k].timestamp())] + [round(float(v), 3) for v in (d - d.mean())[CUR]])
    d = H.iloc[-1] - H.iloc[-25]; S.append([int(H.index[-1].timestamp())] + [round(float(v), 3) for v in (d - d.mean())[CUR]])
    out['line'] = S
if D is not None:
    out['w']['5d'] = strength(D, 5).to_dict(); out['w']['1m'] = strength(D, 21).to_dict()
w = out['w'].get('24h') or out['w'].get('5d')
if w:
    rk = sorted(CUR, key=lambda c: -w[c]); out['rank'] = rk
    ro = (w['AUD'] + w['NZD']) / 2 - (w['JPY'] + w['CHF']) / 2; out['risk'] = round(ro, 3)
    out['mood'] = 'on' if ro > 0.25 else 'off' if ro < -0.25 else 'mid'
    out['usd_rank'] = rk.index('USD') + 1
print(json.dumps({k: out[k] for k in out if k not in ('line',)}, ensure_ascii=False)[:1500])
json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'csm.json', 'w'), ensure_ascii=False, separators=(',', ':'))
