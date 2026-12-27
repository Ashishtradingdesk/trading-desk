# NSE 15m (yfinance limit ~59 din): NIFTY, BANKNIFTY + Nifty50 + Next50
import yfinance as yf, json, os, sys
n50 = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'nse_symbols.json')))['n50']
nx = 'ABB ADANIENSOL ADANIGREEN ADANIPOWER AMBUJACEM BAJAJHLDNG BANKBARODA BHEL BOSCHLTD CANBK CHOLAFIN DABUR DLF DMART GAIL GODREJCP HAL HAVELLS HINDZINC ICICIGI ICICIPRULI INDHOTEL IOC IRCTC JINDALSTEL JSWENERGY MOTHERSON NAUKRI PFC PIDILITIND PNB RECLTD SHREECEM SIEMENS TATAPOWER TORNTPHARM TVSMOTOR UNITDSPR VBL VEDL ZYDUSLIFE COLPAL MARICO BERGEPAINT MUTHOOTFIN LUPIN AUROPHARMA'.split()
S = [('NIFTY', '^NSEI'), ('BANKNIFTY', '^NSEBANK')] + [(s, s + '.NS') for s in dict.fromkeys(n50 + [x for x in nx if x not in n50])]
out = {}
for nm, y in S:
    try:
        h = yf.download(y, period='59d', interval='15m', progress=False, auto_adjust=False)
        g = lambda k: h[k].iloc[:, 0] if hasattr(h[k], 'columns') else h[k]
        out[nm] = [[int(t.timestamp()), float(o), float(a), float(b), float(c), float(v)] for t, o, a, b, c, v in zip(h.index, g('Open'), g('High'), g('Low'), g('Close'), g('Volume')) if o == o]
    except Exception as e: print('err', nm, e)
print('n', len(out)); json.dump(out, open(sys.argv[1], 'w'))
