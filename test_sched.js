/* Scheduler-Test: Intervalle, Fälligkeit, Wiederholung falscher Karten. */
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const dir = path.join(__dirname, 'docs', 'app');
const data = JSON.parse(fs.readFileSync(path.join(dir, 'data.json'), 'utf8'));
const dom = new JSDOM(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'),
  { url: 'https://example.test/app/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
w.fetch = async () => ({ ok: true, json: async () => data });
const tick = () => new Promise(r => setTimeout(r, 20));
const out = [];
const eq = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  (' + x + ')' : ''}`); if (!c) process.exitCode = 1; };

const src = fs.readFileSync(path.join(dir, 'app.js'), 'utf8')
  .replace('  boot();', '  window.__t = { intervalFor, blank }; boot();');

(async () => {
  w.eval(src);
  await tick();
  const { intervalFor } = w.__t;
  const R = (ivl, ease = 2.5, lapses = 0) => ({ ivl, ease, lapses });

  // neue Karte
  eq('neu · Nochmal = 1 Min', intervalFor(R(0), 'again').min === 1);
  eq('neu · Schwer = 1 Tag', intervalFor(R(0), 'hard').days === 1);
  eq('neu · Gut = 1 Tag', intervalFor(R(0), 'good').days === 1);
  eq('neu · Leicht = 3 Tage', intervalFor(R(0), 'easy').days === 3, intervalFor(R(0), 'easy').days);

  // gefestigte Karte, 3 Tage
  eq('3 Tage · Schwer = 4 Tage', intervalFor(R(3), 'hard').days === 4, intervalFor(R(3), 'hard').days);
  eq('3 Tage · Gut = 8 Tage', intervalFor(R(3), 'good').days === 8, intervalFor(R(3), 'good').days);
  eq('3 Tage · Leicht = 10 Tage', intervalFor(R(3), 'easy').days === 10, intervalFor(R(3), 'easy').days);

  // zweiter Fehler → längere Wartezeit
  eq('1. Fehler = 1 Min', intervalFor(R(0, 2.5, 0), 'again').min === 1);
  eq('2. Fehler = 10 Min', intervalFor(R(0, 2.3, 1), 'again').min === 10);

  // UI: falsche Karte kommt in derselben Runde zurück
  const doc = w.document;
  [...doc.querySelectorAll('#filters .f')].find(b => b.textContent === '02 Weaknesses').click();
  await tick();
  const labelOf = () => doc.querySelector('.meta .lb').textContent.trim();
  const first = labelOf();
  doc.querySelector('#dock button').click();          // Antwort zeigen
  doc.querySelector('.grade[data-q="again"]').click();
  await tick();

  const prog = JSON.parse(w.localStorage.getItem('lt2-progress-v1'));
  const entry = Object.values(prog)[0];
  eq('Fehler: Intervall 0', entry.ivl === 0);
  eq('Fehler: fällig in 1 Min', Math.abs(entry.due - Date.now() - 60000) < 3000, Math.round((entry.due - Date.now()) / 1000) + ' s');
  eq('Fehler: ease gesunken', entry.ease === 2.3, entry.ease);
  eq('Fehler: w = 1', entry.w === 1);

  let reappeared = false;
  for (let i = 0; i < 25; i++) {
    if (labelOf() === first) { reappeared = true; break; }
    doc.querySelector('#dock button').click();          // Antwort zeigen
    doc.querySelector('.grade[data-q="good"]').click();
    await tick();
  }
  eq('falsche Karte kommt in derselben Runde zurück', reappeared, first);

  // Kopfzeile zeigt fällig/neu/gelernt
  const stats = doc.getElementById('stats').textContent;
  const nums = [...doc.querySelectorAll('#stats b')].map(b => Number(b.textContent));
  eq('Zähler: vier Werte', nums.length === 4, JSON.stringify(nums));
  eq('Zähler: gelernt = 20', nums[2] === 20, JSON.stringify(nums));
  eq('Zähler: neu = 43', nums[1] === 43, JSON.stringify(nums));

  // Export enthält 8 Werte je Karte
  doc.getElementById('btn-stats').click();
  [...doc.querySelectorAll('.sheet .btn')].find(b => b.textContent === 'Code kopieren').click();
  await tick();
  const code = doc.querySelector('.sheet textarea').value;
  const json = JSON.parse(Buffer.from(code.slice(4), 'base64').toString('utf8'));
  eq('Export v2', json.v === 2, 'v=' + json.v);
  eq('Export: 8 Felder', Object.values(json.p).every(a => a.length === 8), JSON.stringify(Object.values(json.p)[0]));

  console.log(out.join('\n'));
})();
