#!/usr/bin/env python3
"""Swing (BB Pullback + EMA Trend) NSE par: Nifty, BankNifty + Nifty 50 stocks. 1H data (Yahoo, 730 din) -> 4H jaisi 2 candle/din (9:15-13:15, 13:15-15:30) aur Daily. Pichhla 1 saal + usse pehle ka saal."""
import json, urllib.request, time, math
import yfinance as yf
N50 = 'ADANIENT ADANIPORTS APOLLOHOSP ASIANPAINT AXISBANK BAJAJ-AUTO BAJFINANCE BAJAJFINSV BEL BHARTIARTL CIPLA COALINDIA DRREDDY EICHERMOT ETERNAL GRASIM HCLTECH HDFCBANK HDFCLIFE HEROMOTOCO HINDALCO HINDUNILVR ICICIBANK INDUSINDBK INFY ITC JIOFIN JSWSTEEL KOTAKBANK LT M&M MARUTI NESTLEIND NTPC ONGC POWERGRID RELIANCE SBILIFE SBIN SHRIRAMFIN SUNPHARMA TATACONSUM TATAMOTORS TATASTEEL TCS TECHM TITAN TRENT ULTRACEMCO WIPRO'.split()
TK = {'NIFTY': '^NSEI', 'BANKNIFTY': '^NSEBANK'}
for s in N50[:50]: TK[s] = s + '.NS'
print('symbols', len(TK))
def bars(t):
    try:
        x = yf.download(t, period='730d', interval='1h', auto_adjust=True, progress=False)
        if hasattr(x.columns, 'levels'): x.columns = x.columns.get_level_values(0)
        x = x.dropna()
        return [(int(ix.timestamp()), float(r.Open), float(r.High), float(r.Low), float(r.Close)) for ix, r in x.iterrows() if r.Close > 0]
    except Exception as e:
        print('err', t, e); return []
def agg(B, mode):
    out = []
    for t, o, h, l, c in B:
        ist = t + 19800; day = ist // 86400; tod = ist % 86400
        k = (day, 0) if mode == 'D' else (day, 0 if tod < 13 * 3600 + 15 * 60 else 1)
        if out and out[-1][0] == k:
            r = out[-1]; r[3] = max(r[3], h); r[4] = min(r[4], l); r[5] = c
        else:
            out.append([k, t, o, h, l, c])
    return [(r[1], r[2], r[3], r[4], r[5]) for r in out]
def ema(a, n):
    k = 2 / (n + 1); o = []; e = a[0]
    for i, v in enumerate(a): e = v * k + e * (1 - k) if i else v; o.append(e)
    return o
def ind(B):
    C = [b[4] for b in B]; n = len(B); M = [None] * n; SD = [None] * n; A = [0] * n; s = 0; a = 0
    for i in range(n):
        s += C[i]
        if i >= 20: s -= C[i - 20]
        if i >= 19:
            M[i] = s / 20; SD[i] = math.sqrt(sum((C[j] - M[i]) ** 2 for j in range(i - 19, i + 1)) / 20)
        if i:
            tr = max(B[i][2] - B[i][3], abs(B[i][2] - B[i - 1][4]), abs(B[i][3] - B[i - 1][4])); a = (a * (i - 1) + tr) / i if i <= 14 else (a * 13 + tr) / 14; A[i] = a
    return dict(C=C, M=M, SD=SD, A=A, E20=ema(C, 20), E50=ema(C, 50), E200=ema(C, 200))
