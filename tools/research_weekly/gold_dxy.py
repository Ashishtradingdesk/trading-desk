#!/usr/bin/env python3
"""Gold + Dollar: kya Dollar (DXY), US 10 saal yield (^TNX) pehle se Gold ki disha bata sakte hain?
Swing (daily, 15 saal) + Intraday (1H 730 din, 15m 60 din). Sirf band candle par signal, entry agli candle ke open par.
Ek bar mein SL aur TP dono -> SL. Train = pehle 60% samay, Test = baad ke 40%.
"""
import yfinance as yf, pandas as pd, numpy as np, sys

def get(t, period, interval):
    try:
        h = yf.Ticker(t).history(period=period, interval=interval, auto_adjust=False)
    except Exception as e:
        print('ERR', t, interval, e); return None
    if h is None or h.empty: print('EMPTY', t, interval); return None
    h.index = h.index.tz_convert('UTC').tz_localize(None) if h.index.tz is not None else h.index
    return h[['Open', 'High', 'Low', 'Close']].replace(0, np.nan).dropna()

def ema(s, n): return s.ewm(span=n, adjust=False).mean()
def atr(h, n=14):
    pc = h['Close'].shift()
    tr = pd.concat([h['High'] - h['Low'], (h['High'] - pc).abs(), (h['Low'] - pc).abs()], axis=1).max(axis=1)
    return tr.rolling(n).mean()

def sim(g, sig, sl_k, tp_k, hold, cost, day_end=None):
    """g: gold OHLC + ATR column 'A'; sig: +1/-1/0 series on g.index (signal at bar close). Ek waqt par ek trade."""
    O, H, L, C, A = (g[c].values for c in ['Open', 'High', 'Low', 'Close', 'A'])
    S = sig.reindex(g.index).fillna(0).values; idx = g.index; n = len(g); out = []; i = 0
    while i < n - 1:
        s = S[i]
        if s == 0 or not np.isfinite(A[i]) or A[i] <= 0: i += 1; continue
        e = O[i + 1]; risk = sl_k * A[i]; sl = e - s * risk; tp = e + s * tp_k * A[i]; ex = None; j = i + 1
        last = min(n - 1, i + hold)
        while j <= last:
            if day_end is not None and j > i + 1 and idx[j].date() != idx[i + 1].date(): j -= 1; ex = C[j]; break
            hs = (L[j] <= sl) if s > 0 else (H[j] >= sl); ht = (H[j] >= tp) if s > 0 else (L[j] <= tp)
            if hs: ex = sl; break
            if ht: ex = tp; break
            if day_end is not None and idx[j].hour >= day_end: ex = C[j]; break
            j += 1
        if ex is None: j = last; ex = C[j]
        pct = s * (ex - e) / e * 100 - cost
        out.append((idx[i], s, pct, pct / (risk / e * 100)))
        i = max(j, i + 1)
    return pd.DataFrame(out, columns=['t', 's', 'pct', 'R'])

def rep(name, tr, cut):
    if tr is None or tr.empty: print(f'  {name:58} — koi trade nahi'); return
    rows = []
    for lbl, m in [('SAB', tr.t >= tr.t.min()), ('TRAIN', tr.t < cut), ('TEST', tr.t >= cut)]:
        x = tr[m]
        if len(x) == 0: rows.append(f'{lbl} 0'); continue
        rows.append(f"{lbl} n={len(x):4} jeet {(x.pct > 0).mean() * 100:3.0f}% avg {x.R.mean():+.2f}R ({x.pct.mean():+.2f}%) kul {x.R.sum():+.0f}R")
    print(f'  {name:58} | ' + ' | '.join(rows))

def both(name, g, sl, cut, **k):
    L = sl.clip(lower=0); Sh = sl.clip(upper=0)
    rep(name + ' · BUY', sim(g, L, **k), cut); rep(name + ' · SELL', sim(g, Sh, **k), cut)

