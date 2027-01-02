# Best strategy list (har hafte update) — 28-12-2026

Pichhla nateeja aage ki guarantee nahi.

## Abhi ki best SWING
| # | Strategy | Data / period | Trade | Jeet % | Avg | Test |
|---|---|---|---|---|---|---|
| 1 | RSI2 swing ⭐ score (Nifty 100, Nifty > 200 EMA) | 10 saal daily; 12 mahine forward | 65 (12m) | 70.8 | +0.7%/trade | 10 saal +0.33%/trade |
| 2 | NSE stocks Daily Demand zone + trend (Leg-In/UOC/Leg-Out) | 3+ saal daily | — | — | +0.16 se +0.29R | positive |
| 3 | BTC/Gold 4H Supertrend(14,4)+EMA200 long | 3+ saal | — | — | +0.33R / +0.75R | test positive |
| 4 | BankNifty PCR top 10% | NSE F&O | — | — | +0.45% | — |
| 5 | Long Liquidation Bounce (crypto) | — | — | — | +1.1% | — |

| ? | Liquidity sweep BUY — Daily swing low sweep + volume ≥1.5x, 3R, max 10 din (Nifty50) | 10 saal | 488 | 42.8 | +0.21R | train +0.17 / test +0.24 (28-12-2026) |
| ? | Liquidity sweep BUY Daily — swing low sweep + RSI divergence + volume ≥1.5x, 3R (Nifty50) | 10 saal | 128 | 50.8 | +0.375R | train +0.45 / test +0.27 (28-12-2026) |
| ? | Liquidity sweep BUY Weekly — 20-hafte low sweep, strong rejection candle, 3R (Nifty50; weekly buy ka base pehle se +0.16R, survivorship bias) | 10 saal | 97 | 53.6 | +0.77R | test +0.62 |
| ? | 💪 Gold Taakat BUY (daily) — Dollar >0.3% chadha phir bhi Gold >0.2% chadha + Gold EMA50 ke upar; SL 1.5 ATR, T 3 ATR, max 10 din (GC=F + DXY) | 15 saal | 76 | 59 | +0.42R | train +0.17 (36) / test +0.65 (40) · base BUY +0.03/+0.14 (30-12-2026) |
| ? | 💪 Gold Taakat BUY (4H) — Dollar 4H >0.12% chadha + Gold 4H >0.3% chadha; SL 1 ATR, T 2 ATR, 6 candle | 2 saal | 62 | 60 | +0.38R | train +0.42 / test +0.28 (17, gold bear market mein bhi +) |

## Abhi ki best INTRADAY
| # | Setup | Data / period | Trade | Jeet % | Avg | Test (baad ke 40% din) |
|---|---|---|---|---|---|---|
| 1 | S9 Setup, 3:15 exit | Nifty 100 5m, 58 din | 71 | 39 | +0.88R | +0.96R |
| 2 | Gap&Go BUY, 3:15 exit | 58 din | 138 | 43 | +0.24R | +0.32R |
| 3 | Gap fill (pehle 3) | 58 din paper | 88 | 49 | +0.205R | — |
| 4 | NH/NL, 3:15 exit | 58 din | 306 | 31 | +0.15R | +0.16R |
| ? | Vande Bharat — sirf roz pehla 1, 3:15 exit | 58 din | 57 | 37 | +0.84R | pakka karna hai |

## Bekaar (as-it-is dobara mat test karo)
intraday 1m–1H crypto · 15m EMA200 cross · 1m RSI35 put · 5m 2-VWAP+engulf · high-volume candle SELL (5m/1H/4H) · VWAP pullback · RSI2 mein tight SL · S7 Retest · Narrow Range · TGL-LVB · Gap&Go SELL · PDL 3x vol SELL · C to C Agni 20% target (3 saal 8% jeet) · Positive/Negative N (3 saal net ghata) · Lagataar 5–9 candle ke baad pullback/fade (5m–4H, Nifty/BankNifty/Sensex/BTC/Gold): pullback aam se KAM aata hai (25–67% vs 71–84%), agli candle ~50/50 · Liquidity sweep bina filter (har TF, NSE/BTC/Gold: −0.1 se −0.6R) · Gold mein liquidity sweep (kisi filter se nahi chala) · Sweep 30m (NSE/BTC/Gold ~0) · Sweep SELL NSE Daily/Weekly (−0.24 se −0.38R) · Sweep + RSI extreme akela · Sweep + Leg-In/UOC/Leg-Out zone akela (Daily −0.03R; sirf +volume ke saath 43 trade +0.42R — chhota sample)

