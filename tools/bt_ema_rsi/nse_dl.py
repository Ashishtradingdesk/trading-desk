# Nifty / BankNifty: 1m (last ~29 din, 7-din chunks) + 15m (last 59 din) yfinance se. Time = UTC epoch sec, bar open.
import yfinance as yf, json, datetime as dt, sys
out = {}
def grab(sym, iv, days, chunk):
    end = dt.datetime.utcnow(); st = end - dt.timedelta(days=days); rows = {}
    while st < end:
        e = min(st + dt.timedelta(days=chunk), end)
        try:
            h = yf.download(sym, start=st, end=e, interval=iv, progress=False, auto_adjust=False)
            if len(h):
                O, H, L, C = [h[k].iloc[:, 0] if hasattr(h[k], 'columns') else h[k] for k in ('Open', 'High', 'Low', 'Close')]
                for t, o, hh, ll, cc in zip(h.index, O, H, L, C):
                    if o == o: rows[int(t.timestamp())] = [float(o), float(hh), float(ll), float(cc)]
        except Exception as ex: print('err', sym, iv, ex)
        st = e
    return [[t] + rows[t] for t in sorted(rows)]
for nm, y in [('NIFTY', '^NSEI'), ('BANKNIFTY', '^NSEBANK')]:
    out[nm] = {'1m': grab(y, '1m', 29, 6), '15m': grab(y, '15m', 59, 59)}
    print(nm, len(out[nm]['1m']), len(out[nm]['15m']))
import os
n50 = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'nse_symbols.json')))['n50']
for s in n50:
    out['STK:' + s] = {'1m': grab(s + '.NS', '1m', 29, 6), '15m': grab(s + '.NS', '15m', 59, 59)}
print('stocks', len(n50))
json.dump(out, open(sys.argv[1], 'w'))
