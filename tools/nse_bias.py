#!/usr/bin/env python3
"""🔮 Kal ka Bias — har Nifty 50 stock ke liye agle din ka andaza (Bullish / Neutral / Bearish).
Sanket: FII/DII bulk-block deal, delivery %, volume + VWAP, close kahan hua, trend (SMA20), NIFTY.
Pichhle ~25 din par wahi niyam chala kar hisaab (kitna sahi nikla) bhi deta hai.
Input: <out>/yf/*.json (nse_data.py), _deliv.json, _deals_hist.json (nse_deals.py). Output: <out>/yf/_bias.json"""
import json, os, sys, time, glob

OUT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'out', 'yf')
here = os.path.dirname(os.path.abspath(__file__))
N50 = json.load(open(os.path.join(here, 'nse_symbols.json')))['n50']

def ld(name):
    try:
        return json.load(open(os.path.join(OUT, name)))
    except Exception:
        return None

def ist_date(ts):
    return time.strftime('%Y%m%d', time.gmtime(ts + 19800))

def app_key(nm):
    return 'NSE:BSE' if nm == 'BSE' else 'BSE:' + nm.replace('&', '_').replace('-', '_')

def nse_sym(nm):
    return nm if nm in ('M&M',) else nm.replace('_', '-')

dv = (ld('_deliv.json') or {}).get('d', {})
dh = (ld('_deals_hist.json') or {}).get('days', {})
MON = {m: i for i, m in enumerate(['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'], 1)}
deals = {}  # (date, sym) -> net FII+DII crore
prom = {}  # sym -> [(date, net crore)]
for x in (ld('_prom.json') or {}).get('rows', []):
    try:
        dd, mm, yy = x['d'].replace(' ', '-').split('-')[:3]
        key = f'{int(yy):04d}{MON[mm.upper()[:3]]:02d}{int(dd):02d}'
    except Exception:
        continue
    prom.setdefault(x['s'], []).append((key, x['b'] * x['v']))
for d, L in dh.items():
    try:
        dd, mm, yy = d.split('-')
        key = f'{int(yy):04d}{MON[mm.upper()[:3]]:02d}{int(dd):02d}'
    except Exception:
        continue
    for x in L:
        if x.get('k') in ('FII', 'DII', 'MF', 'INS'):
            deals[(key, x['s'])] = deals.get((key, x['s']), 0) + x['b'] * x['v']

def daily(j):
    rows = {}
    for r in j.get('d1', []):
        rows[ist_date(r[0])] = r  # [t,o,h,l,c,v]
    return rows

def vwap_by_day(j):
    acc = {}
    for r in j.get('m5', []):
        d = ist_date(r[0])
        tp = (r[2] + r[3] + r[4]) / 3
        a = acc.setdefault(d, [0.0, 0.0])
        a[0] += tp * r[5]
        a[1] += r[5]
    return {d: a[0] / a[1] for d, a in acc.items() if a[1] > 0}

nj = ld('NSE_NIFTY.json') or {}
nd = daily(nj)
ndates = sorted(nd)
nchg = {}
for i in range(1, len(ndates)):
    p, c = nd[ndates[i - 1]][4], nd[ndates[i]][4]
    nchg[ndates[i]] = (c - p) / p * 100 if p else 0

now_ist = time.gmtime(time.time() + 19800)
today = time.strftime('%Y%m%d', now_ist)
after_close = now_ist.tm_hour * 60 + now_ist.tm_min >= 15 * 60 + 40

