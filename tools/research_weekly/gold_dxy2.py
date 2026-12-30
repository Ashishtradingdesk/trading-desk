#!/usr/bin/env python3
"""Round 2: 'Gold ki taakat / kamzori Dollar ke saamne' (divergence) — daily, weekly, 4H. Train/test.
Idea: Dollar chadha phir bhi Gold chadha = Gold mein asli kharidaar -> aage bhi upar. Ulta: Dollar gira phir bhi Gold gira -> kamzor.
"""
import sys, numpy as np, pandas as pd
sys.path.insert(0, 'tools/research_weekly')
from gold_dxy import get, ema, atr, sim, rep

def both(name, g, sl, cut, **k):
    rep(name + ' · BUY', sim(g, sl.clip(lower=0), **k), cut); rep(name + ' · SELL', sim(g, sl.clip(upper=0), **k), cut)
    rep(name + ' · DONO', sim(g, sl, **k), cut)

dG = get('GC=F', '20y', '1d'); dD = get('DX-Y.NYB', '20y', '1d')
dG.index = dG.index.normalize(); dD.index = dD.index.normalize()
D = dG.join(dD['Close'].rename('DXY'), how='inner'); D = D[D.index >= D.index.max() - pd.Timedelta(days=15 * 365)]; D['A'] = atr(D)
cut = D.index.min() + (D.index.max() - D.index.min()) * 0.6
c, x = D['Close'], D['DXY']; gr = c.pct_change() * 100; xr = x.pct_change() * 100; gE50 = ema(c, 50); z = pd.Series(0, index=D.index)
print('=== DAILY divergence — threshold / hold / exit variations ===  test shuru', cut.date())
for xt in (0.3, 0.5):
    for gt in (0.2, 0.5):
        s = z.mask((xr > xt) & (gr > gt), 1).mask((xr < -xt) & (gr < -gt), -1)
        for nm, K in [('SL1.5/T3 10d', dict(sl_k=1.5, tp_k=3, hold=10, cost=.05)), ('SL2/T4 20d', dict(sl_k=2, tp_k=4, hold=20, cost=.05)), ('sirf 5 din hold', dict(sl_k=50, tp_k=50, hold=5, cost=.05))]:
            both(f'D Dollar>{xt}% + Gold>{gt}% ulta [{nm}]', D, s, cut, **K)
s = z.mask((xr > .3) & (gr > .2) & (c > gE50), 1).mask((xr < -.3) & (gr < -.2) & (c < gE50), -1)
both('D divergence + Gold EMA50 trend [SL1.5/T3 10d]', D, s, cut, sl_k=1.5, tp_k=3, hold=10, cost=.05)
# 3 din ka jod: Dollar 3 din chadha, Gold 3 din chadha
x3, g3 = x.pct_change(3) * 100, c.pct_change(3) * 100
s = z.mask((x3 > .6) & (g3 > .6), 1).mask((x3 < -.6) & (g3 < -.6), -1)
both('D 3-din divergence (Dollar>0.6% & Gold>0.6%)', D, s, cut, sl_k=1.5, tp_k=3, hold=10, cost=.05)

print('\n=== WEEKLY divergence (hafta band = Friday, entry Monday open) ===')
W = D[['Open', 'High', 'Low', 'Close', 'DXY']].resample('W-FRI').agg({'Open': 'first', 'High': 'max', 'Low': 'min', 'Close': 'last', 'DXY': 'last'}).dropna(); W['A'] = atr(W, 10)
wc, wx = W['Close'].pct_change() * 100, W['DXY'].pct_change() * 100; zw = pd.Series(0, index=W.index); cutW = W.index.min() + (W.index.max() - W.index.min()) * 0.6
for xt, gt in [(0, 0), (.5, .5), (1, 1)]:
    s = zw.mask((wx > xt) & (wc > gt), 1).mask((wx < -xt) & (wc < -gt), -1)
    for nm, K in [('1 hafta hold', dict(sl_k=50, tp_k=50, hold=1, cost=.05)), ('2 hafte hold', dict(sl_k=50, tp_k=50, hold=2, cost=.05)), ('SL1/T2 ATR, 4 hafte', dict(sl_k=1, tp_k=2, hold=4, cost=.05))]:
        both(f'W Dollar>{xt}% + Gold>{gt}% ulta [{nm}]', W, s, cutW, **K)
nx = wc.shift(-1)
for nm, cond in [('base (har hafta)', wc.notna()), ('Dollar⬆ + Gold⬆', (wx > 0) & (wc > 0)), ('Dollar⬇ + Gold⬇', (wx < 0) & (wc < 0))]:
    for lbl, m in [('train', W.index < cutW), ('test', W.index >= cutW)]:
        v = nx[cond & m].dropna(); print(f'  {nm:18} {lbl:5} n={len(v):3} agle hafte Gold avg {v.mean():+.2f}% · upar {(v > 0).mean() * 100:.0f}%')

print('\n=== 4H divergence (1H data 730 din se 4H banaya) ===')
G = get('GC=F', '730d', '1h'); X = get('DX-Y.NYB', '730d', '1h')
I = G.join(X['Close'].rename('X'), how='inner')
H4 = I.resample('4h', offset='0h').agg({'Open': 'first', 'High': 'max', 'Low': 'min', 'Close': 'last', 'X': 'last'}).dropna(); H4['A'] = atr(H4)
cut4 = H4.index.min() + (H4.index.max() - H4.index.min()) * 0.6
hc, hx = H4['Close'].pct_change() * 100, H4['X'].pct_change() * 100; z4 = pd.Series(0, index=H4.index)
q = hx.abs().quantile(.7); print(f'  Dollar 4H move threshold {q:.3f}%')
for gt in (0.1, 0.3):
    s = z4.mask((hx > q) & (hc > gt), 1).mask((hx < -q) & (hc < -gt), -1)
    both(f'4H Dollar>{q:.2f}% + Gold>{gt}% ulta [SL1/T2, 6 candle]', H4, s, cut4, sl_k=1, tp_k=2, hold=6, cost=.03)
    both(f'4H Dollar>{q:.2f}% + Gold>{gt}% ulta [SL1.5/T3, 12 candle]', H4, s, cut4, sl_k=1.5, tp_k=3, hold=12, cost=.03)
print('\nDONE')
