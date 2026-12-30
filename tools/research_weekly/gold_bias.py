#!/usr/bin/env python3
"""Subah ka Gold bias Dollar ke hisaab se? — 09:00 IST (03:30 UTC, MCX open) par jo pata hai, usse aaj Gold ki disha.
Outcome: Gold 09:00→17:00 IST (Asia+London) aur 09:00→23:30 IST (pura MCX din). 1H data ~730 din. Train 60% / Test 40%.
"""
import yfinance as yf, pandas as pd, numpy as np

def get(t):
    h = yf.Ticker(t).history(period='730d', interval='1h', auto_adjust=False)
    h.index = h.index.tz_convert('UTC').tz_localize(None)
    return h[['Open', 'High', 'Low', 'Close']].replace(0, np.nan).dropna()

G, X = get('GC=F'), get('DX-Y.NYB')
gc, xc = G['Close'], X['Close']
def at(s, ts, tol='2h'):
    """ts ya usse pehle ka sabse nazdeek close (tol ke andar)"""
    i = s.index.searchsorted(ts, side='right') - 1
    if i < 0 or ts - s.index[i] > pd.Timedelta(tol): return np.nan
    return float(s.iloc[i])

days = sorted(set(G.index.normalize()))
rows = []
for d in days:
    if d.weekday() >= 5: continue
    t0 = d + pd.Timedelta(hours=3, minutes=30)          # 09:00 IST
    t1 = d + pd.Timedelta(hours=11, minutes=30)         # 17:00 IST
    t2 = d + pd.Timedelta(hours=18)                     # 23:30 IST (MCX band)
    py = d - pd.Timedelta(days=3 if d.weekday() == 0 else 1)
    g0, g1, g2 = at(gc, t0), at(gc, t1), at(gc, t2)
    x0 = at(xc, t0)
    x_24 = at(xc, t0 - pd.Timedelta(days=3 if d.weekday() == 0 else 1), '3h')     # kal 09:00 IST
    x_us0, x_us1 = at(xc, py + pd.Timedelta(hours=13, minutes=30)), at(xc, py + pd.Timedelta(hours=20, minutes=30))  # kal US session (7PM–2AM IST)
    x_as = at(xc, d - pd.Timedelta(hours=1), '3h')        # raat 23:00 UTC (4:30 IST) -> subah 9 tak Asia
    g_24 = at(gc, t0 - pd.Timedelta(days=3 if d.weekday() == 0 else 1), '3h')
    g_as = at(gc, d - pd.Timedelta(hours=1), '3h')
    # DXY 1H EMA20 trend subah
    xs = xc[xc.index <= t0].iloc[-60:]
    if len(xs) < 30: continue
    e20 = xs.ewm(span=20, adjust=False).mean(); e50 = xs.ewm(span=50, adjust=False).mean()
    r = dict(d=d, g_day=(g1 / g0 - 1) * 100, g_full=(g2 / g0 - 1) * 100,
             x24=(x0 / x_24 - 1) * 100, xus=(x_us1 / x_us0 - 1) * 100, xas=(x0 / x_as - 1) * 100,
             g24=(g0 / g_24 - 1) * 100, gas=(g0 / g_as - 1) * 100,
             xtr=1 if (xs.iloc[-1] < e20.iloc[-1] < e50.iloc[-1]) else (-1 if xs.iloc[-1] > e20.iloc[-1] > e50.iloc[-1] else 0))
    rows.append(r)
D = pd.DataFrame(rows).set_index('d').replace([np.inf, -np.inf], np.nan)
D = D.dropna(subset=['g_day', 'g_full'])
cut = D.index.min() + (D.index.max() - D.index.min()) * 0.6
print(f'Din: {len(D)} ({D.index.min().date()} → {D.index.max().date()}) · test shuru {cut.date()}')
print(f"BASE: Gold 9→17 IST avg {D.g_day.mean():+.3f}% upar {(D.g_day > 0).mean() * 100:.0f}% | 9→23:30 avg {D.g_full.mean():+.3f}% upar {(D.g_full > 0).mean() * 100:.0f}%")

