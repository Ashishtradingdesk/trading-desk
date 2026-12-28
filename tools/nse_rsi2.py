#!/usr/bin/env python3
"""Swing Trade RSI2 ke liye Nifty 500 ka daily hisaab (din mein ek baar, market band hone ke baad):
har stock ka aakhri close, RSI(2) ke Wilder average (au/ad), pichhle 199 close ka jod (200-din average live banane ke liye),
pichhle 4 close ka jod (5-din average live), ATR(14). App inse live LTP par RSI2 aur averages nikalta hai."""
import json, os, sys, time, urllib.request
OUT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'out', 'yf'); os.makedirs(OUT, exist_ok=True)
REPO = os.environ.get('GITHUB_REPOSITORY', 'Ashishtradingdesk/trading-desk')
def raw(name):
    try:
        return json.loads(urllib.request.urlopen(f'https://raw.githubusercontent.com/{REPO}/data/yf/{name}', timeout=15).read().decode())
    except Exception:
        return None
ist = time.gmtime(time.time() + 19800); today = time.strftime('%Y%m%d', ist); after = ist.tm_hour * 60 + ist.tm_min >= 15 * 60 + 50
old = raw('_rsi2.json')
fresh = old and old.get('v') == 2 and old.get('d') and (old['d'] == today or (not after and time.time() - old.get('at', 0) < 20 * 3600) or (ist.tm_wday >= 5 and time.time() - old.get('at', 0) < 72 * 3600))
if fresh:
    json.dump(old, open(os.path.join(OUT, '_rsi2.json'), 'w'), separators=(',', ':')); print('rsi2 purana', old['d']); sys.exit(0)
import yfinance as yf
L = (raw('_n500.json') or {}).get('l', [])
syms = [x['s'] for x in L]
def wil(c, n=2):
    au = ad = None
    for i in range(1, len(c)):
        d = c[i] - c[i - 1]; up, dn = max(d, 0), max(-d, 0)
        if i < n: continue
        if au is None:
            ds = [c[k] - c[k - 1] for k in range(1, n + 1)]; au = sum(max(x, 0) for x in ds) / n; ad = sum(max(-x, 0) for x in ds) / n
        else:
            au = (au * (n - 1) + up) / n; ad = (ad * (n - 1) + dn) / n
    return au, ad
def rows(df):
    df = df.dropna()
    out = [(ix, float(r.High), float(r.Low), float(r.Close)) for ix, r in df.iterrows() if r.Close > 0]
    if out and not after and time.strftime('%Y%m%d', time.gmtime(out[-1][0].timestamp() + 19800)) == today:
        out = out[:-1]  # aaj ki adhuri candle hatao
    return out
M, last = {}, ''
def calc(R):
    c = [x[3] for x in R]
    if len(c) < 210: return None
    au, ad = wil(c)
    tr = [max(R[i][1] - R[i][2], abs(R[i][1] - c[i - 1]), abs(R[i][2] - c[i - 1])) for i in range(len(R) - 14, len(R))]
    h = [x[1] for x in R]; l = [x[2] for x in R]
    # ⭐ Score 7 ke liye (backtest: tools/research_weekly/rsi2_score.py): 50DMA, Bollinger(20,2), 3 mahine ka mukabla, Bullish FVG zone
    fvT, fvTop, fvBot = 0, None, None
    n = len(c)
    for i in range(max(2, n - 140), n):
        if l[i] > h[i - 2]:
            top, bot, hit = l[i], h[i - 2], None
            for j in range(i + 1, min(n, i + 120)):
                if c[j] < bot: hit = -1; break
                if l[j] <= top: hit = j; break
            if hit is not None and hit >= n - 2: fvT = 1
            if hit is None and n - i < 120 and top <= c[-1] and (fvTop is None or top > fvTop): fvTop, fvBot = top, bot
    q19 = sum(x * x for x in c[-19:])
    return [round(c[-1], 2), round(au, 4), round(ad, 4), round(sum(c[-199:]), 2), round(sum(c[-4:]), 2), round(sum(c[-200:]) / 200, 2), round(sum(c[-5:]) / 5, 2), round(sum(tr) / 14, 2),
            round(sum(c[-49:]), 2), round(sum(c[-19:]), 2), round(q19, 2), round(c[-63], 2), fvT, round(fvTop, 2) if fvTop else None, round(fvBot, 2) if fvBot else None]
for i in range(0, len(syms), 80):
    ch = syms[i:i + 80]; tk = [s + '.NS' for s in ch]
    try:
        df = yf.download(tk, period='14mo', interval='1d', group_by='ticker', auto_adjust=True, threads=True, progress=False)
    except Exception as e:
        print('rsi2 err', e); continue
    for s, t in zip(ch, tk):
        try:
            R = rows(df[t]); v = calc(R)
            if v: M[s] = v; last = max(last, time.strftime('%Y%m%d', time.gmtime(R[-1][0].timestamp() + 19800)))
        except Exception:
            pass
    time.sleep(1)
NF = None
try:
    x = yf.download('^NSEI', period='14mo', interval='1d', auto_adjust=True, progress=False)
    if hasattr(x.columns, 'levels'): x.columns = x.columns.get_level_values(0)
    NF = calc(rows(x))
except Exception as e:
    print('nifty err', e)
if len(M) > 100:
    json.dump({'v': 2, 'at': int(time.time()), 'd': last, 'nifty': NF, 'm': M}, open(os.path.join(OUT, '_rsi2.json'), 'w'), separators=(',', ':'))
    print('rsi2', last, len(M), 'stocks')
elif old:
    json.dump(old, open(os.path.join(OUT, '_rsi2.json'), 'w'), separators=(',', ':')); print('rsi2 fail, purana rakha')
