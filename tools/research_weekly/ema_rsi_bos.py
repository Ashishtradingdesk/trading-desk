#!/usr/bin/env python3
"""Ashish ka Pine combo: S1 EMA200+RSI · S2 BOS+FVG — backtest (script ke default jaisa).
S1: close > EMA200 aur RSI14 > 60 (pehli candle) → BUY at close; ulta (< EMA200, RSI < 40) → SELL. SL = aakhri swing low/high (pivot 3), warna 7 candle ka low/high. TP 2R.
S2: BOS = close aakhri (na tooti) swing high (pivot 3) ke upar; BOS ke ±2 candle mein bullish FVG (low > high[2]) → BUY at BOS close. SL = aakhri swing low (warna 10 candle low). TP 2R.
Sab trade alag-alag (ek saath kai chal sakte — script default). 100 candle ke baad time exit. Ek candle mein SL + TP dono → SL.
Net R = gross R − kharcha (crypto 0.1%, NSE intraday 0.1%, NSE daily 0.25%) / risk%.  Train 60% / Test 40% (samay se).
Usage: ema_rsi_bos.py crypto | nse
"""
import io, sys, json, os, re, time, zipfile, urllib.request
import numpy as np, pandas as pd

MODE = sys.argv[1] if len(sys.argv) > 1 else 'crypto'

def ema(x, n):
    a = 2 / (n + 1); o = np.empty(len(x)); o[0] = x[0]
    for i in range(1, len(x)): o[i] = a * x[i] + (1 - a) * o[i - 1]
    return o

def rsi(c, n=14):
    d = np.diff(c, prepend=c[0]); up = np.where(d > 0, d, 0.0); dn = np.where(d < 0, -d, 0.0)
    au = pd.Series(up).ewm(alpha=1 / n, adjust=False).mean().values; ad = pd.Series(dn).ewm(alpha=1 / n, adjust=False).mean().values
    return 100 - 100 / (1 + au / np.where(ad == 0, 1e-12, ad))

def pivots(H, L, p):
    """i par confirm hone wale pivot: ph[i] = H[i-p] agar wo [i-2p, i] mein sabse ooncha"""
    n = len(H); ph = np.full(n, np.nan); pl = np.full(n, np.nan)
    for i in range(2 * p, n):
        j = i - p; wh = H[j - p:i + 1]; wl = L[j - p:i + 1]
        if H[j] == wh.max() and (wh[p + 1:] < H[j]).all(): ph[i] = H[j]
        if L[j] == wl.min() and (wl[p + 1:] > L[j]).all(): pl[i] = L[j]
    return ph, pl

def sim(O, H, L, C, i, isbuy, e, sl, rr, maxb=100):
    """bar i par entry e (trade i+1 se check). return (R gross, risk%)"""
    risk = abs(e - sl)
    if risk <= 0: return None
    tp = e + rr * risk if isbuy else e - rr * risk; n = len(C)
    for j in range(i + 1, min(n, i + maxb + 1)):
        hs = L[j] <= sl if isbuy else H[j] >= sl; ht = H[j] >= tp if isbuy else L[j] <= tp
        if hs: return (-1.0, risk / e * 100, 'SL')
        if ht: return (rr, risk / e * 100, 'TP')
        if j - i >= maxb: return (((C[j] - e) if isbuy else (e - C[j])) / risk, risk / e * 100, 'TX')
    return None  # abhi chalu — gine nahi

