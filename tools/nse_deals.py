#!/usr/bin/env python3
"""NSE Bulk + Block deals (aaj ke) laakar <out>/yf/_deals.json banata hai.
Source: nsearchives.nseindia.com/content/equities/bulk.csv aur block.csv (NSE ki public daily files).
Fail ho jaye to pichhli _deals.json (data branch) wapas likh deta hai."""
import csv, io, json, os, sys, time, urllib.request, http.cookiejar

OUT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'out', 'yf')
os.makedirs(OUT, exist_ok=True)
REPO = os.environ.get('GITHUB_REPOSITORY', 'Ashishtradingdesk/trading-desk')
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      'Accept': 'text/csv,application/json,text/html,*/*', 'Accept-Language': 'en-US,en;q=0.9', 'Referer': 'https://www.nseindia.com/'}
cj = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
log = []

def get(url, t=15):
    with op.open(urllib.request.Request(url, headers=UA), timeout=t) as r:
        return r.read().decode('utf-8', 'replace')

FII = ['FPI', 'FOREIGN', 'SINGAPORE', 'MAURITIUS', 'CAYMAN', 'LUXEMBOURG', 'GOLDMAN', 'MORGAN STANLEY', 'CITIGROUP', 'BNP PARIBAS', 'SOCIETE GENERALE',
       'J P MORGAN', 'JP MORGAN', 'JPMORGAN', 'MERRILL', 'BOFA', 'NOMURA', 'UBS ', 'CLSA', 'VANGUARD', 'BLACKROCK', 'ABU DHABI', 'NORGES', 'FIDELITY',
       'HSBC GLOBAL', 'COPTHALL', 'MACQUARIE', 'BARCLAYS', 'CREDIT SUISSE', 'DEUTSCHE', 'GOVERNMENT OF', 'INVESCO', 'ISHARES', 'TEMPLETON GLOBAL',
       'NATIONAL PENSION SERVICE', 'KUWAIT', 'QATAR', 'SAUDI', 'MONETARY AUTHORITY', 'PUBLIC SECTOR PENSION', 'CANADA PENSION', 'ONTARIO', 'GIC ', 'TEMASEK']
DII = ['MUTUAL FUND', ' MF ', ' MF', 'ASSET MANAGEMENT', 'AMC', 'LIFE INSURANCE', 'INSURANCE', 'GENERAL INSURANCE', 'PENSION FUND', 'PROVIDENT FUND',
       'NPS TRUST', 'EPFO', 'TRUSTEE', 'A/C ', 'SCHEME', 'BANK LTD', 'BANK LIMITED']
PROP = ['GRAVITON', 'SECURITIES', 'BROKING', 'CAPITAL', 'STOCK', 'TRADING', 'FINVEST', 'COMMODITIES', 'HFT', 'ALGO', 'QUANT']

def cat(name):
    n = ' ' + name.upper() + ' '
    if any(k in n for k in FII):
        return 'FII'
    if any(k in n for k in DII):
        return 'DII'
    if any(k in n for k in PROP):
        return 'PRO'
    return 'OTH'

def num(x):
    try:
        return float(str(x).replace(',', '').strip())
    except Exception:
        return 0.0

def parse_csv(txt, kind):
    rows = []
    rd = csv.reader(io.StringIO(txt))
    head = None
    for r in rd:
        if not r or not any(c.strip() for c in r):
            continue
        if head is None:
            head = [h.strip().lower() for h in r]
            continue
        d = dict(zip(head, [c.strip() for c in r]))
        sym = d.get('symbol', '')
        if not sym:
            continue
        side = (d.get('buy/sell') or d.get('buy / sell') or '').upper()
        qty = num(d.get('quantity traded') or d.get('quantity') or 0)
        px = num(next((v for k, v in d.items() if 'price' in k), 0))
        cl = d.get('client name', '')
        rows.append({'d': d.get('date', ''), 's': sym, 'n': d.get('security name', ''), 'c': cl, 'k': cat(cl), 'b': 1 if side.startswith('B') else -1,
                     'q': int(qty), 'p': round(px, 2), 'v': round(qty * px / 1e7, 2), 't': kind})
    return rows

deals, src = [], ''
for kind, url in (('BULK', 'https://nsearchives.nseindia.com/content/equities/bulk.csv'), ('BLOCK', 'https://nsearchives.nseindia.com/content/equities/block.csv')):
    for attempt in range(3):
        try:
            txt = get(url)
            if '<html' in txt[:200].lower():
                raise Exception('html mila, csv nahi')
            got = parse_csv(txt, kind)
            deals += got
            src += f'{kind}:{len(got)} '
            break
        except Exception as e:
            log.append(f'{kind} try{attempt + 1}: {e}')
            if attempt == 0:
                try:
                    get('https://www.nseindia.com/', 15)  # cookies
                except Exception as e2:
                    log.append(f'home: {e2}')
            time.sleep(2)

if not deals:
    # fallback: NSE ka JSON (cookie ke saath)
    try:
        get('https://www.nseindia.com/', 15)
        j = json.loads(get('https://www.nseindia.com/api/snapshot-capital-market-largedeal'))
        for kind, key in (('BULK', 'BULK_DEALS_DATA'), ('BLOCK', 'BLOCK_DEALS_DATA')):
            for d in j.get(key) or []:
                cl = d.get('clientName', '')
                q, p = num(d.get('qty')), num(d.get('watp'))
                deals.append({'d': d.get('date', ''), 's': d.get('symbol', ''), 'n': d.get('name', ''), 'c': cl, 'k': cat(cl),
                              'b': 1 if str(d.get('buySell', '')).upper().startswith('B') else -1, 'q': int(q), 'p': round(p, 2), 'v': round(q * p / 1e7, 2), 't': kind})
        src = 'api ' + str(len(deals))
    except Exception as e:
        log.append(f'api: {e}')

path = os.path.join(OUT, '_deals.json')
if deals:
    json.dump({'at': int(time.time()), 'src': src.strip(), 'date': deals[0]['d'], 'deals': deals, 'log': log}, open(path, 'w'), separators=(',', ':'))
    print('deals ok', src, len(deals))
else:
    try:  # pichhla data bachao
        old = urllib.request.urlopen(f'https://raw.githubusercontent.com/{REPO}/data/yf/_deals.json', timeout=15).read().decode()
        j = json.loads(old)
        j['log'] = log + ['purana data rakha']
        json.dump(j, open(path, 'w'), separators=(',', ':'))
        print('deals: purana rakha', log)
    except Exception as e:
        json.dump({'at': int(time.time()), 'src': '', 'date': '', 'deals': [], 'log': log + [f'old: {e}']}, open(path, 'w'))
        print('deals fail', log, e)
