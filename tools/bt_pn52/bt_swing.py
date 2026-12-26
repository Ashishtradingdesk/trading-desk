#!/usr/bin/env python3
"""NSE Swing strategy search (daily). Nifty 500, ~5 saal. Kharcha 0.25% per trade (delivery STT + charges).
Har strategy: sab signal + 'roz top 2' (portfolio jaisa, din mein max 2 naye trade). Pichhla 1 saal + saal-wise."""
import json, sys, math, time
import numpy as np
D = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'd.json'))
NIF = D.pop('^NIFTY', None)
COST = 0.25
def ema(a, n):
    k = 2 / (n + 1); o = np.empty_like(a); e = a[0]
    for i in range(len(a)): e = a[i] * k + e * (1 - k) if i else a[i]; o[i] = e
    return o
def sma(a, n):
    c = np.cumsum(np.insert(a, 0, 0)); o = np.full(len(a), np.nan); o[n - 1:] = (c[n:] - c[:-n]) / n; return o
def rsi(c, n):
    d = np.diff(c, prepend=c[0]); u = np.maximum(d, 0); w = np.maximum(-d, 0); o = np.full(len(c), 50.0); au = ad = 0
    for i in range(1, len(c)):
        if i <= n:
            au += u[i] / n; ad += w[i] / n
            if i == n: o[i] = 100 - 100 / (1 + au / ad) if ad else 100
            continue
        au = (au * (n - 1) + u[i]) / n; ad = (ad * (n - 1) + w[i]) / n; o[i] = 100 - 100 / (1 + au / ad) if ad else 100
    return o
def atr(h, l, c, n):
    tr = np.maximum(h - l, np.maximum(abs(h - np.roll(c, 1)), abs(l - np.roll(c, 1)))); tr[0] = h[0] - l[0]; o = np.zeros(len(c)); a = 0
    for i in range(1, len(c)): a = (a * (i - 1) + tr[i]) / i if i <= n else (a * (n - 1) + tr[i]) / n; o[i] = a
    return o
