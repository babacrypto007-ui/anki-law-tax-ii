const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const dir = path.join(__dirname, 'docs', 'app');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');
const data = JSON.parse(fs.readFileSync(path.join(dir, 'data.json'), 'utf8'));
const dom = new JSDOM(html, { url: 'https://example.test/app/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
w.fetch = async () => ({ ok: true, json: async () => data });
w.alert = m => console.log('alert:', m);
w.confirm = () => true;
const tick = () => new Promise(r => setTimeout(r, 40));

(async () => {
  w.eval(js); await tick();
  const doc = w.document;
  [...doc.querySelectorAll('.f')].find(b => b.textContent === '01 Mock Exams').click();
  // erste MC-Karte der Runde suchen
  let guard = 0;
  while (!doc.querySelector('.opt') && guard++ < 20) { doc.querySelector('#dock button').click(); await tick(); }
  const opts = [...doc.querySelectorAll('.opt')];
  console.log('options:', opts.length);
  opts[0].click();
  doc.querySelector('#dock button').click();
  console.log('answer1:', doc.querySelector('.answer .verdict').textContent);
  const p1 = JSON.parse(w.localStorage.getItem('lt2-progress-v1'));
  console.log('after answer:', JSON.stringify(p1));

  doc.getElementById('btn-stats').click();
  [...doc.querySelectorAll('.sheet .btn')].find(b => b.textContent === 'Code kopieren').click();
  await tick();
  const code = doc.querySelector('.sheet textarea').value;
  [...doc.querySelectorAll('.sheet .btn')].find(b => b.textContent === 'Zurücksetzen').click();
  await tick();
  console.log('after reset:', w.localStorage.getItem('lt2-progress-v1'));

  doc.getElementById('btn-stats').click();
  const ta = doc.querySelector('.sheet textarea');
  ta.value = code;
  [...doc.querySelectorAll('.sheet .btn')].find(b => b.textContent === 'Code laden').click();
  await tick();
  const p2 = JSON.parse(w.localStorage.getItem('lt2-progress-v1'));
  console.log('after import:', JSON.stringify(p2));
  console.log('roundtrip ok:', JSON.stringify(p1) === JSON.stringify(p2), '| code len', code.length);
})();