Dekhte rehna (sample chhota): Nifty/Sensex DAILY lagataar 7 candle ke baad ulta (fade, SL = streak ka high/low, target 38.2% wapas) — Nifty 41 baar +0.78R, Sensex 61 baar +1.18R (dono aadhe plus, saal mein ~2 baar) · NSE 15m PDH sweep SELL + trend + vol (66 trade, +0.37R, 59 din) · BTC 1D 20-din high/low sweep + trend (53 trade, +0.43R) · BTC 4H PDH deep sweep SELL (100 trade, +0.22R) · BTC 4H PDH/PDL sweep + trend + RSI divergence (45 trade, +0.44R, train +0.45 / test +0.43) — BTC/Gold ka sabse accha sweep, par sample chhota; BTC/Gold 4H bina filter −0.1 se −0.47R, Weekly mein sirf 8–21 trade (data kam)

Gold + Dollar (30-12-2026, tools/research_weekly/gold_dxy.py, gold_dxy2.py): Dollar Gold ki AGLI candle nahi batata (15m/1H/daily corr ≈ 0; usi candle −0.36). Bekaar: DXY lead-lag intraday (IN1–IN5: jhatka/lag, kal ka high-low tod, EMA9/21), DXY trend / 20-din breakout / Gold÷DXY ratio cross (swing), Dollar+10Y yield filter, weekly divergence hold, Gold Taakat ka SELL side (Dollar gira + Gold gira -> SELL: test −).

Currency Strength Meter (30-12-2026, csm.py): 8 currency CSM agli candle nahi batata (BTC/Gold, daily + 1H, corr ≈ 0). Usi candle: Gold ↔ USD −0.27 (daily) / −0.40 (1H), AUD/NZD +; BTC 1H ↔ AUD +0.31, JPY −0.20 (risk-on asset). Dekhte rehna: USD sabse taakatwar din ke baad Gold agle din +0.11% (59% upar vs base 54%; train +0.06 / test +0.16, n=341) — chhota edge.

NSE 1H FVG time filter (30-12-2026, scorecard forward 1157 trade): 9:15/10:15 candle +0.44R (Nov) / +0.31R (Dec); 12:15 ke baad −0.08 / −0.41R. App + push mein laga (v13.6.97). Scorecard line "🧱 FVG (1H) ⏰ sirf 9:15+10:15" se forward check karte raho.

Subah ka Gold bias Dollar se (30-12-2026, gold_bias.py, 578 din 1H): Dollar 24h / kal raat US session / subah Asia / DXY trend / score — sab sikka uchhalne jaisa (sahi 45–56%, base Gold 9→17 IST upar 55%). Bekaar. Dekhte rehna: subah 9 baje "divergence (bada)" — Dollar 24h >0.22% chala aur Gold bhi usi disha >~0.1% → Gold usi disha mein (Taakat BUY / Kamzori SELL): 43 din, 72% sahi, 9→17 IST avg +0.24% (train 66% +0.10 / test 86% +0.53, n=14) — data kam.

