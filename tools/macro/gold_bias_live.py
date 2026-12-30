#!/usr/bin/env python3
"""🌅 Subah ka Gold Bias (Dollar divergence) — roz 09:00 IST (03:30 UTC), Mon–Fri.
Rule: pichhle 24 ghante (Monday ko Friday 9 baje se) Dollar Index >= +0.2% chadha PHIR BHI Gold >= +0.2% chadha → aaj BUY bias (Gold Taakat)
      Dollar <= −0.2% gira PHIR BHI Gold <= −0.2% gira → aaj SELL bias (Gold Kamzori). Baaki din: koi bias nahi.
Research (tools/research_weekly/gold_bias.py, 578 din): 64 din, 67% sahi, 9→17 IST avg +0.19% (train 64% / test 76%). Sirf Dollar ka move: bekaar (~47%).
Result: 17:00 IST par Gold 9 baje se kitna chala (bias ki disha mein). Output: out/gbias.json + phone push (subah bias, shaam result).
"""
import json, os, sys, time, urllib.request
import numpy as np, pandas as pd, yfinance as yf

OUT = sys.argv[1] if len(sys.argv) > 1 else 'gbias.json'
RAW = 'https://raw.githubusercontent.com/Ashishtradingdesk/trading-desk/macro/gbias.json'
XT, GT = 0.2, 0.2
TOPIC = os.environ.get('NTFY_TOPIC', '')
now = pd.Timestamp.utcnow().tz_localize(None)

def hist(t):
    for _ in range(3):
        try:
            h = yf.Ticker(t).history(period='10d', interval='1h', auto_adjust=False)['Close']
            if len(h):
                h.index = h.index.tz_convert('UTC').tz_localize(None); return h[h > 0]
        except Exception as e:
            print('retry', t, e)
        time.sleep(3)
    return None

def at(s, ts, tol='2h'):
    i = s.index.searchsorted(ts, side='right') - 1
    if i < 0 or ts - s.index[i] > pd.Timedelta(tol): return None
    return float(s.iloc[i])

def push(title, msg, pri=3, tag='sunrise'):
    if not TOPIC: print('[no topic]', title); return
    b = json.dumps({'topic': TOPIC, 'title': title, 'message': msg + '\n— Ashish Trading Desk', 'priority': pri, 'tags': [tag], 'click': 'https://ashishtradingdesk.github.io/trading-desk/'}).encode()
    try: urllib.request.urlopen(urllib.request.Request('https://ntfy.sh/', data=b, headers={'Content-Type': 'application/json'}), timeout=20); print('pushed', title)
    except Exception as e: print('push fail', e)

J = {}
try: J = json.load(urllib.request.urlopen(RAW + '?t=' + str(int(time.time())), timeout=20))
except Exception as e: print('pichhla gbias.json nahi mila', e)
H = J.get('hist', [])
G, X = hist('GC=F'), hist('DX-Y.NYB')
day = now.normalize(); dkey = day.strftime('%Y-%m-%d'); t0 = day + pd.Timedelta(hours=3, minutes=30); t1 = day + pd.Timedelta(hours=11, minutes=30)
E = next((h for h in H if h['d'] == dkey), None)
if not H and G is not None and X is not None:   # pehli baar: pichhle ~8 din bina push ke bhar do
    for k in range(9, 0, -1):
        dd = day - pd.Timedelta(days=k)
        if dd.weekday() >= 5: continue
        tt0, bk = dd + pd.Timedelta(hours=3, minutes=30), pd.Timedelta(days=3 if dd.weekday() == 0 else 1)
        v = [at(G, tt0), at(X, tt0), at(G, tt0 - bk, '3h'), at(X, tt0 - bk, '3h')]
        if None in v: continue
        x24, g24 = (v[1] / v[3] - 1) * 100, (v[0] / v[2] - 1) * 100
        H.append({'d': dd.strftime('%Y-%m-%d'), 'b': 1 if (x24 >= XT and g24 >= GT) else (-1 if (x24 <= -XT and g24 <= -GT) else 0), 'x24': round(x24, 2), 'g24': round(g24, 2), 'g0': round(v[0], 1), 'bf': 1})
