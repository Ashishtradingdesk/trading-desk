#!/usr/bin/env python3
"""📐 NSE Pattern scan ka data: Index (NIFTY, SENSEX, BANKNIFTY) + Top Gainers/Losers (Nifty 500, pichhla din) + Nifty 50.
yfinance se 1H (180 din) aur 1D (3 saal). /tmp/pat_in.json -> tools/nse_pat.js"""
import json, os, sys, glob, time, yfinance as yf
OUT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'out', 'yf')
L = []  # (app symbol, yahoo, group)
L += [('NSE:NIFTY', '^NSEI', 'idx'), ('BSE:SENSEX', '^BSESN', 'idx'), ('NSE:BANKNIFTY', '^NSEBANK', 'idx')]
try:
    D = json.load(open(os.path.join(OUT, '_d500.json')))['s']; ch = []
    for s, rows in D.items():
        r = [x for i, x in enumerate(rows) if i == 0 or x != rows[i - 1]]
        if len(r) >= 2 and r[-2][3] > 0: ch.append(((r[-1][3] / r[-2][3] - 1) * 100, s))
    ch.sort(); L += [('NSE:' + s, s + '.NS', 'gain') for c, s in ch[::-1][:10]] + [('NSE:' + s, s + '.NS', 'lose') for c, s in ch[:10]]
except Exception as e: print('gainers err', e)
for f in sorted(glob.glob(os.path.join(OUT, 'BSE_*.json'))):
    try:
        j = json.load(open(f)); s, y = j.get('s'), j.get('y')
        if s and y and not y.startswith('^'): L.append((s, y, 'n50'))
    except Exception: pass
seen = set(); LL = []
for a, y, g in L:
    if y in seen: continue
    seen.add(y); LL.append((a, y, g))
ys = [y for a, y, g in LL]; out = {'list': [[a, y, g] for a, y, g in LL], 'h1': {}, 'd1': {}}
def dl(per, iv, key):
    for i in range(0, len(ys), 40):
        ch = ys[i:i + 40]
        for t in range(3):
            try: df = yf.download(ch, period=per, interval=iv, group_by='ticker', auto_adjust=False, progress=False, threads=True); break
            except Exception as e: print('retry', e); time.sleep(4); df = None
        if df is None: continue
        for y in ch:
            try:
                d = (df[y] if len(ch) > 1 else df).dropna()
                out[key][y] = [[int(ix.timestamp()), float(r.Open), float(r.High), float(r.Low), float(r.Close), float(r.Volume)] for ix, r in d.iterrows() if r.Close > 0]
            except Exception: pass
dl('180d', '1h', 'h1'); dl('3y', '1d', 'd1')
json.dump(out, open('/tmp/pat_in.json', 'w')); print('pat data', len(LL), 'symbols', 'h1', len(out['h1']), 'd1', len(out['d1']))
