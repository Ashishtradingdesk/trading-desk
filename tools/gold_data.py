#!/usr/bin/env python3
"""Gold ka Bias ke liye data: COMEX gold (GC=F) daily + 15m, USD/INR 15m, Dollar Index + US 10Y daily,
CFTC COT (managed money, gold), GLD ETF holdings. Output: out/yf/_gold.json. Koi part fail ho to purana data rakho."""
import json, os, sys, time, csv, io, urllib.request
OUT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'out', 'yf')
os.makedirs(OUT, exist_ok=True)
REPO = os.environ.get('GITHUB_REPOSITORY', 'Ashishtradingdesk/trading-desk')
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36', 'Accept': '*/*'}

def raw(name):
    try:
        return json.loads(urllib.request.urlopen(f'https://raw.githubusercontent.com/{REPO}/data/yf/{name}', timeout=15).read().decode())
    except Exception:
        return None

def get(url, t=20):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=t) as r:
        return r.read().decode('utf-8', 'replace')

old = raw('_gold.json') or {}
out = {'at': int(time.time())}
try:
    import yfinance as yf
    def daily(sym, period='2y'):
        d = yf.Ticker(sym).history(period=period, interval='1d', auto_adjust=False)
        return [[int(ix.timestamp()), round(float(r['Open']), 4), round(float(r['High']), 4), round(float(r['Low']), 4), round(float(r['Close']), 4)] for ix, r in d.iterrows() if r['Close'] == r['Close']]
    def intra(sym):
        d = yf.Ticker(sym).history(period='5d', interval='15m', auto_adjust=False)
        return [[int(ix.timestamp()), round(float(r['Close']), 4)] for ix, r in d.iterrows() if r['Close'] == r['Close']]
    for k, sym, fn in [('gc_d', 'GC=F', lambda s: daily(s)), ('gc_15', 'GC=F', intra), ('inr_15', 'INR=X', intra),
                       ('inr_d', 'INR=X', lambda s: daily(s, '3mo')), ('cl_d', 'CL=F', lambda s: daily(s)), ('si_d', 'SI=F', lambda s: daily(s)), ('dxy_d', 'DX-Y.NYB', lambda s: daily(s, '3mo')), ('tnx_d', '^TNX', lambda s: daily(s, '3mo'))]:
        try:
            v = fn(sym)
            out[k] = v if v else old.get(k, [])
        except Exception as e:
            print(k, 'err', e)
            out[k] = old.get(k, [])
except Exception as e:
    print('yfinance err', e)
    for k in ('gc_d', 'gc_15', 'inr_15', 'inr_d', 'dxy_d', 'tnx_d', 'cl_d', 'si_d'):
        out[k] = old.get(k, [])

# CFTC COT — Disaggregated Futures Only, Gold (COMEX) code 088691: managed money long/short
try:
    url = ('https://publicreporting.cftc.gov/resource/72hh-3qpy.json?cftc_contract_market_code=088691'
           '&$order=report_date_as_yyyy_mm_dd%20DESC&$limit=12')
    j = json.loads(get(url))
    cot = []
    for r in j:
        L, Sh = float(r.get('m_money_positions_long_all') or 0), float(r.get('m_money_positions_short_all') or 0)
        cot.append({'d': str(r.get('report_date_as_yyyy_mm_dd', ''))[:10], 'L': int(L), 'S': int(Sh), 'net': int(L - Sh), 'oi': int(float(r.get('open_interest_all') or 0))})
    out['cot'] = cot if cot else old.get('cot', [])
except Exception as e:
    print('cot err', e)
    out['cot'] = old.get('cot', [])

# GLD (SPDR Gold Trust) holdings — tonnes
try:
    txt = get('https://www.spdrgoldshares.com/assets/dynamic/GLD/GLD_US_archive_EN.csv')
    rows = list(csv.reader(txt.replace('\r\n', '\n').replace('\r', '\n').splitlines()))
    hi = next(i for i, r in enumerate(rows) if r and r[0].strip().lower() == 'date')
    head = [h.strip().lower() for h in rows[hi]]
    ti = next(i for i, h in enumerate(head) if 'tonnes' in h)
    g = []
    for r in rows[hi + 1:]:
        if len(r) > ti and r[0].strip():
            try:
                g.append([r[0].strip(), float(r[ti].replace(',', ''))])
            except Exception:
                pass
    out['gld'] = g[-15:] if g else old.get('gld', [])
except Exception as e:
    print('gld err', e)
    out['gld'] = old.get('gld', [])

json.dump(out, open(os.path.join(OUT, '_gold.json'), 'w'), separators=(',', ':'))
print('gold', {k: (len(v) if isinstance(v, list) else v) for k, v in out.items()})
