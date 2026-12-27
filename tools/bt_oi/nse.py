#!/usr/bin/env python3
"""OI + PCR backtest (NSE options): NSE F&O bhavcopy (rozana) se NIFTY / BANKNIFTY ka PCR (Put OI / Call OI) aur index futures OI.
Signal din ke close par, nateeja agle 1 / 3 / 5 din ka (close se close), kharcha 0.1%."""
import io, zipfile, urllib.request, datetime as dt, concurrent.futures as cf, time
import numpy as np, pandas as pd, yfinance as yf
START = dt.date(2023, 1, 1); END = dt.date.today(); COST = 0.1
H = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'Accept': '*/*', 'Referer': 'https://www.nseindia.com/'}
MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
def get(u):
    for t in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=25) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(1 + t)
        except Exception: time.sleep(1 + t)
    return None
def day(d):
    if d.weekday() >= 5: return None
    if d < dt.date(2024, 7, 8): u = f'https://nsearchives.nseindia.com/content/historical/DERIVATIVES/{d.year}/{MON[d.month-1]}/fo{d:%d}{MON[d.month-1]}{d.year}bhav.csv.zip'; new = False
    else: u = f'https://nsearchives.nseindia.com/content/fo/BhavCopy_NSE_FO_0_0_0_{d:%Y%m%d}_F_0000.csv.zip'; new = True
    b = get(u)
    if not b: return None
    try:
        z = zipfile.ZipFile(io.BytesIO(b)); df = pd.read_csv(io.BytesIO(z.read(z.namelist()[0])))
    except Exception: return None
    out = {'d': d}
    for sym in ('NIFTY', 'BANKNIFTY'):
        if new:
            x = df[df['TckrSymb'] == sym]; o = x[x['FinInstrmTp'] == 'IDO']; f = x[x['FinInstrmTp'] == 'IDF']; ty, oi, ex = o['OptnTp'], o['OpnIntrst'], o['XpryDt']
        else:
            x = df[df['SYMBOL'] == sym]; o = x[x['INSTRUMENT'] == 'OPTIDX']; f = x[x['INSTRUMENT'] == 'FUTIDX']; ty, oi, ex = o['OPTION_TYP'], o['OPEN_INT'], o['EXPIRY_DT']
        if o.empty: continue
        ce, pe = oi[ty == 'CE'].sum(), oi[ty == 'PE'].sum()
        exd = pd.to_datetime(ex, errors='coerce'); near = exd.min(); m = exd == near
        cen, pen = oi[(ty == 'CE') & m].sum(), oi[(ty == 'PE') & m].sum()
        out[sym + '_pcr'] = pe / ce if ce else np.nan; out[sym + '_pcrn'] = pen / cen if cen else np.nan
        out[sym + '_foi'] = (f['OpnIntrst'] if new else f['OPEN_INT']).sum()
    return out
days = []; d = START
while d <= END: days.append(d); d += dt.timedelta(days=1)
with cf.ThreadPoolExecutor(6) as ex: R = [r for r in ex.map(day, days) if r]
print('bhavcopy din mile:', len(R), flush=True)
if len(R) < 100: print('NSE data nahi mila (site ne roka?)'); raise SystemExit(0)
D = pd.DataFrame(R).set_index('d').sort_index(); D.index = pd.to_datetime(D.index)
px = {}
for sym, y in (('NIFTY', '^NSEI'), ('BANKNIFTY', '^NSEBANK')):
    h = yf.download(y, start=str(START), progress=False, auto_adjust=False)
    s = h['Close']; s = s.iloc[:, 0] if hasattr(s, 'columns') else s; px[sym] = s
def stats(r):
    r = np.array(r) - COST
    if len(r) == 0: return '   0t'
    h = len(r) // 2
    return f'{len(r):4d}t jeet {np.mean(r > 0) * 100:3.0f}% avg {r.mean():+.3f}% kul {r.sum():+6.1f}% [{r[:h].mean():+.2f} / {r[h:].mean():+.2f}]'
for sym in ('NIFTY', 'BANKNIFTY'):
    c = px[sym].reindex(D.index).ffill(); X = pd.DataFrame({'c': c, 'pcr': D[sym + '_pcr'], 'pcrn': D[sym + '_pcrn'], 'foi': D[sym + '_foi']}).dropna()
    X['p1'] = X['c'].pct_change() * 100; X['o1'] = X['foi'].pct_change() * 100; X['pp'] = X['pcr'].rolling(60, min_periods=30).rank(pct=True); X['dp'] = X['pcrn'].diff()
    X['e50'] = X['c'].ewm(span=50).mean()
    print(f'\n##### {sym}  {len(X)} din ({X.index[0].date()} se) · PCR avg {X["pcr"].mean():.2f} (min {X["pcr"].min():.2f}, max {X["pcr"].max():.2f})', flush=True)
    base = {k: (X['c'].shift(-k) / X['c'] - 1).dropna() * 100 for k in (1, 3, 5)}
    print('BASE (roz BUY, kharcha se pehle):', ' | '.join(f'{k}d {v.mean():+.3f}%' for k, v in base.items()))
    S = {
        'P1 PCR bahut upar (60 din ka top 10%) → BUY, neeche (bottom 10%) → SELL': np.where(X['pp'] >= .9, 1, np.where(X['pp'] <= .1, -1, 0)),
        'P2 PCR top 10% → BUY (sirf)': np.where(X['pp'] >= .9, 1, 0),
        'P3 PCR bottom 10% → SELL (sirf)': np.where(X['pp'] <= .1, -1, 0),
        'P4 PCR > 1.3 → BUY, < 0.7 → SELL': np.where(X['pcr'] > 1.3, 1, np.where(X['pcr'] < .7, -1, 0)),
        'P5 near-expiry PCR tez badha (+0.15) → BUY, tez gira → SELL': np.where(X['dp'] > .15, 1, np.where(X['dp'] < -.15, -1, 0)),
        'O1 Long buildup (price ↑ + fut OI ↑) → BUY': np.where((X['p1'] > .3) & (X['o1'] > 2), 1, 0),
        'O2 Short buildup (price ↓ + fut OI ↑) → SELL': np.where((X['p1'] < -.3) & (X['o1'] > 2), -1, 0),
        'O3 Short covering (price ↑ + OI ↓) → BUY': np.where((X['p1'] > .3) & (X['o1'] < -2), 1, 0),
        'O4 Long unwinding (price ↓ + OI ↓) → SELL': np.where((X['p1'] < -.3) & (X['o1'] < -2), -1, 0),
        'T1 Trend (EMA50 ke upar) + PCR top 30% → BUY': np.where((X['c'] > X['e50']) & (X['pp'] >= .7), 1, 0),
        'T2 Trend (EMA50 ke neeche) + PCR bottom 30% → SELL': np.where((X['c'] < X['e50']) & (X['pp'] <= .3), -1, 0)}
    cc = X['c'].values
    for nm, sg in S.items():
        line = []
        for k in (1, 3, 5):
            r = []; i = 0
            while i < len(cc) - k:
                if sg[i] != 0: r.append(sg[i] * (cc[i + k] / cc[i] - 1) * 100); i += k
                else: i += 1
            line.append(f'{k}d: {stats(r)}')
        print('PCR', sym.ljust(9), nm.ljust(66), ' || '.join(line), flush=True)
