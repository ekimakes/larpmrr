/* LarpMRR: iOS notification screenshot renderer (canvas, everything in points × 3).
   Every number in here was measured off real iOS 26 screenshots. */
(function (LM) {
  'use strict';

  // Pixels per point. Exports are always 3; slow phones preview at 2 or 1 while a
  // setting is being changed (see LM.render).
  let S = 3;
  // Screen sizes in points. Side margin, status bar and lock-screen buttons differ per phone.
  const DEVICES = {
    pro17: { w: 402, h: 874, margin: 14, safeTop: 62, statusCy: 33.5, timeX: 0.157, statusRight: 33, ctrl: 58, ctrlX: 76.5, ctrlY: 79.5, gap: 9 },
    max: { w: 440, h: 956, margin: 14, safeTop: 62, statusCy: 33.5, timeX: 0.155, statusRight: 36, ctrl: 58, ctrlX: 81, ctrlY: 79.5, gap: 9 },
    pro: { w: 393, h: 852, margin: 14, safeTop: 59, statusCy: 32, timeX: 0.157, statusRight: 32, ctrl: 58, ctrlX: 75, ctrlY: 78.7, gap: 9 },
    plus: { w: 430, h: 932, margin: 14, safeTop: 59, statusCy: 32, timeX: 0.155, statusRight: 35, ctrl: 58, ctrlX: 80, ctrlY: 78.7, gap: 9 },
    // iPhone 13 / 13 Pro, and the 14 and 12 that share its screen
    base: { w: 390, h: 844, margin: 10, safeTop: 47, statusCy: 26.5, timeX: 0.14, statusRight: 27.5, ctrl: 50, ctrlX: 71, ctrlY: 75, gap: 8 },
    // iPhone 13 Pro Max, 14 Plus, 12 Pro Max: the same family, wider (not measured, scaled up from the 13)
    max13: { w: 428, h: 926, margin: 10, safeTop: 47, statusCy: 26.5, timeX: 0.138, statusRight: 30.5, ctrl: 50, ctrlX: 76, ctrlY: 75, gap: 8 },
  };
  LM.DEVICES = DEVICES;
  LM.SCALE = 3;
  LM.device = (st) => DEVICES[st.screen.device] || DEVICES.pro17;

  const TEXT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", Inter, "Segoe UI", Roboto, system-ui, sans-serif';
  const DISP = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro", Inter, "Segoe UI", Roboto, system-ui, sans-serif';
  const font = (w, s, d) => `${w} ${s}px ${d ? DISP : TEXT}`;

  // Notification card, in points.
  const PADL = 14; // card edge to icon
  const ICON = 38;
  const TEXTX = 64.5; // card edge to text
  const PADR = 18; // text and time stamp to card edge
  const MIN_H = 65;
  const RADIUS = 24.5;
  const MAX_BODY = 4;
  // Headers follow the text size too. t1 / t2: title sizes (iOS Title 1 / Title 2).
  // b1 / b2: their baselines below the buttons' centre line. k: scale of the close
  // button and "Show less" pill (34pt at the default size). gap: pill to close button.
  const HEAD = {
    s: { k: 0.97, t2: 21, t1: 27, b2: 7.4, b1: 8.8, gap: 7.4 },
    m: { k: 1, t2: 22, t1: 28, b2: 7.8, b1: 9.1, gap: 7.7 },
    l: { k: 1.103, t2: 24, t1: 30, b2: 9.2, b1: 12.1, gap: 9.8 },
  };

  // Text sizes (iOS Dynamic Type) and the two line spacings iOS uses: tight is the
  // normal one; phones set to a language with tall letters space lines further apart.
  // pitch: baseline to baseline. pad: space above and below the text block.
  // base: top of the text block to the first baseline. time: size of the time stamp.
  const TYPE = {
    tight: {
      s: { size: 14, pitch: 17, pad: 12, base: 12.9, time: 12 },
      m: { size: 15, pitch: 18, pad: 12, base: 13.67, time: 13 },
      l: { size: 17, pitch: 20, pad: 12.2, base: 15.2, time: 15 },
    },
    loose: {
      s: { size: 14, pitch: 21.67, pad: 10.83, base: 14.5, time: 12 },
      m: { size: 15, pitch: 23, pad: 11, base: 15.6, time: 13 },
      l: { size: 17, pitch: 26, pad: 11, base: 17.6, time: 15 },
    },
  };
  function typeSpec(st) {
    const set = TYPE[st.screen.leading === 'loose' ? 'loose' : 'tight'];
    return set[st.screen.textSize] || set.m;
  }
  // The Bold Text accessibility setting pushes every weight up two steps.
  function weights(st) {
    return st.screen.bold
      ? { title: 800, body: 600, time: 500, header: 600, btn: 600 }
      : { title: 600, body: 400, time: 400, header: 400, btn: 400 };
  }

  const mk = LM.mk;
  const rrect = LM.rrect;
  const srect = LM.srect;
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- blur ----------
  let FILTER_OK = null;
  function filterOK() {
    if (FILTER_OK !== null) return FILTER_OK;
    try {
      const c = mk(24, 24);
      const x = c.getContext('2d');
      if (!('filter' in x)) return (FILTER_OK = false);
      x.filter = 'blur(3px)';
      x.fillStyle = '#000';
      x.fillRect(10, 10, 4, 4);
      FILTER_OK = x.getImageData(4, 12, 1, 1).data[3] > 0;
    } catch (e) {
      FILTER_OK = false;
    }
    return FILTER_OK;
  }

  function blurCanvas(src, r) {
    const w = src.width;
    const h = src.height;
    const out = mk(w, h);
    const o = out.getContext('2d');
    if (r <= 0.3) {
      o.drawImage(src, 0, 0);
      return out;
    }
    if (filterOK()) {
      // stretched underlay keeps the edges from fading to transparent
      const pad = Math.ceil(r * 2);
      const big = mk(w + pad * 2, h + pad * 2);
      const b = big.getContext('2d');
      b.drawImage(src, 0, 0, w, h, 0, 0, w + pad * 2, h + pad * 2);
      b.drawImage(src, pad, pad);
      o.filter = `blur(${r}px)`;
      o.drawImage(big, -pad, -pad);
      o.filter = 'none';
      return out;
    }
    // fallback for browsers without canvas filters: down-sample then up-sample
    let cur = src;
    let cw = w;
    let ch = h;
    let f = 1;
    while (f * 2 <= Math.max(1, r / 1.3) && cw > 2 && ch > 2) {
      const n = mk(Math.max(1, Math.round(cw / 2)), Math.max(1, Math.round(ch / 2)));
      const nc = n.getContext('2d');
      nc.imageSmoothingQuality = 'high';
      nc.drawImage(cur, 0, 0, n.width, n.height);
      cur = n;
      cw = n.width;
      ch = n.height;
      f *= 2;
    }
    while (cw * 2 < w) {
      const n = mk(cw * 2, ch * 2);
      const nc = n.getContext('2d');
      nc.imageSmoothingQuality = 'high';
      nc.drawImage(cur, 0, 0, n.width, n.height);
      cur = n;
      cw = n.width;
      ch = n.height;
    }
    o.imageSmoothingQuality = 'high';
    o.drawImage(cur, 0, 0, w, h);
    return out;
  }

  function saturate(canvas, sat, bright) {
    const c = canvas.getContext('2d');
    const d = c.getImageData(0, 0, canvas.width, canvas.height);
    const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const l = 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2];
      p[i] = (l + (p[i] - l) * sat) * bright;
      p[i + 1] = (l + (p[i + 1] - l) * sat) * bright;
      p[i + 2] = (l + (p[i + 2] - l) * sat) * bright;
    }
    c.putImageData(d, 0, 0);
    return d;
  }

  // ---------- background + glass layers (cached) ----------
  // Dark mode: liquid glass is nearly clear. It softens what is behind it a little
  // and bends it at the rim, so it needs a lightly blurred full-size copy.
  // Light mode: the glass is frosted, so it needs a heavily blurred, richer copy.
  const caches = {}; // one set of layers per render scale, so a quick preview doesn't evict the full-size one
  function layers(st, W, H, theme) {
    const cache = caches[S] || (caches[S] = { key: null });
    const wl = st.wall;
    const g = LM.clamp(wl.glass, 0, 100) / 100;
    const sigma = theme === 'light' ? 0 : 2.4 + 3.2 * g;
    // iOS darkens a bright wallpaper while notifications are open over it in dark mode
    const autoDim = theme === 'dark' && st.screen.layout !== 'lock';
    const key = [W, H, wl.id, wl.photoId || '', wl.focus, wl.blur, wl.dim, LM.wallReady(wl.id) ? 1 : 0, theme, sigma, autoDim].join('|');
    if (cache.key === key) {
      cache.hit = true;
      return cache;
    }
    cache.hit = false;

    const bg = mk(W * S, H * S);
    const b = bg.getContext('2d');
    b.setTransform(S, 0, 0, S, 0, 0);
    if (wl.id === 'photo' && wl.photoImg) LM.drawCover(b, wl.photoImg, W, H, wl.focus / 100);
    else LM.drawWallpaper(b, wl.id === 'photo' ? LM.DEFAULT_WALL.dark : wl.id, W, H);
    b.setTransform(1, 0, 0, 1, 0, 0);

    if (wl.blur > 0) {
      const small = mk(W, H);
      small.getContext('2d').drawImage(bg, 0, 0, W, H);
      const bl = blurCanvas(small, wl.blur);
      b.imageSmoothingQuality = 'high';
      b.drawImage(bl, 0, 0, W * S, H * S);
    }
    if (wl.dim > 0) {
      b.fillStyle = `rgba(0,0,0,${wl.dim / 100})`;
      b.fillRect(0, 0, bg.width, bg.height);
    }
    if (autoDim) {
      // just enough to bring the bright parts down to about half brightness (128 of 255);
      // a wallpaper that is already dark is left alone
      const tiny = mk(24, 52);
      const tc = tiny.getContext('2d');
      tc.drawImage(bg, 0, 0, 24, 52);
      const d = tc.getImageData(0, 0, 24, 52).data;
      const lums = [];
      for (let i = 0; i < d.length; i += 4) lums.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
      lums.sort((x, y) => x - y);
      const bright = lums[Math.floor(lums.length * 0.9)];
      const a = LM.clamp(1 - 128 / Math.max(1, bright), 0, 0.5);
      if (a > 0.01) {
        b.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`;
        b.fillRect(0, 0, bg.width, bg.height);
      }
    }

    cache.key = key;
    cache.bg = bg;
    cache.frost = cache.frostData = cache.clear = cache.clearData = null;
    cache.panels = new Map(); // finished glass panels, reused while the wallpaper stays the same
    cache.panelBytes = 0;
    if (theme === 'light') {
      const gw = Math.round(W / 2);
      const gh = Math.round(H / 2);
      const small = mk(gw, gh);
      const sc = small.getContext('2d');
      sc.imageSmoothingQuality = 'high';
      sc.drawImage(bg, 0, 0, gw, gh);
      cache.frost = blurCanvas(small, 14);
      cache.frostData = saturate(cache.frost, 1.55, 1.0);
    } else {
      // blur at half size (same look, a quarter of the work), then scale back up
      const half = mk(Math.round((W * S) / 2), Math.round((H * S) / 2));
      const hc = half.getContext('2d');
      hc.imageSmoothingQuality = 'high';
      hc.drawImage(bg, 0, 0, half.width, half.height);
      const soft = blurCanvas(half, (sigma * S) / 2);
      const clear = mk(W * S, H * S);
      const cc = clear.getContext('2d', { willReadFrequently: true });
      cc.imageSmoothingQuality = 'high';
      cc.drawImage(soft, 0, 0, clear.width, clear.height);
      cache.clear = clear;
      cache.clearData = cc.getImageData(0, 0, clear.width, clear.height).data;
    }
    return cache;
  }
  LM.invalidateLayers = () => Object.keys(caches).forEach((k) => (caches[k].key = null));

  // ---------- color helpers ----------
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hslToRgb(h, s, l) {
    if (s === 0) return [l * 255, l * 255, l * 255].map(Math.round);
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const f = (t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255));
  }
  function sampleFrost(env, x, y) {
    const g = env.L.frost;
    const gx = LM.clamp(Math.round((x / env.W) * g.width), 0, g.width - 1);
    const gy = LM.clamp(Math.round((y / env.H) * g.height), 0, g.height - 1);
    const i = (gy * g.width + gx) * 4;
    const d = env.L.frostData.data;
    return [d[i], d[i + 1], d[i + 2]];
  }
  // Light-mode "vibrancy": tinted ink that picks up the colour behind the glass.
  function vibrant(env, x, y, light, satBoost, alpha) {
    const [h, s] = rgbToHsl(...sampleFrost(env, x, y));
    const rgb = hslToRgb(h, Math.min(1, s * satBoost + 0.1), light);
    return `rgba(${rgb.join(',')},${alpha == null ? 1 : alpha})`;
  }

  function palette(theme, g) {
    if (theme === 'light') {
      return {
        title: 'rgba(0,6,14,0.97)',
        body: 'rgba(0,8,20,0.97)',
        time: null, // vibrant, picked per card
        tint: `rgba(255,255,255,${0.46 + 0.46 * g})`,
        btnTint: 'rgba(255,255,255,0.55)',
        ctrlTint: 'rgba(70,70,76,0.36)',
        badge: '#FFFFFF',
        badgeInk: '#4E4E4E',
      };
    }
    return {
      title: '#FFFFFF',
      body: '#FFFFFF',
      time: 'rgba(255,255,255,0.431)', // plus a little added light, see drawCard
      add: 8 + 30 * g, // how much the glass lifts a dark background behind it (0..255)
      badge: '#FEFEFE',
      badgeInk: '#4E4E4E',
    };
  }

  // ---------- glass ----------
  // A soft shadow that only shows outside the shape (the glass itself stays clean).
  function dropShadow(env, x, y, w, h, r, color, blur, dy) {
    const { ctx } = env;
    ctx.save();
    const outside = new Path2D();
    outside.rect(-60, -60, env.W + 120, env.H + 120);
    srect(outside, x, y, w, h, r);
    ctx.clip(outside, 'evenodd');
    ctx.shadowColor = color;
    ctx.shadowBlur = blur * S;
    ctx.shadowOffsetY = dy * S;
    srect(ctx, x, y, w, h, r);
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();
  }

  // The bright hairline liquid glass catches along its rim, strongest top and bottom.
  function rim(env, x, y, w, h, r, top, mid, bot) {
    const { ctx } = env;
    const lw = 0.6;
    ctx.save();
    srect(ctx, x + lw / 2, y + lw / 2, w - lw, h - lw, Math.max(0, r - lw / 2));
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    const e = Math.min(0.42, 9 / h);
    g.addColorStop(0, `rgba(255,255,255,${top})`);
    g.addColorStop(e, `rgba(255,255,255,${mid})`);
    g.addColorStop(1 - e, `rgba(255,255,255,${mid})`);
    g.addColorStop(1, `rgba(255,255,255,${bot})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.restore();
  }

  // Light mode: frosted panel.
  function frostPanel(env, x, y, w, h, r, o) {
    const { ctx, pal } = env;
    if (!o.noShadow) dropShadow(env, x, y, w, h, r, 'rgba(0,0,0,0.09)', 16, 3);
    ctx.save();
    srect(ctx, x, y, w, h, r);
    ctx.clip();
    const m = ctx.getTransform();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(env.L.frost, 0, 0, env.W * S, env.H * S);
    ctx.setTransform(m);
    ctx.fillStyle = o.tint || pal.tint;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    rim(env, x, y, w, h, r, 0.9, 0.35, 0.75);
  }

  const KINDS = {
    // band: how far in from the rim the glass bends light (pt). depth: how far it
    // reaches outward for what it shows at the very edge (pt). lift: extra brightness
    // on top of the wallpaper setting. glow: light gathered along top / bottom edge.
    card: { band: 8, depth: 11, lift: 0, glowTop: 9, glowBottom: 12, rim: [0.5, 0.13, 0.4] },
    ghost: { band: 8, depth: 11, lift: 7, glowTop: 0, glowBottom: 26, rim: [0.2, 0.13, 0.46] },
    button: { band: 11, depth: 14, lift: -3, glowTop: 12, glowBottom: 16, rim: [0.5, 0.26, 0.48] },
    lens: { band: 17, depth: 20, lift: -6, glowTop: 10, glowBottom: 14, rim: [0.5, 0.3, 0.5] },
  };

  // Dark mode: clear liquid glass. Worked out pixel by pixel: inside the rim band each
  // pixel shows the wallpaper from further out, which is what makes the edge look thick.
  function clearPanel(env, x, y, w, h, r, o) {
    const { ctx, L, pal } = env;
    const K = KINDS[o.kind] || KINDS.card;
    const src = L.clearData;
    const GW = L.clear.width;
    const GH = L.clear.height;
    r = Math.min(r, w / 2, h / 2);
    const X0 = Math.max(0, Math.floor(x * S) - 1);
    const Y0 = Math.max(0, Math.floor(y * S) - 1);
    const X1 = Math.min(GW, Math.ceil((x + w) * S) + 1);
    const Y1 = Math.min(GH, Math.ceil((y + h) * S) + 1);
    const PW = X1 - X0;
    const PH = Y1 - Y0;
    if (PW <= 0 || PH <= 0) return;

    dropShadow(env, x, y, w, h, r, 'rgba(0,0,0,0.16)', 9, 2.5);

    // The glass only depends on where the panel sits over the wallpaper, so a panel
    // that hasn't moved (typing in a field, say) is reused instead of recomputed.
    const add = Math.max(0, pal.add + K.lift);
    const pkey = [x, y, w, h, r, o.kind || 'card', add].join(',');
    const ready = L.panels.get(pkey);
    if (ready) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(ready, X0, Y0);
      ctx.restore();
      rim(env, x, y, w, h, r, K.rim[0], K.rim[1], K.rim[2]);
      return;
    }

    const img = new ImageData(PW, PH);
    const out = img.data;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const hx = w / 2 - r;
    const hy = h / 2 - r;
    const B = Math.min(K.band, Math.min(w, h) / 2);
    const D = K.depth * S;
    const G = 3.4;
    const maxX = GW - 1.001;
    const maxY = GH - 1.001;
    for (let j = 0; j < PH; j++) {
      const dy = (Y0 + j + 0.5) / S - cy;
      const qy = Math.abs(dy) - hy;
      const sy = dy < 0 ? -1 : 1;
      let o4 = j * PW * 4;
      for (let i = 0; i < PW; i++, o4 += 4) {
        const dx = (X0 + i + 0.5) / S - cx;
        const qx = Math.abs(dx) - hx;
        let dist;
        let nx;
        let ny;
        if (qx > 0 && qy > 0) {
          const len = Math.sqrt(qx * qx + qy * qy);
          dist = len - r;
          nx = ((dx < 0 ? -1 : 1) * qx) / len;
          ny = (sy * qy) / len;
        } else if (qx > qy) {
          dist = qx - r;
          nx = dx < 0 ? -1 : 1;
          ny = 0;
        } else {
          dist = qy - r;
          nx = 0;
          ny = sy;
        }
        if (dist > 1) continue;
        const din = dist < 0 ? -dist : 0;
        let rr;
        let gg;
        let bb;
        if (din >= B) {
          const k = ((Y0 + j) * GW + X0 + i) * 4;
          rr = src[k];
          gg = src[k + 1];
          bb = src[k + 2];
        } else {
          const t = 1 - din / B;
          const disp = D * t * t;
          let fx = X0 + i + nx * disp;
          let fy = Y0 + j + ny * disp;
          fx = fx < 0 ? 0 : fx > maxX ? maxX : fx;
          fy = fy < 0 ? 0 : fy > maxY ? maxY : fy;
          const ix = fx | 0;
          const iy = fy | 0;
          const tx = fx - ix;
          const ty = fy - iy;
          const k00 = (iy * GW + ix) * 4;
          const k01 = k00 + GW * 4;
          const w00 = (1 - tx) * (1 - ty);
          const w10 = tx * (1 - ty);
          const w01 = (1 - tx) * ty;
          const w11 = tx * ty;
          rr = src[k00] * w00 + src[k00 + 4] * w10 + src[k01] * w01 + src[k01 + 4] * w11;
          gg = src[k00 + 1] * w00 + src[k00 + 5] * w10 + src[k01 + 1] * w01 + src[k01 + 5] * w11;
          bb = src[k00 + 2] * w00 + src[k00 + 6] * w10 + src[k01 + 2] * w01 + src[k01 + 6] * w11;
        }
        let lift = add;
        if (din < G && ny !== 0) {
          const u = 1 - din / G;
          lift += (ny < 0 ? K.glowTop : K.glowBottom) * Math.abs(ny) * u * u;
        }
        // a thin white veil: the full lift over black, tapering to nothing over white
        // (measured: +23 over a background of 33, +14 over 122)
        out[o4] = rr + (lift * (255 - rr)) / 222;
        out[o4 + 1] = gg + (lift * (255 - gg)) / 222;
        out[o4 + 2] = bb + (lift * 1.04 * (255 - bb)) / 222;
        out[o4 + 3] = 255;
      }
    }

    const pc = mk(PW, PH);
    const tc = pc.getContext('2d');
    tc.putImageData(img, 0, 0);
    // trim to the exact shape, with clean anti-aliased edges
    tc.globalCompositeOperation = 'destination-in';
    tc.setTransform(S, 0, 0, S, -X0, -Y0);
    srect(tc, x, y, w, h, r);
    tc.fillStyle = '#000';
    tc.fill();
    tc.setTransform(1, 0, 0, 1, 0, 0);
    tc.globalCompositeOperation = 'source-over';

    // keep it for next time, within about 48 MB
    if (L.panelBytes + PW * PH * 4 > 48e6) {
      L.panels.clear();
      L.panelBytes = 0;
    }
    L.panels.set(pkey, pc);
    L.panelBytes += PW * PH * 4;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(pc, X0, Y0);
    ctx.restore();
    rim(env, x, y, w, h, r, K.rim[0], K.rim[1], K.rim[2]);
  }

  // Panels are always given in screen points (no transform on the context).
  function glassPanel(env, x, y, w, h, r, o) {
    o = o || {};
    if (env.theme === 'light') frostPanel(env, x, y, w, h, r, o);
    else clearPanel(env, x, y, w, h, r, o);
  }

  // ---------- text layout ----------
  // iOS draws emoji about a fifth larger than the letters around them (a browser
  // draws them the same size), so emoji are measured and drawn on their own.
  const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
  const EMOJI_SCALE = 1.23;
  const EMOJI_ADV = 0.975; // they take a touch less room than their size suggests
  let segmenter = null;
  function clusters(str) {
    if (segmenter === null) {
      segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : false;
    }
    return segmenter ? Array.from(segmenter.segment(str), (g) => g.segment) : Array.from(str);
  }
  const runCache = new Map();
  function textRuns(str) {
    let r = runCache.get(str);
    if (r) return r;
    r = [];
    if (!EMOJI_RE.test(str)) {
      r.push({ t: str, e: false });
    } else {
      let buf = '';
      for (const c of clusters(str)) {
        if (EMOJI_RE.test(c)) {
          if (buf) r.push({ t: buf, e: false });
          buf = '';
          r.push({ t: c, e: true });
        } else {
          buf += c;
        }
      }
      if (buf) r.push({ t: buf, e: false });
    }
    if (runCache.size > 3000) runCache.clear();
    runCache.set(str, r);
    return r;
  }
  // Always set fonts for notification text through here so emoji know the size.
  function setFont(ctx, weight, size) {
    ctx.font = font(weight, size);
    ctx.lmFont = { weight, size };
  }
  function textW(ctx, str) {
    const rs = textRuns(str);
    if (rs.length === 1 && !rs[0].e) return ctx.measureText(str).width;
    const f = ctx.lmFont;
    let w = 0;
    for (const r of rs) {
      if (!r.e) {
        w += ctx.measureText(r.t).width;
      } else {
        ctx.font = font(f.weight, f.size * EMOJI_SCALE);
        w += ctx.measureText(r.t).width * EMOJI_ADV;
        ctx.font = font(f.weight, f.size);
      }
    }
    return w;
  }
  function fillT(ctx, str, x, y) {
    const rs = textRuns(str);
    if (rs.length === 1 && !rs[0].e) {
      ctx.fillText(str, x, y);
      return;
    }
    const f = ctx.lmFont;
    for (const r of rs) {
      if (!r.e) {
        ctx.fillText(r.t, x, y);
        x += ctx.measureText(r.t).width;
      } else {
        ctx.font = font(f.weight, f.size * EMOJI_SCALE);
        const w = ctx.measureText(r.t).width;
        ctx.fillText(r.t, x + w * 0.02, y + f.size * 0.09);
        x += w * EMOJI_ADV;
        ctx.font = font(f.weight, f.size);
      }
    }
  }

  function wrapSegs(ctx, segs, maxW, maxLines) {
    const toks = [];
    for (const sg of segs) {
      for (const part of sg.text.split(/(\n| +)/)) {
        if (!part) continue;
        if (part === '\n') toks.push({ br: true });
        else if (/^ +$/.test(part)) toks.push({ space: true, redact: sg.redact });
        else toks.push({ text: part, redact: sg.redact });
      }
    }
    const spaceW = textW(ctx, ' ');
    const lines = [];
    let cur = [];
    let x = 0;
    let pending = null;
    const flush = () => {
      lines.push({ items: cur, w: x });
      cur = [];
      x = 0;
      pending = null;
    };
    for (const t of toks) {
      if (t.br) {
        flush();
        continue;
      }
      if (t.space) {
        if (cur.length) pending = t;
        continue;
      }
      const w = textW(ctx, t.text);
      if (cur.length && x + (pending ? spaceW : 0) + w > maxW) {
        flush();
      } else if (pending) {
        cur.push({ text: ' ', x, w: spaceW, redact: pending.redact, space: true });
        x += spaceW;
      }
      pending = null;
      if (w > maxW) {
        // one enormous word: break it by characters
        let chunk = '';
        for (const ch of Array.from(t.text)) {
          if (x + textW(ctx, chunk + ch) > maxW && (chunk || cur.length)) {
            if (chunk) {
              const cw = textW(ctx, chunk);
              cur.push({ text: chunk, x, w: cw, redact: t.redact });
              x += cw;
            }
            flush();
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        if (chunk) {
          const cw = textW(ctx, chunk);
          cur.push({ text: chunk, x, w: cw, redact: t.redact });
          x += cw;
        }
        continue;
      }
      cur.push({ text: t.text, x, w, redact: t.redact });
      x += w;
    }
    if (cur.length || !lines.length) flush();
    if (lines.length > 1 && lines.length <= maxLines) avoidOrphan(lines, spaceW, maxW);
    if (lines.length > maxLines) {
      const keep = lines.slice(0, maxLines);
      ellipsize(ctx, keep[maxLines - 1], maxW);
      return keep;
    }
    return lines;
  }

  // iOS will not leave one word alone on the last line: it pulls the word before it
  // down too ("...payout has / been initiated", never "...payout has been / initiated").
  function avoidOrphan(lines, spaceW, maxW) {
    const last = lines[lines.length - 1];
    const prev = lines[lines.length - 2];
    const words = (l) => l.items.filter((it) => !it.space);
    if (words(last).length !== 1 || words(prev).length < 3) return;
    const moved = prev.items[prev.items.length - 1];
    if (!moved || moved.space || moved.w + spaceW + last.w > maxW) return;
    prev.items.pop();
    while (prev.items.length && prev.items[prev.items.length - 1].space) prev.items.pop();
    const tail = prev.items[prev.items.length - 1];
    prev.w = tail ? tail.x + tail.w : 0;
    const first = last.items[0];
    const shift = moved.w + spaceW;
    for (const it of last.items) it.x += shift;
    const join = moved.redact && first && first.redact === moved.redact ? moved.redact : null;
    last.items.unshift({ text: moved.text, x: 0, w: moved.w, redact: moved.redact }, { text: ' ', x: moved.w, w: spaceW, redact: join, space: true });
    last.w += shift;
  }

  function ellipsize(ctx, line, maxW) {
    const ell = '…';
    const ew = textW(ctx, ell);
    const items = line.items;
    while (items.length) {
      const it = items[items.length - 1];
      if (it.space) {
        items.pop();
        continue;
      }
      if (it.x + it.w + ew <= maxW) break;
      const chars = Array.from(it.text);
      if (chars.length <= 1) {
        items.pop();
        continue;
      }
      chars.pop();
      it.text = chars.join('');
      it.w = textW(ctx, it.text);
    }
    const last = items[items.length - 1];
    items.push({ text: ell, x: last ? last.x + last.w : 0, w: ew, redact: null });
  }

  function shouldRedact(env, kind) {
    const r = env.st.redact;
    if (!kind || r.mode === 'none') return false;
    return (kind === 'name' && r.names) || (kind === 'app' && r.app);
  }

  // Draws one laid-out line and records where names landed (in screen points).
  function drawLine(env, line, x0, baseline, size, card, tag) {
    const { ctx } = env;
    let run = null;
    let n = 0;
    const close = () => {
      if (!run) return;
      const lx = x0 + run.x1;
      const ly = baseline - size * 0.8;
      const [sx, sy] = card.toScreen(lx, ly);
      env.red.push({
        x: sx, y: sy, w: run.x2 - run.x1, h: size * 1.02, size,
        key: `${card.key}:${tag}:${n++}`, kind: run.kind,
      });
      run = null;
    };
    for (const it of line.items) {
      fillT(ctx, it.text, x0 + it.x, baseline);
      if (shouldRedact(env, it.redact)) {
        if (run && run.kind === it.redact) {
          if (!it.space) run.x2 = it.x + it.w;
        } else {
          close();
          if (!it.space) run = { kind: it.redact, x1: it.x, x2: it.x + it.w };
        }
      } else {
        close();
      }
    }
    close();
  }

  // ---------- notification card ----------
  function measureCard(env, row, cw) {
    const { ctx, st } = env;
    const T = typeSpec(st);
    const Wt = weights(st);
    const tpl = LM.template(st, row);
    const bodyW = cw - TEXTX - PADR;
    const title = LM.fill(tpl.title, row, st);
    const subtitle = tpl.subtitle ? LM.fill(tpl.subtitle, row, st) : null;
    const body = LM.fill(tpl.body, row, st);
    setFont(ctx, Wt.body, T.size);
    const bodyLines = body.length ? wrapSegs(ctx, body, bodyW, MAX_BODY) : [];
    let subLines = null;
    if (subtitle && subtitle.length) {
      setFont(ctx, Wt.title, T.size);
      subLines = wrapSegs(ctx, subtitle, bodyW, 1);
    }
    const n = 1 + (subLines ? subLines.length : 0) + bodyLines.length;
    // short cards never go below the minimum height; their text sits centred in it
    const h = Math.max(MIN_H, n * T.pitch + T.pad * 2);
    return {
      row, title, subLines, bodyLines, bodyW, T, Wt, h,
      b0: (h - n * T.pitch) / 2 + T.base,
      timeBase: T.pad + T.base, // the time stamp stays put when the text is centred
      time: LM.timeLabel(row, st),
    };
  }

  function drawBadge(env, right, top, count) {
    const { ctx, pal } = env;
    const label = count > 99 ? '99+' : String(count);
    ctx.save();
    ctx.font = font(600, 13);
    const h = 18.3;
    const w = Math.max(h, ctx.measureText(label).width + 10.2);
    ctx.shadowColor = 'rgba(0,0,0,0.2)';
    ctx.shadowBlur = 2.5 * S;
    ctx.shadowOffsetY = 0.5 * S;
    rrect(ctx, right - w, top, w, h, h / 2);
    ctx.fillStyle = pal.badge;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = pal.badgeInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, right - w / 2, top + h / 2 + 4.6);
    ctx.restore();
  }

  // x, y are the top-left of the visible card.
  function drawCard(env, row, x, y, cw, m, o) {
    o = o || {};
    const { ctx, pal, st } = env;
    const card = { key: row.id, toScreen: (lx, ly) => [x + lx, y + ly] };
    glassPanel(env, x, y, cw, m.h, RADIUS, { kind: 'card' });

    ctx.save();
    ctx.translate(x, y);
    const iy = (m.h - ICON) / 2 + 0.3;
    LM.drawIcon(ctx, row.provider, PADL, iy, ICON, st);
    if (o.badge) drawBadge(env, PADL + ICON + 3.7, iy - 4.3, o.badge);

    const T = m.T;
    ctx.textBaseline = 'alphabetic';
    ctx.font = font(m.Wt.time, T.time);
    ctx.textAlign = 'right';
    const [tx, ty] = card.toScreen(cw - PADR - 20, m.timeBase);
    ctx.fillStyle = pal.time || vibrant(env, tx, ty, 0.42, 0.33, 0.92);
    ctx.fillText(m.time, cw - PADR, m.timeBase);
    if (env.theme !== 'light') {
      // dark mode time stamps are "vibrant": partly see-through white that also adds light
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgb(33,33,33)';
      ctx.fillText(m.time, cw - PADR, m.timeBase);
      ctx.globalCompositeOperation = 'source-over';
    }
    const timeW = ctx.measureText(m.time).width;
    ctx.textAlign = 'left';

    setFont(ctx, m.Wt.title, T.size);
    ctx.fillStyle = pal.title;
    const tl = wrapSegs(ctx, m.title, cw - PADR - timeW - 8 - TEXTX, 1);
    drawLine(env, tl[0], TEXTX, m.b0, T.size, card, 't');

    let ln = 1;
    const lineY = (n) => m.b0 + T.pitch * n;
    if (m.subLines) {
      for (const l of m.subLines) drawLine(env, l, TEXTX, lineY(ln++), T.size, card, 's' + ln);
    }
    setFont(ctx, m.Wt.body, T.size);
    ctx.fillStyle = pal.body;
    for (const l of m.bodyLines) drawLine(env, l, TEXTX, lineY(ln++), T.size, card, 'b' + ln);
    ctx.restore();
  }

  // Only draw the edges of cards behind the front one. Drawing their text
  // through the glass also lets redactions spill onto neighbouring cards.
  function drawBacks(env, x, y, width, height, count) {
    for (let k = count; k >= 1; k--) {
      glassPanel(env, x + 10.5 * k, y + 8 * k, width - 21 * k, height, RADIUS, { kind: 'ghost' });
    }
  }

  // Measure once, keeping the newest complete cards that fit. The lock screen
  // aligns the same layout to the bottom of the available space.
  function drawList(env, rows, start, limit, bottomAligned = false) {
    const { margin, gap } = env.dev;
    const cw = env.W - 2 * margin;
    const cards = [];
    let height = 0;
    for (const row of rows) {
      const m = measureCard(env, row, cw);
      const y = cards.length ? height + gap : 0;
      if (y + m.h > limit - start) break;
      cards.push({ row, m, y });
      height = y + m.h;
    }
    if (!cards.length) return start;
    const hidden = rows.length - cards.length;
    const backs = env.st.screen.pile ? Math.min(2, hidden, Math.floor((limit - start - height) / 8)) : 0;
    height += backs * 8;
    const top = bottomAligned ? limit - height : start;
    const last = cards[cards.length - 1];
    drawBacks(env, margin, top + last.y, cw, last.m.h, backs);
    for (const { row, m, y } of cards) {
      drawCard(env, row, margin, top + y, cw, m);
    }
    env.top = Math.min(env.top, top);
    env.bottom = Math.max(env.bottom, top + height);
    return top + height;
  }

  // Notification Centre: one stack per app, newest on top, older ones peeking out below.
  function drawStacks(env, rows, y0, limit) {
    const { st, dev } = env;
    const cw = env.W - dev.margin * 2;
    const groups = [];
    for (const r of rows) {
      let g = groups.find((v) => v.key === r.provider);
      if (!g) groups.push((g = { key: r.provider, rows: [] }));
      g.rows.push(r);
    }
    const override = parseInt(st.screen.badge, 10);
    let y = y0;
    let bottom = y0;
    let drawn = 0;
    groups.forEach((g, gi) => {
      const front = g.rows[0];
      const m = measureCard(env, front, cw);
      const count = gi === 0 && override > 0 ? override : g.rows.length;
      const under = count >= 3 ? 2 : count === 2 ? 1 : 0;
      const end = y + m.h + under * 8;
      if (drawn && end > limit) return;
      drawBacks(env, dev.margin, y, cw, m.h, under);
      drawCard(env, front, dev.margin, y, cw, m, { badge: count > 1 ? count : 0 });
      drawn++;
      bottom = end;
      y = end + env.dev.gap;
    });
    if (drawn) {
      env.top = Math.min(env.top, y0);
      env.bottom = Math.max(env.bottom, bottom);
    }
    return bottom;
  }

  // Sample the cached wallpaper behind each label. A bright photo can have
  // a dark bottom (or vice versa), regardless of the alert theme.
  function wallpaperInk(env, x, y, width, height) {
    const { ctx, L, W, H } = env;
    const image = L.frost || L.clear;
    const pixels = L.frostData ? L.frostData.data : L.clearData;
    let sum = 0;
    for (let row = 0; row < 3; row++) {
      const py = Math.floor((y + (row + 0.5) * height / 3) * image.height / H);
      for (let col = 0; col < 12; col++) {
        const px = Math.floor((x + (col + 0.5) * width / 12) * image.width / W);
        const i = (py * image.width + px) * 4;
        sum += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
      }
    }
    const dark = sum / 36 > 155;
    ctx.fillStyle = ctx.strokeStyle = dark ? '#19191c' : '#fff';
    ctx.shadowColor = dark ? 'rgba(255,255,255,0.38)' : 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = 3 * S;
    return dark;
  }

  // ---------- header bits ----------
  function buttonInk(env, x, y) {
    return env.theme === 'light' ? vibrant(env, x, y, 0.47, 0.75) : '#FFFFFF';
  }

  function closeButton(env, cy) {
    const { ctx, W, dev, pal } = env;
    const k = env.head.k;
    const d = env.btn;
    const cx = W - dev.margin - d / 2;
    glassPanel(env, cx - d / 2, cy - d / 2, d, d, d / 2, { kind: 'button', tint: pal.btnTint, noShadow: true });
    ctx.save();
    ctx.strokeStyle = buttonInk(env, cx, cy);
    ctx.lineWidth = 2 * k;
    ctx.lineCap = 'round';
    const a = 4.67 * k;
    ctx.beginPath();
    ctx.moveTo(cx - a, cy - a);
    ctx.lineTo(cx + a, cy + a);
    ctx.moveTo(cx + a, cy - a);
    ctx.lineTo(cx - a, cy + a);
    ctx.stroke();
    ctx.restore();
    return cx - d / 2;
  }

  function headerTitle(env, text, x, baseline, size, maxW) {
    const { ctx } = env;
    ctx.save();
    ctx.font = font(weights(env.st).header, size, true);
    wallpaperInk(env, x, baseline - size, Math.min(maxW, ctx.measureText(text).width), size);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    let t = text;
    while (t.length > 1 && ctx.measureText(t).width > maxW) t = t.slice(0, -1);
    if (t !== text) t = t.trimEnd() + '…';
    ctx.fillText(t, x, baseline);
    ctx.restore();
  }

  // "App name   [v Show less] (x)" above an opened group. cy: centre line of the buttons.
  function drawGroupHeader(env, title, cy) {
    const { ctx, pal, dev } = env;
    const Wt = weights(env.st);
    const k = env.head.k;
    const d = env.btn;
    const size = typeSpec(env.st).time;
    const left = closeButton(env, cy);
    const label = 'Show less';
    ctx.save();
    ctx.font = font(Wt.btn, size);
    const tw = ctx.measureText(label).width;
    ctx.restore();
    const pw = 34.1 * k + tw + 12.2 * k;
    const px = left - env.head.gap - pw;
    glassPanel(env, px, cy - d / 2, pw, d, d / 2, { kind: 'button', tint: pal.btnTint, noShadow: true });
    ctx.save();
    const ink = buttonInk(env, px + pw / 2, cy);
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = 2 * k;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const chx = px + 17.67 * k;
    const chy = cy + 0.5 * k;
    ctx.beginPath();
    ctx.moveTo(chx - 5.67 * k, chy - 2.67 * k);
    ctx.lineTo(chx, chy + 2.67 * k);
    ctx.lineTo(chx + 5.67 * k, chy - 2.67 * k);
    ctx.stroke();
    ctx.font = font(Wt.btn, size);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, px + 34.1 * k, cy + (4 * size) / 13);
    ctx.restore();
    const x = dev.margin + 10;
    headerTitle(env, title, x, cy + env.head.b2, env.head.t2, px - x - 10);
    env.top = Math.min(env.top, cy - d / 2);
  }

  function drawCentreHeader(env, title, cy) {
    const left = closeButton(env, cy);
    const x = env.dev.margin + 10;
    headerTitle(env, title, x, cy + env.head.b1, env.head.t1, left - x - 10);
    env.top = Math.min(env.top, cy - env.btn / 2);
  }

  // ---------- status bar ----------
  function personGlyph(ctx, x, y, k) {
    ctx.beginPath();
    ctx.arc(x, y - 3.6 * k, 3.1 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 5.6 * k, y + 5.6 * k);
    ctx.quadraticCurveTo(x - 5.6 * k, y + 0.4 * k, x, y + 0.4 * k);
    ctx.quadraticCurveTo(x + 5.6 * k, y + 0.4 * k, x + 5.6 * k, y + 5.6 * k);
    ctx.closePath();
    ctx.fill();
  }

  function drawCarrier(env) {
    const { ctx, W, dev, st } = env;
    let name = (st.screen.carrier || '').trim();
    if (!name) return;
    const x = dev.statusRight;
    const maxWidth = W / 2 - 62 - x;
    ctx.save();
    ctx.font = font(st.screen.bold ? 700 : 500, 15);
    ctx.textAlign = 'left';
    if (ctx.measureText(name).width > maxWidth) {
      const letters = clusters(name);
      do {
        letters.pop();
        name = letters.join('').trimEnd() + '…';
      } while (letters.length && ctx.measureText(name).width > maxWidth);
    }
    wallpaperInk(env, x, dev.statusCy - 8, ctx.measureText(name).width, 16);
    ctx.fillText(name, x, dev.statusCy + 5.2);
    ctx.restore();
  }

  // Apple iPhone User Guide, Lock status icon. The shackle has straight
  // sides below its arch. Fill it with the body to avoid a seam at 1×.
  function drawPadlock(env) {
    const { ctx, W, dev } = env;
    // Keep the top of the body on a pixel boundary at export resolution.
    const x = W / 2 + 0.125;
    const y = Math.floor(dev.statusCy * S) / S;
    wallpaperInk(env, x - 7, y - 10, 14, 20);
    const top = y - 5 / 3;
    const arch = y - 4.625;
    const outer = 5.04;
    const inner = 3.29;
    rrect(ctx, x - 6.625, top, 13.25, 11.25, 1.8);
    ctx.moveTo(x - outer, top);
    ctx.arc(x, arch, outer, Math.PI, 2 * Math.PI);
    ctx.lineTo(x + outer, top);
    ctx.lineTo(x + inner, top);
    ctx.arc(x, arch, inner, 0, Math.PI, true);
    ctx.lineTo(x - inner, top);
    ctx.closePath();
    ctx.fill();
  }

  function drawStatusBar(env) {
    const { ctx, W, st, dev } = env;
    const sc = st.screen;
    const cy = dev.statusCy;
    ctx.save();
    ctx.font = font(600, 17);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (sc.layout === 'lock') {
      drawCarrier(env);
      drawPadlock(env);
    } else {
      const tstr = LM.clock(LM.nowDate(st));
      const tcx = W * dev.timeX;
      wallpaperInk(env, tcx - 24, cy - 8, 48, 16);
      ctx.fillText(tstr, tcx, cy + 6.2);
      if (sc.focus) {
        const tw = ctx.measureText(tstr).width;
        personGlyph(ctx, tcx + tw / 2 + 9, cy + 0.6, 1);
      }
    }

    const right = W - dev.statusRight;
    // Keep the percentage legible on bright photos and at low charge.
    const bw = 25.5;
    const bh = 12.5;
    const level = LM.clamp(Math.round(sc.battery), 1, 100);
    const bx = right - bw - 2.6;
    const low = level <= 20;
    const dark = wallpaperInk(env, right - 80, cy - 8, 80, 16);
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.translate(bx, cy - bh / 2);
    ctx.fillStyle = dark ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.55)';
    rrect(ctx, bw + 1, 4, 1.8, 4.5, 0.9);
    ctx.fill();
    rrect(ctx, 0, 0, bw, bh, 4);
    ctx.clip();
    ctx.fillStyle = low || dark ? 'rgba(30,30,32,0.66)' : 'rgba(255,255,255,0.62)';
    ctx.fillRect(0, 0, bw, bh);
    ctx.fillStyle = low ? '#FF453A' : dark ? '#19191c' : '#FFFFFF';
    ctx.fillRect(0, 0, Math.max(1.5, bw * level / 100), bh);
    ctx.fillStyle = low || dark ? '#FFFFFF' : '#19191c';
    ctx.font = font(700, level === 100 ? 9.5 : 11);
    ctx.fillText(String(level), bw / 2, bh / 2 + 3.9);
    ctx.restore();

    // wifi: three rings and a wedge
    const wx = bx - 7 - 8;
    const wy = cy + 5;
    const a0 = -Math.PI * 0.75;
    const a1 = -Math.PI * 0.25;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.3;
    [9.6, 5.9].forEach((r) => {
      ctx.beginPath();
      ctx.arc(wx, wy, r, a0 + 0.08, a1 - 0.08);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(wx, wy + 0.6);
    ctx.arc(wx, wy, 3.4, a0, a1);
    ctx.closePath();
    ctx.lineWidth = 1.2;
    ctx.lineJoin = 'round';
    ctx.fill();
    ctx.stroke();

    // signal bars
    const bars = [4.2, 6.6, 9, 11.4];
    const barW = 3;
    const barGap = 1.75;
    let sx = wx - 8.5 - 6.5 - (barW * 4 + barGap * 3);
    const base = cy + 5.6;
    bars.forEach((h) => {
      rrect(ctx, sx, base - h, barW, h, 0.9);
      ctx.fill();
      sx += barW + barGap;
    });
    ctx.restore();
  }

  // ---------- lock screen bits ----------
  // Flashlight and camera glyphs, drawn white with see-through cut-outs.
  function controlGlyph(which, d) {
    const px = Math.ceil(d * S);
    const c = mk(px, px);
    const g = c.getContext('2d');
    g.translate(px / 2, px / 2);
    g.fillStyle = '#FFFFFF';
    if (which === 'flashlight') {
      const k = (0.56 * d * S) / 21.6;
      g.scale(k, k);
      rrect(g, -6, -10.8, 12, 2.7, 0.9);
      g.fill();
      g.beginPath();
      g.moveTo(-6, -6.9);
      g.lineTo(6, -6.9);
      g.lineTo(6, -5.9);
      g.lineTo(3.4, -1.7);
      g.lineTo(3.4, 8.9);
      g.quadraticCurveTo(3.4, 10.8, 1.5, 10.8);
      g.lineTo(-1.5, 10.8);
      g.quadraticCurveTo(-3.4, 10.8, -3.4, 8.9);
      g.lineTo(-3.4, -1.7);
      g.lineTo(-6, -5.9);
      g.closePath();
      g.fill();
      g.globalCompositeOperation = 'destination-out';
      rrect(g, -1.3, -0.4, 2.6, 5.9, 1.3);
      g.fill();
      g.globalCompositeOperation = 'source-over';
      g.beginPath();
      g.arc(0, 4.05, 0.82, 0, Math.PI * 2);
      g.fill();
    } else {
      const k = (0.5 * d * S) / 22;
      g.scale(k, k);
      rrect(g, -11, -6.2, 22, 15.6, 3.6);
      g.fill();
      g.beginPath();
      g.moveTo(-6.2, -5.4);
      g.lineTo(-4.4, -8.3);
      g.quadraticCurveTo(-4, -9, -3.1, -9);
      g.lineTo(3.1, -9);
      g.quadraticCurveTo(4, -9, 4.4, -8.3);
      g.lineTo(6.2, -5.4);
      g.closePath();
      g.fill();
      g.globalCompositeOperation = 'destination-out';
      g.beginPath();
      g.arc(0, 1.7, 5.1, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(7.7, -2.7, 1.05, 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = 'source-over';
      g.beginPath();
      g.arc(0, 1.7, 3.3, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  function drawLockControls(env) {
    const { ctx, W, H, pal, st, dev } = env;
    const d = dev.ctrl;
    const cy = H - dev.ctrlY;
    const sc = st.screen;
    for (const which of ['flashlight', 'camera']) {
      if (!sc[which]) continue;
      const cx = which === 'flashlight' ? dev.ctrlX : W - dev.ctrlX;
      glassPanel(env, cx - d / 2, cy - d / 2, d, d, d / 2, { kind: 'lens', tint: pal.ctrlTint, noShadow: true });
      ctx.drawImage(controlGlyph(which, d), cx - d / 2, cy - d / 2, d, d);
    }
    if (sc.focus) {
      ctx.save();
      wallpaperInk(env, W / 2 - 45, cy - 9, 90, 18);
      ctx.font = font(500, 17);
      const label = 'Personal';
      const tw = ctx.measureText(label).width;
      const total = 14 + 6 + tw;
      const x0 = W / 2 - total / 2;
      personGlyph(ctx, x0 + 7, cy - 0.5, 1.15);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(label, x0 + 20, cy + 6);
      ctx.restore();
    }
    if (sc.homeBar) {
      ctx.save();
      wallpaperInk(env, W / 2 - 70, H - 13, 140, 5);
      rrect(ctx, W / 2 - 69.65, H - 13, 139.3, 5, 2.5);
      ctx.fill();
      ctx.restore();
    }
  }

  // ---------- layouts ----------
  const headerCy = (env) => env.dev.safeTop + 22;
  function listLimit({ H, st, dev }) {
    const { flashlight, camera, focus, homeBar } = st.screen;
    if (flashlight || camera || focus) return H - dev.ctrlY - dev.ctrl / 2 - 20;
    return H - (homeBar ? 34 : 24);
  }

  function drawExpanded(env) {
    const { st } = env;
    const k = env.head.k;
    const cy = headerCy(env);
    const first = st.rows[0];
    const title = (st.screen.header || '').trim() || LM.provider(st, first ? first.provider : st.provider).name;
    drawGroupHeader(env, title, cy);
    const y0 = cy + env.btn / 2 + 8 * k;
    const limit = listLimit(env);
    // "split": only the newest few stay open; the rest wait in Notification Centre below
    const split = LM.clamp(parseInt(st.screen.split, 10) || 0, 0, Math.max(0, st.rows.length - 1));
    if (!split) {
      drawList(env, st.rows, y0, limit);
      return;
    }
    // Reserve space for the centre heading and first stack before drawing.
    const gap = 17.7 * k + env.btn + 7.5 * k;
    const cw = env.W - env.dev.margin * 2;
    let count = split;
    let used = 0;
    for (let i = 0; i < split; i++) {
      const next = used + (i ? env.dev.gap : 0) + measureCard(env, st.rows[i], cw).h;
      const reserve = gap + measureCard(env, st.rows[i + 1], cw).h + 16;
      if (y0 + next + reserve > limit) {
        count = i;
        break;
      }
      used = next;
    }
    const bottom = drawList(env, st.rows.slice(0, count), y0, limit);
    const ncy = bottom + 17.7 * k + env.btn / 2;
    drawCentreHeader(env, (st.screen.ncTitle || '').trim() || 'Notification Centre', ncy);
    drawStacks(env, st.rows.slice(count), bottom + gap, limit);
  }

  function drawStack(env) {
    const { st } = env;
    const cy = headerCy(env);
    drawCentreHeader(env, (st.screen.ncTitle || '').trim() || 'Notification Centre', cy);
    drawStacks(env, st.rows, cy + env.btn / 2 + 7.5 * env.head.k, listLimit(env));
  }

  function drawLock(env) {
    const { ctx, W, st, dev } = env;
    const now = LM.nowDate(st);
    const dy = dev.safeTop - 59;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    wallpaperInk(env, W / 2 - 120, 80 + dy, 240, 120);
    ctx.font = font(600, 21, true);
    ctx.fillText(LM.longDate(now), W / 2, 101 + dy);
    ctx.font = font(700, 102, true);
    ctx.fillText(LM.clock(now), W / 2, 199 + dy);
    ctx.restore();
    drawList(env, st.rows, 232 + dy, listLimit(env), true);
    // Only use the clock as the crop when the last alert has been removed.
    if (!st.rows.length) {
      env.top = 80 + dy;
      env.bottom = 200 + dy;
    }
  }

  // ---------- redaction ----------
  function scribble(ctx, r, rng, color, leaky) {
    const size = r.size;
    const h = r.h;
    const lw = size * (leaky ? 0.42 : 0.48);
    const top = r.y + h * (leaky ? 0.3 : 0.16);
    const bot = r.y + h * (leaky ? 0.76 : 0.9);
    const x0 = r.x + (leaky ? size * (0.12 + rng() * 0.3) : -size * (0.15 + rng() * 0.2));
    const x1 = r.x + r.w + (leaky ? -size * (rng() * 0.25) + size * 0.12 : size * (0.15 + rng() * 0.25));
    const passes = (leaky ? 4 : 5) + (rng() < 0.5 ? 1 : 0);
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const path = (width, band0, band1, n) => {
      ctx.lineWidth = width;
      ctx.beginPath();
      let px = x0 + (rng() - 0.5) * size * 0.3;
      let py = lerp(band0, band1, rng());
      ctx.moveTo(px, py);
      for (let p = 0; p < n; p++) {
        const right = p % 2 === 0;
        const tx = (right ? x1 : x0) + (rng() - 0.5) * size * 0.5;
        const ty = lerp(band0, band1, p % 2 ? rng() * 0.5 : 0.5 + rng() * 0.5);
        const segs = Math.max(2, Math.ceil(Math.abs(tx - px) / (size * 2.4)));
        for (let s = 1; s <= segs; s++) {
          const t = s / segs;
          const nx = lerp(px, tx, t);
          const ny = lerp(py, ty, t) + (rng() - 0.5) * size * 0.12;
          const cx = lerp(px, tx, t - 0.5 / segs);
          const cy = lerp(py, ty, t - 0.5 / segs) + (rng() - 0.5) * size * 0.26;
          ctx.quadraticCurveTo(cx, cy, nx, ny);
        }
        px = tx;
        py = ty;
      }
      ctx.stroke();
    };
    path(lw, top, bot, passes);
    // a thinner second pass makes the edges ragged like a real finger scribble
    path(lw * 0.55, top - size * 0.06, bot + size * 0.06, 2 + (rng() < 0.5 ? 1 : 0));
  }

  function regionPx(env, x, y, w, h) {
    const cw = env.canvas.width;
    const ch = env.canvas.height;
    const sx = LM.clamp(Math.floor(x * S), 0, cw - 1);
    const sy = LM.clamp(Math.floor(y * S), 0, ch - 1);
    const sw = LM.clamp(Math.ceil(w * S), 1, cw - sx);
    const sh = LM.clamp(Math.ceil(h * S), 1, ch - sy);
    return { sx, sy, sw, sh };
  }

  function blurRedact(env, r) {
    const { ctx } = env;
    const x = r.x - 3;
    const y = r.y - 2;
    const w = r.w + 6;
    const h = r.h + 4;
    const m = 10;
    const p = regionPx(env, x - m, y - m, w + m * 2, h + m * 2);
    const tmp = mk(p.sw, p.sh);
    tmp.getContext('2d').drawImage(env.canvas, p.sx, p.sy, p.sw, p.sh, 0, 0, p.sw, p.sh);
    const bl = blurCanvas(tmp, r.size * 0.55 * S);
    ctx.save();
    rrect(ctx, x, y, w, h, 3);
    ctx.clip();
    const t = ctx.getTransform();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bl, p.sx, p.sy);
    ctx.setTransform(t);
    ctx.fillStyle = env.theme === 'light' ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  function pixelRedact(env, r) {
    const { ctx } = env;
    const x = r.x - 2;
    const y = r.y - 1.5;
    const w = r.w + 4;
    const h = r.h + 3;
    const p = regionPx(env, x, y, w, h);
    const block = r.size * 0.36 * S;
    const small = mk(Math.max(1, Math.round(p.sw / block)), Math.max(1, Math.round(p.sh / block)));
    small.getContext('2d').drawImage(env.canvas, p.sx, p.sy, p.sw, p.sh, 0, 0, small.width, small.height);
    ctx.save();
    const t = ctx.getTransform();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, p.sx, p.sy, p.sw, p.sh);
    ctx.setTransform(t);
    ctx.restore();
  }

  function applyRedactions(env) {
    const { ctx, st } = env;
    const mode = st.redact.mode;
    if (mode === 'none') return;
    for (const r of env.red) {
      const rng = LM.rng(LM.hash(`${r.key}:${st.redact.seed}`));
      ctx.save();
      if (mode === 'scribble') scribble(ctx, r, rng, st.redact.color, st.redact.leaky);
      else if (mode === 'blur') blurRedact(env, r);
      else if (mode === 'pixelate') pixelRedact(env, r);
      else if (mode === 'bar') {
        ctx.fillStyle = st.redact.color;
        rrect(ctx, r.x - 2, r.y - 1, r.w + 4, r.h + 2, 2.5);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ---------- entry point ----------
  // scale: 3 (default, what gets exported), or 2 / 1 for a quicker, softer preview
  LM.render = function (st, target, scale) {
    S = scale === 1 || scale === 2 ? scale : 3;
    const dev = LM.device(st);
    const W = dev.w;
    const H = dev.h;
    const canvas = target || mk(W * S, H * S);
    if (canvas.width !== W * S) canvas.width = W * S;
    if (canvas.height !== H * S) canvas.height = H * S;
    const ctx = canvas.getContext('2d');
    const theme = st.screen.theme === 'light' ? 'light' : 'dark';
    const L = layers(st, W, H, theme);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(L.bg, 0, 0);
    ctx.setTransform(S, 0, 0, S, 0, 0);

    const env = {
      ctx, canvas, W, H, st, theme, L, dev,
      head: HEAD[st.screen.textSize] || HEAD.m,
      btn: 34 * (HEAD[st.screen.textSize] || HEAD.m).k,
      pal: palette(theme, LM.clamp(st.wall.glass, 0, 100) / 100),
      red: [],
      top: Infinity,
      bottom: -Infinity,
    };

    if (st.screen.statusBar) drawStatusBar(env);
    if (st.screen.layout === 'lock') drawLock(env);
    else if (st.screen.layout === 'stack') drawStack(env);
    else drawExpanded(env);
    drawLockControls(env);
    applyRedactions(env);

    let crop = { x: 0, y: 0, w: W, h: H };
    if (st.crop === 'auto' && isFinite(env.top) && isFinite(env.bottom)) {
      const top = Math.max(0, env.top - 16);
      const bottom = Math.min(H, env.bottom + 12);
      crop = { x: 0, y: top, w: W, h: Math.max(40, bottom - top) };
    }
    return { canvas, crop, W, H, S, warm: !!L.hit };
  };

  // Copies the cropped part into `out`. outScale: pixels per point of the result
  // (default: whatever the render used), so a quick low-scale preview can still
  // fill a full-size canvas and the page layout never jumps.
  LM.cropTo = function (res, out, outScale) {
    const { canvas, crop } = res;
    const S = res.S;
    const k = outScale || S;
    const w = Math.round(crop.w * k);
    const h = Math.round(crop.h * k);
    out = out || mk(w, h);
    if (out.width !== w) out.width = w;
    if (out.height !== h) out.height = h;
    const o = out.getContext('2d');
    o.globalCompositeOperation = 'copy';
    o.imageSmoothingEnabled = k !== S; // a straight copy at the same scale
    o.imageSmoothingQuality = 'low';
    o.drawImage(canvas, Math.round(crop.x * S), Math.round(crop.y * S), Math.round(crop.w * S), Math.round(crop.h * S), 0, 0, w, h);
    return out;
  };
})(window.LM);
