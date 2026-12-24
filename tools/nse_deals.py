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
       'NATIONAL PENSION SERVICE', 'KUWAIT', 'QATAR', 'SAUDI', 'MONETARY AUTHORITY', 'PUBLIC SECTOR PENSION', 'CANADA PENSION', 'ONTARIO', 'GIC ', 'TEMASEK',
       'GQG', 'EMERGING MARKET', ' LLC', ' L.P', ' LP ', ' PTE', ' PLC', 'SICAV', 'UCITS', 'OEIC', 'S.A.', ' AG ', ' GMBH', 'INVESTMENT TRUST', 'ODI', 'INC.', ' INC ', 'CORP ', 'MORGAN', 'CITADEL', 'JANE STREET', 'TOWER RESEARCH', 'OPTIVER', 'SUSQUEHANNA', 'MILLENNIUM', 'EXODUSPOINT', 'QUADEYE', 'HRT ', 'VIRTU']
DII = ['MUTUAL FUND', ' MF ', ' MF', 'ASSET MANAGEMENT', 'AMC', 'LIFE INSURANCE', 'INSURANCE', 'GENERAL INSURANCE', 'PENSION FUND', 'PROVIDENT FUND',
       'NPS TRUST', 'EPFO', 'TRUSTEE', 'A/C ', 'SCHEME', 'BANK LTD', 'BANK LIMITED']
PROP = ['GRAVITON', 'SECURITIES', 'BROKING', 'CAPITAL', 'STOCK', 'TRADING', 'FINVEST', 'COMMODITIES', 'HFT', 'ALGO', 'QUANT']

MFK = ['MUTUAL FUND', ' MF ', ' MF', ' AMC', 'ASSET MANAGEMENT', 'ASSET MGMT']
INSK = ['INSURANCE', 'ASSURANCE']

def cat(name):
    n = ' ' + name.upper() + ' '
    if any(k in n for k in FII):
        return 'FII'
    if any(k in n for k in MFK):
        return 'MF'
    if any(k in n for k in INSK):
        return 'INS'
    if any(k in n for k in DII):
        return 'DII'
    if any(k in n for k in PROP):
        return 'PRO'
    return 'OTH'

GENERIC = {'LIMITED', 'LTD', 'INDIA', 'INDIAN', 'THE', 'AND', 'COMPANY', 'CORPORATION', 'INDUSTRIES', 'ENTERPRISES', 'INTERNATIONAL', 'HOLDINGS', 'GROUP', 'BANK', 'FINANCE', 'FINANCIAL', 'SERVICES', 'TECHNOLOGIES', 'PRIVATE', 'PVT', 'NATIONAL', 'GLOBAL'}