def run(df, P):
    O, H, L, C = (df[c].values.astype(float) for c in ['o', 'h', 'l', 'c']); n = len(C); T = df.index
    E = ema(C, 200); R = rsi(C); out = []
    ph, pl = pivots(H, L, 3)
    if P['s'] == 'S1':
        lastPH = lastPL = np.nan; prevL = prevS = False
        for i in range(n):
            if not np.isnan(ph[i]): lastPH = ph[i]
            if not np.isnan(pl[i]): lastPL = pl[i]
            if i < 210: continue
            lg = C[i] > E[i] and R[i] > P['rb']; sh = C[i] < E[i] and R[i] < P['rs']
            if lg and not prevL and P['dir'] != 'S':
                sl = L[i - 1] if P['slt'] == 'prev' else lastPL
                if np.isnan(sl) or sl >= C[i]: sl = L[i - 6:i + 1].min()
                if sl < C[i]:
                    r = sim(O, H, L, C, i, True, C[i], sl, P['rr'])
                    if r: out.append((T[i], 1) + r)
            if sh and not prevS and P['dir'] != 'L':
                sl = H[i - 1] if P['slt'] == 'prev' else lastPH
                if np.isnan(sl) or sl <= C[i]: sl = H[i - 6:i + 1].max()
                if sl > C[i]:
                    r = sim(O, H, L, C, i, False, C[i], sl, P['rr'])
                    if r: out.append((T[i], -1) + r)
            prevL, prevS = lg, sh
        return out
    # ---------- S2 BOS + FVG ----------
    swH = swL = np.nan; swHb = swLb = True
    bF = sF = -10 ** 9; bTop = bSL = sBot = sSL = np.nan
    bBos = sBos = -10 ** 9; bDone = sDone = True; bBosSL = sBosSL = np.nan
    wB = wS = False; wBt = wBsl = wSb = wSsl = np.nan; wBi = wSi = 0; W = 2
    for i in range(n):
        if not np.isnan(ph[i]): swH = ph[i]; swHb = False
        if not np.isnan(pl[i]): swL = pl[i]; swLb = False
        if i >= 2 and L[i] > H[i - 2]: bF, bTop, bSL = i, L[i], min(L[i - 1], L[i - 2])
        if i >= 2 and H[i] < L[i - 2]: sF, sBot, sSL = i, H[i], max(H[i - 1], H[i - 2])
        if not np.isnan(swH) and not swHb and C[i] > swH: swHb = True; bBos = i; bDone = False; bBosSL = swL
        if not np.isnan(swL) and not swLb and C[i] < swL: swLb = True; sBos = i; sDone = False; sBosSL = swH
        if i < 210: continue
        bSet = sSet = False
        if not bDone and i <= bBos + W:
            if bF >= bBos - W and bF <= i and (not P['ema'] or C[i] > E[i]): bSet = True; bDone = True
        if i > bBos + W: bDone = True
        if not sDone and i <= sBos + W:
            if sF >= sBos - W and sF <= i and (not P['ema'] or C[i] < E[i]): sSet = True; sDone = True
        if i > sBos + W: sDone = True
        sig = []
        if bSet and P['dir'] != 'S':
            slv = bSL if P['slt'] == 'fvg' else bBosSL
            if P['entry'] == 'bos': sig.append((True, C[i], slv))
            else: wB, wBt, wBsl, wBi = True, bTop, slv, i
        if sSet and P['dir'] != 'L':
            slv = sSL if P['slt'] == 'fvg' else sBosSL
            if P['entry'] == 'bos': sig.append((False, C[i], slv))
            else: wS, wSb, wSsl, wSi = True, sBot, slv, i
        if wB and i > wBi:
            if not np.isnan(wBsl) and C[i] < wBsl: wB = False
            elif L[i] <= wBt: sig.append((True, wBt, wBsl)); wB = False
            elif i - wBi >= 10: wB = False
        if wS and i > wSi:
            if not np.isnan(wSsl) and C[i] > wSsl: wS = False
            elif H[i] >= wSb: sig.append((False, wSb, wSsl)); wS = False
            elif i - wSi >= 10: wS = False
        for isb, e, slv in sig:
            if np.isnan(slv) or (isb and slv >= e) or (not isb and slv <= e):
                slv = L[i - 9:i + 1].min() if isb else H[i - 9:i + 1].max()
            if (isb and slv < e) or (not isb and slv > e):
                r = sim(O, H, L, C, i, isb, e, slv, P['rr'])
                if r: out.append((T[i], 1 if isb else -1) + r)
    return out

V = [('S1 EMA200+RSI (default: swing SL, 2R)', dict(s='S1', rb=60, rs=40, slt='swing', rr=2, dir='B')),
     ('S1 · SL pichhli candle', dict(s='S1', rb=60, rs=40, slt='prev', rr=2, dir='B')),
     ('S1 · RR 1.5', dict(s='S1', rb=60, rs=40, slt='swing', rr=1.5, dir='B')),
     ('S1 · RR 3', dict(s='S1', rb=60, rs=40, slt='swing', rr=3, dir='B')),
     ('S1 · sirf BUY', dict(s='S1', rb=60, rs=40, slt='swing', rr=2, dir='L')),
     ('S1 · sirf SELL', dict(s='S1', rb=60, rs=40, slt='swing', rr=2, dir='S')),
     ('S2 BOS+FVG (default: BOS close, swing SL, 2R)', dict(s='S2', entry='bos', slt='swing', ema=False, rr=2, dir='B')),
     ('S2 · + EMA200 filter', dict(s='S2', entry='bos', slt='swing', ema=True, rr=2, dir='B')),
     ('S2 · FVG retest entry', dict(s='S2', entry='retest', slt='swing', ema=False, rr=2, dir='B')),
     ('S2 · FVG retest + EMA200', dict(s='S2', entry='retest', slt='swing', ema=True, rr=2, dir='B')),
     ('S2 · SL FVG candle', dict(s='S2', entry='bos', slt='fvg', ema=False, rr=2, dir='B')),
     ('S2 · RR 3 + EMA200', dict(s='S2', entry='bos', slt='swing', ema=True, rr=3, dir='B')),
     ('S2 · sirf BUY + EMA200', dict(s='S2', entry='bos', slt='swing', ema=True, rr=2, dir='L'))]

