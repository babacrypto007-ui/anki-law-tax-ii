/* E2E: alle numerischen Rechenkarten durch die echte Oberfläche beantworten. */
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const dir = path.join(__dirname, 'docs', 'app');
const data = JSON.parse(fs.readFileSync(path.join(dir, 'data.json'), 'utf8'));
const numeric = data.cards.filter(c => c.fields && c.fields.length);
const dom = new JSDOM(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'),
  { url: 'https://example.test/app/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
w.fetch = async () => ({ ok: true, json: async () => data });
const tick = () => new Promise(r => setTimeout(r, 20));
const out = [];
const check = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  (' + x + ')' : ''}`); if (!c) process.exitCode = 1; };

const fmt = f => f.u === '%' ? String(f.v).replace('.', ',') + ' %' : String(f.v);

(async () => {
  w.eval(fs.readFileSync(path.join(dir, 'app.js'), 'utf8'));
  await tick();
  const doc = w.document;

  [...doc.querySelectorAll('#filters .f')].find(b => b.textContent === '01 Mock Exams').click();
  [...doc.querySelectorAll('#typefilters .tile')].find(t => t.textContent.includes('Rechenbeispiele')).click();
  await tick();

  const dockBtn = () => doc.querySelector('#dock button');
  const meta = () => {
    const chip = doc.querySelector('.meta .chip');
    const lb = doc.querySelector('.meta .lb');
    return { topic: chip ? chip.textContent : '', q: lb ? lb.textContent.trim() : '' };
  };
  const findCard = () => {
    const { topic, q } = meta();
    return numeric.find(c => c.topic === topic && c.label === topic + ' · ' + q);
  };

  const seen = new Set();
  const withExtra = new Set();
  let rounds = 0, numericCards = 0, wrongTested = false, safety = 0;

  while (rounds < 3 && seen.size < numeric.length) {
    if (doc.querySelector('.done')) {
      dockBtn().click();          // Neue Runde
      await tick();
      rounds++;
      continue;
    }
    const card = findCard();
    if (!card) {                                               // Frage/Antwort-Karte im Rechen-Deck
      const ans = doc.querySelector('.answer');
      if (ans && ans.hidden) { dockBtn().click(); await tick(); }
      const good = doc.querySelector('.grade[data-q="good"]');
      (good || dockBtn()).click();
      await tick();
      if (++safety > 140) { check('Abbruch: Endlosschleife', false); break; }
      continue;
    }

    const inputs = [...doc.querySelectorAll('.field input')];
    if (inputs.length !== card.fields.length) { check('Feldanzahl ' + card.label, false, inputs.length + ' vs ' + card.fields.length); break; }
    if (!seen.has(card.label)) { seen.add(card.label); numericCards++; }

    if (card.extra && !withExtra.has(card.label)) {
      withExtra.add(card.label);
      check(card.label + ': eigener Punkt', /Payment date/.test(doc.querySelector('.ex-l').textContent), doc.querySelector('.ex-l').textContent);
      check(card.label + ': Lösung erst verborgen', doc.querySelector('.ex-v').hidden === true);
      doc.querySelector('.ex-b').click();
      check(card.label + ': Lösung sichtbar', doc.querySelector('.ex-v').hidden === false && /15 May/.test(doc.querySelector('.ex-v').textContent), doc.querySelector('.ex-v').textContent);
    }

    // eine Karte absichtlich falsch, um die Negativwertung zu prüfen
    const fill = (!wrongTested && seen.size === 3) ? card.fields.map(() => '1') : card.fields.map(f => fmt(f));
    const expectRight = !(!wrongTested && seen.size === 3);
    inputs.forEach((inp, i) => { inp.value = fill[i]; inp.dispatchEvent(new w.Event('input', { bubbles: true })); });
    if (dockBtn().disabled) { check('Prüfen aktiv ' + card.label, false); break; }
    dockBtn().click();
    const verdict = doc.querySelector('.answer .verdict').textContent;
    const isRight = /Richtig/.test(verdict);
    if (isRight !== expectRight) check('Wertung ' + card.label, false, verdict + ' | Eingaben: ' + fill.join(', '));
    if (!expectRight) wrongTested = true;

    const grades = [...doc.querySelectorAll('.grade')];
    if (grades.length !== 4) { check('Bewertungsknöpfe ' + card.label, false, grades.length); break; }
    const want = expectRight ? 'good' : 'again';
    if (!doc.querySelector('.grade[data-q="' + want + '"].primary')) check('Vorauswahl ' + card.label, false, want);
    doc.querySelector('.grade[data-q="' + want + '"]').click();
    await tick();
  }

  check('Alle 21 numerischen Karten geprüft', seen.size === numeric.length, seen.size + '/' + numeric.length);
  check('Eigener Punkt getestet', withExtra.size === 1, [...withExtra].join(','));
  check('Negativfall getestet', wrongTested === true);

  console.log(out.join('\n'));

  const rawProg = w.localStorage.getItem('lt2-progress-v1');
  check('Fortschritt geschrieben', !!rawProg);
  const entries = rawProg ? Object.values(JSON.parse(rawProg)) : [];
  check('genau eine Karte falsch', entries.filter(e => e.w > 0).length === 1, JSON.stringify(entries.filter(e => e.w > 0)));
  check('richtige Karten mit Intervall', entries.filter(e => e.r > 0).every(e => e.ivl >= 1), entries.filter(e => e.r > 0).map(e => e.ivl).join(','));
  check('falsche Karte kam in der Runde erneut', entries.filter(e => e.w > 0).every(e => e.s >= 2), JSON.stringify(entries.filter(e => e.w > 0)));

  console.log(out.join('\n'));
})();