def main():
    # ============== DATA ==============
    print('=== DATA ===')
    dG = get('GC=F', '20y', '1d'); dD = get('DX-Y.NYB', '20y', '1d'); dT = get('^TNX', '20y', '1d'); dE = get('EURUSD=X', '20y', '1d')
    for k, v in [('Gold', dG), ('DXY', dD), ('10Y yield', dT), ('EURUSD', dE)]:
        print(k, 'daily', None if v is None else (len(v), v.index.min().date(), v.index.max().date()))
    dG.index = dG.index.normalize(); dD.index = dD.index.normalize(); dT.index = dT.index.normalize()
    D = dG.join(dD['Close'].rename('DXY'), how='inner').join(dT['Close'].rename('TNX'), how='left')
    D['TNX'] = D['TNX'].ffill(); D = D[D.index >= D.index.max() - pd.Timedelta(days=15 * 365)]
    D['A'] = atr(D)
    cutD = D.index.min() + (D.index.max() - D.index.min()) * 0.6
    print('Swing data:', D.index.min().date(), '→', D.index.max().date(), '| test shuru', cutD.date())

    # ============== 0. LEAD-LAG (kya Dollar pehle chalta hai?) ==============
    print('\n=== 0. LEAD-LAG: Dollar ka move -> Gold ka AGLA move ===')
    def leadlag(G, X, lbl, steps=(1, 2, 4)):
        g = G['Close'].pct_change() * 100; x = X.pct_change() * 100; d = pd.concat([g.rename('g'), x.rename('x')], axis=1).dropna()
        same = d.g.corr(d.x); s = f'{lbl}: USI candle corr {same:+.2f}'
        for k in steps:
            fg = (G['Close'].shift(-k) / G['Close'] - 1).reindex(d.index) * 100; m = fg.notna()
            c = d.x[m].corr(fg[m]); hit = (np.sign(-d.x[m]) == np.sign(fg[m]))[d.x[m].abs() > d.x.abs().quantile(.8)].mean() * 100
            s += f' | agle {k}: corr {c:+.3f}, bada Dollar move ke baad Gold ulta gaya {hit:.0f}%'
        print(s)
    leadlag(D, D['DXY'], 'DAILY  DXY')
    leadlag(D, D['TNX'], 'DAILY  10Y')

    # ============== 1. SWING (daily) ==============
    print('\n=== 1. SWING (daily) — SL 1.5 ATR, Target 3 ATR (2R), max 10 din, cost 0.05% ===')
    K = dict(sl_k=1.5, tp_k=3, hold=10, cost=0.05)
    c, x, t = D['Close'], D['DXY'], D['TNX']
    gE50 = ema(c, 50); xE20, xE50 = ema(x, 20), ema(x, 50)
    x10 = x.pct_change(10) * 100; x5 = x.pct_change(5) * 100; t5 = t.diff(5); xr = x.pct_change() * 100; gr = c.pct_change() * 100
    one = pd.Series(1, index=D.index)
    rep('BASE: har din BUY (Gold ka apna trend)', sim(D, one, **K), cutD)
    rep('BASE: har din SELL', sim(D, -one, **K), cutD)
    sig = pd.Series(0, index=D.index)
    s1 = sig.mask((x < xE50) & (xE20 < xE50) & (x10 < 0), 1).mask((x > xE50) & (xE20 > xE50) & (x10 > 0), -1)
    both('SW1 Dollar trend (DXY EMA20/50 + 10 din)', D, s1, cutD, **K)
    s1b = sig.mask((s1 == 1) & (c > gE50), 1).mask((s1 == -1) & (c < gE50), -1)
    both('SW1b Dollar trend + Gold khud bhi usi trend mein (EMA50)', D, s1b, cutD, **K)
    hi20, lo20 = x.rolling(20).max().shift(), x.rolling(20).min().shift()
    s2 = sig.mask(x < lo20, 1).mask(x > hi20, -1)
    both('SW2 DXY 20 din breakout (DXY high->Gold SELL, low->BUY)', D, s2, cutD, **K)
    s2b = sig.mask((x < lo20) & (c > gE50), 1).mask((x > hi20) & (c < gE50), -1)
    both('SW2b DXY breakout + Gold EMA50 saath', D, s2b, cutD, **K)
    s3 = sig.mask((xr > 0.4) & (gr > 0.3), 1).mask((xr < -0.4) & (gr < -0.3), -1)
    both('SW3 Gold ki taakat: Dollar chadha phir bhi Gold chadha', D, s3, cutD, **K)
    s4 = sig.mask((x5 < 0) & (t5 < 0) & (c > gE50), 1).mask((x5 > 0) & (t5 > 0) & (c < gE50), -1)
    both('SW4 Dollar + 10Y yield dono 5 din gire (+Gold EMA50)', D, s4, cutD, **K)
    ra = c / x; raE = ema(ra, 20)
    s5 = sig.mask((ra > raE) & (ra.shift() <= raE.shift()), 1).mask((ra < raE) & (ra.shift() >= raE.shift()), -1)
    both('SW5 Gold/Dollar ratio EMA20 cross', D, s5, cutD, **K)
    # Weekly: pichhle hafte Dollar gira -> agle hafte Gold?
    W = D[['Open', 'High', 'Low', 'Close', 'DXY', 'TNX']].resample('W-FRI').agg({'Open': 'first', 'High': 'max', 'Low': 'min', 'Close': 'last', 'DXY': 'last', 'TNX': 'last'}).dropna()
    wg, wx = W['Close'].pct_change() * 100, W['DXY'].pct_change() * 100; nx = wg.shift(-1)
    for nm, cond in [('Hafta: Dollar >1% gira', wx < -1), ('Hafta: Dollar >1% chadha', wx > 1), ('Hafta: Dollar gira + Gold chadha', (wx < 0) & (wg > 0)), ('Hafta: Dollar chadha + Gold bhi chadha', (wx > 0) & (wg > 0))]:
        v = nx[cond].dropna(); print(f'  {nm:40} n={len(v):4} -> AGLE hafte Gold avg {v.mean():+.2f}% · upar {(v > 0).mean() * 100:.0f}%   (base {nx.mean():+.2f}% · upar {(nx > 0).mean() * 100:.0f}%)')

    # ============== 2. INTRADAY (1H) ==============
    def intraday(tf, period, lbl, hold, thrq=0.85):
        G = get('GC=F', period, tf); X = get('DX-Y.NYB', period, tf); src = 'DXY'
        if X is None or len(X) < 200:
            E = get('EURUSD=X', period, tf)
            if E is None: print('intraday data nahi', tf); return
            X = 1 / E; src = 'EURUSD (ulta)'
        I = G.join(X['Close'].rename('X'), how='inner'); I['A'] = atr(I)
        print(f'\n=== 2. INTRADAY {lbl} ({src}) {I.index.min()} → {I.index.max()} · {len(I)} candle · SL 1 ATR, Target 1.5 ATR, max {hold} candle, din ke ant (20 UTC = 1:30 IST) tak, cost 0.03% ===')
        leadlag(I, I['X'], f'{lbl} DXY', steps=(1, 2, 4))
        cut = I.index.min() + (I.index.max() - I.index.min()) * 0.6
        K = dict(sl_k=1, tp_k=1.5, hold=hold, cost=0.03, day_end=20)
        c, x = I['Close'], I['X']; xr = x.pct_change() * 100; gr = c.pct_change() * 100
        hr = I.index.hour; sess = (hr >= 7) & (hr < 18)   # London + NY (12:30–23:30 IST)
        thr = xr.abs().quantile(thrq); gA = (I['A'] / c * 100)
        print(f'  Dollar ka "bada move" = {thr:.3f}% se zyada ek candle mein')
        sig = pd.Series(0, index=I.index)
        one = pd.Series(np.where(sess, 1, 0), index=I.index)
        rep('BASE: session mein har candle BUY', sim(I, one, **K), cut)
        s1 = sig.mask(sess & (xr > thr) & (gr > -0.25 * gA), -1).mask(sess & (xr < -thr) & (gr < 0.25 * gA), 1)
        both('IN1 Dollar jhatka, Gold abhi nahi hila -> Gold ulta jayega', I, s1, cut, **K)
        s2 = sig.mask(sess & (xr > thr) & (gr < -0.5 * gA), -1).mask(sess & (xr < -thr) & (gr > 0.5 * gA), 1)
        both('IN2 Dollar jhatka + Gold bhi ulta chala -> continuation', I, s2, cut, **K)
        s3 = sig.mask(sess & (xr > thr) & (gr > 0.3 * gA), 1).mask(sess & (xr < -thr) & (gr < -0.3 * gA), -1)
        both('IN3 Divergence: Dollar chadha + Gold bhi chadha -> Gold BUY', I, s3, cut, **K)
        d = I.index.normalize(); dh = x.groupby(d).transform('max'); dl = x.groupby(d).transform('min')
        pdh = x.groupby(d).max().shift().reindex(d).values; pdl = x.groupby(d).min().shift().reindex(d).values
        up1 = (x > pdh) & (x.shift() <= pdh); dn1 = (x < pdl) & (x.shift() >= pdl)
        s4 = sig.mask(sess & dn1, 1).mask(sess & up1, -1)
        both('IN4 DXY ne kal ka high/low toda -> Gold ulta', I, s4, cut, **K)
        xe9, xe21, ge50 = ema(x, 9), ema(x, 21), ema(c, 50)
        cx_dn = (xe9 < xe21) & (xe9.shift() >= xe21.shift()); cx_up = (xe9 > xe21) & (xe9.shift() <= xe21.shift())
        s5 = sig.mask(sess & cx_dn & (c > ge50), 1).mask(sess & cx_up & (c < ge50), -1)
        both('IN5 DXY EMA9/21 cross + Gold EMA50 trend', I, s5, cut, **K)
        # Ghante ke hisaab se: kis IST samay Dollar ka jhatka Gold ko sabse zyada lead karta hai
        f2 = (c.shift(-2) / c - 1) * 100; big = (xr.abs() > thr)
        t = pd.DataFrame({'h': hr, 'x': xr, 'f': f2})[big].dropna()
        t['ok'] = np.sign(-t.x) == np.sign(t.f)
        g = t.groupby('h').agg(n=('ok', 'size'), ok=('ok', 'mean'))
        print('  Bada Dollar move ke baad agle 2 candle Gold ulta gaya (IST ghanta: n, %):', ' '.join(f"{(h * 60 + 330) // 60 % 24:02d}:{(h * 60 + 330) % 60:02d}={r.n}/{r.ok * 100:.0f}%" for h, r in g.iterrows() if r.n >= 15))

    intraday('1h', '730d', '1H', hold=6)
    intraday('15m', '60d', '15m', hold=12)
    print('\nDONE')


if __name__ == '__main__':
    main()
