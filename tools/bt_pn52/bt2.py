#!/usr/bin/env python3
"""Roz 1-2 stock wali high-accuracy strategies ka backtest (Nifty 500, daily, ~5 saal)."""
import json, sys, math
import numpy as np
D = json.load(open(sys.argv[1]))
COST = 0.2  # % round trip
N = D.pop('^NIFTY', None)
mk = {}
if N:
    nc = np.array([r[4] for r in N]); nt = [r[0] // 86400 for r in N]
    s200 = np.convolve(nc, np.ones(200) / 200, 'full')[:len(nc)]
    for i, d in enumerate(nt):
        mk[d] = i >= 199 and nc[i] > s200[i]
def sma(a, n):
    out = np.full(len(a), np.nan); cs = np.cumsum(np.insert(a, 0, 0))
    out[n - 1:] = (cs[n:] - cs[:-n]) / n; return out
def rsi(c, n):
    d = np.diff(c, prepend=c[0]); up = np.where(d > 0, d, 0.0); dn = np.where(d < 0, -d, 0.0)
    au = np.zeros(len(c)); ad = np.zeros(len(c)); au[n] = up[1:n + 1].mean(); ad[n] = dn[1:n + 1].mean()
    for i in range(n + 1, len(c)):
        au[i] = (au[i - 1] * (n - 1) + up[i]) / n; ad[i] = (ad[i - 1] * (n - 1) + dn[i]) / n
    r = 100 - 100 / (1 + au / np.where(ad == 0, 1e-9, ad)); r[:n + 1] = 50; return r
CAND = {k: [] for k in ['S1 RSI2 pullback (uptrend)', 'S2 3 din girawat (uptrend)', 'S3 52W breakout + 2x volume', 'S4 NR7 inside-day breakout']}
for sym, rows in D.items():
    A = np.array(rows, dtype=float)
    if len(A) < 320 or A[-1, 4] < 100: continue
    t, o, h, l, c, v = A.T; day = (t // 86400).astype(int)
    s200, s50, s5, v20 = sma(c, 200), sma(c, 50), sma(c, 5), sma(v, 20); r2 = rsi(c, 2)
    tr = np.maximum(h - l, np.maximum(abs(h - np.roll(c, 1)), abs(l - np.roll(c, 1)))); atr = sma(tr, 14)
    rng = h - l; to = c * v
    n = len(c)
    for i in range(252, n - 1):
        if not mk.get(day[i], False) or np.isnan(s200[i]): continue
        up = c[i] > s200[i]
        # S1 / S2: close par entry, exit jab close > SMA5 (max 10 din); stop 3 ATR
        def mr_exit():
            st = c[i] - 3 * atr[i]
            for k in range(i + 1, min(i + 11, n)):
                if l[k] <= st: return (st / c[i] - 1) * 100 - COST, k
                if c[k] > s5[k] or k == i + 10: return (c[k] / c[i] - 1) * 100 - COST, k
            return None, None
        if up and r2[i] < 5:
            r, k = mr_exit()
            if r is not None: CAND['S1 RSI2 pullback (uptrend)'].append((day[i], r2[i], to[i], r, sym))
        if up and c[i] < c[i - 1] < c[i - 2] < c[i - 3]:
            r, k = mr_exit()
            if r is not None: CAND['S2 3 din girawat (uptrend)'].append((day[i], c[i] / c[i - 3] - 1, to[i], r, sym))
        # S3: 52W high toota, close upar ke 25% mein, volume 2x; agle din open entry, SL = us din ka low, T = 2R, max 10 din
        if h[i] > h[i - 252:i].max() and rng[i] > 0 and (c[i] - l[i]) / rng[i] >= .75 and v20[i - 1] > 0 and v[i] >= 2 * v20[i - 1]:
            e = o[i + 1]; sl = l[i]; R = e - sl
            if R > 0 and R / e < .12:
                res = None
                for k in range(i + 1, min(i + 11, n)):
                    if l[k] <= sl: res = -1; break
                    if h[k] >= e + 2 * R: res = 2; break
                if res is None: k = min(i + 10, n - 1); res = (c[k] - e) / R
                CAND['S3 52W breakout + 2x volume'].append((day[i], -v[i] / v20[i - 1], to[i], res * R / e * 100 - COST, sym))
        # S4: NR7 + inside day, trend 50>200; agle din High ke upar entry, SL Low, T 2R, 5 din
        if up and s50[i] > s200[i] and rng[i] == rng[i - 6:i + 1].min() and h[i] <= h[i - 1] and l[i] >= l[i - 1]:
            if h[i + 1] > h[i]:
                e = max(o[i + 1], h[i]); sl = l[i]; R = e - sl
                if R > 0:
                    res = None
                    for k in range(i + 1, min(i + 6, n)):
                        if l[k] <= sl: res = -1; break
                        if h[k] >= e + 2 * R: res = 2; break
                    if res is None: k = min(i + 5, n - 1); res = (c[k] - e) / R
                    CAND['S4 NR7 inside-day breakout'].append((day[i], -(c[i] / s200[i]), to[i], res * R / e * 100 - COST, sym))
def stats(L):
    if not L: return {}
    L = sorted(L); r = np.array([x[3] for x in L]); eq = np.cumsum(r); dd = (np.maximum.accumulate(eq) - eq).max()
    yrs = {}
    for x in L:
        y = 1970 + int(x[0] / 365.25); yrs.setdefault(y, []).append(x[3])
    days = len(set(x[0] for x in L))
    return {'trades': len(L), 'din': days, 'win%': round((r > 0).mean() * 100, 1), 'avg%': round(r.mean(), 2), 'kul%': round(r.sum(), 1),
            'avgWin%': round(r[r > 0].mean(), 2) if (r > 0).any() else 0, 'avgLoss%': round(r[r <= 0].mean(), 2) if (r <= 0).any() else 0,
            'maxDD%': round(dd, 1), 'saal': {y: f"{len(a)}t {np.mean(a):+.2f}% {np.mean(np.array(a) > 0) * 100:.0f}%jeet" for y, a in sorted(yrs.items())}}
OUT = {}
for k, L in CAND.items():
    OUT[k] = {'sab': stats(L)}
    by = {}
    for x in L: by.setdefault(x[0], []).append(x)
    for K in (1, 2):
        pick = []
        for d, a in by.items():
            a.sort(key=lambda x: (x[1], -x[2])); pick += a[:K]
        OUT[k][f'roz top {K}'] = stats(pick)
print('RESULT2 ' + json.dumps(OUT))
for k, v in OUT.items():
    for kk, s in v.items(): print(f'{k} | {kk} | {json.dumps(s)}')
