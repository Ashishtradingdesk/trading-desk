#!/usr/bin/env python3
"""Intraday strategies ka backtest — Nifty 500, 5 min candles (Yahoo: sirf pichhle ~60 din milte hain).
Har strategy: sab signal + roz top 1 / top 2. Kharcha 0.1% (intraday). Exit: SL / Target / 3:15 baje."""
import json, sys, time, urllib.request
import numpy as np, pandas as pd, yfinance as yf
COST = 0.1
L = json.load(urllib.request.urlopen('https://raw.githubusercontent.com/Ashishtradingdesk/trading-desk/data/yf/_n500.json'))['l']
syms = [x['s'] for x in L]
def dl(tk):
    df = yf.download(tk, period='60d', interval='5m', group_by='ticker', auto_adjust=False, threads=True, progress=False)
    return df
def days_of(x):
    x = x.dropna().copy()
    if x.empty: return {}
    x.index = x.index.tz_convert('Asia/Kolkata')
    out = {}
    for d, g in x.groupby(x.index.date):
        g = g[(g.index.time >= pd.Timestamp('09:15').time()) & (g.index.time <= pd.Timestamp('15:25').time())]
        if len(g) >= 60:
            out[d] = (g.index.time, g['Open'].values.astype(float), g['High'].values.astype(float), g['Low'].values.astype(float), g['Close'].values.astype(float), g['Volume'].values.astype(float))
    return out
NF = {}
try:
    nx = yf.download('^NSEI', period='60d', interval='5m', auto_adjust=False, progress=False)
    if hasattr(nx.columns, 'levels'): nx.columns = nx.columns.get_level_values(0)
    NF = days_of(nx)
except Exception as e:
    print('nifty err', e)
T915 = pd.Timestamp('09:30').time(); T11 = pd.Timestamp('11:00').time(); T1030 = pd.Timestamp('10:30').time(); T1515 = pd.Timestamp('15:15').time()
def sim(t, h, l, c, k0, side, e, sl, tg):
    """k0 ke baad se: SL pehle (agar ek hi candle mein dono), phir target, warna 3:15 close."""
    for k in range(k0, len(c)):
        if side > 0:
            if l[k] <= sl: return (sl - e) / e * 100
            if tg and h[k] >= tg: return (tg - e) / e * 100
        else:
            if h[k] >= sl: return (e - sl) / e * 100
            if tg and l[k] <= tg: return (e - tg) / e * 100
        if t[k] >= T1515: return side * (c[k] - e) / e * 100
    return side * (c[-1] - e) / e * 100
R = {}
def add(name, d, rank, pct, risk):
    R.setdefault(name, []).append((d, rank, pct - COST, (pct - COST) / risk if risk else 0))
