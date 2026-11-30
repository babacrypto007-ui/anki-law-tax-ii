/* Law & Tax II – Lern-Demo
   Kein Login, kein Backend. Fortschritt: localStorage pro Gerät/Browser.
   Übertragung zwischen Geräten: Export-/Import-Code (unten im Fortschritts-Sheet). */
(() => {
  'use strict';

  const STORE = 'lt2-progress-v1';
  const ROUND = 20;          // Karten pro Runde
  const MASTERED = 3;        // Box >= 3 gilt als "sicher"

  const state = {
    cards: [], deck: 'all', wrongOnly: false, type: 'all',
    queue: [], idx: 0, phase: 'ask', picked: new Set(),
    progress: {}, round: { right: 0, wrong: 0 },
  };

  const $ = id => document.getElementById(id);
  const mk = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  };

  /* ---------- Text ---------- */
  function toText(html) {
    const d = document.createElement('div');
    d.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, '\n');
    return (d.textContent || '')
      .replace(/[ \t]+$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /* ---------- Progress ---------- */
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORE);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') state.progress = parsed;
    } catch (_) { state.progress = {}; }
  }
  function saveProgress() {
    try { localStorage.setItem(STORE, JSON.stringify(state.progress)); } catch (_) {}
  }
  function rec(id) {
    let r = state.progress[id];
    if (!r) r = state.progress[id] = { b: 0, s: 0, r: 0, w: 0, t: 0 };
    return r;
  }
  function peek(id) { return state.progress[id]; }

  /* ---------- Auswahl ---------- */
  function pool() {
    return state.cards.filter(c => {
      if (state.deck !== 'all' && c.deck !== state.deck) return false;
      if (state.type !== 'all' && c.type !== state.type) return false;
      if (state.wrongOnly) {
        const r = peek(c.id);
        if (!r || !r.w || r.b >= MASTERED) return false;
      }
      return true;
    });
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildQueue() {
    const items = pool().map(c => {
      const r = peek(c.id);
      let score;
      if (!r || !r.s) score = 0;          // neu zuerst
      else if (r.b <= 0) score = 1;       // zuletzt falsch
      else score = 2 + r.b;               // sicherer = später
      return { c, score, last: r ? r.t : 0 };
    });
    shuffle(items);
    items.sort((x, y) => x.score - y.score || x.last - y.last);
    state.queue = items.slice(0, ROUND).map(i => i.c);
    state.idx = 0;
    state.round = { right: 0, wrong: 0 };
  }

  /* ---------- Kopfzeile ---------- */
  function renderFilters() {
    const wrap = $('filters');
    wrap.textContent = '';
    const decks = [...new Set(state.cards.map(c => c.deck))].sort();
    const items = [['all', 'Alle 287'], ...decks.map(d => [d, d]), ['__wrong', 'Falsch üben']];
    items.forEach(([key, label]) => {
      const b = mk('button', 'f', label);
      const active = key === '__wrong' ? state.wrongOnly : (!state.wrongOnly && state.deck === key);
      b.setAttribute('aria-pressed', String(active));
      b.addEventListener('click', () => {
        if (key === '__wrong') {
          state.wrongOnly = !state.wrongOnly;
        } else {
          state.wrongOnly = false;
          state.deck = key;
          state.type = 'all';
        }
        state.phase = 'ask';
        state.picked = new Set();
        buildQueue();
        renderFilters();
        render();
      });
      wrap.appendChild(b);
    });
    renderTypeFilters();
  }

  function renderTypeFilters() {
    const wrap = $('typefilters');
    wrap.textContent = '';
    const base = state.cards.filter(c => state.deck === 'all' || c.deck === state.deck);
    const items = [
      ['all', 'Alle', 'gemischt'],
      ['mc', 'Multiple Choice', 'Optionen antippen'],
      ['calc', 'Rechenbeispiele', 'rechnen, dann lösen'],
      ['qa', 'Frage / Antwort', 'selbst bewerten'],
    ];
    const count = k => base.filter(c => k === 'all' || c.type === k).length;
    items.forEach(([key, label, sub]) => {
      const n = count(key);
      if (key !== 'all' && n === 0) return;
      const b = mk('button', 'tile');
      b.setAttribute('aria-pressed', String(state.type === key));
      b.appendChild(mk('span', 'tile-n', String(n)));
      b.appendChild(mk('span', 'tile-l', label));
      b.appendChild(mk('span', 'tile-s', sub));
      b.addEventListener('click', () => {
        state.type = key;
        state.phase = 'ask';
        state.picked = new Set();
        buildQueue();
        renderFilters();
        render();
      });
      wrap.appendChild(b);
    });
  }

  function renderStats() {
    const all = pool();
    const seen = all.filter(c => { const r = peek(c.id); return r && r.s; }).length;
    const safe = all.filter(c => { const r = peek(c.id); return r && r.b >= MASTERED; }).length;
    const wrong = all.filter(c => { const r = peek(c.id); return r && r.w; }).length;
    const box = $('stats');
    box.textContent = '';
    [[`${seen}`, 'gesehen'], [`${safe}`, 'sicher'], [`${wrong}`, 'mit Fehlern'], [`${all.length}`, 'im Filter']]
      .forEach(([n, l], i) => {
        if (i) box.appendChild(mk('span', '', '·'));
        const s = mk('span');
        s.appendChild(mk('b', '', n));
        s.appendChild(document.createTextNode(' ' + l));
        box.appendChild(s);
      });
    $('bar').style.width = all.length ? Math.round((safe / all.length) * 100) + '%' : '0%';
    $('subtitle').textContent = `${seen} von ${state.cards.length} Karten gesehen · Fortschritt nur auf diesem Gerät`;
  }

  /* ---------- Karte ---------- */
  function current() { return state.queue[state.idx]; }

  function render() {
    renderStats();
    const stage = $('stage');
    const dock = $('dock');
    stage.textContent = '';
    dock.textContent = '';

    if (!state.cards.length) {
      stage.appendChild(mk('p', 'pending', 'Karten werden geladen …'));
      return;
    }
    if (!state.queue.length || state.idx >= state.queue.length) { renderDone(); return; }

    const c = current();
    state.phase = state.phase === 'reveal' || state.phase === 'done' ? state.phase : 'ask';

    const card = mk('div', 'card');
    const meta = mk('div', 'meta');
    const topicCls = { CIT: 'cit', VAT: 'vat', Insolvency: 'ins', 'Other Taxes': 'oth' }[c.topic] || '';
    meta.appendChild(mk('span', 'chip ' + topicCls, c.topic));
    if (c.type === 'calc') meta.appendChild(mk('span', 'chip calc', 'Σ Rechnung'));
    meta.appendChild(mk('span', 'lb', c.label.replace(/^[^·]*·\s*/, '')));
    meta.appendChild(mk('span', 'n', `${state.idx + 1} / ${state.queue.length}`));
    card.appendChild(meta);

    const q = mk('p', 'q' + (toText(c.q).length > 150 ? ' long' : ''), toText(c.q));
    card.appendChild(q);

    const r = peek(c.id);

    if (c.fields && c.fields.length) {
      stage.appendChild(card);
      renderNumeric(card, c);
      renderDockNum();
    } else if (c.options && c.options.length) {
      card.appendChild(mk('p', 'hint', 'Alle zutreffenden auswählen.'));
      const opts = mk('div', 'opts');
      c.options.forEach(o => {
        const b = mk('button', 'opt');
        b.dataset.k = o.k;
        b.appendChild(mk('span', 'k', o.k));
        b.appendChild(mk('span', 't', toText(o.text)));
        b.addEventListener('click', () => {
          if (state.phase !== 'ask') return;
          if (state.picked.has(o.k)) state.picked.delete(o.k);
          else state.picked.add(o.k);
          paintOptions();
          dock.querySelector('button').disabled = state.picked.size === 0;
        });
        opts.appendChild(b);
      });
      card.appendChild(opts);
      stage.appendChild(card);
      if (state.phase === 'done') paintOptions(true);
      renderDockMC();
    } else {
      stage.appendChild(card);
      const ans = mk('div', 'answer');
      ans.id = 'answer';
      ans.hidden = true;
      const verdict = mk('span', 'verdict');
      verdict.id = 'verdict';
      ans.appendChild(verdict);
      const body = mk('div', '', toText(c.a));
      ans.appendChild(body);
      card.appendChild(ans);
      if (c.src) card.appendChild(mk('p', 'src', 'Quelle: ' + toText(c.src)));
      if (state.phase === 'done') {
        ans.hidden = false;
        verdict.textContent = 'Antwort';
        verdict.className = 'verdict';
      }
      renderDockQA();
    }

    if (r && r.b >= MASTERED) {
      card.appendChild(mk('p', 'src', `schon ${r.r}× richtig · ${r.w}× falsch`));
    }
  }

  /* ---------- Numerische Antworten ---------- */
  const TOL = 0.02; // ±2 %

  function numberCandidates(raw, unit) {
    let s = String(raw == null ? '' : raw).toLowerCase().trim();
    if (!s) return [];
    s = s.replace(/[\u00a0\u202f]/g, ' ')
      .replace(/[€$£]/g, '')
      .replace(/eur|euros?|prozent|percent/g, ' ')
      .replace(/%/g, ' ')
      .replace(/\s+/g, '');

    let mult = 1;
    const sm = s.match(/(mio|tsd|tausend|k|m)$/);
    if (sm) {
      const t = sm[1];
      mult = (t === 'k' || t === 'tsd' || t === 'tausend') ? 1e3 : 1e6;
      s = s.slice(0, -t.length);
    }
    s = s.replace(/[^0-9.,-]/g, '');
    if (!s || /^[-.,]+$/.test(s)) return [];

    const out = new Set();
    const add = v => {
      if (!Number.isFinite(v)) return;
      out.add(v * mult);
      if (unit === '%' && Math.abs(v) <= 2) out.add(v * 100 * mult);
    };
    const hasSep = /[.,]/.test(s);
    if (hasSep) {
      add(Number(s.replace(/[.,]/g, '')));            // 1.000 → 1000
      const parts = s.split(/[.,]/);
      const dec = parts.pop();
      add(Number(parts.join('') + '.' + dec));        // 44.175 → 44.175
    } else {
      add(Number(s));
    }
    return [...out].filter(Number.isFinite);
  }

  function fieldOk(raw, field) {
    const exp = Number(field.v);
    if (!Number.isFinite(exp)) return false;
    const window_ = Math.max(Math.abs(exp) * TOL, 1e-6);
    return numberCandidates(raw, field.u).some(v => Math.abs(v - exp) <= window_);
  }

  function renderNumeric(card, c) {
    card.appendChild(mk('p', 'hint', 'Werte eintragen – Komma oder Punkt, € optional. Toleranz ±2 %.'));
    const wrap = mk('div', 'fields');
    c.fields.forEach((f, i) => {
      const row = mk('label', 'field');
      row.dataset.i = String(i);
      row.appendChild(mk('span', 'fl', f.l));
      const box = mk('span', 'fi');
      const inp = mk('input');
      inp.type = 'text';
      inp.setAttribute('inputmode', 'decimal');
      inp.setAttribute('autocomplete', 'off');
      inp.setAttribute('spellcheck', 'false');
      inp.placeholder = f.u === '%' ? 'z. B. 20' : 'z. B. 1.000';
      inp.addEventListener('input', () => {
        row.dataset.s = '';
        const b = $('dock').querySelector('button');
        if (b) b.disabled = !allFilled();
      });
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter' && allFilled()) { e.preventDefault(); submitNumeric(); }
      });
      box.appendChild(inp);
      if (f.u) box.appendChild(mk('span', 'fu', f.u));
      row.appendChild(box);
      wrap.appendChild(row);
    });
    card.appendChild(wrap);

    if (c.extra) {
      const extra = mk('div', 'extra');
      extra.appendChild(mk('div', 'ex-l', 'Eigener Punkt · ' + c.extra.l));
      const val = mk('div', 'ex-v', c.extra.v);
      val.hidden = true;
      extra.appendChild(val);
      const btn = mk('button', 'ex-b', 'Lösung anzeigen');
      btn.addEventListener('click', () => {
        val.hidden = !val.hidden;
        btn.textContent = val.hidden ? 'Lösung anzeigen' : 'Verbergen';
      });
      extra.appendChild(btn);
      card.appendChild(extra);
    }
  }

  function allFilled() {
    const inputs = [...document.querySelectorAll('.field input')];
    return inputs.length > 0 && inputs.every(i => i.value.trim().length > 0);
  }

  function renderDockNum() {
    const dock = $('dock');
    dock.textContent = '';
    if (state.phase === 'ask') {
      const b = mk('button', 'btn', 'Prüfen');
      b.disabled = !allFilled();
      b.addEventListener('click', submitNumeric);
      dock.appendChild(b);
      return;
    }
    const b = mk('button', 'btn', state.idx + 1 >= state.queue.length ? 'Runde beenden' : 'Weiter');
    b.addEventListener('click', next);
    dock.appendChild(b);
  }

  function submitNumeric() {
    const c = current();
    const inputs = [...document.querySelectorAll('.field input')];
    let allOk = inputs.length === c.fields.length;
    inputs.forEach((inp, i) => {
      const ok = fieldOk(inp.value, c.fields[i]);
      const row = inp.closest('.field');
      row.dataset.s = ok ? 'ok' : 'bad';
      inp.readOnly = true;
      if (!ok) allOk = false;
    });

    state.phase = 'done';
    const r = rec(c.id);
    r.s++;
    r.t = Date.now();
    if (allOk) { r.r++; r.b = Math.min(5, r.b + 1); state.round.right++; }
    else { r.w++; r.b = 0; state.round.wrong++; }
    saveProgress();

    const ans = mk('div', 'answer');
    const want = c.fields.map(f => (f.u === '%' ? f.v + ' %' : f.v + ' €')).join(' · ');
    ans.appendChild(mk('span', 'verdict ' + (allOk ? 'ok' : 'bad'),
      allOk ? 'Richtig – alle Werte stimmen.' : 'Nicht alle Werte stimmen.'));
    ans.appendChild(mk('div', '', 'Erwartet: ' + want));
    document.querySelector('.card').appendChild(ans);
    renderDockNum();
    renderStats();
  }

  function paintOptions(show) {
    const c = current();
    const correct = new Set(c.correct || []);
    document.querySelectorAll('.opt').forEach(b => {
      const k = b.dataset.k;
      const picked = state.picked.has(k);
      if (!show) { b.dataset.s = picked ? 'pick' : ''; return; }
      if (correct.has(k) && picked) b.dataset.s = 'right';
      else if (correct.has(k)) b.dataset.s = 'missed';
      else if (picked) b.dataset.s = 'wrong';
      else b.dataset.s = '';
    });
  }

  function renderDockMC() {
    const dock = $('dock');
    dock.textContent = '';
    if (state.phase === 'ask') {
      const b = mk('button', 'btn', 'Prüfen');
      b.disabled = state.picked.size === 0;
      b.addEventListener('click', () => submitMC());
      dock.appendChild(b);
      return;
    }
    const b = mk('button', 'btn', state.idx + 1 >= state.queue.length ? 'Runde beenden' : 'Weiter');
    b.addEventListener('click', next);
    dock.appendChild(b);
  }

  function renderDockQA() {
    const dock = $('dock');
    dock.textContent = '';
    if (state.phase === 'ask') {
      const b = mk('button', 'btn', 'Antwort zeigen');
      b.addEventListener('click', () => {
        state.phase = 'reveal';
        const ans = $('answer');
        ans.hidden = false;
        $('verdict').textContent = 'Antwort';
        $('verdict').className = 'verdict';
        renderDockQA();
      });
      dock.appendChild(b);
      return;
    }
    const bad = mk('button', 'btn bad', 'Nicht gewusst');
    bad.addEventListener('click', () => rate(false));
    const ok = mk('button', 'btn ok', 'Gewusst');
    ok.addEventListener('click', () => rate(true));
    dock.appendChild(bad);
    dock.appendChild(ok);
  }

  /* ---------- Bewerten ---------- */
  function submitMC() {
    const c = current();
    const correct = new Set(c.correct || []);
    const same = correct.size === state.picked.size && [...correct].every(k => state.picked.has(k));
    paintOptions(true);
    state.phase = 'done';
    const r = rec(c.id);
    r.s++;
    r.t = Date.now();
    if (same) { r.r++; r.b = Math.min(5, r.b + 1); state.round.right++; }
    else { r.w++; r.b = 0; state.round.wrong++; }
    saveProgress();

    const ans = mk('div', 'answer');
    const v = mk('span', 'verdict ' + (same ? 'ok' : 'bad'),
      same ? 'Richtig – alle Treffer.' : 'Nicht ganz.');
    ans.appendChild(v);
    if (!same) {
      const misses = [...correct].filter(k => !state.picked.has(k));
      const extras = [...state.picked].filter(k => !correct.has(k));
      const parts = [];
      if (misses.length) parts.push('gefehlt: ' + misses.join(', '));
      if (extras.length) parts.push('zu viel: ' + extras.join(', '));
      if (parts.length) ans.appendChild(mk('div', '', parts.join(' · ')));
      ans.appendChild(mk('div', '', 'Richtig sind: ' + [...correct].join(', ')));
    }
    document.querySelector('.card').appendChild(ans);
    renderDockMC();
    renderStats();
  }

  function rate(known) {
    const c = current();
    const r = rec(c.id);
    r.s++;
    r.t = Date.now();
    if (known) { r.r++; r.b = Math.min(5, r.b + 1); state.round.right++; }
    else { r.w++; r.b = 0; state.round.wrong++; }
    saveProgress();
    next();
  }

  function next() {
    state.idx++;
    state.picked = new Set();
    state.phase = 'ask';
    render();
  }

  function renderDone() {
    const stage = $('stage');
    const dock = $('dock');
    const { right, wrong } = state.round;
    const done = mk('div', 'done');
    done.appendChild(mk('h2', '', right + wrong ? 'Runde fertig' : 'Nichts fällig'));
    done.appendChild(mk('p', '', right + wrong
      ? `Diese Runde: ${right} richtig, ${wrong} falsch.`
      : 'Für diesen Filter ist gerade alles sicher. Wechsle das Deck oder setze den Fortschritt zurück.'));

    const nums = mk('div', 'nums');
    [[right, 'richtig'], [wrong, 'falsch']].forEach(([n, l]) => {
      const d = mk('div');
      d.appendChild(mk('b', '', String(n)));
      d.appendChild(mk('span', '', l));
      nums.appendChild(d);
    });
    done.appendChild(nums);
    stage.appendChild(done);

    const b = mk('button', 'btn', wrong || right ? 'Neue Runde' : 'Alle Karten');
    b.addEventListener('click', () => {
      if (!(right + wrong)) { state.deck = 'all'; state.wrongOnly = false; }
      buildQueue(); renderFilters(); render();
    });
    dock.appendChild(b);
  }

  /* ---------- Fortschritt-Sheet ---------- */
  function openStats() {
    const sheet = $('sheet');
    const box = $('sheet-in');
    box.textContent = '';

    box.appendChild(mk('h2', '', 'Fortschritt'));
    box.appendChild(mk('p', '', 'Gespeichert im Browser dieses Geräts – kein Konto, kein Server. Anderes Gerät oder Browser = eigener Fortschritt. Zum Mitnehmen: Code kopieren.'));

    const decks = [...new Set(state.cards.map(c => c.deck))].sort();
    const stats = mk('div', 'deckstat');
    decks.forEach(d => {
      const all = state.cards.filter(c => c.deck === d);
      const seen = all.filter(c => { const r = peek(c.id); return r && r.s; }).length;
      const safe = all.filter(c => { const r = peek(c.id); return r && r.b >= MASTERED; }).length;
      const line = mk('div');
      const head = mk('div', 'line');
      head.appendChild(mk('span', '', d));
      head.appendChild(mk('b', '', `${seen}/${all.length} · sicher ${safe}`));
      line.appendChild(head);
      const bar = mk('div', 'bar');
      const fill = mk('i');
      fill.style.width = Math.round((safe / all.length) * 100) + '%';
      bar.appendChild(fill);
      line.appendChild(bar);
      stats.appendChild(line);
    });
    box.appendChild(stats);

    const ta = mk('textarea');
    ta.placeholder = 'Code hier einfügen, um Fortschritt zu übernehmen …';
    ta.spellcheck = false;
    box.appendChild(ta);

    const row1 = mk('div', 'row');
    const copy = mk('button', 'btn', 'Code kopieren');
    copy.addEventListener('click', async () => {
      const code = exportCode();
      ta.value = code;
      try { await navigator.clipboard.writeText(code); copy.textContent = 'kopiert ✓'; }
      catch (_) { ta.select(); copy.textContent = 'markiert – kopieren'; }
    });
    const imp = mk('button', 'btn ghost', 'Code laden');
    imp.addEventListener('click', () => {
      const ok = importCode(ta.value);
      alert(ok ? 'Fortschritt übernommen.' : 'Code nicht erkannt.');
      if (ok) { closeSheet(); buildQueue(); renderFilters(); render(); }
    });
    row1.appendChild(copy);
    row1.appendChild(imp);
    box.appendChild(row1);

    const row2 = mk('div', 'row');
    const share = mk('button', 'btn ghost', 'Link teilen');
    share.addEventListener('click', async () => {
      const url = location.href;
      try { await navigator.clipboard.writeText(url); share.textContent = 'kopiert ✓'; }
      catch (_) { ta.value = url; ta.select(); }
    });
    const reset = mk('button', 'btn ghost', 'Zurücksetzen');
    reset.addEventListener('click', () => {
      if (!confirm('Fortschritt auf diesem Gerät löschen? Das lässt sich nicht rückgängig machen.')) return;
      state.progress = {};
      try { localStorage.removeItem(STORE); } catch (_) {}
      closeSheet(); buildQueue(); renderFilters(); render();
    });
    row2.appendChild(share);
    row2.appendChild(reset);
    box.appendChild(row2);

    box.appendChild(mk('p', 'tag', 'Demo · 287 Karten aus drei Decks. Fehler gefunden? Sag Bescheid, die Karten sind maschinell aus deinen Notizen erzeugt.'));
    sheet.hidden = false;
  }

  function closeSheet() { $('sheet').hidden = true; }

  function b64encode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 4096) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 4096));
    }
    return btoa(bin);
  }
  function b64decode(b64) {
    const bin = atob(b64.replace(/\s+/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function exportCode() {
    const slim = {};
    Object.keys(state.progress).forEach(k => {
      const r = state.progress[k];
      slim[k] = [r.b, r.s, r.r, r.w, r.t];
    });
    return 'LT2-' + b64encode(JSON.stringify({ v: 1, p: slim }));
  }
  function importCode(code) {
    try {
      const raw = String(code).trim();
      const body = raw.startsWith('LT2-') ? raw.slice(4) : raw;
      const data = JSON.parse(b64decode(body));
      if (!data || !data.p) return false;
      Object.entries(data.p).forEach(([id, v]) => {
        const r = rec(id);
        const arr = Array.isArray(v) ? v : [0, 0, 0, 0, 0];
        const num = x => (Number.isFinite(+x) ? +x : 0);
        const [b, s, right, wrong, t] = arr.map(num);
        r.b = Math.max(num(r.b), b);
        r.s = num(r.s) + s;
        r.r = num(r.r) + right;
        r.w = num(r.w) + wrong;
        r.t = Math.max(num(r.t), t);
      });
      saveProgress();
      return true;
    } catch (_) { return false; }
  }

  /* ---------- Events ---------- */
  $('btn-stats').addEventListener('click', openStats);
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });

  document.addEventListener('keydown', e => {
    if (!$('sheet').hidden) { if (e.key === 'Escape') closeSheet(); return; }
    const c = current();
    if (!c) return;
    if (c.options && c.options.length) {
      const idx = 'abcdef'.indexOf(e.key.toLowerCase());
      const b = document.querySelectorAll('.opt')[idx];
      if (b && state.phase === 'ask') { b.click(); return; }
      if (e.key === 'Enter') {
        const btn = $('dock').querySelector('button');
        if (btn && !btn.disabled) btn.click();
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      const btn = $('dock').querySelector('button');
      if (btn) { e.preventDefault(); btn.click(); }
    }
  });

  /* ---------- Start ---------- */
  async function boot() {
    loadProgress();
    try {
      const res = await fetch('data.json', { cache: 'no-cache' });
      const data = await res.json();
      state.cards = data.cards;
    } catch (err) {
      $('stage').textContent = 'Karten konnten nicht geladen werden. Internetverbindung prüfen und neu laden.';
      return;
    }
    $('filters').textContent = '';
    buildQueue();
    renderFilters();
    render();

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  boot();
})();
