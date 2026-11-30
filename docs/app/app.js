/* Law & Tax II – Lern-Demo
   Kein Login, kein Backend. Fortschritt: localStorage pro Gerät/Browser.
   Planung wie in Anki: nach jeder Antwort Nochmal / Schwer / Gut / Leicht,
   falsch beantwortete Karten kommen in derselben Runde noch einmal. */
(() => {
  'use strict';

  const STORE = 'lt2-progress-v1';
  const ROUND = 20;         // Karten pro Runde
  const TOL = 0.02;         // ±2 % beim Zahlenvergleich
  const MIN = 60 * 1000;
  const DAY = 24 * 60 * MIN;
  const AGAIN_FIRST = 1;    // Minuten bis zur Wiederholung (erster Fehler)
  const AGAIN_LATER = 10;   // Minuten ab dem zweiten Fehler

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

  /* ---------- Fortschritt ---------- */
  function blank() { return { ivl: 0, ease: 2.5, due: 0, s: 0, r: 0, w: 0, lapses: 0, t: 0 }; }

  function loadProgress() {
    let parsed = null;
    try {
      const raw = localStorage.getItem(STORE);
      parsed = raw ? JSON.parse(raw) : null;
    } catch (_) { parsed = null; }
    if (!parsed || typeof parsed !== 'object') { state.progress = {}; return; }

    const now = Date.now();
    const map = [0, 1, 2, 4, 8, 16, 32];
    Object.keys(parsed).forEach(id => {
      const r = parsed[id] || {};
      if (r.ivl === undefined) {                     // altes Box-Format übernehmen
        const days = map[Math.min(6, r.b || 0)] || 0;
        parsed[id] = {
          ivl: days, ease: 2.5, due: r.s ? now : 0,
          s: r.s || 0, r: r.r || 0, w: r.w || 0, lapses: 0, t: r.t || 0,
        };
      }
    });
    state.progress = parsed;
  }
  function saveProgress() {
    try { localStorage.setItem(STORE, JSON.stringify(state.progress)); } catch (_) {}
  }
  function rec(id) {
    let r = state.progress[id];
    if (!r) r = state.progress[id] = blank();
    return r;
  }
  function peek(id) { return state.progress[id]; }

  /* ---------- Planung ---------- */
  function intervalFor(r, q) {
    const ivl = r.ivl || 0;
    const ease = r.ease || 2.5;
    if (q === 'again') return { days: 0, min: (r.lapses || 0) > 0 ? AGAIN_LATER : AGAIN_FIRST };
    if (q === 'hard') return { days: Math.max(1, Math.round(ivl * 1.2)) };
    if (q === 'good') return { days: ivl < 1 ? 1 : Math.round(ivl * ease) };
    return { days: Math.max(2, Math.round((ivl < 1 ? 1 : ivl) * ease * 1.3)) };
  }

  function grade(card, q) {
    const r = rec(card.id);
    const next = intervalFor(r, q);
    r.s++;
    r.t = Date.now();
    if (q === 'again') {
      r.w++;
      r.lapses = (r.lapses || 0) + 1;
      r.ease = Math.max(1.3, (r.ease || 2.5) - 0.2);
      r.ivl = 0;
      r.due = r.t + next.min * MIN;
      state.round.wrong++;
      // falsch: kommt in dieser Runde noch einmal
      if (state.queue.length < ROUND + 15) state.queue.push(card);
    } else {
      r.r++;
      r.ivl = next.days;
      if (q === 'easy') r.ease = Math.min(3.2, (r.ease || 2.5) + 0.15);
      r.due = r.t + next.days * DAY;
      state.round.right++;
    }
    saveProgress();
    nextCard();
  }

  function fmtWhen(ts) {
    const diff = ts - Date.now();
    if (diff <= 0) return 'jetzt';
    const m = Math.round(diff / MIN);
    if (m < 60) return m + ' Min';
    const h = Math.round(m / 60);
    if (h < 36) return h + ' Std';
    return Math.round(h / 24) + ' Tage';
  }
  function fmtDays(d) {
    if (!d) return '';
    if (d === 1) return '1 Tag';
    if (d < 30) return d + ' Tage';
    if (d < 365) return Math.round(d / 30) + ' Mon';
    return (d / 365).toFixed(1) + ' J';
  }

  function isDue(c) {
    const r = peek(c.id);
    return !!r && r.s > 0 && r.due <= Date.now();
  }
  function isNew(c) { const r = peek(c.id); return !r || !r.s; }

  /* ---------- Auswahl ---------- */
  function pool() {
    return state.cards.filter(c => {
      if (state.deck !== 'all' && c.deck !== state.deck) return false;
      if (state.type !== 'all' && c.type !== state.type) return false;
      if (state.wrongOnly) {
        const r = peek(c.id);
        if (!r || !r.w) return false;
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
    const cand = pool();
    const due = cand.filter(isDue).sort((a, b) => peek(a.id).due - peek(b.id).due);
    const fresh = shuffle(cand.filter(isNew));
    state.queue = [...due, ...fresh].slice(0, ROUND);
    state.idx = 0;
    state.phase = 'ask';
    state.picked = new Set();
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
        if (key === '__wrong') state.wrongOnly = !state.wrongOnly;
        else { state.wrongOnly = false; state.deck = key; state.type = 'all'; }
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
      ['calc', 'Rechenbeispiele', 'Wert eintragen'],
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
        buildQueue();
        renderFilters();
        render();
      });
      wrap.appendChild(b);
    });
  }

  function renderStats() {
    const all = pool();
    const due = all.filter(isDue).length;
    const fresh = all.filter(isNew).length;
    const learned = all.length - fresh;
    const box = $('stats');
    box.textContent = '';
    [[due, 'fällig'], [fresh, 'neu'], [learned, 'gelernt'], [all.length, 'im Filter']]
      .forEach(([n, l], i) => {
        if (i) box.appendChild(mk('span', '', '·'));
        const s = mk('span');
        s.appendChild(mk('b', '', String(n)));
        s.appendChild(document.createTextNode(' ' + l));
        box.appendChild(s);
      });
    $('bar').style.width = all.length ? Math.round((learned / all.length) * 100) + '%' : '0%';
    $('subtitle').textContent = `${learned} von ${state.cards.length} Karten gelernt · Fortschritt nur auf diesem Gerät`;
  }

  /* ---------- Karte ---------- */
  function current() { return state.queue[state.idx]; }

  function render() {
    renderStats();
    const stage = $('stage');
    stage.textContent = '';
    $('dock').textContent = '';

    if (!state.cards.length) {
      stage.appendChild(mk('p', 'pending', 'Karten werden geladen …'));
      return;
    }
    if (state.idx >= state.queue.length) { renderDone(); return; }

    const c = current();
    const card = mk('div', 'card');
    const meta = mk('div', 'meta');
    const topicCls = { CIT: 'cit', VAT: 'vat', Insolvency: 'ins', 'Other Taxes': 'oth' }[c.topic] || '';
    meta.appendChild(mk('span', 'chip ' + topicCls, c.topic));
    if (c.fields && c.fields.length) meta.appendChild(mk('span', 'chip calc', 'Σ Rechnung'));
    meta.appendChild(mk('span', 'lb', String(c.label).split('·').pop().trim()));
    const r0 = peek(c.id);
    const when = !r0 || !r0.s ? 'neu' : (r0.due <= Date.now() ? 'fällig' : 'in ' + fmtWhen(r0.due));
    meta.appendChild(mk('span', 'n', `${state.idx + 1} / ${state.queue.length} · ${when}`));
    card.appendChild(meta);

    const qText = toText(c.q);
    card.appendChild(mk('p', 'q' + (qText.length > 150 ? ' long' : ''), qText));

    if (c.fields && c.fields.length) {
      stage.appendChild(card);
      renderNumeric(card, c);
      renderDockAsk(c, 'num');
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
          const btn = $('dock').querySelector('button');
          if (btn) btn.disabled = state.picked.size === 0;
        });
        opts.appendChild(b);
      });
      card.appendChild(opts);
      stage.appendChild(card);
      renderDockAsk(c, 'mc');
    } else {
      stage.appendChild(card);
      const ans = mk('div', 'answer');
      ans.id = 'answer';
      ans.hidden = true;
      const verdict = mk('span', 'verdict');
      verdict.id = 'verdict';
      ans.appendChild(verdict);
      ans.appendChild(mk('div', '', toText(c.a)));
      card.appendChild(ans);
      if (c.src) card.appendChild(mk('p', 'src', 'Quelle: ' + toText(c.src)));
      renderDockAsk(c, 'qa');
    }
  }

  /* ---------- Antworten: MC ---------- */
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

  function submitMC() {
    const c = current();
    const correct = new Set(c.correct || []);
    const same = correct.size === state.picked.size && [...correct].every(k => state.picked.has(k));
    paintOptions(true);
    state.phase = 'graded';
    const ans = mk('div', 'answer');
    ans.appendChild(mk('span', 'verdict ' + (same ? 'ok' : 'bad'),
      same ? 'Richtig – alle Treffer.' : 'Nicht ganz.'));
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
    renderDockGrade(c, same);
    renderStats();
  }

  /* ---------- Antworten: Zahlen ---------- */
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
      add(Number(s.replace(/[.,]/g, '')));
      const parts = s.split(/[.,]/);
      const dec = parts.pop();
      add(Number(parts.join('') + '.' + dec));
    } else {
      add(Number(s));
    }
    return [...out].filter(Number.isFinite);
  }

  function fieldOk(raw, field) {
    const exp = Number(field.v);
    if (!Number.isFinite(exp)) return false;
    const win = Math.max(Math.abs(exp) * TOL, 1e-6);
    return numberCandidates(raw, field.u).some(v => Math.abs(v - exp) <= win);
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

  function submitNumeric() {
    const c = current();
    const inputs = [...document.querySelectorAll('.field input')];
    let allOk = inputs.length === c.fields.length;
    inputs.forEach((inp, i) => {
      const ok = fieldOk(inp.value, c.fields[i]);
      inp.closest('.field').dataset.s = ok ? 'ok' : 'bad';
      inp.readOnly = true;
      if (!ok) allOk = false;
    });

    state.phase = 'graded';
    const ans = mk('div', 'answer');
    ans.appendChild(mk('span', 'verdict ' + (allOk ? 'ok' : 'bad'),
      allOk ? 'Richtig – alle Werte stimmen.' : 'Nicht alle Werte stimmen.'));
    const want = c.fields.map(f => (f.u === '%' ? f.v + ' %' : f.v + ' €')).join(' · ');
    ans.appendChild(mk('div', '', 'Erwartet: ' + want));
    document.querySelector('.card').appendChild(ans);
    renderDockGrade(c, allOk);
    renderStats();
  }

  /* ---------- Andocken unten ---------- */
  function renderDockAsk(c, kind) {
    const dock = $('dock');
    dock.textContent = '';
    let b;
    if (kind === 'mc') {
      b = mk('button', 'btn', 'Prüfen');
      b.disabled = state.picked.size === 0;
      b.addEventListener('click', submitMC);
    } else if (kind === 'num') {
      b = mk('button', 'btn', 'Prüfen');
      b.disabled = !allFilled();
      b.addEventListener('click', submitNumeric);
    } else {
      b = mk('button', 'btn', 'Antwort zeigen');
      b.addEventListener('click', () => {
        state.phase = 'graded';
        const ans = $('answer');
        if (ans) { ans.hidden = false; $('verdict').textContent = 'Antwort'; $('verdict').className = 'verdict'; }
        renderDockGrade(c, null);
      });
    }
    dock.appendChild(b);
  }

  /* Anki-Stil: Nochmal / Schwer / Gut / Leicht */
  function renderDockGrade(c, autoCorrect) {
    const dock = $('dock');
    dock.textContent = '';
    const r = peek(c.id) || blank();
    const opts = [
      ['again', 'Nochmal', intervalFor(r, 'again').min + ' Min'],
      ['hard', 'Schwer', fmtDays(intervalFor(r, 'hard').days)],
      ['good', 'Gut', fmtDays(intervalFor(r, 'good').days)],
      ['easy', 'Leicht', fmtDays(intervalFor(r, 'easy').days)],
    ];
    const preferred = autoCorrect === true ? 'good' : (autoCorrect === false ? 'again' : null);
    const wrap = mk('div', 'grades');
    opts.forEach(([q, label, when]) => {
      const b = mk('button', 'grade' + (q === preferred ? ' primary' : ''));
      b.dataset.q = q;
      b.appendChild(mk('span', 'gl', label));
      b.appendChild(mk('span', 'gt', when));
      b.addEventListener('click', () => grade(c, q));
      wrap.appendChild(b);
    });
    dock.appendChild(wrap);
  }

  function nextCard() {
    state.idx++;
    state.picked = new Set();
    state.phase = 'ask';
    render();
  }

  function renderDone() {
    const stage = $('stage');
    const dock = $('dock');
    const { right, wrong } = state.round;

    const all = pool();
    const dueNow = all.filter(isDue).length;
    const nextDue = all
      .filter(c => { const r = peek(c.id); return r && r.s && r.due > Date.now(); })
      .map(c => peek(c.id).due)
      .sort((a, b) => a - b)[0];

    const done = mk('div', 'done');
    done.appendChild(mk('h2', '', right + wrong ? 'Runde fertig' : 'Nichts fällig'));
    done.appendChild(mk('p', '',
      right + wrong
        ? `Diese Runde: ${right} richtig, ${wrong} falsch.`
        : (nextDue ? 'Alles erledigt. Nächste Karte fällig in ' + fmtWhen(nextDue) + '.' : 'Für diesen Filter ist nichts offen.')));

    const nums = mk('div', 'nums');
    [[right, 'richtig'], [wrong, 'falsch'], [dueNow, 'fällig']].forEach(([n, l]) => {
      const d = mk('div');
      d.appendChild(mk('b', '', String(n)));
      d.appendChild(mk('span', '', l));
      nums.appendChild(d);
    });
    done.appendChild(nums);
    stage.appendChild(done);

    const b = mk('button', 'btn', 'Neue Runde');
    b.addEventListener('click', () => { buildQueue(); renderFilters(); render(); });
    dock.appendChild(b);
  }

  /* ---------- Fortschritt-Sheet ---------- */
  function openStats() {
    const sheet = $('sheet');
    const box = $('sheet-in');
    box.textContent = '';

    box.appendChild(mk('h2', '', 'Fortschritt'));
    box.appendChild(mk('p', '', 'Gespeichert im Browser dieses Geräts – kein Konto, kein Server. Falsche Antworten kommen in 1 bis 10 Minuten wieder, richtige je nach Knopf in Tagen. Code kopieren, um den Stand auf ein anderes Gerät zu nehmen.'));

    const decks = [...new Set(state.cards.map(c => c.deck))].sort();
    const stats = mk('div', 'deckstat');
    decks.forEach(d => {
      const all = state.cards.filter(c => c.deck === d);
      const due = all.filter(isDue).length;
      const fresh = all.filter(isNew).length;
      const line = mk('div');
      const head = mk('div', 'line');
      head.appendChild(mk('span', '', d));
      head.appendChild(mk('b', '', `${all.length - fresh}/${all.length} · ${due} fällig`));
      line.appendChild(head);
      const bar = mk('div', 'bar');
      const fill = mk('i');
      fill.style.width = Math.round(((all.length - fresh) / all.length) * 100) + '%';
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
      try { await navigator.clipboard.writeText(location.href); share.textContent = 'kopiert ✓'; }
      catch (_) { ta.value = location.href; ta.select(); }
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

    box.appendChild(mk('p', 'tag', 'Demo · 287 Karten aus drei Decks. Falsche Antworten kommen schnell zurück, richtige je nach Einschätzung später.'));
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
    Object.keys(state.progress).forEach(id => {
      const r = state.progress[id];
      slim[id] = [r.ivl, r.ease, r.due, r.s, r.r, r.w, r.t, r.lapses || 0];
    });
    return 'LT2-' + b64encode(JSON.stringify({ v: 2, p: slim }));
  }
  function importCode(code) {
    try {
      const raw = String(code).trim();
      const body = raw.startsWith('LT2-') ? raw.slice(4) : raw;
      const data = JSON.parse(b64decode(body));
      if (!data || !data.p) return false;
      const now = Date.now();
      const map = [0, 1, 2, 4, 8, 16, 32];
      Object.entries(data.p).forEach(([id, v]) => {
        const r = rec(id);
        const num = x => (Number.isFinite(+x) ? +x : 0);
        if (Array.isArray(v) && v.length >= 7) {
          const [ivl, ease, due, s, right, wrong, t, lapses] = v.map(num);
          r.ivl = Math.max(num(r.ivl), ivl);
          r.ease = ease || r.ease || 2.5;
          r.s = num(r.s) + s;
          r.r = num(r.r) + right;
          r.w = num(r.w) + wrong;
          r.due = Math.max(num(r.due), due || now);
          r.t = Math.max(num(r.t), t);
          r.lapses = Math.max(num(r.lapses), lapses || 0);
        } else if (Array.isArray(v) && v.length >= 5) {   // altes Box-Format
          const [b, s, right, wrong, t] = v.map(num);
          r.ivl = Math.max(num(r.ivl), map[Math.min(6, b)] || 0);
          r.due = Math.max(num(r.due), s ? now : 0);
          r.s = num(r.s) + s;
          r.r = num(r.r) + right;
          r.w = num(r.w) + wrong;
          r.t = Math.max(num(r.t), t);
        }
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
    if (state.phase === 'graded') {
      const keys = { 1: 'again', 2: 'hard', 3: 'good', 4: 'easy' };
      if (keys[e.key]) {
        const b = document.querySelector('.grade[data-q="' + keys[e.key] + '"]');
        if (b) b.click();
        return;
      }
    }
    const c = current();
    if (!c) return;
    if (c.fields && c.fields.length) return;   // Eingabefelder haben eigene Enter-Logik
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
