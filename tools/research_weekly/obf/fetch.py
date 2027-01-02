import io, json, sys, zipfile, urllib.request, pandas as pd, numpy as np
SPAN = {'3m': ('2025-12', '2026-11'), '5m': ('2025-06', '2026-11'), '15m': ('2023-01', '2026-11'), '1h': ('2021-01', '2026-11'), '4h': ('2021-01', '2026-11')}
for sym in ['BTCUSDT', 'PAXGUSDT']:
    for iv, (a, b) in SPAN.items():
        parts = []
        for m in pd.period_range(a, b, freq='M'):
            u = f'https://data.binance.vision/data/spot/monthly/klines/{sym}/{iv}/{sym}-{iv}-{m}.zip'
            try:
                z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(u, timeout=60).read())); parts.append(pd.read_csv(z.open(z.namelist()[0]), header=None, usecols=[0, 1, 2, 3, 4]))
            except Exception: pass
        d = pd.concat(parts); d.columns = ['t', 'o', 'h', 'l', 'c']; d['t'] = np.where(d.t > 1e14, d.t // 1000, d.t) // 1000
        d = d.drop_duplicates('t').sort_values('t')
        json.dump([[int(r.t), r.o, r.h, r.l, r.c] for r in d.itertuples()], open(f'/tmp/{sym}_{iv}.json', 'w'))
        print(sym, iv, len(d), pd.to_datetime(d.t.min(), unit='s').date(), pd.to_datetime(d.t.max(), unit='s').date(), flush=True)
