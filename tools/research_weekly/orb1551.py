#!/usr/bin/env python3
"""15/5/1 ORB (Ashish ki Pine script) ka backtest — NSE Nifty 100 + Nifty + BankNifty.
Niyam (script jaisa):
 1) 9:15–9:30 ka High/Low = range.
 2) 5m candle range ke bahar CLOSE ho (9:30 ke baad) → setup. SELL: entry = us 5m mein jo 1m candle range ke neeche close hue unka lowest low − 0.03%
    (warna 5m low); SL = aakhri 1m swing high (pivot 3/2) agar entry se upar, warna 5m high, + 0.03%. BUY ulta.
 3) Pending stop order. Agla koi 5m close wapas range ke andar → cancel.
 4) T1 = 1R par 50% booking, SL cost par; baaki 1m swing se trail. 15:15 par sab band.
 5) Din mein 1 trade (counter trade OFF). Kharcha 0.1% (round trip), ek 1m candle mein SL + T1 dono → SL pehle.
Data: yfinance 1m (pichhle ~29 din, 7-7 din ke tukde) = ASLI; 5m (60 din) = andaza (5m ko hi "1m" maan kar).
"""
import json, os, re, sys, time
import numpy as np, pandas as pd, yfinance as yf

HERE = os.path.dirname(os.path.abspath(__file__))
n50 = json.load(open(os.path.join(HERE, '..', 'nse_symbols.json')))['n50']
src = open(os.path.join(HERE, '..', 'intraday', 'paper.py')).read()
nx = re.search(r"nx='([^']+)'", src).group(1).split()
SY = list(dict.fromkeys(n50 + [x for x in nx if x not in n50]))
IDX = {'^NSEI': 'NIFTY', '^NSEBANK': 'BANKNIFTY'}
COST = 0.10

def ist(df):
    if df is None or df.empty: return None
    if hasattr(df.columns, 'levels'): df.columns = df.columns.get_level_values(0)
    df = df[['Open', 'High', 'Low', 'Close']].dropna(); df = df[df.Close > 0]
    if df.index.tz is None: df.index = df.index.tz_localize('UTC')
    df.index = df.index.tz_convert('Asia/Kolkata').tz_localize(None)
    m = df.index.hour * 60 + df.index.minute
    return df[(m >= 555) & (m < 930)]

def dl1m(tk):
    parts = []; end = pd.Timestamp.now(tz='UTC').normalize() + pd.Timedelta(days=1)
    for k in range(5):
        e = end - pd.Timedelta(days=7 * k); s = e - pd.Timedelta(days=7)
        if (end - s).days > 29: s = end - pd.Timedelta(days=29)
        if s >= e: break
        try: parts.append(yf.download(tk, start=s.strftime('%Y-%m-%d'), end=e.strftime('%Y-%m-%d'), interval='1m', auto_adjust=False, progress=False))
        except Exception as ex: print('1m err', tk, ex)
    parts = [ist(p) for p in parts if p is not None and len(p)]
    parts = [p for p in parts if p is not None]
    if not parts: return None
    d = pd.concat(parts).sort_index(); return d[~d.index.duplicated()]

def dl5m(tk):
    try: return ist(yf.download(tk, period='60d', interval='5m', auto_adjust=False, progress=False))
    except Exception as ex: print('5m err', tk, ex); return None

