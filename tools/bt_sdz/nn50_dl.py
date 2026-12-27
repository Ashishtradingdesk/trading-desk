# Out-of-sample check: Nifty Next 50 / bade midcap (jo N50 mein nahi) — daily 10 saal
import yfinance as yf, json, os, sys
n50 = set(json.load(open(os.path.join(os.path.dirname(__file__), '..', 'nse_symbols.json')))['n50'])
L = 'ABB ADANIENSOL ADANIGREEN ADANIPOWER AMBUJACEM BAJAJHLDNG BANKBARODA BEL BHEL BOSCHLTD BPCL CANBK CHOLAFIN DABUR DIVISLAB DLF DMART GAIL GODREJCP HAL HAVELLS HINDZINC ICICIGI ICICIPRULI INDHOTEL IOC IRCTC JINDALSTEL JSWENERGY MOTHERSON NAUKRI PFC PIDILITIND PNB RECLTD SHREECEM SIEMENS TATAPOWER TORNTPHARM TVSMOTOR UNITDSPR VBL VEDL ZYDUSLIFE COLPAL MARICO BERGEPAINT MUTHOOTFIN TATACOMM PAGEIND LUPIN AUROPHARMA'.split()
out = {}
for s in [x for x in L if x not in n50]:
    try:
        h = yf.download(s + '.NS', period='10y', interval='1d', progress=False, auto_adjust=True)
        g = lambda k: h[k].iloc[:, 0] if hasattr(h[k], 'columns') else h[k]
        out[s] = [[int(t.timestamp()), float(o), float(a), float(b), float(c), float(v)] for t, o, a, b, c, v in zip(h.index, g('Open'), g('High'), g('Low'), g('Close'), g('Volume')) if o == o]
    except Exception as e: print('err', s, e)
print('stocks', len(out)); json.dump(out, open(sys.argv[1], 'w'))