EMA10 × VWAP crossover (30-12-2026, ema_vwap.py, Binance 2024-01→2026-11, cost 0.1%): BASE har jagah minus — 5m: ~7 trade/din, jeet 15–24%, avg −0.06 se −0.11%/trade; 15m: −0.04 se −0.10%. Gold (PAXG) sabse bura (bina kharche bhi ~0). BTC: koi filter pakka nahi. Bekaar: BTC/Gold 5m+15m, ETH 5m, SL/TP ATR exits (sab aur bure). Dekhte rehna: ETH 15m + volume >1.5x (1171 trade, +0.116%/trade, PF 1.21, train +0.110 / test +0.125) aur ETH 15m COMBO (1H EMA50 + EMA200 + London/NY + VWAP reset ke 1 ghante baad; 754 trade, +0.109%, PF 1.17, train +0.112 / test +0.104) — sirf ETH par, jeet ~31–36%.

15/5/1 ORB (Ashish ki Pine, 31-12-2026, orb1551.py): Nifty 100 stocks 1m asli (20 din, 1675 trade) jeet 47%, avg −0.12%/trade (bina kharche ≈ 0R) — 5m andaza (60 din, 5203 trade) −0.06%. Koi filter (Nifty disha, 11:00 tak, SL 0.25–0.8%, T1 1.5/2R, sirf trail, BUY/SELL, counter) plus nahi. Bekaar (stocks). Index (Nifty+BankNifty) bina kharche +0.1 se +0.4R par trade kam (1m: 38, 5m: 114); futures kharche (~0.03%) par lagbhag barabar — COMBO (Nifty disha + 11:00 tak + SL 0.25–0.8% + T1 1.5R) 1m: 23 trade 61% +0.37R. Ashish: index version bhi dobara mat test karo (31-12-2026) — poori strategy BEKAAR list mein.

EMA200+RSI / BOS+FVG combo (Ashish ki Pine, 31-12-2026, ema_rsi_bos.py): 15m har jagah minus (BTC/ETH/Gold/NSE), 1H ~0 — bekaar. ACCHE (train+test dono +): Gold 4H (PAXG 2023–26) S2 sirf BUY + EMA200: 155 trade, TP 50%, NET +0.64R (train +0.51 / test +0.79); S1 sirf BUY: 314 trade, +0.43R (+0.39/+0.53); S2 RR3 + EMA200: 246, +0.44R. NSE Nifty 100 DAILY (10 saal, kharcha 0.25%): S2 sirf BUY + EMA200: 5644 trade, +0.25R (+0.28/+0.21); S1 sirf BUY: 8645 trade, +0.22R (+0.24/+0.20) — SL door (~8–9%), max 100 din. Nifty+BankNifty daily S2 BUY+EMA200: 161, +0.35R (+0.52/+0.11). SELL side zyada tar minus.

## 🧱 FVG Order Block (FVG ki pehli candle = OB) — BTC + Gold, 3m/5m/15m/1H/4H (2 Jan 2027) — ❌ BEKAAR
Rule: FVG ki pehli candle (ulte rang) = OB, pehle touch par entry, SL OB ke paar 0.05%, RR 1:2, kharcha 0.1%. AVOID OB = teesri candle ulte rang + lambi wick move ke khilaaf.
- Har TF par NET minus: BTC 3m −1.11R, 5m −0.94, 15m −0.58, 1H −0.23, 4H −0.09 · Gold 3m −1.45, 5m −1.39, 15m −0.90, 1H −0.44, 4H −0.18.
- Kharche se pehle (gross) bhi ~0 → edge hi nahi hai, sirf kharcha problem nahi.
- AVOID filter se farak ~0 (A vs B). EMA200, 50% entry, RR 1.5/3, FVG≥0.3 ATR — kuch bhi test mein plus nahi.
- Sabse achha Gold 4H EMA200+FVG≥0.3ATR+RR3: 88 trade +0.07R, test −0.00R → kam trade, bharosa nahi.
- Recheck (user ke BTC 5m 2 Jan chart ke baad): koi bhi rang + bada move (≥1.5/2 ATR) + OB swing high/low (20/50) — phir bhi har TF minus. Sirf BTC 1H swing50+1.5ATR: 53 trade +0.12R (bahut kam trade). 2 Jan BTC 5m par rule ke 15 trade: 7 Target, 8 SL.
