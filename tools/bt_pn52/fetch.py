#!/usr/bin/env python3
"""Backtest ke liye Nifty 500 ka ~5 saal ka daily data (Yahoo Finance) -> JSON."""
import json, sys, urllib.request, time
import yfinance as yf
out = sys.argv[1] if len(sys.argv) > 1 else 'd.json'
L = json.load(urllib.request.urlopen('https://raw.githubusercontent.com/Ashishtradingdesk/trading-desk/data/yf/_n500.json'))['l']
syms = [x['s'] for x in L]
IDX = {'NIFTY': '^NSEI'}
D = {}
for i in range(0, len(syms), 80):
    ch = syms[i:i + 80]
    tk = [s.replace('&', '%26') + '.NS' if False else s + '.NS' for s in ch]
    try:
        df = yf.download(tk, period='5y', interval='1d', group_by='ticker', auto_adjust=True, threads=True, progress=False)
    except Exception as e:
        print('err', i, e); continue
    for s, t in zip(ch, tk):
        try:
            x = df[t].dropna()
            rows = [[int(ix.timestamp()), round(float(r.Open), 2), round(float(r.High), 2), round(float(r.Low), 2), round(float(r.Close), 2), int(r.Volume)] for ix, r in x.iterrows() if r.Close > 0]
            if len(rows) > 300:
                D[s] = rows
        except Exception:
            pass
    print('got', len(D), 'after', i + len(ch)); time.sleep(1)
try:
    x = yf.download('^NSEI', period='5y', interval='1d', auto_adjust=True, progress=False)
    if hasattr(x.columns, 'levels'):
        x.columns = x.columns.get_level_values(0)
    D['^NIFTY'] = [[int(ix.timestamp()), float(r.Open), float(r.High), float(r.Low), float(r.Close), 0] for ix, r in x.dropna().iterrows()]
except Exception as e:
    print('nifty err', e)
json.dump(D, open(out, 'w'))
print('stocks', len(D))
