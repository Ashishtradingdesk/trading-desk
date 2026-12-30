#!/usr/bin/env python3
"""EMA10 × VWAP crossover (closing basis) — BTC, ETH, Gold (PAXG) · 5m + 15m · Binance 3 saal.
Signal: candle band hone par EMA10 VWAP ke upar cross → BUY, neeche → SELL. Entry agli candle ke open par.
VWAP: roz 00:00 UTC (5:30 AM IST) se reset (TradingView crypto default). Cost 0.1% round trip (taker 0.05% x2).
Train = pehle 60% samay, Test = baad ke 40%. Ek bar mein SL aur TP dono → SL.
"""
import io, sys, zipfile, urllib.request, time
import numpy as np, pandas as pd

SYM = {'BTC': 'BTCUSDT', 'ETH': 'ETHUSDT', 'Gold': 'PAXGUSDT'}
MONTHS = pd.period_range('2024-01', '2026-11', freq='M')
COST = 0.10

def load(sym):
    parts = []
    for m in MONTHS:
        u = f'https://data.binance.vision/data/spot/monthly/klines/{sym}/5m/{sym}-5m-{m}.zip'
        for k in range(3):
            try:
                z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(u, timeout=60).read()))
                d = pd.read_csv(z.open(z.namelist()[0]), header=None, usecols=[0, 1, 2, 3, 4, 5])
                parts.append(d); break
            except Exception as e:
                if k == 2: print('miss', sym, m, e)
                time.sleep(2)
    d = pd.concat(parts); d.columns = ['t', 'o', 'h', 'l', 'c', 'v']
    d['t'] = np.where(d.t > 1e14, d.t // 1000, d.t)
    d.index = pd.to_datetime(d.t, unit='ms'); d = d[~d.index.duplicated()].sort_index()
    return d[['o', 'h', 'l', 'c', 'v']].astype(float)

def prep(d, tf):
    if tf != '5m':
        d = d.resample(tf.replace('m', 'min')).agg({'o': 'first', 'h': 'max', 'l': 'min', 'c': 'last', 'v': 'sum'}).dropna()
    d = d.copy()
    tp = (d.h + d.l + d.c) / 3; day = d.index.normalize()
    pv = (tp * d.v).groupby(day).cumsum(); vv = d.v.groupby(day).cumsum()
    d['vw'] = (pv / vv.replace(0, np.nan)).ffill()
    d['e10'] = d.c.ewm(span=10, adjust=False).mean()
    d['e200'] = d.c.ewm(span=200, adjust=False).mean()
    pc = d.c.shift(); tr = pd.concat([d.h - d.l, (d.h - pc).abs(), (d.l - pc).abs()], axis=1).max(axis=1)
    d['atr'] = tr.rolling(14).mean()
    # ADX 14
    up, dn = d.h.diff(), -d.l.diff()
    pdm = np.where((up > dn) & (up > 0), up, 0.0); ndm = np.where((dn > up) & (dn > 0), dn, 0.0)
    atr14 = tr.ewm(alpha=1 / 14, adjust=False).mean()
    pdi = 100 * pd.Series(pdm, index=d.index).ewm(alpha=1 / 14, adjust=False).mean() / atr14
    ndi = 100 * pd.Series(ndm, index=d.index).ewm(alpha=1 / 14, adjust=False).mean() / atr14
    d['adx'] = (100 * (pdi - ndi).abs() / (pdi + ndi)).ewm(alpha=1 / 14, adjust=False).mean()
    d['vavg'] = d.v.rolling(20).mean()
    # 1H trend (EMA50 on 1H closes, sirf band 1H candle)
    h1 = d.c.resample('1h').last().ewm(span=50, adjust=False).mean().shift(1)
    h1c = d.c.resample('1h').last().shift(1)
    d['h1up'] = (h1c > h1).reindex(d.index, method='ffill')
    diff = d.e10 - d.vw
    d['x'] = np.where((diff > 0) & (diff.shift() <= 0), 1, np.where((diff < 0) & (diff.shift() >= 0), -1, 0))
    d['mins'] = (d.index - d.index.normalize()).total_seconds() / 60
    return d.dropna()

def sim(d, sig, mode, sl_k=1.5, tp_k=3.0):
    """mode 'sar' = ulta cross tak (hamesha market mein) · 'atr' = SL/TP ATR + ulta cross par bahar"""
    O, H, L, C, A, X = (d[c].values for c in ['o', 'h', 'l', 'c', 'atr', 'x'])
    S = sig; n = len(d); idx = d.index; out = []; i = 0; pos = 0
    while i < n - 1:
        s = S[i]
        if s == 0: i += 1; continue
        e = O[i + 1]; j = i + 1; risk = sl_k * A[i]; sl = e - s * risk; tp = e + s * tp_k * A[i]; ex = None
        while j < n - 1:
            if mode == 'atr':
                if (s > 0 and L[j] <= sl) or (s < 0 and H[j] >= sl): ex = sl; break
                if (s > 0 and H[j] >= tp) or (s < 0 and L[j] <= tp): ex = tp; break
            if X[j] == -s: ex = O[j + 1]; j += 1; break
            j += 1
        end = ex is None
        if end: ex = C[n - 1]
        pct = s * (ex - e) / e * 100 - COST
        out.append((idx[i], s, pct, (ex - e) * s / risk if risk > 0 else 0, j - i))
        if end: break
        # SAR mode: ulta cross wahi candle hai jahan bahar nikle -> agla signal wahi se
        i = j - 1 if mode == 'sar' else j
    return pd.DataFrame(out, columns=['t', 's', 'pct', 'R', 'bars'])

def stat(t, cut, days):
    if t is None or len(t) == 0: return 'koi trade nahi'
    def one(x):
        if len(x) == 0: return 'n=0'
        g = x.pct[x.pct > 0].sum(); l = -x.pct[x.pct < 0].sum(); eq = x.pct.cumsum(); dd = (eq.cummax() - eq).max()
        return f"n={len(x):5} jeet {(x.pct > 0).mean() * 100:3.0f}% avg {x.pct.mean():+.3f}% kul {x.pct.sum():+7.1f}% PF {g / l if l else 0:4.2f} DD {dd:5.1f}%"
    return f"{one(t)} · {len(t) / days:4.1f}/din || TRAIN {one(t[t.t < cut])} || TEST {one(t[t.t >= cut])}"

ONLY = sys.argv[1] if len(sys.argv) > 1 else ''
for nm, sym in SYM.items():
    if ONLY and nm != ONLY: continue
    raw = load(sym)
    print(f'\n################ {nm} ({sym}) {raw.index.min().date()} → {raw.index.max().date()} · {len(raw)} candle (5m) ################')
    for tf in ['5m', '15m']:
        d = prep(raw, tf); cut = d.index.min() + (d.index.max() - d.index.min()) * 0.6; days = (d.index.max() - d.index.min()).days
        x = d.x.values; z = np.zeros(len(d))
        trend = np.where(d.c > d.e200, 1, -1); h1 = np.where(d.h1up.astype(bool), 1, -1)
        sess = ((d.index.hour >= 7) & (d.index.hour < 20)).astype(int)    # London + NY (12:30 PM – 1:30 AM IST)
        notopen = (d.mins.values >= 60).astype(int)                         # VWAP reset ke pehle 1 ghante mein nahi
        gap = ((d.c - d.vw).abs() / d.atr).values
        vol = (d.v / d.vavg).values; adx = d.adx.values
        vws = np.sign(d.vw.diff(3).values)
        R = {}
        R['A  BASE: har cross par BUY/SELL (ulta cross tak)'] = sim(d, x, 'sar')
        R['A2 BASE + SL1.5/TP3 ATR'] = sim(d, x, 'atr')
        R['B  + EMA200 trend ki disha mein hi'] = sim(d, np.where(x == trend, x, 0), 'sar')
        R['C  + 1H EMA50 trend ki disha mein hi'] = sim(d, np.where(x == h1, x, 0), 'sar')
        R['D  + London/NY session (12:30PM–1:30AM IST)'] = sim(d, x * sess, 'sar')
        R['E  + VWAP reset ke 1 ghante baad'] = sim(d, x * notopen, 'sar')
        R['F  + ADX > 20'] = sim(d, np.where(adx > 20, x, 0), 'sar')
        R['G  + cross candle volume > 1.5x'] = sim(d, np.where(vol > 1.5, x, 0), 'sar')
        R['H  + VWAP ki dhalaan saath (VWAP upar ja raha → BUY)'] = sim(d, np.where(vws == x, x, 0), 'sar')
        best = np.where((x == h1) & (x == trend) & (sess == 1) & (notopen == 1), x, 0)
        R['I  COMBO: 1H + EMA200 + session + 1 ghanta baad'] = sim(d, best, 'sar')
        R['I2 COMBO + SL1.5/TP3 ATR'] = sim(d, best, 'atr')
        R['I3 COMBO + SL1/TP2 ATR'] = sim(d, best, 'atr', 1, 2)
        R['J  COMBO + ADX>20 + VWAP dhalaan'] = sim(d, np.where((best != 0) & (adx > 20) & (vws == x), x, 0), 'sar')
        R['J2 J + SL1.5/TP3 ATR'] = sim(d, np.where((best != 0) & (adx > 20) & (vws == x), x, 0), 'atr')
        R['K  sirf BUY (COMBO)'] = sim(d, np.where(best > 0, 1, 0), 'sar')
        R['L  sirf SELL (COMBO)'] = sim(d, np.where(best < 0, -1, 0), 'sar')
        sys.stdout.flush()
        print(f'\n=== {nm} {tf} · {len(d)} candle · test shuru {cut.date()} · cost {COST}% har trade ===')
        for k, t in R.items(): print(f'  {k:50} | {stat(t, cut, days)}')
        bt = R['A  BASE: har cross par BUY/SELL (ulta cross tak)']
        print(f'  (BASE bina kharche ke avg {(bt.pct + COST).mean():+.3f}% / trade — kharcha {COST}%)')
print('\nDONE')
