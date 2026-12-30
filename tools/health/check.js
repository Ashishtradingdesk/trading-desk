// Roz subah + shaam: live app ka health check (bug dhoondo). Kuch nahi badalta — sirf report.
// node tools/health/check.js out/health.json
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2] || 'health.json';
const REPO = process.env.GITHUB_REPOSITORY || 'Ashishtradingdesk/trading-desk';
const TOK = process.env.GH_TOKEN || '';
const BASE = 'https://ashishtradingdesk.github.io/trading-desk/';
const bugs = [], warn = [], info = [];
const IST = () => new Date(Date.now() + 5.5 * 3600e3);

async function gh(path) {
  const r = await fetch('https://api.github.com/repos/' + REPO + path, { headers: TOK ? { Authorization: 'Bearer ' + TOK, 'User-Agent': 'health' } : { 'User-Agent': 'health' } });
  if (!r.ok) throw new Error(path + ' ' + r.status);
  return r.json();
}

// 1) Data branches kitne purane hain
async function dataAge() {
  const d = IST(), dow = d.getUTCDay(), h = d.getUTCHours() + d.getUTCMinutes() / 60;
  // [branch, max ghante, kab check na karein]
  const L = [
    ['club', 1.5], ['score', 27], ['btc', 27], ['intra', 80], ['data', 72],
    ['macro', 2, () => dow === 6 || (dow === 0 && h < 20)], // Sat + Sun din mein macro band
  ];
  for (const [b, mx, skip] of L) {
    if (skip && skip()) continue;
    try {
      const j = await gh('/commits/' + b);
      const age = (Date.now() - Date.parse(j.commit.committer.date)) / 3600e3;
      if (age > mx) bugs.push(`Data '${b}' ${age.toFixed(1)} ghante purana (limit ${mx}h)`);
      else info.push(`data ${b}: ${age.toFixed(1)}h`);
    } catch (e) { warn.push('Branch padh nahi paya: ' + b + ' (' + e.message + ')'); }
  }
}

// 2) Pichhle 13 ghante mein schedule wale workflow fail hue?
async function wfFails() {
  try {
    const since = new Date(Date.now() - 13 * 3600e3).toISOString();
    const j = await gh(`/actions/runs?event=schedule&per_page=100&created=>${since}`);
    const f = {};
    for (const r of j.workflow_runs || []) {
      if (r.name && /health/i.test(r.name)) continue;
      if (r.conclusion === 'failure' || r.conclusion === 'timed_out') (f[r.name] = f[r.name] || []).push(r.id);
    }
    const tot = {};
    for (const r of j.workflow_runs || []) tot[r.name] = (tot[r.name] || 0) + 1;
    for (const [n, ids] of Object.entries(f)) {
      const t = `Workflow fail: "${n}" ${ids.length}/${tot[n]} baar (run ${ids[0]})`;
      // har 15 min wale mein 1-2 fail network se ho sakte hain — warning; zyada ho to bug
      if (ids.length / tot[n] >= 0.3 || tot[n] <= 3) bugs.push(t); else warn.push(t);
    }
    info.push(`workflow runs (13h): ${(j.workflow_runs || []).length}`);
  } catch (e) { warn.push('Workflow list nahi mili: ' + e.message); }
}