def prom_like(client, secname, sym):
    """Promoter group entity aksar company ka naam rakhti hai (jaise 'ADANI PROPERTIES' -> Adani Enterprises). Andaza."""
    c = ' ' + client.upper() + ' '
    words = [w for w in ''.join(ch if ch.isalnum() else ' ' for ch in (secname or sym).upper()).split() if len(w) >= 4 and w not in GENERIC]
    return bool(words) and (' ' + words[0] + ' ') in c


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
        k = cat(cl)
        if k in ('OTH', 'PRO') and prom_like(cl, d.get('security name', ''), sym):
            k = 'PROM'
        rows.append({'d': d.get('date', ''), 's': sym, 'n': d.get('security name', ''), 'c': cl, 'k': k, 'b': 1 if side.startswith('B') else -1,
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

# ═════════ Deals history (60 din) — chart par nishaan ke liye ═════════
def raw(name):
    try:
        return json.loads(urllib.request.urlopen(f'https://raw.githubusercontent.com/{REPO}/data/yf/{name}', timeout=15).read().decode())
    except Exception as e:
        log.append(f'raw {name}: {e}')
        return None

try:
    cur_deals = json.load(open(path)).get('deals', [])
except Exception:
    cur_deals = []
hist = raw('_deals_hist.json') or {'days': {}}
days = hist.get('days', {})
for d in cur_deals:
    if d.get('d'):
        days.setdefault(d['d'], [])
by = {}
for d in cur_deals:
    by.setdefault(d.get('d', ''), []).append(d)
for k, v in by.items():
    if k:
        days[k] = v  # us din ki poori list naye se
def dkey(s):
    try:
        return time.mktime(time.strptime(s.title(), '%d-%b-%Y'))
    except Exception:
        return 0
keep = sorted(days.keys(), key=dkey)[-60:]
json.dump({'at': int(time.time()), 'days': {k: days[k] for k in keep}}, open(os.path.join(OUT, '_deals_hist.json'), 'w'), separators=(',', ':'))
print('deals hist days', len(keep))

# ═════════ Delivery % (NSE sec_bhavdata_full) — Nifty 50 + deal wale stocks ═════════
try:
    N50 = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nse_symbols.json')))['n50']
except Exception:
    N50 = []
want = set(x.replace('_', '-') if x not in ('M&M',) else x for x in N50) | {'M&M', 'BAJAJ-AUTO'} | {d['s'] for d in cur_deals}
# Nifty 500 ki official list (NSE) — roz; fail ho to pichhli
N500 = []
try:
    txt = get('https://nsearchives.nseindia.com/content/indices/ind_nifty500list.csv')
    rd = csv.reader(io.StringIO(txt))
    hd = [h.strip().lower() for h in next(rd)]
    for r in rd:
        x = dict(zip(hd, [c.strip() for c in r]))
        if x.get('symbol'):
            N500.append({'s': x['symbol'], 'n': x.get('company name', ''), 'i': x.get('industry', '')})
    log.append(f'n500 {len(N500)}')
except Exception as e:
    log.append(f'n500: {e}')
if len(N500) < 400:
    N500 = (raw('_n500.json') or {}).get('l', N500)
json.dump({'at': int(time.time()), 'l': N500}, open(os.path.join(OUT, '_n500.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
W500 = {x['s'] for x in N500}
bh = raw('_bh500.json') or {'d': {}, 'have': []}
BH, have500 = bh.get('d', {}), set(bh.get('have', []))
dv = raw('_deliv.json') or {'d': {}, 'miss': []}
D, miss = dv.get('d', {}), set(dv.get('miss', []))
have = set()
for arr in D.values():
    for r in arr:
        have.add(r[0])
ist = time.gmtime(time.time() + 19800)
today = time.strftime('%Y%m%d', ist)
tries = 0
for back in range(0, 45):
    t = time.gmtime(time.time() + 19800 - back * 86400)
    if t.tm_wday >= 5:
        continue
    ymd = time.strftime('%Y%m%d', t)
    if (ymd in have and (ymd in have500 or not W500)) or (ymd in miss and ymd != today):
        continue
    if tries >= 10:
        break
    tries += 1
    url = 'https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_' + time.strftime('%d%m%Y', t) + '.csv'
    try:
        txt = get(url)
        if '<html' in txt[:200].lower():
            raise Exception('html')
        rd = csv.reader(io.StringIO(txt))
        head = [h.strip().upper() for h in next(rd)]
        n = 0
        for r in rd:
            x = dict(zip(head, [c.strip() for c in r]))
            if x.get('SERIES') not in ('EQ', 'BE'):
                continue
            dp = num(x.get('DELIV_PER'))
            if x.get('SYMBOL') in W500:
                BH.setdefault(x['SYMBOL'], []).append([ymd, round(dp, 1), int(num(x.get('TTL_TRD_QNTY')))])
            if x.get('SYMBOL') not in want:
                continue
            D.setdefault(x['SYMBOL'], []).append([ymd, round(dp, 2), int(num(x.get('TTL_TRD_QNTY'))), int(num(x.get('DELIV_QTY'))), num(x.get('CLOSE_PRICE'))])
            n += 1
        log.append(f'deliv {ymd}: {n}')
        if W500:
            have500.add(ymd)
    except Exception as e:
        if ymd != today:
            miss.add(ymd)
        log.append(f'deliv {ymd}: {str(e)[:60]}')
for k in D:
    seen = {}
    for r in D[k]:
        seen[r[0]] = r
    D[k] = sorted(seen.values())[-40:]
json.dump({'at': int(time.time()), 'd': D, 'miss': sorted(miss)[-60:]}, open(os.path.join(OUT, '_deliv.json'), 'w'), separators=(',', ':'))
print('deliv syms', len(D), log[-5:])
# Nifty 500: compact itihaas (sirf Action ke kaam ka) + app ke liye chhoti file (avg volume, delivery)
AV = {}
for k in list(BH):
    seen = {}
    for r in BH[k]:
        seen[r[0]] = r
    BH[k] = sorted(seen.values())[-25:]
    rows = BH[k]
    if not rows:
        continue
    prev = [r for r in rows if r[0] < today][-20:]
    if prev:
        AV[k] = [int(sum(r[2] for r in prev) / len(prev)), rows[-1][1], round(sum(r[1] for r in prev) / len(prev), 1), rows[-1][0]]
json.dump({'at': int(time.time()), 'd': BH, 'have': sorted(have500)[-40:]}, open(os.path.join(OUT, '_bh500.json'), 'w'), separators=(',', ':'))
json.dump({'at': int(time.time()), 'a': AV}, open(os.path.join(OUT, '_av500.json'), 'w'), separators=(',', ':'))
print('n500', len(N500), 'av500', len(AV))


# ═════════ Promoter buying / selling (NSE insider trading — PIT disclosures), pichhle 10 din ═════════
prom, plog = [], []
try:
    get('https://www.nseindia.com/', 15)
    time.sleep(1)
    t2 = time.gmtime(time.time() + 19800)
    t1 = time.gmtime(time.time() + 19800 - 10 * 86400)
    url = 'https://www.nseindia.com/api/corporates-pit?index=equities&from_date=' + time.strftime('%d-%m-%Y', t1) + '&to_date=' + time.strftime('%d-%m-%Y', t2)
    j = json.loads(get(url, 25))
    rows = j.get('data', j) if isinstance(j, dict) else j
    for r in rows or []:
        pc = str(r.get('personCategory', '')).upper()
        tt = str(r.get('tdpTransactionType', r.get('acqMode', ''))).upper()
        if 'PROMOTER' not in pc or not (tt.startswith('BUY') or tt.startswith('SELL')):
            continue
        q = num(r.get('secAcq', 0))
        v = num(r.get('secVal', 0))
        d = str(r.get('date', r.get('intimDt', r.get('acqtoDt', ''))))[:11]
        prom.append({'s': r.get('symbol', ''), 'd': d, 'b': 1 if tt.startswith('BUY') else -1, 'q': int(q), 'v': round(v / 1e7, 2), 'n': str(r.get('acqName', ''))[:60], 'c': pc.title()})
    plog.append(f'pit {len(prom)} of {len(rows or [])}')
except Exception as e:
    plog.append(f'pit: {str(e)[:80]}')
if not prom:
    old = raw('_prom.json')
    if old and old.get('rows'):
        prom = old['rows']
        plog.append('purana rakha')
json.dump({'at': int(time.time()), 'rows': prom, 'log': plog}, open(os.path.join(OUT, '_prom.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print('promoter', plog)

# ═════════ PDH / PDL (pichhle din ka High / Low / Close) — Nifty 500, app ke PDH/PDL Breakout tab ke liye ═════════
try:
    old = raw('_pdhl.json') or {}
    od = old.get('d', '')
    hr = time.gmtime(time.time() + 19800).tm_hour
    got = None
    for back in range(0, 8):
        t = time.gmtime(time.time() + 19800 - back * 86400)
        if t.tm_wday >= 5:
            continue
        ymd = time.strftime('%Y%m%d', t)
        if od and od >= ymd and len(next(iter(old.get('m', {}).values()), [])) >= 9:
            break
        if back == 0 and hr < 17:
            continue
        try:
            txt = get('https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_' + time.strftime('%d%m%Y', t) + '.csv')
            if '<html' in txt[:200].lower():
                raise Exception('html')
            rd = csv.reader(io.StringIO(txt))
            head = [h.strip().upper() for h in next(rd)]
            m = {}
            for r in rd:
                x = dict(zip(head, [c.strip() for c in r]))
                if x.get('SERIES') not in ('EQ', 'BE') or (W500 and x.get('SYMBOL') not in W500):
                    continue
                h_, l_, c_ = num(x.get('HIGH_PRICE')), num(x.get('LOW_PRICE')), num(x.get('CLOSE_PRICE'))
                if h_ and l_ and c_:
                    prev = [r for r in BH.get(x['SYMBOL'], []) if r[0] < ymd][-20:]
                    av = int(sum(r[2] for r in prev) / len(prev)) if prev else 0
                    avd = round(sum(r[1] for r in prev) / len(prev), 1) if prev else 0
                    m[x['SYMBOL']] = [h_, l_, c_, num(x.get('OPEN_PRICE')), num(x.get('PREV_CLOSE')), int(num(x.get('TTL_TRD_QNTY'))), round(num(x.get('DELIV_PER')), 1), av, avd]
            if len(m) > 50:
                got = {'at': int(time.time()), 'd': ymd, 'm': m}
                break
        except Exception as e:
            print('pdhl', ymd, str(e)[:60])
    if got:
        json.dump(got, open(os.path.join(OUT, '_pdhl.json'), 'w'), separators=(',', ':'))
        print('pdhl', got['d'], len(got['m']))
    elif old:
        json.dump(old, open(os.path.join(OUT, '_pdhl.json'), 'w'), separators=(',', ':'))
        print('pdhl purana', od)
except Exception as e:
    print('pdhl err', e)

# ═════════ Daily OHLC (Nifty 500, pichhle ~40 trading din) — app ke S9 / C2C / Narrow Range setups ke liye ═════════
try:
    D = raw('_d500.json') or {}
    days = list(D.get('days', []))
    rows = {}
    for k, arr in (D.get('s', {}) or {}).items():
        rows[k] = {days[i]: v for i, v in enumerate(arr) if i < len(days) and v}
    have = set(days)
    fetched = 0
    for back in range(0, 70):
        if fetched >= 45:
            break
        t = time.gmtime(time.time() + 19800 - back * 86400)
        if t.tm_wday >= 5:
            continue
        ymd = time.strftime('%Y%m%d', t)
        if ymd in have:
            continue
        if back == 0 and t.tm_hour < 17:
            continue
        if len(days) >= 40 and ymd < min(days):
            break
        try:
            txt = get('https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_' + time.strftime('%d%m%Y', t) + '.csv')
            fetched += 1
            if '<html' in txt[:200].lower():
                continue
            rd = csv.reader(io.StringIO(txt))
            head = [h.strip().upper() for h in next(rd)]
            m = {}
            for r in rd:
                x = dict(zip(head, [c.strip() for c in r]))
                if x.get('SERIES') not in ('EQ', 'BE') or (W500 and x.get('SYMBOL') not in W500):
                    continue
                o, h, l, c = num(x.get('OPEN_PRICE')), num(x.get('HIGH_PRICE')), num(x.get('LOW_PRICE')), num(x.get('CLOSE_PRICE'))
                if h and l and c:
                    m[x['SYMBOL']] = [o, h, l, c, int(num(x.get('TTL_TRD_QNTY')))]
            if len(m) > 50:
                days.append(ymd)
                have.add(ymd)
                for k, v in m.items():
                    rows.setdefault(k, {})[ymd] = v
        except Exception as e:
            print('d500', ymd, str(e)[:60])
    days = sorted(set(days))[-40:]
    out = {'at': int(time.time()), 'days': days, 's': {}}
    for k, dd in rows.items():
        arr = [dd.get(d) for d in days]
        if sum(1 for a in arr if a) >= 10:
            out['s'][k] = arr
    json.dump(out, open(os.path.join(OUT, '_d500.json'), 'w'), separators=(',', ':'))
    print('d500', len(days), 'days', len(out['s']), 'stocks', 'fetched', fetched)
except Exception as e:
    print('d500 err', e)

# ═════════ 52 Week High / Low (NSE ki daily file CM_52_wk_High_low_DDMMYYYY.csv) — app ke "52 Week High/Low" tab ke liye ═════════
try:
    old = raw('_52w.json') or {}
    got = None
    for back in range(0, 8):
        t = time.gmtime(time.time() + 19800 - back * 86400)
        if t.tm_wday >= 5:
            continue
        ymd = time.strftime('%Y%m%d', t)
        if old.get('d') == ymd:
            got = old
            break
        try:
            txt = get('https://nsearchives.nseindia.com/content/CM_52_wk_High_low_' + time.strftime('%d%m%Y', t) + '.csv')
        except Exception as e:
            print('52w', ymd, str(e)[:60])
            continue
        if '<html' in txt[:300].lower():
            continue
        lines = txt.splitlines()
        hi = next((i for i, l in enumerate(lines) if 'SYMBOL' in l.upper() and 'SERIES' in l.upper()), None)
        if hi is None:
            continue
        rd = csv.reader(io.StringIO('\n'.join(lines[hi:])))
        head = [h.strip().upper() for h in next(rd)]
        def col(*keys):
            for i, h in enumerate(head):
                if all(k in h for k in keys):
                    return i
            return None
        iS, iSe, iH, iHd, iL, iLd = col('SYMBOL'), col('SERIES'), col('52', 'HIGH'), None, col('52', 'LOW'), None
        for i, h in enumerate(head):
            if 'HIGH' in h and ('DATE' in h or h.endswith('_DT') or ' DT' in h):
                iHd = i
            if 'LOW' in h and ('DATE' in h or h.endswith('_DT') or ' DT' in h):
                iLd = i
        if iH == iHd:
            iH = next((i for i, h in enumerate(head) if '52' in h and 'HIGH' in h and i != iHd), iH)
        if iL == iLd:
            iL = next((i for i, h in enumerate(head) if '52' in h and 'LOW' in h and i != iLd), iL)
        m = {}
        for r in rd:
            if not r or iS is None or len(r) <= max(iS, iH or 0, iL or 0):
                continue
            sym, ser = r[iS].strip(), (r[iSe].strip() if iSe is not None else 'EQ')
            if ser not in ('EQ', 'BE') or (W500 and sym not in W500):
                continue
            h, l = num(r[iH]), num(r[iL])
            if h and l:
                m[sym] = [h, r[iHd].strip() if iHd is not None and iHd < len(r) else '', l, r[iLd].strip() if iLd is not None and iLd < len(r) else '']
        if len(m) > 50:
            got = {'at': int(time.time()), 'd': ymd, 'm': m, 'head': head}
            break
    if got:
        json.dump(got, open(os.path.join(OUT, '_52w.json'), 'w'), separators=(',', ':'))
        print('52w', got.get('d'), len(got.get('m', {})), 'stocks')
    elif old:
        json.dump(old, open(os.path.join(OUT, '_52w.json'), 'w'), separators=(',', ':'))
        print('52w old kept')
except Exception as e:
    print('52w err', e)