def sim(B, X, kind, cost, mh, longonly=False):
    T = []; n = len(B); busy = -1
    for i in range(210, n - 1):
        if i <= busy: continue
        c = X['C'][i]; g = None
        if kind == 'bb':
            if X['SD'][i] is None: continue
            lo = X['M'][i] - 2 * X['SD'][i]; hi = X['M'][i] + 2 * X['SD'][i]
            if c < lo and c > X['E200'][i]: g = (1, c - 3 * X['A'][i])
            elif not longonly and c > hi and c < X['E200'][i]: g = (-1, c + 3 * X['A'][i])
        else:
            up = X['E20'][i] > X['E50'][i] and X['E20'][i - 1] <= X['E50'][i - 1]; dn = X['E20'][i] < X['E50'][i] and X['E20'][i - 1] >= X['E50'][i - 1]
            if up and c > X['E200'][i]: g = (1, c - 3 * X['A'][i])
            elif not longonly and dn and c < X['E200'][i]: g = (-1, c + 3 * X['A'][i])
        if not g: continue
        d, sl = g; e = B[i + 1][1]
        if (d > 0 and sl >= e) or (d < 0 and sl <= e): continue
        ex = None; j = i + 1
        while j < n and j <= i + mh:
            o, h, l, cc = B[j][1], B[j][2], B[j][3], B[j][4]
            if (d > 0 and l <= sl) or (d < 0 and h >= sl):
                ex = o if ((d > 0 and o < sl) or (d < 0 and o > sl)) else sl; break
            if kind == 'bb' and ((d > 0 and cc > X['M'][j]) or (d < 0 and cc < X['M'][j])): ex = cc; break
            if kind == 'ema' and ((d > 0 and X['E20'][j] < X['E50'][j]) or (d < 0 and X['E20'][j] > X['E50'][j])): ex = cc; break
            j += 1
        if ex is None: j = min(j, n - 1); ex = B[j][4]
        T.append((B[i][0], d * (ex - e) / e * 100 - cost, d)); busy = j
    return T
def st(T):
    if not T: return None
    n = len(T); w = sum(1 for t in T if t[1] > 0); s = sum(t[1] for t in T); gp = sum(t[1] for t in T if t[1] > 0); gl = -sum(t[1] for t in T if t[1] <= 0)
    return dict(n=n, w=w / n * 100, av=s / n, tot=s, pf=gp / gl if gl else 99)
now = time.time(); Y1 = now - 365 * 86400; Y0 = now - 730 * 86400
DATA = {}
for s, t in TK.items():
    B = bars(t)
    if len(B) > 500: DATA[s] = B
    time.sleep(0.3)
print('loaded', len(DATA))
for mode, bpd in [('4H', 2), ('D', 1)]:
    print(f'\n######## NSE {mode} candle ########')
    for kind in ['bb', 'ema']:
        for lo in [False, True]:
            for grp, keys in [('INDEX (Nifty+BankNifty)', ['NIFTY', 'BANKNIFTY']), ('Nifty 50 STOCKS', [k for k in DATA if k not in ('NIFTY', 'BANKNIFTY')])]:
                cost = 0.05 if grp.startswith('INDEX') else 0.2
                A = []; Bp = []; per = {}
                for k in keys:
                    if k not in DATA: continue
                    Bx = agg(DATA[k], mode); X = ind(Bx); T = sim(Bx, X, kind, cost, 60 * bpd // 6 * 3 if kind == 'bb' else 120 * bpd, lo)
                    a = [t for t in T if t[0] >= Y1]; b = [t for t in T if Y0 <= t[0] < Y1]; A += a; Bp += b; per[k] = st(a)
                ra, rb = st(A), st(Bp)
                nm = f"{'BB Pullback' if kind == 'bb' else 'EMA Trend'} {'Long-only' if lo else 'L+S'} | {grp} | cost {cost}%"
                if ra: print(f"{nm:62s} 1 saal: {ra['n']:4d} tr win {ra['w']:.0f}% avg {ra['av']:.2f}% kul {ra['tot']:.1f}% PF {ra['pf']:.2f}" + (f" || pichhla saal: {rb['n']} tr win {rb['w']:.0f}% avg {rb['av']:.2f}% PF {rb['pf']:.2f}" if rb else ''))
                if grp.startswith('INDEX'):
                    for k in keys:
                        r = per.get(k)
                        if r: print(f"      {k:10s} {r['n']:3d} tr win {r['w']:.0f}% avg {r['av']:.2f}% kul {r['tot']:.1f}%")
                else:
                    good = sorted([(k, r) for k, r in per.items() if r and r['n'] >= 3], key=lambda x: -x[1]['tot'])
                    print('      best: ' + ', '.join(f"{k} {r['tot']:.0f}%" for k, r in good[:6]) + ' | plus stocks: ' + str(sum(1 for k, r in good if r['tot'] > 0)) + '/' + str(len(good)))
