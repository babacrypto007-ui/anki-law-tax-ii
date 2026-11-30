const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const dir = path.join(__dirname, 'docs', 'app');
const data = JSON.parse(fs.readFileSync(path.join(dir, 'data.json'), 'utf8'));
const dom = new JSDOM(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'),
  { url: 'https://example.test/app/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
w.fetch = async () => ({ ok: true, json: async () => data });
w.addEventListener('error', e => console.log('PAGE ERROR', e.message));
const tick = () => new Promise(r => setTimeout(r, 30));
(async () => {
  try { w.eval(fs.readFileSync(path.join(dir, 'app.js'), 'utf8')); } catch (e) { console.log('EVAL FAIL', e.message); }
  await tick();
  const doc = w.document;
  console.log('deck chips:', [...doc.querySelectorAll('#filters .f')].map(b => b.textContent).join(' | '));
  [...doc.querySelectorAll('#filters .f')].find(b => b.textContent === '01 Mock Exams').click();
  await tick();
  console.log('tiles:', [...doc.querySelectorAll('#typefilters .tile')].map(b => b.textContent.replace(/\s+/g,' ')).join(' | '));
  const tile = [...doc.querySelectorAll('#typefilters .tile')].find(t => t.textContent.includes('Rechenbeispiele'));
  tile.click();
  await tick();
  console.log('meta:', doc.querySelector('.meta') && doc.querySelector('.meta').textContent);
  console.log('lb:', doc.querySelector('.meta .lb') && doc.querySelector('.meta .lb').textContent);
  console.log('inputs:', doc.querySelectorAll('.field input').length);
  console.log('dock:', doc.querySelector('#dock').textContent);
  console.log('stage len:', doc.getElementById('stage').textContent.length);
})();
