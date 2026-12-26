#!/usr/bin/env python3
"""📈 NSE Swing (daily) — din mein ek baar, market band hone ke baad. Nifty 500, 14 mahine daily data.
Backtest (N500, 2023-26, kharcha 0.25%): EMA Trend (20/50 cross, SMA200 ke upar) har saal plus, pichhla 1 saal 685 trade, +2.07%/trade, PF 1.47 (~47 din).
3 Din Girawat (SMA200 upar, roz top 2, Nifty>50DMA): 62% jeet, pichhla 1 saal +0.49%/trade (~4 din)."""
import json, os, sys, time, urllib.request
OUT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'out', 'yf'); os.makedirs(OUT, exist_ok=True)
REPO = os.environ.get('GITHUB_REPOSITORY', 'Ashishtradingdesk/trading-desk')
def raw(name):
    try: return json.loads(urllib.request.urlopen(f'https://raw.githubusercontent.com/{REPO}/data/yf/{name}', timeout=15).read().decode())
    except Exception: return None
ist = time.gmtime(time.time() + 19800); today = time.strftime('%Y%m%d', ist); after = ist.tm_hour * 60 + ist.tm_min >= 15 * 60 + 50
old = raw('_swing.json')
fresh = old and old.get('v') == 3 and old.get('d') and (old['d'] == today or (not after and time.time() - old.get('at', 0) < 20 * 3600) or (ist.tm_wday >= 5 and time.time() - old.get('at', 0) < 72 * 3600))
if fresh and os.environ.get('FORCE') != '1':
    json.dump(old, open(os.path.join(OUT, '_swing.json'), 'w'), separators=(',', ':')); print('swing purana', old['d']); sys.exit(0)
import yfinance as yf
syms = [x['s'] for x in (raw('_n500.json') or {}).get('l', [])]
dk = lambda ix: time.strftime('%Y%m%d', time.gmtime(ix.timestamp() + 19800))
def rows(df):
    df = df.dropna(); out = [(dk(ix), float(r.Open), float(r.High), float(r.Low), float(r.Close)) for ix, r in df.iterrows() if r.Close > 0]
    if out and not after and out[-1][0] == today: out = out[:-1]
    return out
def ema(a, n):
    k = 2 / (n + 1); o = []; e = a[0]
    for i, v in enumerate(a): e = v * k + e * (1 - k) if i else v; o.append(e)
    return o
def ind(R):
    c = [r[4] for r in R]; n = len(c); s200 = [None] * n; s = 0; A = [0] * n; a = 0
    for i in range(n):
        s += c[i]
        if i >= 200: s -= c[i - 200]
        if i >= 199: s200[i] = s / 200
        if i:
            tr = max(R[i][2] - R[i][3], abs(R[i][2] - c[i - 1]), abs(R[i][3] - c[i - 1])); a = (a * (i - 1) + tr) / i if i <= 14 else (a * 13 + tr) / 14; A[i] = a
    return dict(c=c, e20=ema(c, 20), e50=ema(c, 50), s200=s200, a=A)
def sim(R, X, kind, i0):
    T = []; n = len(R); busy = -1
    for i in range(max(i0, 205), n):
        if i <= busy: continue
        c = X['c'][i]
        if X['s200'][i] is None or c < X['s200'][i]: continue
        if kind == 'ema':
            if not (X['e20'][i] > X['e50'][i] and X['e20'][i - 1] <= X['e50'][i - 1]): continue
            mh = 120; ex = lambda j: X['e20'][j] < X['e50'][j]
        else:
            if not (c < X['c'][i - 1] < X['c'][i - 2] < X['c'][i - 3]): continue
            mh = 7; ex = lambda j: X['c'][j] > R[j - 1][2]
        sl = c - 3 * X['a'][i]
        t = dict(sd=R[i][0], sc=round(c, 2), sl=round(sl, 2), fall=round((X['c'][i - 3] - c) / X['c'][i - 3] * 100, 2) if kind == 'dn3' else None)
        if i == n - 1:  # aaj signal: kal open par entry
            t.update(st='kal'); T.append(t); break
        e = R[i + 1][1]
        if sl >= e: continue
        st = 'chalu'; xp = None; j = i + 1
        while j < n and j <= i + mh:
            if R[j][3] <= sl: xp = min(sl, R[j][1]) if j > i + 1 else sl; st = 'SL'; break
            if ex(j): xp = R[j][4]; st = 'Exit'; break
            j += 1
        if st == 'chalu' and j > i + mh and j < n: xp = R[j][4]; st = 'Exit'
        jj = min(j, n - 1); cur = R[n - 1][4]
        t.update(ed=R[i + 1][0], e=round(e, 2), st=st, xd=R[jj][0] if st != 'chalu' else None, xp=round(xp, 2) if xp else None,
                 pct=round(((xp if xp else cur) - e) / e * 100 - (0.25 if xp else 0), 2), days=jj - i)
        T.append(t); busy = jj if st != 'chalu' else n
    return T
