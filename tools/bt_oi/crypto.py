#!/usr/bin/env python3
"""OI + Funding backtest (crypto). Data: data.binance.vision (Binance UM futures public dumps) — metrics (OI har 5 min), fundingRate, 1h klines.
Sab hisaab 1H candle close par, entry agli candle open par, kharcha 0.1%."""
import io, zipfile, urllib.request, datetime as dt, concurrent.futures as cf, sys
import numpy as np, pandas as pd
SYMS = sys.argv[1].split(',') if len(sys.argv) > 1 else ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'PAXGUSDT']
START = dt.date(2023, 1, 1); END = dt.date.today() - dt.timedelta(days=2); COST = 0.1
B = 'https://data.binance.vision/data/futures/um'
def get(url):
    for t in range(3):
        try:
            with urllib.request.urlopen(url, timeout=30) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
        except Exception: pass
    return None
def zcsv(b):
    if not b: return None
    z = zipfile.ZipFile(io.BytesIO(b)); return z.read(z.namelist()[0]).decode()
def months():
    d = START.replace(day=1)
    while d <= END:
        yield d; d = (d.replace(day=28) + dt.timedelta(days=4)).replace(day=1)
def days():
    d = START
    while d <= END:
        yield d; d += dt.timedelta(days=1)
def load(sym):
    with cf.ThreadPoolExecutor(24) as ex:
        kl = list(ex.map(lambda m: zcsv(get(f'{B}/monthly/klines/{sym}/1h/{sym}-1h-{m:%Y-%m}.zip')), months()))
        fr = list(ex.map(lambda m: zcsv(get(f'{B}/monthly/fundingRate/{sym}/{sym}-fundingRate-{m:%Y-%m}.zip')), months()))
        me = list(ex.map(lambda d: zcsv(get(f'{B}/daily/metrics/{sym}/{sym}-metrics-{d:%Y-%m-%d}.zip')), days()))
    rows = []
    for c in kl:
        if not c: continue
        for ln in c.splitlines():
            p = ln.split(',')
            if not p[0].isdigit(): continue
            rows.append((int(p[0]) // 1000 if int(p[0]) > 1e12 else int(p[0]), float(p[1]), float(p[2]), float(p[3]), float(p[4])))
    K = pd.DataFrame(rows, columns=['t', 'o', 'h', 'l', 'c']).drop_duplicates('t').set_index('t').sort_index()
    f = []
    for c in fr:
        if not c: continue
        for ln in c.splitlines():
            p = ln.split(',')
            if not p[0].isdigit(): continue
            f.append((int(p[0]) // 1000, float(p[-1])))
    F = pd.Series(dict(f)).sort_index()
    m = []
    for c in me:
        if not c: continue
        for ln in c.splitlines()[1:]:
            p = ln.split(',')
            try: m.append((int(dt.datetime.strptime(p[0], '%Y-%m-%d %H:%M:%S').replace(tzinfo=dt.timezone.utc).timestamp()), float(p[2]), float(p[7]) if len(p) > 7 and p[7] else np.nan))
            except Exception: pass
    M = pd.DataFrame(m, columns=['t', 'oi', 'tk']).drop_duplicates('t').set_index('t').sort_index()
    # 1h candle ke close (t+3600) tak ka aakhri OI
    oi = M['oi'].reindex(K.index + 3600, method='ffill').values; tk = M['tk'].rolling(12).mean().reindex(K.index + 3600, method='ffill').values
    fu = F.reindex(K.index + 3600, method='ffill').values
    K['oi'] = oi; K['tk'] = tk; K['fu'] = fu * 100  # % mein
    print(sym, 'klines', len(K), 'funding', len(F), 'oi pts', len(M), 'from', dt.datetime.utcfromtimestamp(K.index[0]).date(), flush=True)
    return K.dropna(subset=['oi', 'fu'])
def stats(r):
    r = np.array(r) - COST
    if len(r) == 0: return '   0t'
    h = len(r) // 2
    return f'{len(r):5d}t jeet {np.mean(r > 0) * 100:3.0f}% avg {r.mean():+.3f}% kul {r.sum():+7.1f}% [{r[:h].mean():+.3f} / {r[h:].mean():+.3f}]'
def trades(K, sig, hold):
    """sig: array of +1/-1/0 at bar i close. entry = open[i+1], exit = close[i+hold]. non-overlap."""
    o, c = K['o'].values, K['c'].values; n = len(K); out = []; i = 0
    while i < n - hold - 1:
        d = sig[i]
        if d != 0 and not np.isnan(d):
            e = o[i + 1]; x = c[i + hold]; out.append(d * (x / e - 1) * 100); i += hold
        else: i += 1
    return out
res = {}
for sym in SYMS:
    try: K = load(sym)
    except Exception as e: print('load err', sym, e); continue
    if len(K) < 3000: print('skip', sym); continue
    c = K['c']; K['p24'] = c.pct_change(24) * 100; K['p4'] = c.pct_change(4) * 100; K['o24'] = K['oi'].pct_change(24) * 100; K['o4'] = K['oi'].pct_change(4) * 100
    K['fp'] = K['fu'].rolling(24 * 30, min_periods=24 * 10).rank(pct=True)  # funding ka pichhle 30 din mein percentile (lookahead nahi)
    K['e200'] = c.ewm(span=200).mean()
    S = {}
    z = np.zeros(len(K))
    def mk(cond_long, cond_short=None):
        s = np.where(cond_long, 1, 0).astype(float)
        if cond_short is not None: s = np.where(cond_short, -1, s)
        return s
    S['A Funding bahut zyada (top 5%) → SELL, bahut kam (bottom 5%) → BUY'] = mk(K['fp'] <= .05, K['fp'] >= .95)
    S['B Funding top 5% → SELL (sirf)'] = mk(np.zeros(len(K), bool), K['fp'] >= .95)
    S['C Funding bottom 5% → BUY (sirf)'] = mk(K['fp'] <= .05)
    S['D Price ↑3% + OI ↑5% (24h, naye long) → BUY'] = mk((K['p24'] > 3) & (K['o24'] > 5))
    S['E Price ↓3% + OI ↑5% (24h, naye short) → SELL'] = mk(np.zeros(len(K), bool), (K['p24'] < -3) & (K['o24'] > 5))
    S['F Price ↓4% + OI ↓5% (long liquidation) → BUY bounce'] = mk((K['p24'] < -4) & (K['o24'] < -5))
    S['G Price ↑4% + OI ↓5% (short covering) → SELL'] = mk(np.zeros(len(K), bool), (K['p24'] > 4) & (K['o24'] < -5))
    S['H OI ↑8% 24h + funding top 10% (long bheed) → SELL'] = mk(np.zeros(len(K), bool), (K['o24'] > 8) & (K['fp'] >= .9))
    S['I OI ↑8% 24h + funding bottom 10% (short bheed) → BUY'] = mk((K['o24'] > 8) & (K['fp'] <= .1))
    S['J Trend (EMA200 ke upar) + funding bottom 20% → BUY'] = mk((c > K['e200']) & (K['fp'] <= .2))
    S['K Trend (EMA200 ke neeche) + funding top 20% → SELL'] = mk(np.zeros(len(K), bool), (c < K['e200']) & (K['fp'] >= .8))
    print(f'\n##### {sym}  ({len(K)} ghante)', flush=True)
    base = {h: (c.shift(-h) / K['o'].shift(-1) - 1).dropna() * 100 for h in (4, 24, 72)}
    print('BASE (har ghante BUY, kharcha se pehle):', ' | '.join(f'{h}h {base[h].mean():+.3f}%' for h in base))
    for nm, sg in S.items():
        line = []
        for hold in (4, 24, 72):
            r = trades(K, sg, hold); line.append(f'{hold}h: {stats(r)}'); res.setdefault((nm, hold), []).extend(r)
        print('OI', sym.replace('USDT', '').ljust(4), nm.ljust(62), ' || '.join(line), flush=True)
print('\n##### SAB COIN MILA KE')
for (nm, hold), r in res.items(): print('ALL', nm.ljust(62), f'{hold}h', stats(r))