def test(name, bias):
    """bias: +1 = Gold BUY bias, -1 = SELL bias, 0 = koi bias nahi. Nateeja: bias ki disha mein Gold ka move."""
    b = bias.reindex(D.index).fillna(0); m = b != 0
    out = []
    for col, lbl in [('g_day', '9→17'), ('g_full', '9→23:30')]:
        y = D[col] * b
        s = []
        for nm, mm in [('SAB', m), ('TRAIN', m & (D.index < cut)), ('TEST', m & (D.index >= cut))]:
            v = y[mm].dropna()
            s.append(f"{nm} n={len(v):3} sahi {(v > 0).mean() * 100 if len(v) else 0:3.0f}% avg {v.mean() if len(v) else 0:+.3f}%")
        out.append(f'{lbl}: ' + ' | '.join(s))
    bu = b[m]; print(f"\n{name}  [BUY bias {int((bu > 0).sum())} din, SELL bias {int((bu < 0).sum())} din]")
    for o in out: print('   ' + o)
    for side, sg in [('BUY', 1), ('SELL', -1)]:
        mm = b == sg
        if mm.sum() >= 10:
            v = D.g_day[mm] * sg; vt = v[v.index >= cut]
            print(f"   sirf {side} bias: n={mm.sum()} sahi {(v > 0).mean() * 100:.0f}% avg {v.mean():+.3f}% (test {vt.mean() if len(vt) else 0:+.3f}%, n={len(vt)})")

sgn = lambda s: np.sign(s).astype(float)
for col, nm in [('x24', 'Dollar pichhle 24 ghante'), ('xus', 'Dollar kal raat US session (7PM–2AM IST)'), ('xas', 'Dollar subah Asia (4:30–9 IST)')]:
    q = D[col].abs().quantile(.5)
    test(f'B {nm}: gira → Gold BUY, chadha → SELL (sab din)', -sgn(D[col]))
    test(f'B {nm}: sirf bada move (>{q:.2f}%)', (-sgn(D[col])).where(D[col].abs() > q, 0))
    test(f'B {nm}: ULTA (Dollar chadha → Gold BUY), bada move', (sgn(D[col])).where(D[col].abs() > q, 0))
test('B DXY 1H trend subah (EMA20<EMA50 neeche → BUY)', D.xtr.astype(float))
# Gold ki taakat (divergence) pichhle 24 ghante
q1, q2 = D.x24.abs().quantile(.5), D.g24.abs().quantile(.3)
test('B Divergence 24h: Dollar⬆ + Gold⬆ → BUY · Dollar⬇ + Gold⬇ → SELL', pd.Series(np.where((D.x24 > 0) & (D.g24 > 0), 1, np.where((D.x24 < 0) & (D.g24 < 0), -1, 0)), index=D.index))
print(f'THRESH dollar {q1:.3f}% gold {q2:.3f}%')
for xt,gt in [(0.2,0.1),(0.2,0.2),(0.25,0.15),(0.3,0.1),(0.15,0.1)]:
    test(f'B Divergence fixed Dollar>{xt}% Gold>{gt}%', pd.Series(np.where((D.x24 > xt) & (D.g24 > gt), 1, np.where((D.x24 < -xt) & (D.g24 < -gt), -1, 0)), index=D.index))
test('B Divergence 24h (bada): Dollar >med + Gold >0.3q', pd.Series(np.where((D.x24 > q1) & (D.g24 > q2), 1, np.where((D.x24 < -q1) & (D.g24 < -q2), -1, 0)), index=D.index))
test('B Sirf Gold ka 24h momentum (Dollar nahi) — tulna ke liye', sgn(D.g24))
test('B Sirf Gold ka 24h ULTA (mean reversion) — tulna ke liye', -sgn(D.g24))
# Score: teeno Dollar cheezein ek saath
sc = -sgn(D.x24) - sgn(D.xus) - sgn(D.xas) + D.xtr
test('B Dollar SCORE (24h + US + Asia + trend) ≥ +3 → BUY, ≤ −3 → SELL', pd.Series(np.where(sc >= 3, 1, np.where(sc <= -3, -1, 0)), index=D.index))
test('B Dollar SCORE ≥ +2 / ≤ −2', pd.Series(np.where(sc >= 2, 1, np.where(sc <= -2, -1, 0)), index=D.index))
print('\nDONE')
