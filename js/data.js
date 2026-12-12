/* LarpMRR: shared helpers, providers, templates, names, captions */
window.LM = window.LM || {};
(function (LM) {
  'use strict';

  // ---------- small helpers ----------
  LM.mk = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };

  LM.rrect = function (ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  // Rounded rectangle with Apple-style continuous corners (the curve eases into
  // the straight edges instead of meeting them abruptly). Pills and circles,
  // where there is no room to ease, come out as plain arcs.
  LM.srect = function (ctx, x, y, w, h, r, smooth) {
    const budget = Math.min(w, h) / 2;
    r = Math.max(0, Math.min(r, budget));
    if (ctx.beginPath) ctx.beginPath(); // a Path2D has none and just collects subpaths
    if (r < 0.01) {
      ctx.rect(x, y, w, h);
      return;
    }
    let s = smooth == null ? 0.6 : smooth;
    s = Math.max(0, Math.min(s, budget / r - 1));
    const p = Math.min((1 + s) * r, budget);
    const rad = Math.PI / 180;
    const arcDeg = 90 * (1 - s);
    const arcLen = Math.sin((arcDeg / 2) * rad) * r * Math.SQRT2;
    const c0 = r * Math.tan(((90 - arcDeg) / 4) * rad);
    const beta = 45 * s * rad;
    const c = c0 * Math.cos(beta);
    const d = c * Math.tan(beta);
    const b = (p - arcLen - c - d) / 3;
    const a = 2 * b;
    // each corner: C is the sharp corner, u the direction we arrive in, v the one we leave in
    const corners = [
      [x + w, y, 1, 0, 0, 1],
      [x + w, y + h, 0, 1, -1, 0],
      [x, y + h, -1, 0, 0, -1],
      [x, y, 0, -1, 1, 0],
    ];
    ctx.moveTo(x + p, y);
    for (const [cx, cy, ux, uy, vx, vy] of corners) {
      const sx = cx - ux * p;
      const sy = cy - uy * p;
      ctx.lineTo(sx, sy);
      const p1x = sx + ux * (a + b + c) + vx * d;
      const p1y = sy + uy * (a + b + c) + vy * d;
      ctx.bezierCurveTo(sx + ux * a, sy + uy * a, sx + ux * (a + b), sy + uy * (a + b), p1x, p1y);
      const p2x = p1x + (ux + vx) * arcLen;
      const p2y = p1y + (uy + vy) * arcLen;
      if (arcLen > 0.001) {
        const ox = cx - ux * r + vx * r;
        const oy = cy - uy * r + vy * r;
        ctx.arc(ox, oy, r, Math.atan2(p1y - oy, p1x - ox), Math.atan2(p2y - oy, p2x - ox));
      }
      ctx.bezierCurveTo(
        p2x + ux * d + vx * c, p2y + uy * d + vy * c,
        p2x + ux * d + vx * (b + c), p2y + uy * d + vy * (b + c),
        p2x + ux * d + vx * (a + b + c), p2y + uy * d + vy * (a + b + c)
      );
    }
    ctx.closePath();
  };

  LM.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  LM.hash = function (str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  LM.pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  LM.uid = () => Math.random().toString(36).slice(2, 9);
  LM.clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function weighted(rng, items) {
    const total = items.reduce((s, it) => s + (it.w || 1), 0);
    let r = rng() * total;
    for (const it of items) {
      r -= it.w || 1;
      if (r <= 0) return it;
    }
    return items[items.length - 1];
  }

  // ---------- money ----------
  LM.CURRENCIES = {
    USD: { sym: '$', rate: 1 },
    EUR: { sym: '€', rate: 1.08 },
    GBP: { sym: '£', rate: 1.27 },
    CAD: { sym: 'CA$', rate: 0.73 },
    AUD: { sym: 'A$', rate: 0.66 },
  };

  const num2 = (n) =>
    Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  LM.formatAmount = function (style, amount, cur) {
    const c = LM.CURRENCIES[cur] || LM.CURRENCIES.USD;
    const a = Number(amount) || 0;
    switch (style) {
      case 'code':
        return `${a.toFixed(2)} ${cur}`; // Dodo prints 1540.69 USD, no thousands comma
      case 'smart':
        return Number.isInteger(a) ? `${c.sym}${a.toLocaleString('en-US')}` : `${c.sym}${num2(a)}`;
      case 'symbolCode':
        return `${c.sym}${num2(a)} ${cur}`;
      default:
        return `${c.sym}${num2(a)}`;
    }
  };

  LM.toUSD = (amount, cur) => (Number(amount) || 0) * ((LM.CURRENCIES[cur] || LM.CURRENCIES.USD).rate);

  LM.FLAGS = {
    USD: ['🇺🇸'],
    EUR: ['🇩🇪', '🇫🇷', '🇳🇱', '🇪🇸', '🇮🇹', '🇮🇪', '🇦🇹', '🇧🇪'],
    GBP: ['🇬🇧'],
    CAD: ['🇨🇦'],
    AUD: ['🇦🇺'],
  };
  const WORLD_FLAGS = [
    { f: '🇺🇸', w: 36 }, { f: '🇬🇧', w: 12 }, { f: '🇩🇪', w: 9 }, { f: '🇨🇦', w: 7 },
    { f: '🇫🇷', w: 6 }, { f: '🇦🇺', w: 6 }, { f: '🇧🇷', w: 5 }, { f: '🇳🇱', w: 4 },
    { f: '🇮🇳', w: 4 }, { f: '🇯🇵', w: 4 }, { f: '🇪🇸', w: 3 }, { f: '🇸🇪', w: 3 },
  ];

  // ---------- providers ----------
  // fmt: how the app prints money. code = "104.30 USD", symbol = "$19.38",
  // smart = "$29" (drops .00), symbolCode = "$50.00 USD"
  LM.PROVIDERS = {
    dodo: {
      id: 'dodo',
      name: 'Dodo Payments',
      fmt: 'code',
      templates: [
        { id: 'received', label: 'Cha-Ching! You received…', title: 'Cha-Ching! 🤑', body: 'You received {amount} from {name}', kind: 'pay', w: 3 },
        { id: 'landed', label: 'Cha-Ching! …just landed', title: 'Cha-Ching! 💵', body: '{amount} from {name} just landed', kind: 'pay', w: 3 },
        { id: 'paid', label: 'Cha-Ching! …just paid', title: 'Cha-Ching! 💰', body: '{name} just paid {amount}! 🎉', kind: 'pay', w: 3 },
        { id: 'sub', label: 'You Got a Sub!', title: 'You Got a Sub! 💎', body: '{name} subscribed at {amount}', kind: 'sub', w: 1.2 },
        { id: 'substart', label: 'Subscription Started', title: 'Subscription Started 🎉', body: '{name} is now paying {amount}', kind: 'sub', w: 1 },
        { id: 'failed', label: 'Heads Up (failed payment)', title: 'Heads Up ⚠️', body: '{name} payment of {amount} failed', kind: 'fail', w: 0 },
        { id: 'payoutstart', label: 'Payout Started', title: 'Payout Started 💸', body: 'Your {amount} payout has been initiated', kind: 'payout', w: 0 },
        { id: 'payoutqueue', label: 'Payout Queued', title: 'Payout Queued ✨', body: 'Your {amount} is on the way', kind: 'payout', w: 0 },
      ],
    },
    lemon: {
      id: 'lemon',
      name: 'Lemon Squeezy',
      fmt: 'symbol',
      templates: [
        { id: 'sale', label: 'Woohoo! You made a sale!', title: 'Lemon Squeezy', body: 'Woohoo! You made a sale! {amount}', kind: 'pay', w: 5 },
        { id: 'sub', label: 'New subscriber', title: 'Lemon Squeezy', body: 'Woohoo! You have a new subscriber! {amount}', kind: 'sub', w: 1 },
      ],
    },
    revenuecat: {
      id: 'revenuecat',
      name: 'RevenueCat',
      fmt: 'symbol',
      usdOnly: true,
      templates: [
        { id: 'trial', label: 'Trial Conversion', title: '{flag} Trial Conversion 💰', subtitle: '{app}', body: 'A customer just converted from a free trial to a subscription of {app} {plan} for {amount}.', kind: 'sub', w: 3 },
        { id: 'initial', label: 'Initial Purchase', title: '{flag} Initial Purchase 💰', subtitle: '{app}', body: 'A customer just purchased a subscription of {app} {plan} for {amount}.', kind: 'pay', w: 3 },
        { id: 'renewal', label: 'Renewal', title: '{flag} Renewal 🔄', subtitle: '{app}', body: 'A customer just renewed a subscription of {app} {plan} for {amount}.', kind: 'sub', w: 2 },
      ],
    },
    stripe: {
      id: 'stripe',
      name: 'Stripe',
      fmt: 'symbol',
      templates: [
        { id: 'payment', label: 'New payment', title: 'Stripe', body: 'New payment: {amount} from {name}', kind: 'pay', w: 4 },
        { id: 'sub', label: 'New subscription', title: 'Stripe', body: '{name} subscribed to {app} for {amount}/month', kind: 'sub', w: 1.5 },
        { id: 'payout', label: 'Payout on the way', title: 'Stripe', body: 'Your payout of {amount} is on the way to your bank account.', kind: 'payout', w: 0 },
        { id: 'failed', label: 'Failed payment', title: 'Stripe', body: 'A payment of {amount} from {name} failed.', kind: 'fail', w: 0 },
      ],
    },
    gumroad: {
      id: 'gumroad',
      name: 'Gumroad',
      fmt: 'smart',
      templates: [
        { id: 'sale', label: 'New sale!', title: 'Gumroad', body: 'New sale! {name} bought {app} for {amount}', kind: 'pay', w: 3 },
        { id: 'sold', label: 'You sold a copy', title: 'Gumroad', body: 'You sold a copy of {app} for {amount} 🎉', kind: 'pay', w: 2 },
      ],
    },
    shopify: {
      id: 'shopify',
      name: 'Shopify',
      fmt: 'symbol',
      templates: [
        { id: 'order', label: 'New order', title: '{app}', body: 'New order #{order} for {amount} from {name}', kind: 'pay', w: 1 },
      ],
    },
    paypal: {
      id: 'paypal',
      name: 'PayPal',
      fmt: 'symbolCode',
      templates: [
        { id: 'money', label: "You've got money!", title: 'PayPal', body: "You've got money! {name} sent you {amount}.", kind: 'pay', w: 2 },
        { id: 'received', label: 'You received a payment', title: 'PayPal', body: 'You received a payment of {amount} from {name}.', kind: 'pay', w: 2 },
      ],
    },
    cal: {
      id: 'cal',
      name: 'Cal.com',
      fmt: 'symbol',
      noAmount: true,
      templates: [
        { id: 'booking', label: 'Booking Confirmed', title: 'Booking Confirmed', body: '30 min Quick Meeting between {me} and {name} at {when}', kind: 'call', w: 1 },
      ],
    },
    polar: {
      id: 'polar',
      name: 'Polar',
      fmt: 'symbol',
      templates: [
        { id: 'order', label: 'New order', title: 'New order', body: '{name} just bought {app} for {amount}', kind: 'pay', w: 3 },
        { id: 'sub', label: 'New subscription', title: 'New subscription', body: '{name} subscribed to {app} for {amount}', kind: 'sub', w: 1.5 },
      ],
    },
    whop: {
      id: 'whop',
      name: 'Whop',
      fmt: 'symbol',
      templates: [
        { id: 'sale', label: 'You made a sale', title: 'You made a sale! 💸', body: '{name} just paid {amount} for {app}', kind: 'pay', w: 3 },
        { id: 'member', label: 'New member', title: 'New member 🎉', body: '{name} joined {app} for {amount}', kind: 'sub', w: 1.5 },
      ],
    },
    custom: {
      id: 'custom',
      name: 'My App',
      fmt: 'symbol',
      templates: [],
    },
  };

  LM.PROVIDER_ORDER = ['dodo', 'lemon', 'revenuecat', 'stripe', 'gumroad', 'shopify', 'paypal', 'polar', 'whop', 'cal', 'custom'];

  LM.provider = function (st, id) {
    const p = LM.PROVIDERS[id] || LM.PROVIDERS.dodo;
    if (id !== 'custom') return p;
    const c = st.custom || {};
    return Object.assign({}, p, {
      name: c.name || 'My App',
      fmt: c.fmt || 'symbol',
      templates: [{ id: 'custom', label: 'Your template', title: c.title || '', body: c.body || '', kind: 'pay', w: 1 }],
    });
  };

  LM.template = function (st, row) {
    if (row.tpl === 'own') {
      return { id: 'own', title: row.title || '', subtitle: row.subtitle || '', body: row.body || '', kind: row.kind || 'pay' };
    }
    const p = LM.provider(st, row.provider);
    return p.templates.find((t) => t.id === row.tpl) || p.templates[0];
  };

  // Turn "You received {amount} from {name}" into segments; names and
  // product names carry a redact tag so the renderer knows what to hide.
  LM.fill = function (str, row, st) {
    const p = LM.provider(st, row.provider);
    const segs = [];
    const push = (text, redact) => {
      if (text) segs.push({ text, redact: redact || null });
    };
    const re = /\{(\w+)\}/g;
    let last = 0;
    let m;
    str = str || '';
    while ((m = re.exec(str))) {
      push(str.slice(last, m.index));
      const k = m[1];
      if (k === 'amount') push(LM.formatAmount(p.fmt, row.amount, row.cur));
      else if (k === 'name') push(row.name || 'Someone', 'name');
      else if (k === 'app') push(st.appName || 'My App', 'app');
      else if (k === 'flag') push(row.flag || '🇺🇸');
      else if (k === 'plan') push(row.plan || 'Yearly');
      else if (k === 'order') push(String(row.order || 1042));
      else if (k === 'me') push(st.me || 'Me');
      else if (k === 'when') push(row.when || 'Sat, Dec 12, 4:00 PM');
      else push(m[0]);
      last = re.lastIndex;
    }
    push(str.slice(last));
    return segs;
  };

  // ---------- time ----------
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const NNBSP = ' ';

  LM.nowDate = function (st) {
    const [y, mo, d] = String(st.screen.date || '').split('-').map(Number);
    const [hh, mm] = String(st.screen.time || '9:41').split(':').map(Number);
    const dt = new Date(y || 2026, (mo || 1) - 1, d || 1, hh || 0, mm || 0);
    return isNaN(dt.getTime()) ? new Date() : dt;
  };
  LM.clock = (d) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
  LM.clockAmPm = (d) => `${LM.clock(d)}${NNBSP}${d.getHours() < 12 ? 'AM' : 'PM'}`;
  LM.longDate = (d) => `${DOW_LONG[d.getDay()]}, ${MON_LONG[d.getMonth()]} ${d.getDate()}`;

  const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  LM.timeLabel = function (row, st) {
    if (row.time != null && String(row.time).trim() !== '') return String(row.time);
    const mins = Math.max(0, Number(row.mins) || 0);
    const now = LM.nowDate(st);
    const t = new Date(now.getTime() - mins * 60000);
    const dayDiff = Math.round((dayStart(now) - dayStart(t)) / 86400000);
    if (st.screen.timeStyle === 'clock') {
      if (dayDiff <= 0) return LM.clockAmPm(t);
      if (dayDiff === 1) return 'Yesterday';
      if (dayDiff < 7) return DOW_LONG[t.getDay()];
      return `${MON[t.getMonth()]} ${t.getDate()}`;
    }
    if (mins < 1) return 'now';
    if (mins < 60) return `${Math.floor(mins)}m ago`;
    if (dayDiff <= 0) return `${Math.floor(mins / 60)}h ago`;
    if (dayDiff === 1) return `Yesterday, ${LM.clockAmPm(t)}`;
    if (dayDiff < 7) return `${DOW[t.getDay()]}, ${LM.clockAmPm(t)}`;
    return `${MON[t.getMonth()]} ${t.getDate()}, ${LM.clockAmPm(t)}`;
  };

  function randomWhen(rng, st) {
    const now = LM.nowDate(st);
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1 + Math.floor(rng() * 4));
    d.setHours(9 + Math.floor(rng() * 9), rng() < 0.5 ? 0 : 30);
    return `${DOW[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}, ${LM.clockAmPm(d)}`;
  }

  // ---------- people ----------
  LM.FIRST = [
    'Jonathan', 'Adriano', 'Kimball', 'Terrence', 'Daniel', 'Randall', 'Eric', 'Sofia', 'Priya', 'Mateo',
    'Lukas', 'Emma', 'Yuki', 'Wei', 'Fatima', 'Olu', 'Ines', 'Hannah', 'Marco', 'Aarav', 'Lea', 'Noah',
    'Zara', 'Diego', 'Freya', 'Kenji', 'Amara', 'Pierre', 'Mia', 'Ravi', 'Sven', 'Chloe', 'Tomás', 'Leila',
    'Omar', 'Ava', 'Ethan', 'Nadia', 'Björn', 'Camille', 'Rohan', 'Elif', 'Jakub', 'Isabella', 'Kwame',
    'Anya', 'Felix', 'Valentina', 'Hugo', 'Maya', 'Arjun', 'Sara', 'Liam', 'Ingrid', 'Rafael', 'Nora',
    'Dmitri', 'Aisha', 'Lars', 'Julia', 'Tyler', 'Brandon', 'Megan', 'Connor', 'Jessica', 'Kyle',
  ];
  LM.LAST = [
    'Howells', 'Alves', 'Woolley', 'Sutton', 'Baker', 'Simmons', 'Losang', 'Rossi', 'Sharma', 'Garcia',
    'Müller', 'Johansson', 'Tanaka', 'Wang', 'Okafor', 'Dubois', 'Kowalski', 'Fernández', 'Nakamura',
    'Patel', 'Schmidt', 'Nguyen', 'Kim', 'Silva', 'Andersson', "O'Brien", 'Moreau', 'Costa', 'Yilmaz',
    'Novak', 'Reyes', 'Fischer', 'Lindqvist', 'Mensah', 'Ivanova', 'Bianchi', 'Haddad', 'Murphy', 'Kaur',
    'Santos', 'Weber', 'Larsen', 'Ortiz', 'Becker', 'Hughes', 'Ahmed', 'Popescu', 'Jensen', 'Mendes',
    'Clarke', 'Takahashi', 'Romero', 'Vogel', 'Byrne', 'Duarte', 'Hoffmann', 'Iyer', 'Laurent', 'Petrov',
    'Walsh', 'Araujo', 'Pereira', 'Carvalho', 'Thompson', 'Mitchell', 'Brooks',
  ];

  LM.randomName = function (rng) {
    const first = LM.pick(rng, LM.FIRST);
    const last = LM.pick(rng, LM.LAST);
    const r = rng();
    if (r < 0.1) {
      // card-billing style: ADRIANO ALVES DE ARAUJO
      const mid = LM.pick(rng, ['DE', 'DA', 'DOS', '']);
      return `${first} ${LM.pick(rng, LM.LAST)} ${mid} ${last}`.replace(/\s+/g, ' ').toUpperCase();
    }
    if (r < 0.18) return `${first} ${last}`.toLowerCase();
    if (r < 0.24) return first;
    return `${first} ${last}`;
  };

  // ---------- batch generator ----------
  function pickCurrency(rng, mode, p) {
    if (p.usdOnly) return 'USD';
    if (mode !== 'mixed') return LM.CURRENCIES[mode] ? mode : 'USD';
    const r = rng();
    if (r < 0.6) return 'USD';
    if (r < 0.8) return 'EUR';
    if (r < 0.93) return 'GBP';
    if (r < 0.97) return 'CAD';
    return 'AUD';
  }

  function messyAmount(rng, base, cur) {
    let v = cur === 'USD' ? base : base / LM.CURRENCIES[cur].rate;
    if (cur === 'USD') {
      if (rng() < 0.35) v *= 1 + LM.pick(rng, [0.0625, 0.07, 0.0725, 0.08, 0.08875, 0.095, 0.1025]);
    } else if (cur === 'EUR') {
      if (rng() < 0.75) v *= LM.pick(rng, [1.19, 1.2, 1.21, 1.22, 1.23, 1.25]);
    } else if (cur === 'GBP') {
      if (rng() < 0.75) v *= 1.2;
    } else if (rng() < 0.6) {
      v *= LM.pick(rng, [1.05, 1.1, 1.13]);
    }
    return Math.round(v * 100) / 100;
  }

  function pickFlag(rng, cur, p) {
    if (p.usdOnly) return weighted(rng, WORLD_FLAGS).f;
    return LM.pick(rng, LM.FLAGS[cur] || LM.FLAGS.USD);
  }

  LM.parsePrices = function (s) {
    const list = String(s || '')
      .split(/[,;\s]+/)
      .map((x) => parseFloat(x.replace(/[^0-9.]/g, '')))
      .filter((x) => x > 0 && isFinite(x));
    return list.length ? list : [19, 29, 49];
  };

  LM.makeRow = function (st, providerId, rng, extra) {
    rng = rng || Math.random;
    const p = LM.provider(st, providerId);
    const tpl = p.templates.find((t) => t.kind === 'pay') || p.templates[0] || { id: 'custom' };
    const prices = LM.parsePrices(st.gen.prices);
    const cur = pickCurrency(rng, st.gen.currency, p);
    const base = LM.pick(rng, prices);
    return Object.assign(
      {
        id: LM.uid(),
        provider: providerId,
        tpl: tpl.id,
        amount: st.gen.messy ? messyAmount(rng, base, cur) : base,
        cur,
        name: LM.randomName(rng),
        mins: 1 + Math.floor(rng() * 5),
        time: '',
        flag: pickFlag(rng, cur, p),
        plan: LM.pick(rng, ['Yearly', 'Yearly', 'Monthly', 'Monthly', 'Weekly']),
        order: 1001 + Math.floor(rng() * 3800),
        when: randomWhen(rng, st),
      },
      extra || {}
    );
  };

  LM.generate = function (st) {
    const g = st.gen;
    const rng = Math.random;
    const p = LM.provider(st, st.provider);
    const n = LM.clamp(Math.round(g.count) || 6, 1, 20);
    const prices = LM.parsePrices(g.prices);
    const span = { hour: 55, hours: 5 * 60, today: 14 * 60, week: 6 * 1440 }[g.span] || 300;

    const mins = Array.from({ length: n }, () => rng() * span).sort((a, b) => a - b);
    mins[0] = Math.min(mins[0], rng() * 5);
    for (let i = 1; i < n; i++) if (mins[i] < mins[i - 1] + 0.7) mins[i] = mins[i - 1] + 0.7 + rng() * 3;

    let tpls = p.templates.filter((t) => (t.w || 0) > 0 && (g.subs || t.kind !== 'sub'));
    if (!tpls.length) tpls = p.templates.filter((t) => t.kind !== 'fail');
    if (!tpls.length) tpls = p.templates;
    const failTpl = p.templates.find((t) => t.kind === 'fail');
    const failIdx = g.fails && failTpl && n >= 3 ? 1 + Math.floor(rng() * (n - 1)) : -1;

    const rows = [];
    for (let i = 0; i < n; i++) {
      const tpl = i === failIdx ? failTpl : weighted(rng, tpls);
      const cur = pickCurrency(rng, g.currency, p);
      const base = LM.pick(rng, prices);
      rows.push({
        id: LM.uid(),
        provider: st.provider,
        tpl: tpl ? tpl.id : 'custom',
        amount: g.messy ? messyAmount(rng, base, cur) : base,
        cur,
        name: LM.randomName(rng),
        mins: Math.round(mins[i] * 10) / 10,
        time: '',
        flag: pickFlag(rng, cur, p),
        plan: LM.pick(rng, ['Yearly', 'Yearly', 'Monthly', 'Monthly', 'Weekly']),
        order: 1001 + Math.floor(rng() * 3800),
        when: randomWhen(rng, st),
      });
    }
    return rows;
  };

  // Map a row onto another provider, keeping the same kind of message.
  LM.convertRow = function (st, row, toId) {
    const from = LM.template(st, row);
    const to = LM.provider(st, toId);
    const same = to.templates.filter((t) => t.kind === from.kind && (t.w || 0) > 0);
    const match = same.length ? weighted(Math.random, same) : to.templates.find((t) => t.kind === from.kind) || to.templates[0];
    const out = Object.assign({}, row, { provider: toId, tpl: match ? match.id : 'custom' });
    if (to.usdOnly && out.cur !== 'USD') {
      out.amount = Math.round(LM.toUSD(out.amount, out.cur) * 100) / 100;
      out.cur = 'USD';
    }
    if (to.usdOnly && !out.flag) out.flag = '🇺🇸';
    return out;
  };

  LM.rowCounts = function (st, row) {
    const p = LM.provider(st, row.provider);
    if (p.noAmount) return false;
    const kind = LM.template(st, row).kind;
    return kind !== 'fail' && kind !== 'payout' && kind !== 'call';
  };

  // ---------- captions ----------
  LM.CAPTIONS = [
    'woke up to this 🥹',
    'notifications are going crazy rn 📈',
    'not bad for a side project I built in a weekend',
    '$0 → $10k MRR in 30 days. here is exactly how I did it 🧵👇',
    'my phone will not stop buzzing. send help.',
    'just a normal {weekday} for me',
    'they said the AI wrapper market was saturated 🤷‍♂️',
    'quit my 9-5 last month. best decision of my life.',
    'this is what happens when you stop overthinking and just ship',
    '100% organic. no paid ads. just vibes and consistency.',
    'reply "LARP" and I will DM you my exact playbook 📩',
    'ramen profitable? more like wagyu profitable 🥩',
    'people keep asking if this is real. yes. it is real. 😤',
    '{total} in the last {hours} and I have not even launched yet',
    '{count} sales while I was at the gym. passive income is undefeated.',
    'my landing page took 20 minutes. my bank account took notice.',
    'stop scrolling and start building. this could be you.',
    'cha-ching season is officially open 🔔',
    "didn't touch my laptop today and still made {total}",
    'building in public update: we are so back',
  ];

  LM.caption = function (st, total, hours) {
    const now = LM.nowDate(st);
    const t = LM.pick(Math.random, LM.CAPTIONS);
    const hrs = hours <= 1 ? 'hour' : hours < 24 ? `${hours} hours` : `${Math.round(hours / 24)} days`;
    return t
      .replace('{total}', '$' + Math.round(total).toLocaleString('en-US'))
      .replace('{hours}', hrs)
      .replace('{count}', String(st.rows.filter((r) => LM.rowCounts(st, r)).length))
      .replace('{weekday}', DOW_LONG[now.getDay()].toLowerCase());
  };
})(window.LM);