M = {}; last = ''; EMA = []; DN3 = []; READY = []; STAT = {'ema': [], 'dn3': []}
for i in range(0, len(syms), 80):
    ch = syms[i:i + 80]; tk = [s + '.NS' for s in ch]
    try: df = yf.download(tk, period='3y', interval='1d', group_by='ticker', auto_adjust=True, threads=True, progress=False)
    except Exception as e: print('swing err', e); continue
    for s, t in zip(ch, tk):
        try:
            R = rows(df[t])
            if len(R) < 230: continue
            X = ind(R); n = len(R); last = max(last, R[-1][0])
            for kind, L in (('ema', EMA), ('dn3', DN3)):
                for tr in sim(R, X, kind, 205):
                    tr['s'] = s
                    if tr['st'] != 'kal': STAT[kind].append((tr['sd'], tr['pct'], tr.get('fall') or 0))
                    keep = 60 if kind == 'ema' else 12
                    if tr['st'] in ('kal', 'chalu') or (R.index(next(r for r in R if r[0] == tr['sd'])) >= n - keep): L.append(tr)
            c, e20, e50, s2 = X['c'][-1], X['e20'][-1], X['e50'][-1], X['s200'][-1]
            if s2 and c > s2 and e20 < e50 and (e50 - e20) / e50 < 0.006: READY.append([s, round(c, 2), round((e50 - e20) / e50 * 100, 2)])
        except Exception:
            pass
    time.sleep(1)
NUP = None; NOK = {}
try:
    x = yf.download('^NSEI', period='3y', interval='1d', auto_adjust=True, progress=False)
    if hasattr(x.columns, 'levels'): x.columns = x.columns.get_level_values(0)
    Rn = rows(x); cn = [r[4] for r in Rn]; NUP = [round(cn[-1], 2), round(sum(cn[-50:]) / 50, 2)]
    NOK = {Rn[i][0]: cn[i] > sum(cn[i - 49:i + 1]) / 50 for i in range(49, len(Rn))}
except Exception as e: print('nifty err', e)
y1 = time.strftime('%Y%m%d', time.gmtime(time.time() - 365 * 86400 + 19800))
def st(v): return dict(n=len(v), w=round(sum(1 for x in v if x > 0) / len(v) * 100), av=round(sum(v) / len(v), 2)) if v else None
st_ema = st([x[1] for x in STAT['ema'] if x[0] >= y1])
_by = {}
for x in STAT['dn3']:
    if x[0] >= y1 and NOK.get(x[0], True): _by.setdefault(x[0], []).append(x)
st_dn3 = st([y[1] for d in _by.values() for y in sorted(d, key=lambda z: -z[2])[:2]])
_g = {}
for t in DN3: _g.setdefault(t['sd'], []).append(t)
for d, L in _g.items():
    for t in sorted(L, key=lambda z: -(z.get('fall') or 0))[:2]:
        if NOK.get(d, True): t['top'] = 1
DN3 = [t for t in DN3 if t.get('top') or t['st'] == 'kal']
# 3 din girawat: roz top 2 (sabse zyada gire), sirf Nifty 50 DMA ke upar ho to
dn_kal = sorted([t for t in DN3 if t['st'] == 'kal'], key=lambda t: -(t['fall'] or 0))
if len(EMA) + len(DN3) > 50:
    json.dump({'v': 3, 'at': int(time.time()), 'd': last, 'nifty': NUP, 'ema': EMA, 'dn3': DN3, 'dnTop': [t['s'] for t in dn_kal[:2]], 'ready': sorted(READY, key=lambda r: r[2])[:25],
               'stat': {'ema': st_ema, 'dn3': st_dn3}}, open(os.path.join(OUT, '_swing.json'), 'w'), separators=(',', ':'))
    print('swing', last, 'ema', len(EMA), 'dn3', len(DN3), 'ready', len(READY))
elif old:
    json.dump(old, open(os.path.join(OUT, '_swing.json'), 'w'), separators=(',', ':')); print('swing fail, purana rakha')
