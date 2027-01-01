# PAXG (Gold) 4H + 15m Binance se → /tmp/paxg_4h.json, /tmp/paxg_15m.json
import io, json, zipfile, urllib.request, pandas as pd, numpy as np
for iv in ['4h', '15m']:
    parts = []
    for m in pd.period_range('2021-01', '2026-12', freq='M'):
        u = f'https://data.binance.vision/data/spot/monthly/klines/PAXGUSDT/{iv}/PAXGUSDT-{iv}-{m}.zip'
        try:
            z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(u, timeout=60).read())); parts.append(pd.read_csv(z.open(z.namelist()[0]), header=None, usecols=[0, 1, 2, 3, 4]))
        except Exception: pass
    d = pd.concat(parts); d.columns = ['t', 'o', 'h', 'l', 'c']; d['t'] = np.where(d.t > 1e14, d.t // 1000, d.t) // 1000
    d = d.drop_duplicates('t').sort_values('t')
    json.dump([{'time': int(r.t), 'open': r.o, 'high': r.h, 'low': r.l, 'close': r.c} for r in d.itertuples()], open(f'/tmp/paxg_{iv}.json', 'w'))
    print(iv, len(d), pd.to_datetime(d.t.min(), unit='s'), pd.to_datetime(d.t.max(), unit='s'))