def report(name, T, cost):
    if not T: print(f'  {name:46} | koi trade nahi'); return
    d = pd.DataFrame(T, columns=['t', 'd', 'R', 'risk', 'res']).sort_values('t')
    d['net'] = d.R - cost / d.risk
    cut = d.t.min() + (d.t.max() - d.t.min()) * 0.6; a, b = d[d.t < cut], d[d.t >= cut]
    print(f"  {name:46} | n={len(d):5} TP {(d.res == 'TP').mean() * 100:3.0f}% SL {(d.res == 'SL').mean() * 100:3.0f}% | gross {d.R.mean():+.2f}R · NET {d.net.mean():+.2f}R kul {d.net.sum():+7.0f}R | train {a.net.mean():+.2f}R ({len(a)}) test {b.net.mean():+.2f}R ({len(b)}) | risk avg {d.risk.mean():.2f}%")

if MODE == 'extra':
    import yfinance as yf
    VX = [v for v in V if v[0] in ('S1 · sirf BUY', 'S2 · sirf BUY + EMA200', 'S1 EMA200+RSI (default: swing SL, 2R)', 'S2 · + EMA200 filter')]
    def binance(sym, iv):
        parts = []
        for m in pd.period_range('2017-01', '2026-11', freq='M'):
            u = f'https://data.binance.vision/data/spot/monthly/klines/{sym}/{iv}/{sym}-{iv}-{m}.zip'
            try:
                z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(u, timeout=60).read())); parts.append(pd.read_csv(z.open(z.namelist()[0]), header=None, usecols=[0, 1, 2, 3, 4]))
            except Exception: pass
        d = pd.concat(parts); d.columns = ['t', 'o', 'h', 'l', 'c']; d['t'] = np.where(d.t > 1e14, d.t // 1000, d.t)
        d.index = pd.to_datetime(d.t, unit='ms'); return d[~d.index.duplicated()].sort_index()
    for nm, sym in [('Gold (PAXG)', 'PAXGUSDT'), ('BTC', 'BTCUSDT'), ('ETH', 'ETHUSDT')]:
        df = binance(sym, '1d'); print(f'\n=== {nm} 1D · {df.index.min().date()} → {df.index.max().date()} · {len(df)} candle · kharcha 0.1% ===')
        for lbl, P in VX: report(lbl, run(df, P), 0.10)
    g = yf.download('GC=F', period='20y', interval='1d', auto_adjust=False, progress=False)
    if hasattr(g.columns, 'levels'): g.columns = g.columns.get_level_values(0)
    g = g[['Open', 'High', 'Low', 'Close']].dropna(); g.columns = ['o', 'h', 'l', 'c']
    print(f'\n=== Gold GC=F 1D · {g.index.min().date()} → {g.index.max().date()} · {len(g)} candle · kharcha 0.05% ===')
    for lbl, P in VX: report(lbl, run(g, P), 0.05)
    HERE = os.path.dirname(os.path.abspath(__file__))
    n50 = json.load(open(os.path.join(HERE, '..', 'nse_symbols.json')))['n50']
    nx = re.search(r"nx='([^']+)'", open(os.path.join(HERE, '..', 'intraday', 'paper.py')).read()).group(1).split()
    SY = list(dict.fromkeys(n50 + [x for x in nx if x not in n50]))
    def h4(x):
        x = x.copy(); x.index = x.index.tz_convert('Asia/Kolkata') if x.index.tz is not None else x.index.tz_localize('UTC').tz_convert('Asia/Kolkata')
        m = x.index.hour * 60 + x.index.minute; key = x.index.normalize().astype('int64') // 10**9 + np.where(m < 13 * 60 + 15, 0, 1)
        return x.groupby(key).agg({'o': 'first', 'h': 'max', 'l': 'min', 'c': 'last'}).set_index(x.groupby(key).apply(lambda q: q.index[0]))
    for grp, tks, cs in [('Nifty 100 STOCKS', [s + '.NS' for s in SY], 0.10), ('INDEX Nifty+BankNifty', ['^NSEI', '^NSEBANK'], 0.03)]:
        D = {}
        for k in range(0, len(tks), 40):
            ch = tks[k:k + 40]
            try: df = yf.download(ch, period='730d', interval='1h', group_by='ticker', auto_adjust=False, threads=True, progress=False)
            except Exception as e: print('dl', e); continue
            for t in ch:
                try:
                    x = df[t][['Open', 'High', 'Low', 'Close']].dropna(); x = x[x.Close > 0]; x.columns = ['o', 'h', 'l', 'c']; x = h4(x)
                    if len(x) > 260: D[t] = x
                except Exception as e: pass
        print(f'\n=== NSE {grp} · 4H (9:15–13:15 + 13:15–15:30, 730 din) · {len(D)} symbol · kharcha {cs}% ===')
        for lbl, P in VX:
            T = []
            for t, x in D.items(): T += run(x, P)
            report(lbl, T, cs)
    print('\nDONE'); sys.exit(0)
if MODE == 'crypto':
    def binance(sym, iv):
        parts = []
        for m in pd.period_range('2023-01', '2026-11', freq='M'):
            u = f'https://data.binance.vision/data/spot/monthly/klines/{sym}/{iv}/{sym}-{iv}-{m}.zip'
            try:
                z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(u, timeout=60).read())); parts.append(pd.read_csv(z.open(z.namelist()[0]), header=None, usecols=[0, 1, 2, 3, 4]))
            except Exception as e: pass
        d = pd.concat(parts); d.columns = ['t', 'o', 'h', 'l', 'c']; d['t'] = np.where(d.t > 1e14, d.t // 1000, d.t)
        d.index = pd.to_datetime(d.t, unit='ms'); return d[~d.index.duplicated()].sort_index()
    for nm, sym in [('BTC', 'BTCUSDT'), ('ETH', 'ETHUSDT'), ('Gold', 'PAXGUSDT')]:
        for iv in ['15m', '1h', '4h']:
            df = binance(sym, iv); print(f'\n=== {nm} {iv} · {df.index.min().date()} → {df.index.max().date()} · {len(df)} candle · kharcha 0.1% ===')
            for lbl, P in V: report(lbl, run(df, P), 0.10)
            sys.stdout.flush()
else:
    import yfinance as yf
    HERE = os.path.dirname(os.path.abspath(__file__))
    n50 = json.load(open(os.path.join(HERE, '..', 'nse_symbols.json')))['n50']
    nx = re.search(r"nx='([^']+)'", open(os.path.join(HERE, '..', 'intraday', 'paper.py')).read()).group(1).split()
    SY = list(dict.fromkeys(n50 + [x for x in nx if x not in n50]))
    def yfd(tks, per, iv):
        out = {}
        for k in range(0, len(tks), 40):
            ch = tks[k:k + 40]
            try: df = yf.download(ch, period=per, interval=iv, group_by='ticker', auto_adjust=False, threads=True, progress=False)
            except Exception as e: print('dl', e); continue
            for t in ch:
                try:
                    x = df[t][['Open', 'High', 'Low', 'Close']].dropna(); x = x[x.Close > 0]; x.columns = ['o', 'h', 'l', 'c']
                    if len(x) > 260: out[t] = x
                except Exception: pass
        return out
    for iv, per, cost in [('15m', '60d', 0.10), ('1h', '730d', 0.10), ('1d', '10y', 0.25)]:
        ST = yfd([s + '.NS' for s in SY], per, iv); IX = yfd(['^NSEI', '^NSEBANK'], per, iv)
        for grp, D, cs in [('Nifty 100 STOCKS', ST, cost), ('INDEX Nifty+BankNifty (kharcha 0.03%)', IX, 0.03)]:
            print(f'\n=== NSE {grp} · {iv} ({per}) · {len(D)} symbol · kharcha {cs}% ===')
            for lbl, P in V:
                T = []
                for t, x in D.items(): T += run(x, P)
                report(lbl, T, cs)
            sys.stdout.flush()
print('\nDONE')
