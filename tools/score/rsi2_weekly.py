#!/usr/bin/env python3
"""Har hafte: RSI2 swing ka last 12 mahine backtest (app jaisa: ⭐ core score se roz 1 stock) → <score_dir>/rsi2.json"""
import json, sys, os, time, collections, statistics as stt, subprocess
D=sys.argv[1]; HERE=os.path.dirname(os.path.abspath(__file__)); RW=os.path.join(HERE,'..','research_weekly')
subprocess.run(['python3','rsi2_report.py'],cwd=RW,check=True)
J=json.load(open(os.path.join(RW,'rsi2_report.json'))); T=J['T']
today=time.strftime('%Y-%m-%d',time.gmtime(time.time()+19800)); Dt=lambda t:time.strftime('%Y-%m-%d',time.gmtime(t+19800))
T=[x for x in T if Dt(x['x'])<today]; last=max(x['t'] for x in T); y1=last-365*86400
byd=collections.defaultdict(list)
for x in T: byd[x['t']].append(x)
P=[sorted(v,key=lambda x:(-x['core'],-x['s11'],x['rsi']))[0] for t,v in sorted(byd.items()) if t>=y1]
p=[x['p'] for x in P]
o={'at':int(time.time()),'last_signal':Dt(last),'n':len(p),'win':round(sum(1 for q in p if q>0)/len(p)*100,1) if p else 0,'avg':round(stt.mean(p),2) if p else 0,'sum':round(sum(p),1),'worst':round(min(p),1) if p else 0,
   'months':{m:round(sum(x['p'] for x in P if Dt(x['t'])[:7]==m),1) for m in sorted(set(Dt(x['t'])[:7] for x in P))}}
json.dump(o,open(os.path.join(D,'rsi2.json'),'w'),ensure_ascii=False); print('rsi2 weekly',o)
