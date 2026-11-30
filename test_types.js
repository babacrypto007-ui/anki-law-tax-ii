const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const dir = path.join(__dirname, 'docs', 'app');
const data = JSON.parse(fs.readFileSync(path.join(dir, 'data.json'), 'utf8'));
const dom = new JSDOM(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'),
  { url: 'https://example.test/app/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
w.fetch = async () => ({ ok: true, json: async () => data });
const tick = () => new Promise(r => setTimeout(r, 30));
const out = [];
const check = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  (' + x + ')' : ''}`); if (!c) process.exitCode = 1; };

(async () => {
  w.eval(fs.readFileSync(path.join(dir, 'app.js'), 'utf8'));
  await tick();
  const doc = w.document;
  const tiles = () => [...doc.querySelectorAll('#typefilters .tile')].map(t => t.textContent.replace(/\s+/g, ' ').trim());
  check('Block "Fragetyp" vorhanden', !!doc.querySelector('.block-title') && doc.querySelector('.block-title').textContent === 'Fragetyp');
  check('4 Kacheln global', tiles().length === 4, tiles().length + ': ' + tiles().join(' // '));
  check('Kachel Rechenbeispiele 23', tiles().some(t => t.startsWith('23') && t.includes('Rechenbeispiele')), tiles().find(t => t.includes('Rechen')));

  [...doc.querySelectorAll('#filters .f')].find(b => b.textContent === '01 Mock Exams').click();
  await tick();
  const t01 = tiles();
  check('Deck 01: 3 Kacheln (kein Frage/Antwort)', t01.length === 3, t01.join(' // '));
  check('Deck 01: Rechenbeispiele 23', t01.some(t => t.startsWith('23') && t.includes('Rechenbeispiele')));
  check('Deck 01: Multiple Choice 76', t01.some(t => t.startsWith('76') && t.includes('Multiple Choice')));

  [...doc.querySelectorAll('#typefilters .tile')].find(t => t.textContent.includes('Rechenbeispiele')).click();
  await tick();
  check('Rechen-Block aktiv', [...doc.querySelectorAll('#typefilters .tile')].some(t => t.getAttribute('aria-pressed') === 'true' && t.textContent.includes('Rechenbeispiele')));
  check('Rechen-Block: 23 im Filter', /23 im Filter/.test(doc.getElementById('stats').textContent));
  check('Rechen-Karte zeigt Σ-Badge', !!doc.querySelector('.chip.calc'), doc.querySelector('.meta').textContent.replace(/\s+/g, ' ').trim());
  check('Rechen-Karte ohne Optionen', doc.querySelectorAll('.opt').length === 0);

  [...doc.querySelectorAll('#typefilters .tile')].find(t => t.textContent.includes('Multiple Choice')).click();
  await tick();
  check('MC-Block: Optionen da', doc.querySelectorAll('.opt').length === 4);
  check('MC-Karte ohne Σ-Badge', !doc.querySelector('.chip.calc'));

  [...doc.querySelectorAll('#filters .f')].find(b => b.textContent === '03 Extra').click();
  await tick();
  check('Deck 03: nur Alle + Frage/Antwort', tiles().length === 2, tiles().join(' // '));

  console.log(out.join('\n'));
})();