def score(sym_nm, D, dates, d1, vw):
    i = dates.index(D)
    if i < 21:
        return None
    o, h, l, c, v = d1[D][1:6]
    pc = d1[dates[i - 1]][4]
    chg = (c - pc) / pc * 100 if pc else 0
    sc, why = 0.0, []
    ns = nse_sym(sym_nm)
    # 1) FII/DII deal
    net = deals.get((D, ns))
    if net:
        w = 2 if abs(net) >= 25 else 1
        sc += w if net > 0 else -w
        why.append(f"FII/DII {'BUY' if net > 0 else 'SELL'} ₹{abs(net):.0f}Cr")
        if abs(chg) >= 2 and (chg > 0) == (net > 0):
            sc += 1 if net > 0 else -1
            why.append('bada move + institution saath')
    pn = sum(v for d, v in prom.get(ns, []) if d <= D and d >= dates[max(0, i - 3)])
    if pn:
        sc += 2 if pn > 0 else -2
        why.append(f"Promoter {'BUY' if pn > 0 else 'SELL'} ₹{abs(pn):.1f}Cr")
    # 2) delivery %
    arr = dv.get(ns) or []
    dmap = {r[0]: r[1] for r in arr}
    if D in dmap:
        prev = [r[1] for r in arr if r[0] < D][-20:]
        if len(prev) >= 5:
            avg = sum(prev) / len(prev)
            dp = dmap[D]
            if dp >= avg + 10 and abs(chg) >= 0.3:
                w = 2 if dp >= avg + 20 else 1
                sc += w if chg > 0 else -w
                why.append(f"delivery {dp:.0f}% (avg {avg:.0f}%)")
    # 3) volume + VWAP
    vols = [d1[x][5] for x in dates[i - 20:i]]
    av = sum(vols) / len(vols) if vols else 0
    if av and v >= 2 * av:
        vp = vw.get(D)
        if vp:
            if c > vp and chg > 0:
                sc += 1; why.append(f"volume {v / av:.1f}x, close > VWAP")
            elif c < vp and chg < 0:
                sc -= 1; why.append(f"volume {v / av:.1f}x, close < VWAP")
    # 4) close location
    if h > l:
        pos = (c - l) / (h - l)
        if pos >= 0.75:
            sc += 1; why.append('close High ke paas')
        elif pos <= 0.25:
            sc -= 1; why.append('close Low ke paas')
    # 5) trend
    sma = sum(d1[x][4] for x in dates[i - 19:i + 1]) / 20
    if c > sma * 1.002:
        sc += 1; why.append('SMA20 ke upar')
    elif c < sma * 0.998:
        sc -= 1; why.append('SMA20 ke neeche')
    # 6) market
    m = nchg.get(D)
    if m is not None:
        if m >= 0.3:
            sc += 0.5; why.append(f'NIFTY +{m:.1f}%')
        elif m <= -0.3:
            sc -= 0.5; why.append(f'NIFTY {m:.1f}%')
    b = 'B' if sc >= 2 else 'S' if sc <= -2 else 'N'
    return {'sc': round(sc, 1), 'b': b, 'why': why, 'c': c, 'chg': round(chg, 2)}

rows, hist = [], {}
latest = None
for nm in N50:
    key = app_key(nm)
    j = ld(key.replace(':', '_') + '.json')
    if not j:
        continue
    d1 = daily(j)
    vw = vwap_by_day(j)
    dates = sorted(d1)
    if not dates:
        continue
    last = dates[-1]
    if last == today and not after_close:
        dates = dates[:-1]  # aaj ka din abhi pura nahi
    for D in dates[-26:]:
        r = score(nm, D, dates, d1, vw)
        if not r:
            continue
        k = dates.index(D)
        if k + 1 < len(dates):
            nc = d1[dates[k + 1]][4]
            r['next'] = round((nc - r['c']) / r['c'] * 100, 2)
        hist.setdefault(D, {})[key] = r
    if dates:
        latest = max(latest or '', dates[-1])

out_rows = []
if latest:
    for key, r in (hist.get(latest) or {}).items():
        out_rows.append({'s': key, **r})
out_rows.sort(key=lambda x: -x['sc'])

# hisaab: jin dinon ka agla din aa chuka
byday, tb, hb, ts_, hs, rb, rs = [], 0, 0, 0, 0, 0, 0
for D in sorted(hist):
    if D == latest:
        continue
    vals = [r for r in hist[D].values() if 'next' in r]
    bu = [r for r in vals if r['b'] == 'B']
    be = [r for r in vals if r['b'] == 'S']
    if not vals:
        continue
    bh = sum(1 for r in bu if r['next'] > 0)
    sh = sum(1 for r in be if r['next'] < 0)
    byday.append({'d': D, 'bn': len(bu), 'bh': bh, 'sn': len(be), 'sh': sh,
                  'bavg': round(sum(r['next'] for r in bu) / len(bu), 2) if bu else None,
                  'savg': round(sum(r['next'] for r in be) / len(be), 2) if be else None})
    tb += len(bu); hb += bh; ts_ += len(be); hs += sh
    rb += sum(1 for r in bu if r['next'] < 0); rs += sum(1 for r in be if r['next'] > 0)
prev = None
if byday:
    pd = byday[-1]['d']
    prev = {'d': pd, 'rows': sorted([{'s': k, 'b': r['b'], 'sc': r['sc'], 'next': r.get('next')} for k, r in hist[pd].items() if r['b'] != 'N'], key=lambda x: -x['sc'])}

json.dump({'at': int(time.time()), 'date': latest, 'nifty': round(nchg.get(latest, 0), 2) if latest else None,
           'rows': out_rows, 'acc': {'bn': tb, 'bh': hb, 'sn': ts_, 'sh': hs, 'rb': rb, 'rs': rs, 'days': len(byday), 'by': byday[-25:]}, 'prev': prev,
           'note': 'deals sirf jamaa hone wale dinon ke; delivery ~30 din'},
          open(os.path.join(OUT, '_bias.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print('bias', latest, len(out_rows), 'acc', tb, hb, ts_, hs)