# Nifty trend filter (Nifty > 50 DMA)
NT = {}
if NIF:
    nt = np.array([r[0] for r in NIF]); nc = np.array([r[4] for r in NIF]); n50 = sma(nc, 50)
    for t, c, m in zip(nt, nc, n50): NT[int(t) // 86400] = (not np.isnan(m)) and c > m
P = {}
for s, rows in D.items():
    a = np.array(rows, dtype=float)
    if len(a) < 300: continue
    t, o, h, l, c, v = a.T
    P[s] = dict(t=t.astype(int), o=o, h=h, l=l, c=c, v=v, e20=ema(c, 20), e50=ema(c, 50), s200=sma(c, 200), s5=sma(c, 5), r2=rsi(c, 2), r14=rsi(c, 14), a=atr(h, l, c, 14), v20=sma(v, 20),
                hh20=np.array([h[max(0, i - 20):i].max() if i >= 20 else np.inf for i in range(len(c))]), hh55=np.array([h[max(0, i - 55):i].max() if i >= 55 else np.inf for i in range(len(c))]),
                hh250=np.array([h[max(0, i - 250):i].max() if i >= 250 else np.inf for i in range(len(c))]), rng=h - l)
print('stocks', len(P))
# ---- strategies: sig(p,i) -> dict(score, sl, exit(j)->bool, tp?) or None ; entry next open
def mk_rsi2(lo=10):
    def f(p, i):
        if np.isnan(p['s200'][i]) or p['c'][i] < p['s200'][i] or p['r2'][i] >= lo: return None
        return dict(score=-p['r2'][i], sl=p['c'][i] - 3 * p['a'][i], ex=lambda j: p['c'][j] > p['s5'][j], mh=10)
    return f
def mk_brk55(volx=1.5):
    def f(p, i):
        if np.isnan(p['s200'][i]) or p['c'][i] < p['s200'][i] or p['c'][i] <= p['hh55'][i] or p['c'][i-1] > p['hh55'][i-1]: return None
        if np.isnan(p['v20'][i]) or p['v'][i] < volx * p['v20'][i]: return None
        return dict(score=p['v'][i] / p['v20'][i], sl=p['c'][i] - 2.5 * p['a'][i], ex=lambda j: p['c'][j] < p['e20'][j], mh=60)
    return f
def mk_52w(volx=1.5):
    def f(p, i):
        if p['c'][i] <= p['hh250'][i] or p['c'][i-1] > p['hh250'][i-1] or np.isnan(p['v20'][i]) or p['v'][i] < volx * p['v20'][i]: return None
        return dict(score=p['v'][i] / p['v20'][i], sl=p['c'][i] - 2.5 * p['a'][i], ex=lambda j: p['c'][j] < p['e20'][j], mh=60)
    return f
def mk_pull(rr=2, r=45):
    def f(p, i):
        if not (p['e20'][i] > p['e50'][i] and not np.isnan(p['s200'][i]) and p['e50'][i] > p['s200'][i]): return None
        if not (p['l'][i] <= p['e20'][i] and p['c'][i] > p['e20'][i] and p['c'][i] > p['o'][i] and p['r14'][i] < r + 15 and p['r14'][i-1] < r + 10): return None
        sl = min(p['l'][i - 2:i + 1].min(), p['c'][i] - p['a'][i]); return dict(score=-p['r14'][i], sl=sl, rr=rr, mh=20)
    return f
def mk_nr7():
    def f(p, i):
        if np.isnan(p['s200'][i]) or p['c'][i] < p['s200'][i] or p['e20'][i] < p['e50'][i]: return None
        if p['rng'][i] > p['rng'][i - 6:i].min(): return None
        return dict(score=1, stop_entry=p['h'][i], sl=p['l'][i], rr=2, mh=10)
    return f
def mk_dn3():
    def f(p, i):
        if np.isnan(p['s200'][i]) or p['c'][i] < p['s200'][i]: return None
        if not (p['c'][i] < p['c'][i-1] < p['c'][i-2] < p['c'][i-3]): return None
        return dict(score=(p['c'][i-3] - p['c'][i]) / p['c'][i], sl=p['c'][i] - 3 * p['a'][i], ex=lambda j: p['c'][j] > p['h'][j-1], mh=7)
    return f
def mk_ema():
    def f(p, i):
        if np.isnan(p['s200'][i]) or p['c'][i] < p['s200'][i]: return None
        if not (p['e20'][i] > p['e50'][i] and p['e20'][i-1] <= p['e50'][i-1]): return None
        return dict(score=1, sl=p['c'][i] - 3 * p['a'][i], ex=lambda j: p['e20'][j] < p['e50'][j], mh=120)
    return f
def run(sig, topn=None, nifty=False):
    ev = []
    for s, p in P.items():
        n = len(p['c']); busy = -1
        for i in range(255, n - 1):
            if i <= busy: continue
            g = sig(p, i)
            if not g: continue
            if nifty and not NT.get(int(p['t'][i]) // 86400 + 0, NT.get(int(p['t'][i]) // 86400 - 1, True)): continue
            if 'stop_entry' in g:
                if p['h'][i + 1] <= g['stop_entry']: continue
                e = max(g['stop_entry'], p['o'][i + 1])
            else:
                e = p['o'][i + 1]
            sl = g['sl']
            if sl >= e: continue
            tp = e + g['rr'] * (e - sl) if g.get('rr') else None
            ex = None; j = i + 1
            while j < n and j <= i + g['mh']:
                if p['l'][j] <= sl: ex = min(sl, p['o'][j]) if j > i + 1 else sl; break
                if tp and p['h'][j] >= tp: ex = tp; break
                if g.get('ex') and g['ex'](j): ex = p['c'][j]; break
                j += 1
            if ex is None: j = min(j, n - 1); ex = p['c'][j]
            ev.append((int(p['t'][i]), s, g['score'], (ex - e) / e * 100 - COST, j - i)); busy = j
    if topn:
        by = {}
        for x in ev: by.setdefault(x[0] // 86400, []).append(x)
        ev = [y for d in by.values() for y in sorted(d, key=lambda z: -z[2])[:topn]]
    return ev
def st(T):
    if not T: return None
    n = len(T); r = [x[3] for x in T]; w = sum(1 for x in r if x > 0); gp = sum(x for x in r if x > 0); gl = -sum(x for x in r if x <= 0)
    return n, w / n * 100, sum(r) / n, gp / gl if gl else 99, sum(x[4] for x in T) / n
now = time.time(); Y1 = now - 365 * 86400
S = [('RSI2 pullback <10 (exit close>5SMA)', mk_rsi2(10)), ('RSI2 pullback <5', mk_rsi2(5)), ('55-din breakout + volume 1.5x (exit <20EMA)', mk_brk55(1.5)), ('52-week high breakout + volume 1.5x', mk_52w(1.5)), ('52-week high breakout + volume 2x', mk_52w(2)),
     ('EMA20 pullback (uptrend) T2R', mk_pull(2)), ('EMA20 pullback (uptrend) T3R', mk_pull(3)), ('NR7 breakout (uptrend) T2R', mk_nr7()), ('3 din girawat (SMA200 upar)', mk_dn3()), ('EMA 20/50 cross (SMA200 upar)', mk_ema())]
print(f"\nKharcha {COST}%/trade. 'avg' = har trade ka % (kharche ke baad). Saal = signal ka saal.\n")
for nm, sig in S:
    for topn, nf in [(None, False), (2, False), (2, True)]:
        T = run(sig, topn, nf)
        if not T: continue
        a = st(T); b = st([x for x in T if x[0] >= Y1]); yrs = {}
        for x in T: yrs.setdefault(time.gmtime(x[0]).tm_year, []).append(x[3])
        ys = ' '.join(f"{y}:{np.mean(v):+.2f}%({len(v)})" for y, v in sorted(yrs.items()))
        lab = nm + (' | roz top 2' if topn else ' | sab signal') + (' + Nifty>50DMA' if nf else '')
        print(f"{lab:68s} 5y: {a[0]:5d} tr win {a[1]:.0f}% avg {a[2]:+.2f}% PF {a[3]:.2f} hold {a[4]:.1f}d || 1 saal: " + (f"{b[0]} tr win {b[1]:.0f}% avg {b[2]:+.2f}% PF {b[3]:.2f}" if b else '-') + f"\n      saal-wise: {ys}")
