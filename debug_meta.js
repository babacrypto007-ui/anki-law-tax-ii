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
(async () => {
  w.eval(fs.readFileSync(path.join(dir, 'app.js'), 'utf8'));
  await tick();
  const doc = w.document;
  [...doc.querySelectorAll('#filters .f')].find(b => b.textContent === '01 Mock Exams').click();
  [...doc.querySelectorAll('#typefilters .tile')].find(t => t.textContent.includes('Rechenbeispiele')).click();
  await tick();
  for (let i = 0; i < 3; i++) {
    const meta = doc.querySelector('.meta');
    console.log('meta text:', JSON.stringify(meta.textContent));
    console.log('chips:', [...meta.querySelectorAll('.chip')].map(c => JSON.stringify(c.textContent)));
    console.log('inputs:', doc.querySelectorAll('.field input').length, '| opt:', doc.querySelectorAll('.opt').length, '| answer:', !!doc.querySelector('.answer'));
    const q = meta.textContent.match(/Mock Q\d+/);
    console.log('match:', q && q[0]);
    console.log('---');
    const input = doc.querySelector('.field input');
    if (input) { input.value = '1'; input.dispatchEvent(new w.Event('input', { bubbles: true })); }
    doc.querySelector('#dock button').click();
    await tick();
  }
  const prog = w.localStorage.getItem('lt2-progress-v1');
  console.log('progress:', prog && prog.slice(0, 120));
})();
