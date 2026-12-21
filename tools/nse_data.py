#!/usr/bin/env python3
"""NSE/BSE candles Yahoo Finance se laakar JSON files banata hai (GitHub Action har 5 min chalata hai).
Output: <out>/yf/<KEY>.json  (KEY = app ka symbol, ':' ki jagah '_', jaise NSE_NIFTY, BSE_RELIANCE)
        <out>/yf/_quotes.json (watchlist ke liye last price + change %)"""
import json, os, sys, time, urllib.request, urllib.parse

OUT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'out', 'yf')
os.makedirs(OUT, exist_ok=True)

N50 = os.environ.get('N50', '').split(',') if os.environ.get('N50') else []
here = os.path.dirname(os.path.abspath(__file__))
try:
    N50 = json.load(open(os.path.join(here, 'nse_symbols.json')))['n50']
except Exception:
    pass

# app symbol -> Yahoo symbol
SYM = {
    'BSE:SENSEX': '^BSESN', 'NSE:NIFTY': '^NSEI', 'NSE:BANKNIFTY': '^NSEBANK',
    'NSE:CNXFINANCE': 'NIFTY_FIN_SERVICE.NS', 'NSE:NIFTYMIDCAP': 'NIFTY_MIDCAP_100.NS', 'NSE:CNXIT': '^CNXIT',
}
for nm in N50:
    if nm == 'BSE':
        SYM['NSE:BSE'] = 'BSE.NS'
        continue
    app = 'BSE:' + nm.replace('&', '_').replace('-', '_')
    SYM[app] = nm.replace('_', '-') + '.NS' if nm != 'M&M' else 'M&M.NS'
for x in ['RELIANCE', 'HDFCBANK', 'ICICIBANK', 'TCS', 'SBIN', 'INFY']:
    SYM.setdefault('BSE:' + x, x + '.NS')

UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36'}
def chart(y, interval, rng):
    for host in ('query1', 'query2'):
        url = f'https://{host}.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(y)}?interval={interval}&range={rng}&includePrePost=false'
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=8) as r:
                j = json.load(r)
            res = j['chart']['result'][0]
            ts = res.get('timestamp') or []
            q = res['indicators']['quote'][0]
            rows = []
            for i, t in enumerate(ts):
                o, h, l, c, v = (q[k][i] if q.get(k) else None for k in ('open', 'high', 'low', 'close', 'volume'))
                if None in (o, h, l, c):
                    continue
                rows.append([int(t), round(o, 2), round(h, 2), round(l, 2), round(c, 2), int(v or 0)])
            return rows, res.get('meta', {})
        except Exception as e:
            err = e
            time.sleep(1)
    print('fail', y, interval, err)
    try:
        log['err'].append(f'{y} {interval}: {err}')
    except Exception:
        pass
    return [], {}

log = {'mode': '', 'err': []}
data = {}
try:
    import yfinance as yf
    log['mode'] = 'yfinance ' + getattr(yf, '__version__', '?')
    tick = list(SYM.values())
    def grab(period, interval):
        out = {}
        try:
            df = yf.download(tick, period=period, interval=interval, group_by='ticker', auto_adjust=False, threads=True, progress=False)
        except Exception as e:
            log['err'].append(f'{interval}: {e}')
            return out
        for y in tick:
            try:
                d = df[y].dropna(subset=['Open', 'High', 'Low', 'Close'])
            except Exception:
                continue
            rows = []
            for ts, r in d.iterrows():
                rows.append([int(ts.timestamp()), round(float(r['Open']), 2), round(float(r['High']), 2), round(float(r['Low']), 2), round(float(r['Close']), 2), int(r['Volume'] or 0) if r['Volume'] == r['Volume'] else 0])
            if rows:
                out[y] = rows
        return out
    m5all = grab('1mo', '5m')
    d1all = grab('5y', '1d')
    for app, y in SYM.items():
        data[app] = (m5all.get(y, []), d1all.get(y, []))
except Exception as e:
    log['err'].append('yfinance: ' + repr(e))
if not any(m or d for m, d in data.values()):
    log['mode'] += ' + urllib fallback'
    for app, y in SYM.items():
        m5, _ = chart(y, '5m', '1mo')
        d1, _ = chart(y, '1d', '5y')
        data[app] = (m5, d1)
        time.sleep(0.25)

quotes = {}
for app, (m5, d1) in data.items():
    if not m5 and not d1:
        continue
    key = app.replace(':', '_')
    json.dump({'s': app, 'y': SYM[app], 'at': int(time.time()), 'm5': m5, 'd1': d1}, open(os.path.join(OUT, key + '.json'), 'w'), separators=(',', ':'))
    last = (m5 or d1)[-1][4]
    prev = last
    if d1 and len(d1) > 1:
        prev = d1[-2][4] if d1[-1][0] >= time.time() - 86400 else d1[-1][4]
    quotes[app] = {'p': last, 'c': round((last - prev) / prev * 100, 2) if prev else 0}
# 20 din ka average volume (aaj chhodkar) — app mein 'Big Money' (relative volume) ke liye
for app, (m5, d1) in data.items():
    if app in quotes and d1:
        today0 = int(time.time()) - 86400
        vols = [r[5] for r in d1 if r[0] < today0][-20:]
        if vols:
            quotes[app]['av'] = int(sum(vols) / len(vols))
json.dump({'at': int(time.time()), 'q': quotes}, open(os.path.join(OUT, '_quotes.json'), 'w'), separators=(',', ':'))
log['ok'] = len(quotes)
json.dump(log, open(os.path.join(OUT, '_log.json'), 'w'))
print('ok', len(quotes), 'symbols', log)
