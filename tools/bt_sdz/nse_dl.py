# NSE: Nifty50 stocks + NIFTY + BANKNIFTY: 1h (730 din) aur 1d (10 saal) yfinance. [t,o,h,l,c,v]
import yfinance as yf, json, os, sys
n50 = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'nse_symbols.json')))['n50']
S = [('NIFTY', '^NSEI'), ('BANKNIFTY', '^NSEBANK')] + [(s, s + '.NS') for s in n50]
out = {}
def rows(h):
    if not len(h): return []
    g = lambda k: h[k].iloc[:, 0] if hasattr(h[k], 'columns') else h[k]
    O, H, L, C, V = g('Open'), g('High'), g('Low'), g('Close'), g('Volume')
    return [[int(t.timestamp()), float(o), float(a), float(b), float(c), float(v)] for t, o, a, b, c, v in zip(h.index, O, H, L, C, V) if o == o and c == c]
for nm, y in S:
    try:
        out[nm] = {'1h': rows(yf.download(y, period='730d', interval='1h', progress=False, auto_adjust=False)),
                   '1d': rows(yf.download(y, period='10y', interval='1d', progress=False, auto_adjust=True))}
        print(nm, len(out[nm]['1h']), len(out[nm]['1d']))
    except Exception as e: print('err', nm, e)
json.dump(out, open(sys.argv[1], 'w'))
