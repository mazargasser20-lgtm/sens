'use strict';
(function () {
  const STORE = 'pubgSens.v1';
  const MAX = 300;
  const BASE = 100;

  const CATS = [
    { id: 'camera', name: 'كاميرا', hint: 'سرعة لف الكاميرا باللمس، من غير تصويب.',
      keys: ['tpp', 'fpp', 'reddot', 'holo', 'x2', 'x3', 'x4', 'x6', 'x8'] },
    { id: 'ads', name: 'تصويب', hint: 'حساسية الكاميرا وأنت فاتح السكوب (ADS).',
      keys: ['tpp', 'fpp', 'reddot', 'holo', 'x2', 'x3', 'x4', 'x6', 'x8'] },
    { id: 'gyro', name: 'جايرو', hint: 'حساسية الجايروسكوب للكاميرا العادية.',
      keys: ['tpp', 'fpp', 'reddot', 'holo', 'x2', 'x3', 'x4', 'x6', 'x8'] },
    { id: 'gyroScope', name: 'جايرو سكوب', hint: 'سلايدرز الجايرو للسكوبات لو نسخة اللعبة عندك بتفصلها لوحدها.',
      keys: ['x3', 'x4', 'x6', 'x8'] },
    { id: 'freeLook', name: 'نظر حر', hint: 'حساسية النظر الحر (Free Look).',
      keys: ['flTpp', 'flFpp'] }
  ];

  const LABELS = {
    tpp: 'TPP بدون سكوب', fpp: 'FPP بدون سكوب', reddot: 'ريد دوت', holo: 'هولو',
    x2: 'سكوب 2x', x3: 'سكوب 3x', x4: 'سكوب 4x', x6: 'سكوب 6x', x8: 'سكوب 8x',
    flTpp: 'نظر حر TPP', flFpp: 'نظر حر FPP'
  };

  const VERDICTS = {
    better: { label: 'أحسن', cls: 'better' },
    worse: { label: 'أوحش', cls: 'worse' },
    same: { label: 'مفيش فرق', cls: 'same' },
    unsure: { label: 'لسه بجرّب', cls: 'unsure' }
  };

  const $ = (id) => document.getElementById(id);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function h(tag, attrs, kids) {
    const el = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'class') el.className = attrs[k];
      else if (k === 'text') el.textContent = attrs[k];
      else el.setAttribute(k, attrs[k]);
    }
    if (kids) (Array.isArray(kids) ? kids : [kids]).forEach(function (c) {
      if (c == null) return;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }

  function blankValues() {
    const out = {};
    CATS.forEach(function (c) {
      out[c.id] = {};
      c.keys.forEach(function (k) { out[c.id][k] = BASE; });
    });
    return out;
  }

  function clamp(n) {
    n = Math.round(Number(n));
    if (!isFinite(n)) return 0;
    return Math.max(0, Math.min(MAX, n));
  }

  function normalizeValues(src) {
    const out = blankValues();
    if (!src || typeof src !== 'object') return out;
    CATS.forEach(function (c) {
      const part = src[c.id];
      if (!part || typeof part !== 'object') return;
      c.keys.forEach(function (k) {
        if (part[k] !== undefined && part[k] !== null && part[k] !== '') out[c.id][k] = clamp(part[k]);
      });
    });
    return out;
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function seed() {
    return { current: blankValues(), presets: [], logs: [], activeId: null };
  }

  function normalizeState(raw) {
    const s = seed();
    if (!raw || typeof raw !== 'object') return s;
    s.current = normalizeValues(raw.current);
    if (Array.isArray(raw.presets)) {
      s.presets = raw.presets.filter(function (p) { return p && typeof p === 'object' && p.name; })
        .map(function (p) {
          return {
            id: p.id || uid(),
            name: String(p.name).slice(0, 60),
            at: p.at || new Date().toISOString(),
            values: normalizeValues(p.values)
          };
        });
    }
    if (Array.isArray(raw.logs)) {
      s.logs = raw.logs.filter(function (l) { return l && l.test; }).map(function (l) {
        return {
          id: l.id || uid(),
          date: l.date || todayISO(),
          presetId: l.presetId || null,
          presetName: l.presetName || '',
          test: String(l.test).slice(0, 160),
          verdict: VERDICTS[l.verdict] ? l.verdict : 'unsure',
          note: String(l.note || '').slice(0, 200),
          at: l.at || new Date().toISOString()
        };
      });
    }
    s.activeId = raw.activeId && s.presets.some(function (p) { return p.id === raw.activeId; }) ? raw.activeId : null;
    return s;
  }

  let state = seed();
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) state = normalizeState(JSON.parse(raw));
  } catch (e) { /* storage blocked: run in memory */ }

  let activeCat = CATS[0].id;
  let saveTimer = null;

  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {}
    }, 120);
  }
  function persistNow() {
    clearTimeout(saveTimer);
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {}
  }

  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fmtDate(iso) {
    let d;
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      const p = iso.split('-');
      d = new Date(+p[0], +p[1] - 1, +p[2]);
    } else {
      d = new Date(iso);
    }
    if (isNaN(d)) return iso;
    try {
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
    } catch (e) { return iso; }
  }
  function catOf(id) { return CATS.find(function (c) { return c.id === id; }); }
  function activePreset() { return state.presets.find(function (p) { return p.id === state.activeId; }) || null; }
  function sameValues(a, b) {
    return CATS.every(function (c) { return c.keys.every(function (k) { return a[c.id][k] === b[c.id][k]; }); });
  }
  function diffCount(a, b) {
    let n = 0;
    CATS.forEach(function (c) { c.keys.forEach(function (k) { if (a[c.id][k] !== b[c.id][k]) n++; }); });
    return n;
  }
  function totalSettings() {
    return CATS.reduce(function (n, c) { return n + c.keys.length; }, 0);
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $('toast');
    t.textContent = '';
    t.appendChild(h('span', { text: msg }));
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2100);
  }

  function updateActiveLabel() {
    const p = activePreset();
    const el = $('activeLabel');
    if (!p) {
      el.textContent = 'إعدادات حرة';
      el.classList.remove('dirty');
      return;
    }
    const changed = !sameValues(state.current, p.values);
    el.textContent = p.name + (changed ? ' • معدّل' : '');
    el.classList.toggle('dirty', changed);
  }

  function renderCatTabs() {
    const wrap = $('catTabs');
    wrap.textContent = '';
    CATS.forEach(function (c) {
      const b = h('button', { type: 'button', role: 'tab', 'aria-selected': String(c.id === activeCat), text: c.name });
      if (c.id === activeCat) b.classList.add('is-on');
      b.addEventListener('click', function () { activeCat = c.id; renderCatTabs(); renderSliders(); });
      wrap.appendChild(b);
    });
  }

  function renderSliders() {
    const cat = catOf(activeCat);
    $('catHint').textContent = cat.hint;
    const wrap = $('sliders');
    wrap.textContent = '';
    cat.keys.forEach(function (key) {
      const row = h('div', { class: 'srow' });
      const num = h('input', {
        class: 'sval', type: 'number', min: '0', max: String(MAX), step: '1',
        inputmode: 'numeric', dir: 'ltr', 'aria-label': LABELS[key]
      });
      num.value = state.current[cat.id][key];
      const rng = h('input', {
        class: 'srng', type: 'range', min: '0', max: String(MAX), step: '1', 'aria-label': LABELS[key]
      });
      rng.value = state.current[cat.id][key];
      const paint = function () { rng.style.setProperty('--fill', (rng.value / MAX * 100) + '%'); };
      paint();

      rng.addEventListener('input', function () {
        const v = clamp(rng.value);
        state.current[cat.id][key] = v;
        num.value = v;
        paint();
        persist();
        updateActiveLabel();
      });
      num.addEventListener('input', function () {
        if (num.value === '') return;
        const v = clamp(num.value);
        if (num.value !== String(v)) num.value = v;
        state.current[cat.id][key] = v;
        rng.value = v;
        paint();
        persist();
        updateActiveLabel();
      });
      num.addEventListener('blur', function () {
        const v = clamp(num.value === '' ? 0 : num.value);
        num.value = v;
        state.current[cat.id][key] = v;
        rng.value = v;
        paint();
        persist();
        updateActiveLabel();
      });

      row.appendChild(h('span', { class: 'sname', text: LABELS[key] }));
      row.appendChild(num);
      row.appendChild(rng);
      wrap.appendChild(row);
    });
  }

  $('btnResetCat').addEventListener('click', function () {
    const cat = catOf(activeCat);
    cat.keys.forEach(function (k) { state.current[cat.id][k] = BASE; });
    persistNow();
    renderSliders();
    updateActiveLabel();
    toast('القسم رجع ١٠٠');
  });

  $('btnCopyCat').addEventListener('click', function () {
    const cat = catOf(activeCat);
    const lines = cat.keys.map(function (k) { return LABELS[k] + ': ' + state.current[cat.id][k]; });
    const text = cat.name + '\n' + lines.join('\n');
    const done = function () { toast('اتنسخ — الصقه في نوتة'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { legacyCopy(text); done(); });
    } else { legacyCopy(text); done(); }
  });

  function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  function renderCurrentSummary() {
    const p = activePreset();
    const parts = [totalSettings() + ' إعداد'];
    if (p) {
      const d = diffCount(state.current, p.values);
      parts.push(d === 0 ? 'زي «' + p.name + '» بالظبط' : 'مختلف عن «' + p.name + '» في ' + d);
    } else {
      parts.push('مش محفوظ في مجموعة');
    }
    $('currentSummary').textContent = parts.join(' · ');
  }

  function renderPresets() {
    const list = $('presetList');
    list.textContent = '';
    $('presetCount').textContent = state.presets.length ? String(state.presets.length) : '';
    renderCurrentSummary();

    if (!state.presets.length) {
      list.appendChild(h('div', { class: 'empty', text: 'مفيش مجموعات محفوظة. ظبط الأرقام واضغط «احفظ».' }));
      return;
    }

    state.presets.slice().sort(function (a, b) { return new Date(b.at) - new Date(a.at); }).forEach(function (p) {
      const isActive = p.id === state.activeId;
      const head = h('div', { class: 'preset-head' }, [
        h('h3', { text: p.name + (isActive ? ' ✓' : '') }),
        h('span', { text: fmtDate(p.at) })
      ]);
      const meta = h('p', {
        class: 'preset-meta',
        text: 'كاميرا ' + p.values.camera.reddot + ' · تصويب ' + p.values.ads.reddot + ' · جايرو ' + p.values.gyro.reddot +
          ' · فرق ' + diffCount(state.current, p.values) + ' عن الحالي'
      });

      const actions = h('div', { class: 'preset-actions' });
      const bLoad = h('button', { class: 'btn btn-accent', type: 'button', text: 'حمّل' });
      bLoad.addEventListener('click', function () { loadPreset(p.id); });
      const bCmp = h('button', { class: 'btn btn-ghost', type: 'button', text: 'قارن' });
      bCmp.addEventListener('click', function () {
        $('cmpA').value = p.id;
        if ($('cmpB').value === p.id) $('cmpB').value = '__current__';
        showView('compare');
        renderCompare();
      });
      const bDup = h('button', { class: 'btn btn-ghost', type: 'button', text: 'نسخة' });
      bDup.addEventListener('click', function () { duplicatePreset(p.id); });
      const bDel = h('button', { class: 'btn btn-ghost btn-danger', type: 'button', text: 'امسح' });
      bDel.addEventListener('click', function () { deletePreset(p.id); });
      [bLoad, bCmp, bDup, bDel].forEach(function (b) { actions.appendChild(b); });

      list.appendChild(h('div', { class: 'preset' }, [head, meta, actions]));
    });
  }

  function loadPreset(id) {
    const p = state.presets.find(function (x) { return x.id === id; });
    if (!p) return;
    state.current = clone(p.values);
    state.activeId = p.id;
    persistNow();
    renderSliders();
    renderPresets();
    updateActiveLabel();
    showView('tune');
    toast('اتحمّلت «' + p.name + '»');
  }

  function duplicatePreset(id) {
    const p = state.presets.find(function (x) { return x.id === id; });
    if (!p) return;
    const copy = { id: uid(), name: p.name + ' (نسخة)', at: new Date().toISOString(), values: clone(p.values) };
    state.presets.push(copy);
    persistNow();
    renderPresets();
    renderCompareOptions();
    toast('اتعملت نسخة');
  }

  function deletePreset(id) {
    const p = state.presets.find(function (x) { return x.id === id; });
    if (!p) return;
    if (!window.confirm('تمسح «' + p.name + '»؟')) return;
    state.presets = state.presets.filter(function (x) { return x.id !== id; });
    if (state.activeId === id) state.activeId = null;
    state.logs.forEach(function (l) { if (l.presetId === id) { l.presetId = null; } });
    persistNow();
    renderPresets();
    renderCompareOptions();
    renderCompare();
    renderLogs();
    updateActiveLabel();
    toast('اتمسحت');
  }

  $('btnSaveCurrent').addEventListener('click', function () {
    showView('presets');
    const input = $('presetName');
    input.focus();
    input.select();
  });

  $('saveForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const input = $('presetName');
    const name = (input.value || '').trim() || ('مجموعة ' + fmtDate(todayISO()));
    const preset = { id: uid(), name: name.slice(0, 60), at: new Date().toISOString(), values: clone(state.current) };
    state.presets.push(preset);
    state.activeId = preset.id;
    input.value = '';
    persistNow();
    renderPresets();
    renderCompareOptions();
    updateActiveLabel();
    toast('اتحفظت «' + preset.name + '»');
  });

  $('btnExport').addEventListener('click', function () {
    const data = { app: 'pubg-sensitivity', version: 1, exportedAt: new Date().toISOString(), current: state.current, presets: state.presets, logs: state.logs, activeId: state.activeId };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pubg-sensitivity-' + todayISO() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('الملف اتصدّر');
  });

  $('fileImport').addEventListener('change', function (e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      let data;
      try { data = JSON.parse(String(reader.result)); } catch (err) { toast('الملف مش صالح'); return; }
      if (!data || typeof data !== 'object' || (!data.current && !data.presets)) { toast('الملف مش نسخة من التطبيق'); return; }
      if (!window.confirm('الاستيراد هيستبدل الإعدادات والمجموعات والتجارب الحالية. نكمل؟')) return;
      state = normalizeState(data);
      persistNow();
      renderAll();
      toast('اتستورد');
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  function presetOptions() {
    const opts = state.presets.map(function (p) { return { id: p.id, name: p.name }; });
    opts.push({ id: '__current__', name: 'الحالي (اللي على الشاشة)' });
    return opts;
  }

  function renderCompareOptions() {
    const opts = presetOptions();
    ['cmpA', 'cmpB'].forEach(function (selId) {
      const sel = $(selId);
      const prev = sel.value;
      sel.textContent = '';
      opts.forEach(function (o) { sel.appendChild(h('option', { value: o.id, text: o.name })); });
      if (opts.some(function (o) { return o.id === prev; })) sel.value = prev;
    });
    const a = $('cmpA'), b = $('cmpB');
    if (!a.value) a.value = state.presets.length ? state.presets[0].id : '__current__';
    if (!b.value || b.value === a.value) {
      const other = state.presets.find(function (p) { return p.id !== a.value; });
      b.value = other ? other.id : '__current__';
    }
  }

  function valuesFor(id) {
    if (id === '__current__' || !id) return state.current;
    const p = state.presets.find(function (x) { return x.id === id; });
    return p ? p.values : state.current;
  }
  function nameFor(id) {
    if (id === '__current__') return 'الحالي';
    const p = state.presets.find(function (x) { return x.id === id; });
    return p ? p.name : '—';
  }

  function renderCompare() {
    const A = valuesFor($('cmpA').value);
    const B = valuesFor($('cmpB').value);
    const onlyDiff = $('cmpOnlyDiff').checked;
    const total = diffCount(A, B);

    const sum = $('cmpSummary');
    sum.textContent = '';
    if (!state.presets.length) {
      sum.appendChild(h('div', { class: 'sum-note', text: 'احفظ مجموعتين الأول من تاب «محفوظات» عشان تقارن.' }));
    }
    sum.appendChild(h('div', { class: 'sum-name' },
      'أ: ' + nameFor($('cmpA').value) + '  ·  ب: ' + nameFor($('cmpB').value)));
    sum.appendChild(h('div', { class: 'sum-count' }, [
      h('b', { text: total === 0 ? 'مفيش فرق' : total + ' فروق' }),
      document.createTextNode(' من ' + totalSettings() + ' إعداد')
    ]));

    const wrap = $('cmpTable');
    wrap.textContent = '';
    CATS.forEach(function (c) {
      const rows = c.keys.map(function (k) {
        const av = A[c.id][k], bv = B[c.id][k];
        return { k: k, av: av, bv: bv, d: bv - av };
      }).filter(function (r) { return !onlyDiff || r.d !== 0; });
      if (!rows.length) return;

      const g = h('div', { class: 'cmp-group' }, [h('h3', { text: c.name })]);
      g.appendChild(h('div', { class: 'cmp-head' }, [
        h('span', { text: 'الإعداد' }), h('span', { text: 'أ' }), h('span', { text: 'ب' }), h('span', { text: 'الفرق' })
      ]));
      rows.forEach(function (r) {
        const row = h('div', { class: 'cmp-row' + (r.d === 0 ? '' : ' diff') }, [
          h('span', { class: 'cl', text: LABELS[r.k] }),
          h('span', { class: 'ca', text: String(r.av) }),
          h('span', { class: 'cb', text: String(r.bv) }),
          h('span', { class: 'cd', text: r.d === 0 ? '—' : (r.d > 0 ? '+' + r.d : String(r.d)) })
        ]);
        g.appendChild(row);
      });
      wrap.appendChild(g);
    });

    if (!wrap.childNodes.length) {
      wrap.appendChild(h('div', { class: 'empty', text: 'المجموعتين متطابقتين في كل الإعدادات.' }));
    }
  }

  $('cmpA').addEventListener('change', renderCompare);
  $('cmpB').addEventListener('change', renderCompare);
  $('cmpOnlyDiff').addEventListener('change', renderCompare);

  let logPresetTouched = false;
  function renderLogPresetOptions() {
    const sel = $('logPreset');
    const prev = sel.value;
    sel.textContent = '';
    if (state.activeId) {
      const p = activePreset();
      sel.appendChild(h('option', { value: p.id, text: p.name }));
    }
    sel.appendChild(h('option', { value: '__current__', text: 'الحالي (من غير حفظ)' }));
    state.presets.forEach(function (p) {
      if (p.id === state.activeId) return;
      sel.appendChild(h('option', { value: p.id, text: p.name }));
    });
    if (logPresetTouched && prev && Array.from(sel.options).some(function (o) { return o.value === prev; })) sel.value = prev;
    else if (state.activeId) sel.value = state.activeId;
  }
  $('logPreset').addEventListener('change', function () { logPresetTouched = true; });

  $('logForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const test = $('logTest').value.trim();
    if (!test) return;
    const selId = $('logPreset').value;
    const preset = selId === '__current__' ? null : state.presets.find(function (p) { return p.id === selId; });
    const entry = {
      id: uid(),
      date: $('logDate').value || todayISO(),
      presetId: preset ? preset.id : null,
      presetName: preset ? preset.name : 'الحالي (من غير حفظ)',
      test: test,
      verdict: $('logVerdict').value,
      note: $('logNote').value.trim(),
      at: new Date().toISOString()
    };
    state.logs.push(entry);
    persistNow();
    $('logTest').value = '';
    $('logNote').value = '';
    renderLogs();
    toast('اتضافت للتجارب');
  });

  function renderLogs() {
    const wrap = $('logList');
    wrap.textContent = '';
    $('logCount').textContent = state.logs.length ? String(state.logs.length) : '';
    if (!state.logs.length) {
      wrap.appendChild(h('div', { class: 'empty', text: 'مفيش تجارب لسه. سجّل أول واحدة فوق.' }));
      return;
    }
    state.logs.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return new Date(b.at) - new Date(a.at);
    }).forEach(function (l) {
      const v = VERDICTS[l.verdict] || VERDICTS.unsure;
      const del = h('button', { class: 'del', type: 'button', 'aria-label': 'امسح التجربة', text: '×' });
      del.addEventListener('click', function () {
        state.logs = state.logs.filter(function (x) { return x.id !== l.id; });
        persistNow();
        renderLogs();
      });
      const card = h('div', { class: 'entry' }, [
        h('div', { class: 'entry-top' }, [
          h('span', { class: 'badge ' + v.cls, text: v.label }),
          h('span', { class: 'edate', text: fmtDate(l.date) }),
          del
        ]),
        h('div', { class: 'etest', text: l.test }),
        l.note ? h('div', { class: 'enote', text: l.note }) : null,
        h('div', { class: 'epreset', text: 'المجموعة: ' + (l.presetName || '—') })
      ]);
      wrap.appendChild(card);
    });
  }

  function showView(name) {
    ['tune', 'presets', 'compare', 'log'].forEach(function (v) {
      $('view-' + v).hidden = v !== name;
    });
    Array.from(document.querySelectorAll('.tab')).forEach(function (t) {
      t.classList.toggle('is-on', t.dataset.view === name);
    });
    if (name === 'presets') { renderPresets(); renderLogPresetOptions(); }
    if (name === 'compare') { renderCompareOptions(); renderCompare(); }
    if (name === 'log') { renderLogPresetOptions(); renderLogs(); }
    window.scrollTo(0, 0);
  }

  Array.from(document.querySelectorAll('.tab')).forEach(function (t) {
    t.addEventListener('click', function () { showView(t.dataset.view); });
  });

  function renderAll() {
    renderCatTabs();
    renderSliders();
    renderPresets();
    renderCompareOptions();
    renderCompare();
    renderLogs();
    renderLogPresetOptions();
    updateActiveLabel();
  }

  $('logDate').value = todayISO();
  $('cmpOnlyDiff').checked = true;
  renderAll();

  window.addEventListener('beforeunload', persistNow);
  document.addEventListener('visibilitychange', function () { if (document.hidden) persistNow(); });

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
