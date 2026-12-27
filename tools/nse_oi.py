#!/usr/bin/env python3
"""📊 NSE OI / PCR signals (rozana, F&O bhavcopy se): NIFTY + BANKNIFTY ka PCR (Put OI / Call OI) aur index futures OI.
Signal: 'NSE: BankNifty PCR top 10% → BUY' (PCR 60 din ke top 10% mein) · 'NSE: Nifty Short Covering → BUY' (Nifty +0.3% se upar, futures OI −2% se zyada gira).
Hold 3 trading din (backtest 2023–26). Output: out/yf/_oi.json. Purana data data-branch se padh kar sirf naye din download."""
import io, os, sys, json, zipfile, urllib.request, datetime as dt, time
import yfinance as yf
OUT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'out', 'yf'); os.makedirs(OUT, exist_ok=True)
H = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'Accept': '*/*', 'Referer': 'https://www.nseindia.com/'}
MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
K2, K3 = 'NSE: BankNifty PCR top 10% → BUY', 'NSE: Nifty Short Covering → BUY'
def get(u, raw=False):
    for t in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=25) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(1 + t)
        except Exception: time.sleep(1 + t)
    return None
def day(d):
    import pandas as pd
    if d < dt.date(2024, 7, 8): u = f'https://nsearchives.nseindia.com/content/historical/DERIVATIVES/{d.year}/{MON[d.month-1]}/fo{d:%d}{MON[d.month-1]}{d.year}bhav.csv.zip'; new = False
    else: u = f'https://nsearchives.nseindia.com/content/fo/BhavCopy_NSE_FO_0_0_0_{d:%Y%m%d}_F_0000.csv.zip'; new = True
    b = get(u)
    if not b: return None
    try:
        z = zipfile.ZipFile(io.BytesIO(b)); df = pd.read_csv(io.BytesIO(z.read(z.namelist()[0])))
    except Exception: return None
    o = {}
    for sym in ('NIFTY', 'BANKNIFTY'):
        if new: x = df[df['TckrSymb'] == sym]; op = x[x['FinInstrmTp'] == 'IDO']; fu = x[x['FinInstrmTp'] == 'IDF']; ty, oi = op['OptnTp'], op['OpnIntrst']; foi = fu['OpnIntrst'].sum()
        else: x = df[df['SYMBOL'] == sym]; op = x[x['INSTRUMENT'] == 'OPTIDX']; fu = x[x['INSTRUMENT'] == 'FUTIDX']; ty, oi = op['OPTION_TYP'], op['OPEN_INT']; foi = fu['OPEN_INT'].sum()
        ce, pe = float(oi[ty == 'CE'].sum()), float(oi[ty == 'PE'].sum())
        if ce > 0: o[sym] = [round(pe / ce, 4), float(foi)]
    return o if o else None
old = {}
try:
    raw = get('https://raw.githubusercontent.com/Ashishtradingdesk/trading-desk/data/yf/_oi.json?t=%d' % time.time())
    if raw: old = json.loads(raw).get('rows', {})
except Exception: pass
now_ist = dt.datetime.utcnow() + dt.timedelta(hours=5, minutes=30); today = now_ist.date()
need = []; d = today - dt.timedelta(days=150)
while d <= today:
    if d.weekday() < 5 and str(d) not in old and not (d == today and now_ist.hour < 19): need.append(d)
    d += dt.timedelta(days=1)
rows = dict(old); got = 0
for d in need[-110:]:
    r = day(d)
    if r: rows[str(d)] = r; got += 1
rows = {k: rows[k] for k in sorted(rows)[-200:]}
print('bhavcopy rows', len(rows), 'naye', got, flush=True)
px = {}
for sym, y in (('NIFTY', '^NSEI'), ('BANKNIFTY', '^NSEBANK')):
    h = yf.download(y, period='1y', progress=False, auto_adjust=False); s = h['Close']; s = s.iloc[:, 0] if hasattr(s, 'columns') else s
    px[sym] = {str(i.date()): float(v) for i, v in s.items() if v == v}
dates = [k for k in sorted(rows) if k in px['NIFTY']]
def ser(sym): return [(k, px[sym].get(k), rows[k].get(sym, [None, None])[0], rows[k].get(sym, [None, None])[1]) for k in dates if sym in rows[k] and px[sym].get(k)]
sig = []
def t_close(k): y, m, dd = map(int, k.split('-')); return int(dt.datetime(y, m, dd, 10, 0, tzinfo=dt.timezone.utc).timestamp())  # 15:30 IST
def run(S, cond, k, s):
    i = 0; n = len(S)
    while i < n:
        if cond(i):
            e = S[i][1]; j = i + 3
            if j < n: x = S[j][1]; pc = (x / e - 1) * 100 - 0.1; sig.append({'k': k, 's': s, 'd': S[i][0], 't': t_close(S[i][0]), 'e': e, 'x': x, 'xd': S[j][0], 'pc': round(pc, 2), 'res': 'T' if pc > 0 else 'SL'})
            else: sig.append({'k': k, 's': s, 'd': S[i][0], 't': t_close(S[i][0]), 'e': e, 'x': None, 'pc': round((S[-1][1] / e - 1) * 100, 2), 'res': 'chalu', 'left': j - n + 1})
            i = j
        else: i += 1
BN = ser('BANKNIFTY')
def rank_ok(i):
    if i < 30: return False
    w = [r[2] for r in BN[max(0, i - 59):i + 1]]; v = BN[i][2]
    return sum(1 for z in w if z <= v) / len(w) >= 0.9
run(BN, rank_ok, K2, 'NSE:BANKNIFTY')
NF = ser('NIFTY')
def sc(i):
    if i < 1 or not NF[i - 1][3]: return False
    p1 = (NF[i][1] / NF[i - 1][1] - 1) * 100; o1 = (NF[i][3] / NF[i - 1][3] - 1) * 100
    return p1 > 0.3 and o1 < -2
run(NF, sc, K3, 'NSE:NIFTY')
sig.sort(key=lambda x: x['t'], reverse=True)
last = {s: (ser(s)[-1] if ser(s) else None) for s in ('NIFTY', 'BANKNIFTY')}
json.dump({'at': int(time.time()), 'rows': rows, 'sig': sig, 'last': last, 'pcr_rank': (lambda i: round(sum(1 for z in [r[2] for r in BN[max(0, i - 59):i + 1]] if z <= BN[i][2]) / len(BN[max(0, i - 59):i + 1]), 2))(len(BN) - 1) if BN else None}, open(os.path.join(OUT, '_oi.json'), 'w'))
print('signals', len(sig), [ (x['k'][:12], x['d'], x['res']) for x in sig[:6]])
