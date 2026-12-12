/* LarpMRR: UI wiring */
(function (LM) {
  'use strict';

  // storage keys keep the tool's first name (LARP Mint) so saved settings survive the rename
  const KEY = 'larpmint:v1';
  const VERSION = 4; // v4 splits the old controls switch into three independent settings.
  const PHOTO_KEY = 'larpmint:photo';
  const ICON_KEY = 'larpmint:icon';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function defaults() {
    const now = new Date();
    // Late-night visitors get a "woke up to this" morning clock instead.
    if (now.getHours() < 7) now.setHours(8, 12);
    return {
      provider: 'dodo',
      appName: 'VibeCRM',
      me: 'Alex',
      custom: { name: 'My App', title: 'Cha-Ching! 🤑', body: 'You received {amount} from {name}', fmt: 'symbol' },
      gen: { count: 6, prices: '19, 29, 49, 99', currency: 'mixed', span: 'hours', messy: true, subs: true, fails: false },
      rows: [],
      redact: { mode: 'scribble', color: '#FFFFFF', names: true, app: true, leaky: true, seed: 1 },
      screen: {
        layout: 'expanded', theme: 'dark', device: 'pro17', timeStyle: 'relative', textSize: 'm',
        leading: 'tight', bold: false, split: '',
        time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
        date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
        battery: 54, carrier: 'T-Mobile', header: '', ncTitle: 'Notification Centre', badge: '',
        pile: true, statusBar: true, flashlight: true, camera: true, homeBar: true, focus: false,
      },
      wall: { id: LM.DEFAULT_WALL.dark, photoId: '', blur: 0, dim: 0, glass: 50, focus: 50 },
      crop: 'full',
      serial: 4206900,
      caption: '',
      version: 0,
    };
  }

  function merge(base, saved) {
    if (!saved || typeof saved !== 'object') return base;
    for (const k of Object.keys(base)) {
      if (!(k in saved)) continue;
      const b = base[k];
      const s = saved[k];
      if (b && typeof b === 'object' && !Array.isArray(b) && s && typeof s === 'object') base[k] = merge(b, s);
      else if (Array.isArray(b)) base[k] = Array.isArray(s) ? s : b;
      else if (typeof s === typeof b) base[k] = s;
    }
    return base;
  }

  let state = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    state = merge(defaults(), saved);
    if (state.version < 4 && saved?.screen?.controls === false) {
      state.screen.flashlight = state.screen.camera = state.screen.homeBar = false;
    }
  } catch (e) {
    /* start fresh */
  }
  // Settings saved by an older build pointed at wallpapers that were only drawings.
  if (state.version < 2 && state.wall.id !== 'photo') state.wall.id = LM.DEFAULT_WALL[state.screen.theme] || LM.DEFAULT_WALL.dark;
  // Older builds only knew two phones; start those people on the most common size.
  if (state.version < 3 && state.screen.device === 'pro') state.screen.device = 'pro17';
  if (!LM.DEVICES[state.screen.device]) state.screen.device = 'pro17';
  state.version = VERSION;

  let saveTimer = 0;
  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    try {
      const copy = JSON.stringify(state, (k, v) => (k === 'photoImg' || k === 'iconImg' ? undefined : v));
      localStorage.setItem(KEY, copy);
    } catch (e) {
      /* storage full or blocked; not fatal */
    }
  }
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 300);
  }

  // ---------- rendering ----------
  const preview = $('#preview');
  const work = LM.mk(1, 1);
  let raf = 0;
  let quick = 3; // render scale used while a setting is being changed
  let coldQuick = 3; // same, for changes that redo the wallpaper layers (blur, dim, glass)
  let nextScale = 3;
  let sharp = true; // is the preview on screen a full-size render?
  let settleTimer = 0;
  let drawVer = 0;
  // A reload immediately after a change can beat both the draw and the save.
  window.addEventListener('pagehide', () => {
    if (raf || saveTimer) saveNow();
  });
  function schedule(scale) {
    nextScale = Math.min(nextScale, scale || quick);
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const s = nextScale;
      nextScale = 3;
      draw(s);
    });
  }
  // scale 3 is the real thing. Phones that need longer than a blink for it get a
  // softer, quicker frame while you type or drag, and the sharp one when you pause.
  function draw(scale) {
    scale = scale || 3;
    const t0 = performance.now();
    const res = LM.render(state, work, scale);
    LM.cropTo(res, preview, 3);
    drawDetails();
    const ms = performance.now() - t0;
    drawVer++;
    sharp = scale === 3;
    if (sharp) {
      if (res.warm) quick = ms > 420 ? 1 : ms > 85 ? 2 : 3;
      else coldQuick = ms > 250 ? 1 : ms > 90 ? 2 : 3;
    }
    clearTimeout(settleTimer);
    if (!sharp) settleTimer = setTimeout(() => draw(3), 380);
    drawPeek();
    ledger();
    save();
    if (sharp) queueShareCopy();
  }
  // Before exporting: make sure what is on the canvas is current and full size.
  function ensureSharp() {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      draw(3);
    } else if (!sharp) draw(3);
  }

  // Show the actual screen edges at a readable size next to their settings,
  // including on phones where the main preview has scrolled out of sight.
  function drawDetails() {
    if ($('#design').hidden) return;
    const dev = LM.device(state);
    const k = work.width / dev.w;
    function strip(canvas, y, height) {
      if (canvas.width !== work.width) canvas.width = work.width;
      if (canvas.height !== height * k) canvas.height = height * k;
      canvas.getContext('2d').drawImage(work, 0, -y * k);
    }
    strip($('#topDetail'), 0, dev.safeTop);
    strip($('#bottomDetail'), dev.h - 120, 120);
  }

  // Native dialog keeps keyboard focus inside the enlarged preview and
  // returns it to the opener, whether that was the canvas or the mobile dock.
  const peek = $('#peek');
  const peekCanvas = $('canvas', peek);
  const dockPeek = $('#dockPeek');
  const thumb = $('canvas', dockPeek);
  function drawThumb() {
    if (!preview.width || !dockPeek.offsetParent) return;
    const boxW = 44;
    const boxH = 46;
    const f = Math.min(boxW / preview.width, boxH / preview.height);
    const w = Math.max(8, Math.round(preview.width * f));
    const h = Math.max(8, Math.round(preview.height * f));
    const k = Math.min(3, window.devicePixelRatio || 1);
    thumb.width = Math.round(w * k);
    thumb.height = Math.round(h * k);
    thumb.style.width = w + 'px';
    thumb.style.height = h + 'px';
    const x = thumb.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(preview, 0, 0, thumb.width, thumb.height);
  }
  function drawPeek() {
    drawThumb();
    if (!peek.open || !preview.width) return;
    if (peekCanvas.width !== preview.width) peekCanvas.width = preview.width;
    if (peekCanvas.height !== preview.height) peekCanvas.height = preview.height;
    peekCanvas.getContext('2d').drawImage(preview, 0, 0);
  }
  function showPreview() {
    ensureSharp();
    peek.showModal();
    drawPeek();
  }
  [dockPeek, $('#expand'), $('#shot'), $('#phonePreview')].forEach((button) => button.addEventListener('click', showPreview));
  peek.addEventListener('click', () => peek.close());
  window.addEventListener('resize', drawThumb);

  // Tab changes only affect visibility. Keep fields mounted so that partial
  // edits, file inputs and the current screenshot survive every switch.
  const tabs = $$('[role="tab"]');
  function selectTab(tab) {
    const controls = $('.controls');
    const scrolled = controls.getBoundingClientRect().top < 0;
    tabs.forEach((button) => {
      const active = button === tab;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
      document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
    });
    if (tab.id === 'tab-design') drawDetails();
    if (scrolled) controls.scrollIntoView({ block: 'start' });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (event) => {
      const indices = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 };
      if (!Object.hasOwn(indices, event.key)) return;
      event.preventDefault();
      const target = tabs[(indices[event.key] + tabs.length) % tabs.length];
      selectTab(target);
      target.focus();
    });
  });

  // Use one tab stop per radio group. Arrow keys select adjacent choices.
  $$('[role="radiogroup"]').forEach((group) => {
    group.addEventListener('keydown', (event) => {
      if (!event.target.matches('[role="radio"]')) return;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const choices = $$('[role="radio"]', group);
      choices[(choices.indexOf(event.target) + step + choices.length) % choices.length].click();
      $('[aria-checked="true"]', group).focus();
    });
  });

  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  function compact(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(1) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e4) return '$' + Math.round(n / 1e3) + 'K';
    return money(n);
  }
  function totals() {
    let total = 0;
    let maxMins = 0;
    for (const r of state.rows) {
      if (!LM.rowCounts(state, r)) continue;
      total += LM.toUSD(r.amount, r.cur);
      maxMins = Math.max(maxMins, Number(r.mins) || 0);
    }
    const hours = Math.max(1, Math.ceil(maxMins / 60));
    return { total, hours };
  }
  function ledger() {
    const { total, hours } = totals();
    $('#total').textContent = money(total);
    $('#arr').textContent = compact((total / hours) * 8760);
  }

  // ---------- generic bindings ----------
  function get(path) {
    return path.split('.').reduce((o, k) => (o == null ? o : o[k]), state);
  }
  function set(path, v) {
    const ks = path.split('.');
    let o = state;
    for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = v;
  }

  function syncBindings() {
    $$('[data-bind]').forEach((el) => {
      const path = el.dataset.bind;
      const v = get(path);
      if (el.classList.contains('seg') || el.classList.contains('swatches')) {
        $$('button', el).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === String(v))));
      } else if (el.type === 'checkbox') {
        el.checked = !!v;
      } else if (document.activeElement !== el) {
        el.value = v == null ? '' : v;
      }
    });
    $$('output[data-for]').forEach((o) => {
      const path = o.dataset.for;
      o.textContent = get(path) + (path === 'screen.battery' ? '%' : '');
    });
    $('#dateLabel').textContent = state.screen.layout === 'lock' ? 'Lock screen date' : 'Date for alerts';
    $('#pileRow').hidden = state.screen.layout === 'stack';
    const dev = LM.device(state);
    const description = state.crop === 'auto'
      ? 'Editing these details restores Full screen.'
      : `Full screen saves a ${dev.w * LM.SCALE} × ${dev.h * LM.SCALE} PNG.`;
    const hint = $('#cropHint');
    if (hint.textContent !== description) hint.textContent = description;
    $$('[data-show]').forEach((el) => (el.hidden = el.dataset.show !== state.screen.layout));
    $$('[data-photo]').forEach((el) => (el.hidden = state.wall.id !== 'photo'));
    $('#inkRow').hidden = !(state.redact.mode === 'scribble' || state.redact.mode === 'bar');
    $('#customApp').hidden = !(state.provider === 'custom' || state.rows.some((r) => r.provider === 'custom'));
    const first = state.rows[0];
    $('#headerInput').placeholder = LM.provider(state, first ? first.provider : state.provider).name;
  }

  const phoneSettings = new Set([
    'screen.layout', 'screen.device', 'screen.time', 'screen.battery', 'screen.statusBar', 'screen.carrier',
    'screen.flashlight', 'screen.camera', 'screen.homeBar', 'screen.focus',
  ]);
  function onChange(path) {
    const lock = state.screen.layout === 'lock';
    if (phoneSettings.has(path) || (lock && path === 'screen.date')) {
      const revealBar = !state.screen.statusBar &&
        (path === 'screen.battery' || path === 'screen.carrier' || (!lock && path === 'screen.time'));
      if (revealBar) {
        state.screen.statusBar = true;
        toast('Status bar turned on.');
      }
      state.crop = 'full';
    }
    if (path === 'gen.count') resizeBatch();
    if (path.startsWith('screen.time') || path === 'screen.date' || path === 'screen.timeStyle') refreshTimes();
    if (path.startsWith('custom.')) {
      refreshProviders();
      renderRows();
    }
    if (path === 'appName' || path === 'me') refreshTimes();
    syncBindings();
    // wallpaper sliders rebuild the background on every step, which is the slow part
    schedule(path.startsWith('wall.') ? Math.min(quick, coldQuick) : 0);
  }

  function bind() {
    $$('[data-bind]').forEach((el) => {
      const path = el.dataset.bind;
      if (el.classList.contains('seg') || el.classList.contains('swatches')) {
        el.addEventListener('click', (e) => {
          const b = e.target.closest('button[data-value]');
          if (!b) return;
          set(path, b.dataset.value);
          onChange(path);
        });
        return;
      }
      const evt = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        let v;
        if (el.type === 'checkbox') v = el.checked;
        else if (el.type === 'range') v = Number(el.value);
        else v = el.value;
        set(path, v);
        onChange(path);
      });
    });
  }

  // ---------- providers ----------
  function iconURL(id) {
    if (id !== 'custom' && LM.ICON_DATA && LM.ICON_DATA[id]) return LM.ICON_DATA[id];
    return LM.iconDataURL(id, state, 96);
  }
  // the icon images decode a moment after the page loads; draw again once they have
  LM.onIconsReady = () => schedule(3);

  function refreshProviders() {
    const box = $('#providers');
    box.innerHTML = LM.PROVIDER_ORDER.map((id) => {
      const p = LM.provider(state, id);
      const on = id === state.provider;
      return `<button type="button" class="prov" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-id="${id}">
        <img src="${iconURL(id)}" alt=""><span>${esc(id === 'custom' ? 'Your own app' : p.name)}</span></button>`;
    }).join('');
  }

  $('#providers').addEventListener('click', (e) => {
    const b = e.target.closest('.prov');
    if (!b) return;
    const to = b.dataset.id;
    const from = state.provider;
    if (to === from) return;
    state.rows = state.rows.map((r) => (r.provider === from ? LM.convertRow(state, r, to) : r));
    state.provider = to;
    $$('.prov').forEach((button) => {
      button.setAttribute('aria-checked', String(button === b));
      button.tabIndex = button === b ? 0 : -1;
    });
    renderRows();
    syncBindings();
    schedule();
  });

  // ---------- notification rows ----------
  const CURS = Object.keys(LM.CURRENCIES);

  function rowHTML(r, i, n) {
    const p = LM.provider(state, r.provider);
    const tpl = LM.template(state, r);
    const own = r.tpl === 'own';
    const noAmt = p.noAmount;
    const provOpts = LM.PROVIDER_ORDER.map(
      (id) => `<option value="${id}"${id === r.provider ? ' selected' : ''}>${esc(id === 'custom' ? state.custom.name || 'Your app' : LM.provider(state, id).name)}</option>`
    ).join('');
    const tplOpts =
      p.templates.map((t) => `<option value="${t.id}"${t.id === r.tpl ? ' selected' : ''}>${esc(t.label || t.title)}</option>`).join('') +
      `<option value="own"${own ? ' selected' : ''}>Write my own…</option>`;
    const curOpts = CURS.map((c) => `<option${c === r.cur ? ' selected' : ''}>${c}</option>`).join('');
    return `<li class="row${tpl.kind === 'fail' ? ' is-fail' : ''}" data-id="${r.id}">
      <img src="${iconURL(r.provider)}" alt="">
      <div class="row-fields">
        <select class="c4" data-f="provider" aria-label="App">${provOpts}</select>
        <select class="c5" data-f="tpl" aria-label="Message">${tplOpts}</select>
        <input class="c3" type="text" data-f="time" value="${esc(r.time)}" placeholder="${esc(LM.timeLabel(Object.assign({}, r, { time: '' }), state))}" aria-label="Time">
        ${own ? `<input class="c12" type="text" data-f="title" value="${esc(r.title)}" placeholder="Bold first line" aria-label="Bold first line">
        <input class="c12" type="text" data-f="body" value="${esc(r.body)}" placeholder="Message, e.g. You received {amount} from {name}" aria-label="Message text">` : ''}
        <input class="c4" type="text" data-f="name" value="${esc(r.name)}" placeholder="Customer name" aria-label="Customer name">
        <input class="c3" type="text" inputmode="decimal" data-f="amount" value="${esc(r.amount)}" aria-label="Amount"${noAmt ? ' disabled' : ''}>
        <select class="c2" data-f="cur" aria-label="Currency"${noAmt ? ' disabled' : ''}>${curOpts}</select>
        <div class="tools c3">
          <button type="button" data-act="up" aria-label="Move up"${i === 0 ? ' disabled' : ''}>↑</button>
          <button type="button" data-act="down" aria-label="Move down"${i === n - 1 ? ' disabled' : ''}>↓</button>
          <button type="button" data-act="del" aria-label="Remove">✕</button>
        </div>
      </div>
    </li>`;
  }

  function renderRows() {
    const n = state.rows.length;
    $('#rows').innerHTML = state.rows.map((r, i) => rowHTML(r, i, n)).join('');
    $('#rowCount').textContent = n ? `(${n})` : '';
  }

  function refreshTimes() {
    $$('#rows .row').forEach((li) => {
      const r = state.rows.find((x) => x.id === li.dataset.id);
      const inp = $('[data-f="time"]', li);
      if (r && inp) inp.placeholder = LM.timeLabel(Object.assign({}, r, { time: '' }), state);
    });
  }

  function findRow(el) {
    const li = el.closest('.row');
    return li ? { li, row: state.rows.find((x) => x.id === li.dataset.id) } : {};
  }

  $('#rows').addEventListener('input', (e) => {
    const f = e.target.dataset.f;
    const { row } = findRow(e.target);
    if (!row || !f || e.target.tagName === 'SELECT') return;
    if (f === 'amount') row.amount = parseFloat(e.target.value.replace(/[^0-9.]/g, '')) || 0;
    else row[f] = e.target.value;
    schedule();
  });

  $('#rows').addEventListener('change', (e) => {
    const f = e.target.dataset.f;
    const { row } = findRow(e.target);
    if (!row || !f) return;
    if (f === 'provider') {
      Object.assign(row, LM.convertRow(state, row, e.target.value));
      renderRows();
      syncBindings();
    } else if (f === 'tpl') {
      const prev = LM.template(state, row);
      if (e.target.value === 'own' && row.tpl !== 'own') {
        row.title = prev.title;
        row.subtitle = prev.subtitle || '';
        row.body = prev.body;
        row.kind = prev.kind;
      }
      row.tpl = e.target.value;
      renderRows();
    } else if (f === 'cur') {
      row.cur = e.target.value;
    } else if (f === 'amount') {
      e.target.value = row.amount;
    }
    schedule();
  });

  $('#rows').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const { row } = findRow(b);
    if (!row) return;
    const i = state.rows.indexOf(row);
    if (b.dataset.act === 'del') state.rows.splice(i, 1);
    if (b.dataset.act === 'up' && i > 0) [state.rows[i - 1], state.rows[i]] = [state.rows[i], state.rows[i - 1]];
    if (b.dataset.act === 'down' && i < state.rows.length - 1) [state.rows[i + 1], state.rows[i]] = [state.rows[i], state.rows[i + 1]];
    state.gen.count = LM.clamp(state.rows.length || 1, 1, 14);
    renderRows();
    syncBindings();
    schedule();
  });

  $('#addRow').addEventListener('click', () => {
    const top = state.rows[0];
    const row = LM.makeRow(state, state.provider, Math.random, { mins: 0 });
    // the new one is the newest, so nudge everything else back a little
    state.rows.forEach((r) => (r.mins = (Number(r.mins) || 0) + 1 + Math.floor(Math.random() * 4)));
    if (top && top.provider !== state.provider) row.provider = top.provider;
    state.rows.unshift(row);
    state.gen.count = LM.clamp(state.rows.length, 1, 14);
    renderRows();
    syncBindings();
    schedule();
  });

  // Slider grows or trims the list instead of reshuffling everyone.
  function resizeBatch() {
    const want = state.gen.count;
    if (state.rows.length > want) state.rows.length = want;
    else if (state.rows.length < want) {
      const extra = LM.generate(Object.assign({}, state, { gen: Object.assign({}, state.gen, { count: want }) }));
      const last = state.rows.reduce((m, r) => Math.max(m, Number(r.mins) || 0), 0);
      for (let i = state.rows.length; i < want; i++) {
        const r = extra[i];
        r.mins = Math.max(Number(r.mins) || 0, last + (i - state.rows.length + 1) * (3 + Math.random() * 20));
        state.rows.push(r);
      }
    }
    renderRows();
  }

  // ---------- print ----------
  // Keep just one previous batch in memory. Printing replaces the entire
  // rows array, so edits to the new batch cannot affect this snapshot.
  const undoButtons = [$('#undo'), $('#dockUndo')];
  let previousBatch;
  function print() {
    previousBatch = {
      rows: state.rows, caption: state.caption, serial: state.serial,
      provider: state.provider, seed: state.redact.seed,
    };
    undoButtons.forEach((button) => (button.hidden = false));
    state.rows = LM.generate(state);
    if ($('#dockPrint').offsetWidth && $('#shot').getBoundingClientRect().bottom < 0) {
      toast('New batch ready. Tap the thumbnail to preview.');
    }
    state.serial += 1 + Math.floor(Math.random() * 7);
    state.redact.seed = Math.floor(Math.random() * 1e6);
    serial();
    renderRows();
    newCaption();
    syncBindings();
    schedule();
    const shot = $('#shot');
    shot.classList.remove('brrr');
    void shot.offsetWidth;
    shot.classList.add('brrr');
    // phones that can buzz, buzz: the money printer goes brrr
    try {
      if (navigator.vibrate) navigator.vibrate([12, 36, 12, 36, 18]);
    } catch (e) {
      /* not allowed; fine */
    }
  }
  function undoPrint() {
    if (!previousBatch) return;
    const { rows, caption, serial: number, provider, seed } = previousBatch;
    Object.assign(state, { rows, caption, serial: number, provider });
    state.redact.seed = seed;
    state.gen.count = LM.clamp(rows.length, 1, 14);
    $('#caption').textContent = caption;
    previousBatch = null;
    undoButtons.forEach((button) => (button.hidden = true));
    serial();
    refreshProviders();
    renderRows();
    syncBindings();
    schedule();
    toast('Previous batch restored.');
  }
  undoButtons.forEach((button) => button.addEventListener('click', undoPrint));
  $('#print').addEventListener('click', print);
  $('#dockPrint').addEventListener('click', print);
  $('#shot').addEventListener('animationend', () => $('#shot').classList.remove('brrr'));

  function serial() {
    $('#serial').textContent = `LM ${String(state.serial).padStart(8, '0')} A`;
  }

  // ---------- redaction ----------
  $('#rescribble').addEventListener('click', () => {
    state.redact.seed = Math.floor(Math.random() * 1e6);
    schedule();
  });

  // ---------- wallpapers ----------
  LM.onWallReady = (id) => {
    if (id === state.wall.id) schedule();
  };
  function refreshWalls() {
    const box = $('#walls');
    const items = LM.WALLPAPERS.map(
      (w) => `<button type="button" class="wall" role="radio" aria-checked="${state.wall.id === w.id}" tabindex="${state.wall.id === w.id ? 0 : -1}" data-id="${w.id}">
        <i style="background-image:url(${LM.wallpaperThumb(w.id, 100, 184)})"></i>${esc(w.label)}</button>`
    );
    if (state.wall.photoImg) {
      items.push(`<button type="button" class="wall" role="radio" aria-checked="${state.wall.id === 'photo'}" tabindex="${state.wall.id === 'photo' ? 0 : -1}" data-id="photo">
        <i style="background-image:url(${state.wall.photoImg.src})"></i>Your photo</button>`);
    }
    items.push(`<label class="wall upload">
      <input type="file" accept="image/*" id="photoFile">
      <i>+</i>${state.wall.photoImg ? 'Replace' : 'Upload'}</label>`);
    box.innerHTML = items.join('');
    $('#photoFile').addEventListener('change', onPhoto);
  }

  $('#walls').addEventListener('click', (e) => {
    const b = e.target.closest('button.wall');
    if (!b) return;
    const wp = LM.WALLPAPERS.find((w) => w.id === b.dataset.id);
    state.wall.id = b.dataset.id;
    if (wp) state.screen.theme = wp.theme;
    wallMsg('');
    if (wp && wp.file)
      LM.loadWall(wp.id).catch(() => {
        if (state.wall.id === wp.id) wallMsg(`The ${wp.label} wallpaper file is missing from the wallpapers folder.`, true);
      });
    $$('#walls button').forEach((button) => {
      button.setAttribute('aria-checked', String(button === b));
      button.tabIndex = button === b ? 0 : -1;
    });
    syncBindings();
    schedule();
  });

  function loadImage(src) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => (img.width && img.height ? res(img) : rej(new Error('empty')));
      img.onerror = rej;
      img.src = src;
    });
  }

  function shrink(img, maxW, maxH, type, q) {
    const s = Math.min(1, maxW / img.width, maxH / img.height);
    const c = LM.mk(Math.max(1, Math.round(img.width * s)), Math.max(1, Math.round(img.height * s)));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL(type, q);
  }

  // iPhone photos are HEIC, which Chrome and Firefox cannot open. The converter
  // is 3 MB, so it is only fetched the first time somebody picks one.
  const HEIC_LIB = {
    src: 'https://cdn.jsdelivr.net/npm/heic-to@1.6.7/dist/iife/heic-to.js',
    integrity: 'sha384-f0j56i/85T2+bZ9Y5sSaw7lvxHImEr3LuncAm2tNkfvJdhfcNBPj7ES//QWvXCYC',
  };
  let heicLib = null;
  function loadHeicLib() {
    if (window.HeicTo) return Promise.resolve(window.HeicTo);
    if (!heicLib) {
      heicLib = new Promise((res, rej) => {
        const el = document.createElement('script');
        el.src = HEIC_LIB.src;
        el.integrity = HEIC_LIB.integrity;
        el.crossOrigin = 'anonymous';
        el.onload = () => (window.HeicTo ? res(window.HeicTo) : rej(new Error('missing')));
        el.onerror = () => {
          heicLib = null;
          el.remove();
          rej(new Error('offline'));
        };
        document.head.appendChild(el);
      });
    }
    return heicLib;
  }
  async function isHeic(f) {
    if (/hei[cf]/i.test(f.type || '') || /\.hei[cf]$/i.test(f.name || '')) return true;
    try {
      const brand = new TextDecoder().decode(await f.slice(4, 12).arrayBuffer());
      return /^ftyp(heic|heix|hevc|hevx|mif1|msf1)/.test(brand);
    } catch (e) {
      return false;
    }
  }

  // Opens whatever image the person picked, converting if the browser can't.
  async function openImageFile(f, say) {
    const direct = URL.createObjectURL(f);
    try {
      return await loadImage(direct);
    } catch (e) {
      /* fall through to conversion */
    } finally {
      setTimeout(() => URL.revokeObjectURL(direct), 4000);
    }
    if (!(await isHeic(f))) throw new Error('format');
    if (say) say('Converting your iPhone photo…');
    let lib;
    try {
      lib = await loadHeicLib();
    } catch (e) {
      throw new Error('heic-offline');
    }
    let jpeg;
    try {
      jpeg = await lib({ blob: f, type: 'image/jpeg', quality: 0.92 });
    } catch (e) {
      throw new Error('heic-failed');
    }
    return loadImage(URL.createObjectURL(jpeg));
  }

  function fileProblem(err, f) {
    const name = f && f.name ? `"${f.name}"` : 'That file';
    if (err && err.message === 'heic-offline')
      return `${name} is an iPhone HEIC photo and the converter did not load. Check your connection, or save it as a JPG first.`;
    if (err && err.message === 'heic-failed') return `${name} could not be converted. Save it as a JPG or PNG and try again.`;
    return `${name} did not open as an image. Use a JPG, PNG or WebP.`;
  }

  function wallMsg(text, bad) {
    const el = $('#wallMsg');
    el.textContent = text || '';
    el.hidden = !text;
    el.classList.toggle('is-bad', !!bad);
  }

  async function setPhoto(f) {
    if (!f) return;
    wallMsg('Opening your photo…');
    try {
      const raw = await openImageFile(f, (m) => wallMsg(m));
      const url = shrink(raw, 1320, 2868, 'image/jpeg', 0.9);
      state.wall.photoImg = await loadImage(url);
      state.wall.photoId = LM.uid();
      state.wall.id = 'photo';
      state.screen.theme = brightness(state.wall.photoImg) > 0.62 ? 'light' : 'dark';
      try {
        localStorage.setItem(PHOTO_KEY, url);
      } catch (err) {
        /* too big to remember; fine for this session */
      }
      wallMsg('');
      refreshWalls();
      syncBindings();
      draw();
      toast('Wallpaper set.');
    } catch (err) {
      const msg = fileProblem(err, f);
      wallMsg(msg, true);
      toast(msg);
    }
  }

  // Average brightness, 0..1, so a pale photo switches the phone to light mode.
  function brightness(img) {
    try {
      const c = LM.mk(16, 32);
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0, 16, 32);
      const d = x.getImageData(0, 0, 16, 32).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      return sum / (d.length / 4) / 255;
    } catch (e) {
      return 0;
    }
  }

  function onPhoto(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    setPhoto(f);
  }

  $('#iconFile').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const raw = await openImageFile(f, toast);
      const url = shrink(raw, 256, 256, 'image/png');
      state.custom.iconImg = await loadImage(url);
      try {
        localStorage.setItem(ICON_KEY, url);
      } catch (err) {
        /* ignore */
      }
      refreshProviders();
      renderRows();
      draw();
      toast('App icon set.');
    } catch (err) {
      toast(fileProblem(err, f));
    }
  });

  // Drop or paste a picture anywhere and it becomes the wallpaper.
  const hasFiles = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    dragDepth++;
    document.body.classList.add('dropping');
  });
  window.addEventListener('dragleave', (e) => {
    if (!hasFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) document.body.classList.remove('dropping');
  });
  window.addEventListener('dragover', (e) => {
    if (hasFiles(e)) e.preventDefault();
  });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    document.body.classList.remove('dropping');
    setPhoto(e.dataTransfer.files[0]);
  });
  window.addEventListener('paste', (e) => {
    const items = Array.from((e.clipboardData && e.clipboardData.items) || []);
    const it = items.find((i) => i.kind === 'file' && /^image\//.test(i.type));
    if (!it) return;
    e.preventDefault();
    setPhoto(it.getAsFile());
  });

  // ---------- export ----------
  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), Math.max(2200, msg.length * 60));
  }

  // On a phone the natural place for a screenshot is Photos, and the way there is the
  // share sheet. Everywhere else it is a normal download.
  const fileName = () => `IMG_${1000 + Math.floor(Math.random() * 8999)}.PNG`;
  const pngBlob = () => new Promise((res) => preview.toBlob(res, 'image/png'));
  const shareMode = (() => {
    try {
      if (!window.matchMedia || !matchMedia('(pointer: coarse)').matches) return false;
      const probe = new File([new Blob(['x'], { type: 'image/png' })], 'a.png', { type: 'image/png' });
      return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [probe] }));
    } catch (e) {
      return false;
    }
  })();
  if (shareMode) $('#download span').textContent = 'Save or share';

  // Safari only opens the share sheet straight from a tap, with no waiting in
  // between, so the PNG is made ahead of time whenever the picture settles.
  let readyBlob = null;
  let readyVer = -1;
  let blobTimer = 0;
  function queueShareCopy() {
    if (!shareMode) return;
    clearTimeout(blobTimer);
    blobTimer = setTimeout(() => {
      const v = drawVer;
      preview.toBlob((b) => {
        if (b && v === drawVer) {
          readyBlob = b;
          readyVer = v;
        }
      }, 'image/png');
    }, 450);
  }

  function downloadBlob(blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Saved. Go post it.');
  }

  async function saveImage() {
    ensureSharp();
    const blob = readyBlob && readyVer === drawVer ? readyBlob : await pngBlob();
    if (!blob) return toast('Could not make the PNG. Try again.');
    if (shareMode) {
      try {
        await navigator.share({ files: [new File([blob], fileName(), { type: 'image/png' })] });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return; // closed the share sheet
        /* anything else: fall back to a plain download */
      }
    }
    downloadBlob(blob);
  }
  $('#download').addEventListener('click', saveImage);
  $('#dockSave').addEventListener('click', saveImage);

  $('#copyImg').addEventListener('click', async () => {
    ensureSharp();
    try {
      if (!window.ClipboardItem || !navigator.clipboard || !navigator.clipboard.write) throw new Error('no clipboard');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob() })]);
      toast('Copied. Paste it into a post.');
    } catch (err) {
      toast(shareMode ? 'This browser blocked image copying. Use Save or share instead.' : 'This browser blocked image copying. Use Download PNG instead.');
    }
  });

  // ---------- caption ----------
  function newCaption() {
    const { total, hours } = totals();
    let next = LM.caption(state, total, hours);
    for (let i = 0; next === state.caption && i < 5; i++) next = LM.caption(state, total, hours);
    state.caption = next;
    $('#caption').textContent = state.caption;
    save();
  }
  $('#newCaption').addEventListener('click', newCaption);
  $('#copyCaption').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(state.caption);
      toast('Caption copied.');
    } catch (err) {
      toast('Copy blocked by the browser. Select the text instead.');
    }
  });

  $('#reset').addEventListener('click', () => {
    if (!confirm('Start over with fresh settings? Your current notifications will be replaced.')) return;
    const photo = state.wall.photoImg;
    const icon = state.custom.iconImg;
    state = defaults();
    state.version = VERSION;
    if (photo) state.wall.photoImg = photo;
    if (icon) state.custom.iconImg = icon;
    print();
    previousBatch = null;
    undoButtons.forEach((button) => (button.hidden = true));
    selectTab(tabs[0]);
    $('.options').open = false;
    refreshProviders();
    refreshWalls();
  });

  // ---------- engraved background ----------
  function rosette() {
    const svg = $('#rosette');
    const curve = (R, r, d, turns, steps, rot) => {
      let s = '';
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * Math.PI * 2 * turns;
        const k = (R - r) / r;
        let x = (R - r) * Math.cos(t) + d * Math.cos(k * t);
        let y = (R - r) * Math.sin(t) - d * Math.sin(k * t);
        const c = Math.cos(rot);
        const sn = Math.sin(rot);
        [x, y] = [x * c - y * sn, x * sn + y * c];
        s += (i ? 'L' : 'M') + (60 + x).toFixed(2) + ' ' + (60 + y).toFixed(2);
      }
      return s;
    };
    svg.innerHTML = [
      curve(46, 9, 13, 9, 1600, 0),
      curve(46, 9, 13, 9, 1600, 0.17),
      curve(30, 7.5, 12, 3, 700, 0),
      curve(17, 4.25, 6, 1, 300, 0.3),
    ]
      .map((d) => `<path d="${d}"/>`)
      .join('');
  }

  // ---------- boot ----------
  async function boot() {
    rosette();
    serial();
    bind();
    try {
      const p = localStorage.getItem(PHOTO_KEY);
      if (p) state.wall.photoImg = await loadImage(p);
      const ic = localStorage.getItem(ICON_KEY);
      if (ic) state.custom.iconImg = await loadImage(ic);
    } catch (e) {
      /* ignore */
    }
    const known = state.wall.id === 'photo' ? !!state.wall.photoImg : LM.WALLPAPERS.some((w) => w.id === state.wall.id);
    if (!known) state.wall.id = LM.DEFAULT_WALL[state.screen.theme] || LM.DEFAULT_WALL.dark;
    if (state.wall.photoImg && !state.wall.photoId) state.wall.photoId = LM.uid();
    if (!state.rows.length) state.rows = LM.generate(state);
    refreshProviders();
    refreshWalls();
    renderRows();
    syncBindings();
    if (!state.caption) newCaption();
    else $('#caption').textContent = state.caption;
    draw();
    if (document.fonts && document.fonts.ready) {
      document.fonts.load('15px Inter').catch(() => {});
      document.fonts.ready.then(() => schedule());
    }
  }
  boot();

  // handy for poking at it from the console
  LM.app = { get state() { return state; }, get quick() { return quick; }, get sharp() { return sharp; }, draw, print, schedule };
})(window.LM);
