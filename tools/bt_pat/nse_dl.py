# NSE data yfinance se: daily (10 saal), 1h (730 din), 15m/5m (60 din). nse_<tf>.json
import json, sys, time, urllib.request, yfinance as yf
tf = sys.argv[1]
L = [x['s'] for x in json.loads(urllib.request.urlopen('https://raw.githubusercontent.com/Ashishtradingdesk/trading-desk/data/yf/_n500.json', timeout=20).read().decode())['l']]
N = {'1d': 150, '1h': 100, '15m': 100, '5m': 60}[tf]; per = {'1d': '10y', '1h': '730d', '15m': '60d', '5m': '60d'}[tf]
syms = [s + '.NS' for s in L[:N]] + ['^NSEI', '^NSEBANK']
out = {}
for i in range(0, len(syms), 25):
    ch = syms[i:i + 25]
    for t in range(3):
        try:
            df = yf.download(ch, period=per, interval=tf, group_by='ticker', auto_adjust=True, progress=False, threads=True); break
        except Exception as e: print('retry', e); time.sleep(5)
    for s in ch:
        try:
            d = df[s].dropna()
            rows = [[int(ix.timestamp()), float(r.Open), float(r.High), float(r.Low), float(r.Close), float(r.Volume)] for ix, r in d.iterrows() if r.Close > 0]
            if len(rows) > 100: out[s] = rows
        except Exception: pass
json.dump(out, open(f'nse_{tf}.json', 'w')); print(tf, 'stocks', len(out), 'bars', sum(len(v) for v in out.values()))
