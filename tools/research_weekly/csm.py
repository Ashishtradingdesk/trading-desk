#!/usr/bin/env python3
"""Currency Strength Meter (8 currency) ka BTC aur Gold se rishta — usi candle aur AGLI candle. Daily 10 saal + 1H 2 saal."""
import yfinance as yf, pandas as pd, numpy as np
PAIRS = {'EUR': ('EURUSD=X', 1), 'GBP': ('GBPUSD=X', 1), 'AUD': ('AUDUSD=X', 1), 'NZD': ('NZDUSD=X', 1), 'JPY': ('JPY=X', -1), 'CAD': ('CAD=X', -1), 'CHF': ('CHF=X', -1)}
CUR = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'AUD', 'NZD', 'CAD']

def get(t, per, iv):
    h = yf.Ticker(t).history(period=per, interval=iv, auto_adjust=False)['Close']
    h.index = h.index.tz_convert('UTC').tz_localize(None) if h.index.tz is not None else h.index
    return h[h > 0]

def build(per, iv, norm):
    V = {}
    for c, (t, s) in PAIRS.items():
        x = get(t, per, iv); V[c] = x if s == 1 else 1 / x   # currency ki keemat USD mein
    A = {'BTC': get('BTC-USD', per, iv), 'Gold': get('GC=F', per, iv)}
    if norm:
        V = {k: v.groupby(v.index.normalize()).last() for k, v in V.items()}; A = {k: v.groupby(v.index.normalize()).last() for k, v in A.items()}
    F = pd.DataFrame(V).dropna(); F['USD'] = 1.0
    R = np.log(F).diff() * 100
    S = R.sub(R[CUR].mean(axis=1), axis=0)[CUR]          # strength = currency ka return − sab 8 ka average
    P = pd.DataFrame(A)
    return S.dropna(), P

def study(S, P, lbl, k_next):
    print(f'\n=========== {lbl} ({S.index.min().date()} → {S.index.max().date()}, {len(S)} candle) ===========')
    for a in ['BTC', 'Gold']:
        p = P[a].dropna(); r = np.log(p).diff() * 100; nx = (np.log(p.shift(-k_next)) - np.log(p)) * 100
        d = S.join(r.rename('r'), how='inner').join(nx.rename('nx'), how='inner').dropna()
        same = ' '.join(f"{c} {d[c].corr(d.r):+.2f}" for c in CUR); nxt = ' '.join(f"{c} {d[c].corr(d.nx):+.3f}" for c in CUR)
        print(f'{a:5} USI candle corr: {same}')
        print(f'{a:5} AGLI candle corr: {nxt}')
        # sabse taakatwar / kamzor currency ke hisaab se agli candle
        top = d[CUR].idxmax(axis=1); bot = d[CUR].idxmin(axis=1); base = d.nx.mean(); up0 = (d.nx > 0).mean() * 100
        cut = d.index.min() + (d.index.max() - d.index.min()) * 0.6
        rows = []
        for nm, m in [('USD sabse taakatwar', top == 'USD'), ('USD sabse kamzor', bot == 'USD'), ('JPY/CHF top (darr / risk-off)', top.isin(['JPY', 'CHF'])),
                      ('AUD/NZD top (josh / risk-on)', top.isin(['AUD', 'NZD'])), ('JPY/CHF sabse kamzor', bot.isin(['JPY', 'CHF']))]:
            x = d.nx[m]; tr, te = x[x.index < cut], x[x.index >= cut]
            us = d.r[m].mean()
            rows.append(f'   {nm:30} n={len(x):5} usi candle {us:+.2f}% | agli: avg {x.mean():+.3f}% upar {(x > 0).mean() * 100:.0f}% (train {tr.mean():+.3f} / test {te.mean():+.3f})')
        print(f'{a:5} base agli candle avg {base:+.3f}% upar {up0:.0f}%'); print('\n'.join(rows))

S, P = build('10y', '1d', True); study(S, P, 'DAILY', 1)
S, P = build('730d', '1h', False); study(S, P, '1H', 1)
print('\nDONE')
