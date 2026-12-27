# NSE 5m (yfinance ~59 din): NIFTY, BANKNIFTY + Nifty50
import yfinance as yf, json, os, sys
n50 = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'nse_symbols.json')))['n50']
out = {}
for nm, y in [('NIFTY', '^NSEI'), ('BANKNIFTY', '^NSEBANK')] + [(s, s + '.NS') for s in n50]:
    try:
        h = yf.download(y, period='59d', interval='5m', progress=False, auto_adjust=False)
        g = lambda k: h[k].iloc[:, 0] if hasattr(h[k], 'columns') else h[k]
        out[nm] = [[int(t.timestamp()), float(o), float(a), float(b), float(c), float(v)] for t, o, a, b, c, v in zip(h.index, g('Open'), g('High'), g('Low'), g('Close'), g('Volume')) if o == o]
    except Exception as e: print('err', nm, e)
print('n', len(out)); json.dump(out, open(sys.argv[1], 'w'))