def run_day(d, step, P, nifty_dir=None):
    """d: ek din ke bars (index time). step = bar minutes (1 ya 5). P = settings. return list of trades (pct, R, dir, entry time)"""
    t = d.index; mins = t.hour * 60 + t.minute; O, H, L, C = (d[c].values for c in ['Open', 'High', 'Low', 'Close'])
    n = len(d); orm = (mins >= 555) & (mins < 570)
    if orm.sum() < max(2, 15 // step - 1): return []
    orH, orL = H[orm].max(), L[orm].min(); buf = P['buf'] / 100
    st = 0; dr = 0; e = sl = t1 = trail = fill = None; t1done = False; trades = []; ntr = 0; lastdir = 0
    outLo = outHi = None; b5H = b5L = None; lastPH = lastPL = None; bk = None; pv = P['pv']
    for i in range(n):
        m = mins[i]
        # pivot (3 left / 2 right) confirm at i (bar i-2)
        j = i - 2
        if j - 3 >= 0:
            if H[j] == H[j - 3:i + 1].max(): lastPH = H[j]
            if L[j] == L[j - 3:i + 1].min(): lastPL = L[j]
        if m < 570: continue
        b = m // 5
        if b != bk: bk = b; b5H, b5L = H[i], L[i]; outLo = outHi = None
        else: b5H, b5L = max(b5H, H[i]), min(b5L, L[i])
        if C[i] < orL: outLo = L[i] if outLo is None else min(outLo, L[i])
        if C[i] > orH: outHi = H[i] if outHi is None else max(outHi, H[i])
        b5close = (m + step) % 5 == 0
        eod = m >= P['eod']
        # pending fill
        if st in (1, 2):
            if eod: st = 4; continue
            hit = (L[i] <= e) if dr < 0 else (H[i] >= e)
            if hit and not eod:
                fill = min(O[i], e) if dr < 0 else max(O[i], e)
                st = 3; t1done = False; trail = sl; ntr += 1; lastdir = dr; et = t[i]; half = None
                # same bar SL?
        if st == 3:
            # SL / trail first, then T1 (conservative)
            stop = trail if t1done else sl
            if (dr < 0 and H[i] >= stop) or (dr > 0 and L[i] <= stop):
                ex = max(O[i], stop) if dr < 0 else min(O[i], stop)
                rest = dr * (ex - fill) / fill * 100
                pct = (0.5 * half + 0.5 * rest) if t1done else rest
                trades.append((pct - COST, pct / (abs(fill - sl) / fill * 100), dr, et)); st = 4 if not (P['ctr'] and pct < 0 and ntr < 2) else 0
                continue
            if not t1done and P['t1'] > 0 and ((dr < 0 and L[i] <= t1) or (dr > 0 and H[i] >= t1)):
                t1done = True; half = dr * (t1 - fill) / fill * 100; trail = fill
            if t1done and P['trail']:
                if dr < 0 and lastPH is not None: trail = min(trail, lastPH * (1 + buf))
                if dr > 0 and lastPL is not None: trail = max(trail, lastPL * (1 - buf))
            if eod:
                rest = dr * (C[i] - fill) / fill * 100
                pct = (0.5 * half + 0.5 * rest) if t1done else rest
                trades.append((pct - COST, pct / (abs(fill - sl) / fill * 100), dr, et)); st = 4; continue
        if st in (1, 2) and b5close and P['cancel']:
            if (dr < 0 and C[i] >= orL) or (dr > 0 and C[i] <= orH): st = 0
        if st == 0 and b5close and not eod and m < P['last_entry']:
            okS = P['dir'] != 'L' and (ntr == 0 or lastdir == 1); okL = P['dir'] != 'S' and (ntr == 0 or lastdir == -1)
            if nifty_dir is not None and P['nf']:
                nd = nifty_dir.get(t[i]);  # +1 / -1
                if nd == 1: okS = False
                if nd == -1: okL = False
            if C[i] < orL and okS:
                ee = (outLo if outLo is not None else b5L) * (1 - buf); sw = lastPH if (lastPH is not None and lastPH > ee) else b5H; ss = sw * (1 + buf); r = ss - ee
                if r > 0 and (P['maxsl'] == 0 or r / ee * 100 <= P['maxsl']) and (P['minsl'] == 0 or r / ee * 100 >= P['minsl']):
                    st, dr, e, sl, t1 = 1, -1, ee, ss, ee - r * P['t1'] if P['t1'] > 0 else -1e18
            elif C[i] > orH and okL:
                ee = (outHi if outHi is not None else b5H) * (1 + buf); sw = lastPL if (lastPL is not None and lastPL < ee) else b5L; ss = sw * (1 - buf); r = ee - ss
                if r > 0 and (P['maxsl'] == 0 or r / ee * 100 <= P['maxsl']) and (P['minsl'] == 0 or r / ee * 100 >= P['minsl']):
                    st, dr, e, sl, t1 = 2, 1, ee, ss, ee + r * P['t1'] if P['t1'] > 0 else 1e18
    return trades

BASE = dict(buf=0.03, t1=1.0, trail=True, cancel=True, ctr=False, dir='B', maxsl=0, minsl=0, eod=15 * 60 + 15, last_entry=15 * 60, nf=False, pv=(3, 2))
VAR = [('A  SCRIPT JAISA (default)', {}),
       ('B  + Counter trade ON (loss ke baad ulti disha 1 aur)', {'ctr': True}),
       ('C  entry sirf 11:00 tak', {'last_entry': 11 * 60}),
       ('D  entry sirf 10:30 tak', {'last_entry': 10 * 60 + 30}),
       ('E  + Nifty ki disha mein hi', {'nf': True}),
       ('F  + Max SL 0.6%', {'maxsl': 0.6}),
       ('G  + SL 0.25%–0.8% ke beech', {'minsl': 0.25, 'maxsl': 0.8}),
       ('H  T1 = 1.5R', {'t1': 1.5}),
       ('I  T1 = 2R', {'t1': 2.0}),
       ('J  T1 nahi, sirf trail (swing)', {'t1': 0}),
       ('K  sirf BUY', {'dir': 'L'}),
       ('L  sirf SELL', {'dir': 'S'}),
       ('M  COMBO: Nifty disha + 11:00 tak + SL 0.25–0.8%', {'nf': True, 'last_entry': 11 * 60, 'minsl': 0.25, 'maxsl': 0.8}),
       ('N  COMBO + T1 1.5R', {'nf': True, 'last_entry': 11 * 60, 'minsl': 0.25, 'maxsl': 0.8, 't1': 1.5})]

def ndir_map(nf):
    """Nifty: din ke open se abhi upar = +1, neeche = -1 (har bar time ke liye)"""
    M = {}
    if nf is None: return M
    for dk, g in nf.groupby(nf.index.normalize()):
        o = g.Open.iloc[0]
        for tt, c in g.Close.items(): M[tt] = 1 if c > o else -1
    return M

def stat(T, label):
    if not T: print(f'  {label:52} | koi trade nahi'); return
    df = pd.DataFrame(T, columns=['pct', 'R', 'd', 't'])
    days = df.t.dt.normalize().nunique(); dd = (df.pct.cumsum().cummax() - df.pct.cumsum()).max()
    g = df.pct[df.pct > 0].sum(); l = -df.pct[df.pct < 0].sum()
    mid = df.t.min() + (df.t.max() - df.t.min()) / 2; a, b = df[df.t < mid], df[df.t >= mid]
    print(f"  {label:52} | n={len(df):4} ({len(df) / max(1, days):4.1f}/din) jeet {(df.pct > 0).mean() * 100:3.0f}% avg {df.pct.mean():+.3f}% ({df.R.mean():+.2f}R) kul {df.pct.sum():+7.1f}% PF {g / l if l else 0:4.2f} | pehla aadha {a.pct.mean():+.3f}% / doosra {b.pct.mean():+.3f}%")

for mode, step, dl in [('1m ASLI (~29 din)', 1, dl1m), ('5m ANDAZA (~60 din)', 5, dl5m)]:
    print(f'\n######## {mode} ########'); t0 = time.time()
    data = {}
    for tk, nm in list(IDX.items()) + [(s + '.NS', s) for s in SY]:
        d = dl(tk)
        if d is not None and len(d) > 100: data[nm] = d
    nf = data.get('NIFTY'); NM = ndir_map(nf)
    print(f'symbols {len(data)} · din {nf.index.normalize().nunique() if nf is not None else 0} · download {time.time() - t0:.0f}s')
    for grp, names in [('STOCKS (Nifty 100)', [k for k in data if k not in IDX.values()]), ('INDEX (Nifty + BankNifty)', [k for k in data if k in IDX.values()])]:
        print(f'\n=== {grp} · {mode} ===')
        for lbl, ch in VAR:
            P = dict(BASE, **ch); T = []
            for nm in names:
                for dk, g in data[nm].groupby(data[nm].index.normalize()):
                    T += run_day(g, step, P, NM if nm != 'NIFTY' else None)
            stat(T, lbl)
    sys.stdout.flush()
print('\nDONE')
