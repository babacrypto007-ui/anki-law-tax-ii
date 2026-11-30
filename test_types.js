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
  const chips = () => [...doc.querySelectorAll('#typefilters .f')].map(b => b.textContent);
  check('Typfilter global', chips().join(' | ') === 'Alle Typen · 287 | Multiple Choice · 76 | Rechenbeispiele · 23 | Frage / Antwort · 188', chips().join(' | '));

  [...doc.querySelectorAll('#filters .f')].find(b => b.textContent === '01 Mock Exams').click();
  await tick();
  check('Deck 01: MC + Rechnen', chips().join(' | ') === 'Alle Typen · 99 | Multiple Choice · 76 | Rechenbeispiele · 23', chips().join(' | '));

  [...doc.querySelectorAll('#typefilters .f')].find(b => b.textContent.startsWith('Rechenbeispiele')).click();
  await tick();
  check('Rechen-Filter: 23 im Filter', /23 im Filter/.test(doc.getElementById('stats').textContent), doc.getElementById('stats').textContent);

  // 20 Karten der Runde durchklicken: keine darf Optionen haben, jede muss eine Lösung zeigen
  let noOptions = 0, answers = 0;
  for (let i = 0; i < 20; i++) {
    if (doc.querySelectorAll('.opt').length === 0) noOptions++;
    doc.querySelector('#dock button').click();      // Antwort zeigen
    if (!doc.querySelector('.answer').hidden && doc.querySelector('.answer div').textContent.trim().length > 1) answers++;
    const known = [...doc.querySelectorAll('#dock button')].find(b => b.textContent === 'Gewusst');
    if (known) known.click(); else doc.querySelector('#dock button').click();
    await tick();
  }
  check('Rechen-Runde: 20x ohne Optionen', noOptions === 20, noOptions + '/20');
  check('Rechen-Runde: 20x Lösung sichtbar', answers === 20, answers + '/20');

  [...doc.querySelectorAll('#typefilters .f')].find(b => b.textContent.startsWith('Multiple Choice')).click();
  await tick();
  check('MC-Filter: 4 Optionen', doc.querySelectorAll('.opt').length === 4, doc.querySelectorAll('.opt').length);
  check('MC-Filter: 76 im Filter', /76 im Filter/.test(doc.getElementById('stats').textContent));

  [...doc.querySelectorAll('#filters .f')].find(b => b.textContent === '03 Extra').click();
  await tick();
  check('Deck 03: nur Frage/Antwort', chips().join(' | ') === 'Alle Typen · 125 | Frage / Antwort · 125', chips().join(' | '));

  console.log(out.join('\n'));
})();
