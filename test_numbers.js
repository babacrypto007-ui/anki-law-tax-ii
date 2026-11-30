/* Parser-Test: der Zahlenvergleich, direkt gegen den App-Code. */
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

// fieldOk über den Umweg: App-Code einbetten und Funktionen exportieren
const src = fs.readFileSync(path.join(dir, 'app.js'), 'utf8')
  .replace('boot();', 'window.__t = { fieldOk, numberCandidates, TOL };');

(async () => {
  w.eval(src);
  await tick();
  const { fieldOk, numberCandidates } = w.__t;
  const cur = (v, u = '€') => ({ v, u });
  const cases = [
    // [Eingabe, erwartet, soll]
    ['1000', 1000, '€', true],
    ['1.000', 1000, '€', true],
    ['1,000', 1000, '€', true],
    ['1000€', 1000, '€', true],
    ['1.000 €', 1000, '€', true],
    ['1k', 1000, '€', true],
    ['1 K', 1000, '€', true],
    ['1,5k', 1500, '€', true],
    ['€ 1000', 1000, '€', true],
    ['1000 eur', 1000, '€', true],
    ['1000.00', 1000, '€', true],
    ['1.000,00', 1000, '€', true],
    ['57.500', 57500, '€', true],
    ['57500', 57500, '€', true],
    ['57.000', 57500, '€', true],     // -0,87 %, liegt in der ±2-%-Toleranz
    ['55.000', 57500, '€', false],
    ['9,15', 9.15, '€', true],
    ['9.15', 9.15, '€', true],
    ['9,33', 9.15, '€', true],      // +2 %
    ['9,50', 9.15, '€', false],
    ['44,175', 44.175, '%', true],
    ['44.175', 44.175, '%', true],
    ['44,18 %', 44.175, '%', true],
    ['44,2 %', 44.175, '%', true],
    ['0,44175', 44.175, '%', true],
    ['44,5 %', 44.175, '%', true],     // +0,74 %, in der ±2-%-Toleranz
    ['46 %', 44.175, '%', false],
    ['20', 20, '%', true],
    ['20 %', 20, '%', true],
    ['0,2', 20, '%', true],
    ['60000', 60000, '€', true],
    ['60.000', 60000, '€', true],
    ['60k', 60000, '€', true],
    ['58800', 60000, '€', true],    // −2 %
    ['58700', 60000, '€', false],
    ['300000', 300000, '€', true],
    ['300.000', 300000, '€', true],
    ['0,3mio', 300000, '€', true],
    ['abc', 1000, '€', false],
    ['', 1000, '€', false],
    ['-200', 200, '€', false],
  ];
  let fail = 0;
  for (const [input, exp, unit, want] of cases) {
    const got = fieldOk(input, cur(exp, unit));
    if (got !== want) { console.log(`FAIL  "${input}" → ${got}, erwartet ${want} (${exp}${unit})`); fail++; }
  }
  console.log(`Parser: ${cases.length - fail}/${cases.length} ok`);
  console.log('Kandidaten "44.175" (%):', numberCandidates('44.175', '%'));
  console.log('Kandidaten "1.000" (€):', numberCandidates('1.000', '€'));
  if (fail) process.exitCode = 1;
})();