if G is not None and X is not None and day.weekday() < 5 and now >= t0 + pd.Timedelta(minutes=5) and E is None:
    back = pd.Timedelta(days=3 if day.weekday() == 0 else 1)
    g0, x0, gp, xp = at(G, t0), at(X, t0), at(G, t0 - back, '3h'), at(X, t0 - back, '3h')
    if None not in (g0, x0, gp, xp):
        x24, g24 = (x0 / xp - 1) * 100, (g0 / gp - 1) * 100
        b = 1 if (x24 >= XT and g24 >= GT) else (-1 if (x24 <= -XT and g24 <= -GT) else 0)
        E = {'d': dkey, 'b': b, 'x24': round(x24, 2), 'g24': round(g24, 2), 'g0': round(g0, 1)}
        H.append(E)
        late = (now - t0).total_seconds() > 3 * 3600
        if not late:
            if b:
                push(f"🌅 Aaj Gold ka {'🟢 BUY' if b > 0 else '🔴 SELL'} bias (Dollar ke saamne {'taakat' if b > 0 else 'kamzori'})",
                     f"Pichhle 24 ghante: Dollar {x24:+.2f}% {'chadha' if x24 > 0 else 'gira'}, phir bhi Gold {g24:+.2f}% {'chadha' if g24 > 0 else 'gira'} → Gold mein {'dum' if b > 0 else 'kamzori'}\n"
                     f"Bias: 9 AM se 5 PM tak Gold {'upar' if b > 0 else 'neeche'} jaane ka zyada chance (GC=F ~${g0:,.0f})\n"
                     f"Backtest: 64 din, 67% sahi, avg +0.19% — guarantee nahi. Entry apne setup se lo.", 4, 'sunrise')
            else:
                push('🌅 Aaj Gold ka koi bias nahi', f"Dollar {x24:+.2f}% · Gold {g24:+.2f}% (24 ghante) — Dollar aur Gold mein taakat/kamzori ka saaf ishara nahi.\n(Sirf Dollar ka move bias nahi deta — test mein ~47% hi sahi)", 2, 'sunrise')
        else:
            print('der ho gayi, push nahi', dkey)
# shaam 5 baje result
for E in H:
    if E.get('b') and E.get('res') is None:
        dd = pd.Timestamp(E['d']); tt = dd + pd.Timedelta(hours=11, minutes=30)
        if now >= tt + pd.Timedelta(minutes=10) and G is not None:
            g1 = at(G, tt)
            if g1 is None:
                if now - tt > pd.Timedelta(days=2): E['res'] = 'data nahi'
                continue
            pc = E['b'] * (g1 / E['g0'] - 1) * 100; E.update(g1=round(g1, 1), pc=round(pc, 3), res='sahi' if pc > 0 else 'galat')
            if now - tt < pd.Timedelta(hours=4):
                done = [h for h in H if h.get('pc') is not None]; w = sum(1 for h in done if h['pc'] > 0)
                push(f"🌅 Aaj ka Gold bias {'✅ sahi' if pc > 0 else '❌ galat'} ({pc:+.2f}%)",
                     f"{'BUY' if E['b'] > 0 else 'SELL'} bias · Gold 9 AM ~${E['g0']:,.0f} → 5 PM ~${g1:,.0f}\nAb tak live: {len(done)} din, {w} sahi ({w / len(done) * 100:.0f}%)", 2, 'white_check_mark' if pc > 0 else 'x')
H = H[-150:]
done = [h for h in H if h.get('pc') is not None]
J = {'upd': int(time.time()), 'rule': {'xt': XT, 'gt': GT}, 'today': next((h for h in H if h['d'] == dkey), None), 'hist': H,
     'live': {'n': len(done), 'sahi': sum(1 for h in done if h['pc'] > 0), 'avg': round(sum(h['pc'] for h in done) / len(done), 3) if done else None},
     'bt': {'n': 64, 'sahi': 67, 'avg': 0.191, 'train': 64, 'test': 76}}
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
json.dump(J, open(OUT, 'w'), separators=(',', ':'))
print('today', J['today'], 'hist', len(H), 'live', J['live'])