for i in range(0, len(syms), 60):
    ch = syms[i:i + 60]; tk = [s + '.NS' for s in ch]
    try: df = dl(tk)
    except Exception as e: print('dl err', e); continue
    for s, tkr in zip(ch, tk):
        try: D = days_of(df[tkr])
        except Exception: continue
        ds = sorted(D)
        if len(ds) < 12: continue
        v15h, dclose = [], []
        for j, d in enumerate(ds):
            t, o, h, l, c, v = D[d]
            if c[-1] < 100: dclose.append(c[-1]); v15h.append(v[:3].sum()); continue
            if j < 10: dclose.append(c[-1]); v15h.append(v[:3].sum()); continue
            pt, po, ph, pl, pc_, pv = D[ds[j - 1]]; pc = pc_[-1]; PDH, PDL = ph.max(), pl.min()
            nf = NF.get(d); nup = None
            if nf is not None: nup = nf[4][2] > nf[1][0]  # Nifty 9:30 tak upar?
            v15 = v[:3].sum(); rv = v15 / (np.mean(v15h[-10:]) or 1); sma20 = np.mean(dclose[-20:]) if len(dclose) >= 20 else None
            gap = o[0] / pc - 1
            # I1 ORB 15 min
            rh, rl = h[:3].max(), l[:3].min(); risk = (rh - rl) / rh * 100
            if .3 <= risk <= 2:
                for k in range(3, len(c)):
                    if t[k] > T11: break
                    if h[k] > rh and (nup is None or nup):
                        e = max(rh, o[k])
                        for nm, tg in (('1R', e + (rh - rl)), ('2R', e + 2 * (rh - rl)), ('EOD', None)):
                            add('I1 ORB 15min BUY (Nifty upar) T=' + nm, d, -rv, sim(t, h, l, c, k, 1, e, rl, tg), risk)
                        break
                    if l[k] < rl and (nup is None or not nup):
                        e = min(rl, o[k])
                        for nm, tg in (('1R', e - (rh - rl)), ('2R', e - 2 * (rh - rl)), ('EOD', None)):
                            add('I1 ORB 15min SELL (Nifty neeche) T=' + nm, d, -rv, sim(t, h, l, c, k, -1, e, rh, tg), risk)
                        break
            # I2 Gap and Go: gap > 1%, pehli candle usi disha, uske High/Low toote (10:30 tak)
            if abs(gap) > .01:
                sd = 1 if gap > 0 else -1
                if sd * (c[0] - o[0]) > 0:
                    lv, sl = (h[0], l[0]) if sd > 0 else (l[0], h[0]); rk = abs(lv - sl) / lv * 100
                    if .2 <= rk <= 3:
                        for k in range(1, len(c)):
                            if t[k] > T1030: break
                            if (sd > 0 and h[k] > lv) or (sd < 0 and l[k] < lv):
                                e = lv
                                for nm, m in (('1R', 1), ('2R', 2), ('EOD', 0)):
                                    add('I2 Gap&Go ' + ('BUY' if sd > 0 else 'SELL') + ' T=' + nm, d, -abs(gap) * rv, sim(t, h, l, c, k, sd, e, sl, e + sd * m * abs(e - sl) if m else None), rk)
                                break
            # I3 PDH/PDL break: 9:30 ke baad pehli 5m close PDH ke upar, us candle ka vol > 3x kal ki avg candle
            avgv = pv.mean() or 1
            for k in range(3, len(c)):
                if t[k] > T11: break
                if c[k] > PDH and c[k - 1] <= PDH and v[k] > 3 * avgv:
                    e, sl = c[k], l[k]; rk = (e - sl) / e * 100
                    if .2 <= rk <= 2:
                        for nm, m in (('1R', 1), ('2R', 2), ('EOD', 0)):
                            add('I3 PDH break + 3x vol BUY T=' + nm, d, -v[k] / avgv, sim(t, h, l, c, k + 1, 1, e, sl, e + m * (e - sl) if m else None), rk)
                    break
                if c[k] < PDL and c[k - 1] >= PDL and v[k] > 3 * avgv:
                    e, sl = c[k], h[k]; rk = (sl - e) / e * 100
                    if .2 <= rk <= 2:
                        for nm, m in (('1R', 1), ('2R', 2), ('EOD', 0)):
                            add('I3 PDL break + 3x vol SELL T=' + nm, d, -v[k] / avgv, sim(t, h, l, c, k + 1, -1, e, sl, e - m * (sl - e) if m else None), rk)
                    break
            # I4 Gap-fill: uptrend (close > 20-din avg) mein gap down > 1.5%, 9:20–11:00 pehli hari candle close par BUY, SL din ka Low, Target kal ka close
            if sma20 and pc > sma20 and gap < -.015:
                for k in range(1, len(c)):
                    if t[k] > T11: break
                    if c[k] > o[k]:
                        e = c[k]; sl = l[:k + 1].min(); rk = (e - sl) / e * 100
                        if .2 <= rk <= 4 and pc > e:
                            add('I4 Gap-fill BUY (uptrend, gap down) T=kal ka close', d, gap, sim(t, h, l, c, k + 1, 1, e, sl, pc), rk)
                        break
            dclose.append(c[-1]); v15h.append(v15)
    print('done', i + len(ch)); time.sleep(1)
def st(A):
    if not A: return {}
    A = sorted(A); p = np.array([x[2] for x in A]); r = np.array([x[3] for x in A]); eq = np.cumsum(p); dd = (np.maximum.accumulate(eq) - eq).max()
    return {'trades': len(A), 'din': len(set(x[0] for x in A)), 'win%': round((p > 0).mean() * 100, 1), 'avg%': round(p.mean(), 3), 'avgR': round(r.mean(), 3), 'kul%': round(p.sum(), 1), 'maxDD%': round(dd, 1)}
OUT = {}
for k, A in sorted(R.items()):
    by = {}
    for x in A: by.setdefault(x[0], []).append(x)
    OUT[k] = {'sab': st(A)}
    for K in (1, 2):
        pk = []
        for d, a in by.items(): a.sort(key=lambda x: x[1]); pk += a[:K]
        OUT[k]['top%d' % K] = st(pk)
print('RESULT3 ' + json.dumps(OUT, default=str))
for k, v in OUT.items():
    for kk, s in v.items(): print(f'{k} | {kk} | {json.dumps(s)}')