// 3) Live app browser mein kholo — dono mode, laptop + mobile
async function appCheck(b, app, vp) {
  const tag = `${app === 'nse' ? 'NSE' : 'Crypto'}${vp.width < 600 ? ' (mobile)' : ''}`;
  const ctx = await b.newContext({ viewport: vp, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const perr = [], cerr = [];
  p.on('pageerror', e => perr.push(String(e.message || e).slice(0, 200)));
  p.on('console', m => { if (m.type() === 'error') { const t = m.text(); if (!/Failed to load resource|net::ERR|ERR_|status of 4\d\d|status of 5\d\d|CORS|favicon/i.test(t)) cerr.push(t.slice(0, 200)); } });
  // Fyers (broker) kabhi nahi — app CI mein bina token chalega
  await p.route(/fyers\.in/, r => r.abort());
  const url = BASE + (app === 'nse' ? '?app=nse&' : '?') + 'hc=' + Date.now();
  try { await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); }
  catch (e) { bugs.push(`${tag}: page khula hi nahi (${e.message.slice(0, 80)})`); await ctx.close(); return; }
  await p.waitForTimeout(25000);
  const st = await p.evaluate(() => {
    const o = {};
    try { o.ver = (document.body.innerText.match(/v\d+\.\d+\.\d+/) || [])[0]; } catch (e) {}
    try { const c = window.TD && TD.cells && TD.cells[0]; o.bars = c && c.data ? c.data.length : -1; o.sym = c && c.sym; } catch (e) { o.bars = -2; }
    o.panels = document.querySelectorAll('details[data-f]').length;
    o.svg = !!document.querySelector('#tv svg, svg');
    return o;
  }).catch(e => ({ err: e.message }));
  if (st.err) bugs.push(`${tag}: page script jawab nahi de raha (${st.err.slice(0, 80)})`);
  if (!st.ver) bugs.push(`${tag}: version number nahi dikha`);
  if (!(st.bars > 20)) bugs.push(`${tag}: chart par candle nahi aayi (bars=${st.bars}, ${st.sym || '?'})`);
  if (st.panels < 10) bugs.push(`${tag}: panels kam dikhe (${st.panels})`);
  // Sab panel kholo — render mein error to nahi
  const before = perr.length;
  await p.evaluate(() => { document.querySelectorAll('details[data-f]').forEach(d => { if (getComputedStyle(d).display !== 'none') d.open = true; }); }).catch(() => {});
  await p.waitForTimeout(6000);
  // indicator band/chalu toggle
  await p.evaluate(() => { const x = document.querySelector('[data-alloff]'); if (x) { x.click(); x.click(); } }).catch(() => {});
  await p.waitForTimeout(2000);
  // ✏ Drawing tools: har tool banao → dobara select → Hatao (sirf laptop size par)
  if (vp.width > 600) {
    try {
      await p.evaluate(() => { try { if (TD.S.allOff) document.querySelector('[data-alloff]').click(); } catch (e) {} document.querySelectorAll('.leg').forEach(l => l.style.display = 'none'); });
      const bd = await p.evaluate(() => { const q = document.querySelector('#tv .cell .bd') || document.querySelector('#tv .cell'); if (!q) return null; const b = q.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
      if (bd && bd.w > 200) {
        const X = f => bd.x + 60 + (bd.w - 160) * f, Y = f => bd.y + 40 + (bd.h - 110) * f, bad = [];
        const tools = await p.evaluate(() => Object.keys(TD.TOOLS || {}));
        for (const k of tools) {
          await p.evaluate(() => { TD.DR.length = 0; TD.DS = null; TD.bump(); });
          await p.evaluate(k => TD.tool(k), k);
          const np = await p.evaluate(k => TD.TOOLS[k][1], k), P = [[.35, .35], [.6, .6], [.75, .3]];
          for (let i = 0; i < np; i++) { await p.mouse.click(X(P[i][0]), Y(P[i][1])); await p.waitForTimeout(200); }
          if (k === 'text' || k === 'note') { await p.keyboard.type('Hi'); await p.keyboard.press('Enter'); await p.waitForTimeout(250); }
          const made = await p.evaluate(() => TD.DR.length);
          if (made !== 1) { bad.push(k + ': bani nahi'); await p.keyboard.press('Escape'); continue; }
          await p.keyboard.press('Escape'); await p.waitForTimeout(200);
          let ok = false;
          for (const q of (np === 1 ? [P[0]] : [[(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2], P[0]])) { await p.mouse.click(X(q[0]), Y(q[1])); await p.waitForTimeout(350); if (await p.evaluate(() => TD.DS != null)) { ok = true; break; } }
          if (!ok) { bad.push(k + ': click se select nahi'); continue; }
          const del = await p.$('#dprop [data-p="del"]');
          if (!del) { bad.push(k + ': Hatao button nahi'); continue; }
          await del.click(); await p.waitForTimeout(300);
          if (await p.evaluate(() => TD.DR.length) !== 0) bad.push(k + ': Hatao se nahi hati');
        }
        await p.evaluate(() => { TD.DR.length = 0; TD.DS = null; TD.bump(); });
        if (bad.length) bugs.push(`${tag}: ✏ drawing tool problem — ${bad.join(' | ')}`); else info.push(`${tag}: ✏ ${tools.length} drawing tool theek`);
      }
    } catch (e) { warn.push(`${tag}: drawing test chal nahi paya (${e.message.slice(0, 80)})`); }
  }
  const newErr = perr.length - before;
  if (perr.length) bugs.push(`${tag}: ${perr.length} JS error${newErr ? ` (${newErr} panel kholne par)` : ''} — ${[...new Set(perr)].slice(0, 3).join(' | ')}`);
  if (cerr.length) warn.push(`${tag}: ${cerr.length} console error — ${[...new Set(cerr)].slice(0, 2).join(' | ')}`);
  info.push(`${tag}: ${st.ver} bars ${st.bars} panels ${st.panels}`);
  if (vp.width > 600 && app === 'cx') await p.screenshot({ path: OUT.replace(/\.json$/, '') + '_cx.png' }).catch(() => {});
  if (vp.width > 600 && app === 'nse') await p.screenshot({ path: OUT.replace(/\.json$/, '') + '_nse.png' }).catch(() => {});
  await ctx.close();
  return st.ver;
}

(async () => {
  await dataAge();
  await wfFails();
  // live version == main ka version?
  let mainVer = null;
  try { const h = fs.readFileSync('index.html', 'utf8'); mainVer = (h.match(/>v(\d+\.\d+\.\d+)</) || [])[1]; } catch (e) {}
  const b = await chromium.launch();
  const vers = [];
  for (const app of ['cx', 'nse']) for (const vp of [{ width: 1366, height: 820 }, { width: 390, height: 844 }]) {
    try { vers.push(await appCheck(b, app, vp)); } catch (e) { bugs.push(`${app}: check crash — ${e.message.slice(0, 120)}`); }
  }
  await b.close();
  if (mainVer && vers.some(v => v && v !== 'v' + mainVer)) warn.push(`Live version ${vers.filter(Boolean)[0]} ≠ repo v${mainVer} (Pages update baaki?)`);
  const r = { at: new Date().toISOString(), ist: IST().toISOString().slice(0, 16).replace('T', ' '), ok: bugs.length === 0, bugs, warn, info };
  let hist = [];
  try { hist = JSON.parse(fs.readFileSync(OUT, 'utf8')).hist || []; } catch (e) {}
  hist.unshift({ at: r.at, ok: r.ok, n: bugs.length, bugs: bugs.slice(0, 5) });
  r.hist = hist.slice(0, 60);
  fs.writeFileSync(OUT, JSON.stringify(r, null, 1));
  console.log(JSON.stringify(r, null, 1));
})();
